import type { Side } from '../types'
import type { FlightPoint } from '../utils/score-flight-path'
import { useLayoutEffect, useRef } from 'react'
import {
  readFlightControlPoint,
  readQuadraticPoint,
  readScoreFlightTotalMs,
  readTokenFrame,
  SCORE_CARD_POINTS,
  SCORE_FLIGHT_STAGGER_MS,
} from '../utils/score-flight-path'

export interface ScoreFlightLayerProps {
  cardIndices: number[]
  targetSide: Side | null
  flightKey: string
  /** Called as each token leaves its card. */
  onTokenLaunch?: (wordIndex: number) => void
  /** Called each time one token lands in the gauge. */
  onTokenLand?: (side: Side) => void
  onFlightComplete?: () => void
}

const SIDE_TOKEN_CLASSES: Record<Side, string> = {
  red: 'score-token score-token-red absolute',
  blue: 'score-token score-token-blue absolute',
  coop: 'score-token score-token-blue absolute',
}

const SIDE_BURST_CLASSES: Record<Side, string> = {
  red: 'score-burst score-burst-red',
  blue: 'score-burst score-burst-blue',
  coop: 'score-burst score-burst-blue',
}

const CARD_LAUNCH_KEYFRAMES: Keyframe[] = [
  { transform: 'scale(1)' },
  { transform: 'scale(1.07) translateY(-3px)', offset: 0.35 },
  { transform: 'scale(0.98)', offset: 0.7 },
  { transform: 'scale(1)' },
]

const CARD_LAUNCH_DURATION_MS = 380
const EFFECT_LIFETIME_MS = 600

function readCenter(element: Element | null): FlightPoint | null {
  if (!element)
    return null
  const rect = element.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

/** Aims at the top edge of the gauge fill, so tokens land where the level rises. */
function readGaugeTarget(side: Side): FlightPoint | null {
  const fill = document.querySelector(`[data-score-gauge-fill="${side}"]`)
  if (fill) {
    const rect = fill.getBoundingClientRect()
    return { x: rect.left + rect.width / 2, y: rect.top }
  }
  return readCenter(document.querySelector(`[data-score-gauge="${side}"]`))
}

function placeToken(token: HTMLSpanElement, point: FlightPoint, scale: number, opacity: number): void {
  token.style.left = `${point.x}px`
  token.style.top = `${point.y}px`
  token.style.opacity = `${opacity}`
  token.style.transform = `translate(-50%, -50%) scale(${scale})`
}

function spawnEffect(layer: HTMLElement, className: string, style: Partial<CSSStyleDeclaration>): void {
  const effect = document.createElement('span')
  effect.className = className
  Object.assign(effect.style, style)
  layer.appendChild(effect)
  window.setTimeout(() => effect.remove(), EFFECT_LIFETIME_MS)
}

function launchFromCard(layer: HTMLElement, card: Element, side: Side): void {
  const rect = card.getBoundingClientRect()
  spawnEffect(layer, SIDE_BURST_CLASSES[side], {
    left: `${rect.left}px`,
    top: `${rect.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
  })
  card.animate?.(CARD_LAUNCH_KEYFRAMES, { duration: CARD_LAUNCH_DURATION_MS, easing: 'ease-out' })
}

export function ScoreFlightLayer({
  cardIndices,
  targetSide,
  flightKey,
  onTokenLaunch,
  onTokenLand,
  onFlightComplete,
}: ScoreFlightLayerProps) {
  const layerRef = useRef<HTMLDivElement>(null)
  const hasMounted = useRef(false)
  const lastFlightKey = useRef(flightKey)
  const cardIndicesRef = useRef(cardIndices)
  const targetSideRef = useRef(targetSide)
  const onTokenLaunchRef = useRef(onTokenLaunch)
  const onTokenLandRef = useRef(onTokenLand)
  const onFlightCompleteRef = useRef(onFlightComplete)
  cardIndicesRef.current = cardIndices
  targetSideRef.current = targetSide
  onTokenLaunchRef.current = onTokenLaunch
  onTokenLandRef.current = onTokenLand
  onFlightCompleteRef.current = onFlightComplete

  useLayoutEffect(() => {
    const layer = layerRef.current
    if (!layer)
      return

    if (!hasMounted.current) {
      hasMounted.current = true
      lastFlightKey.current = flightKey
      return
    }

    const currentSide = targetSideRef.current
    const currentIndices = cardIndicesRef.current
    if (!currentSide || currentIndices.length === 0 || flightKey === lastFlightKey.current)
      return

    lastFlightKey.current = flightKey
    if (!readGaugeTarget(currentSide)) {
      onFlightCompleteRef.current?.()
      return
    }

    const tokens = currentIndices.flatMap((wordIndex, index) => {
      const card = document.querySelector(`[data-word-index="${wordIndex}"]`)
      const start = readCenter(card)
      if (!card || !start)
        return []

      const token = document.createElement('span')
      token.className = SIDE_TOKEN_CLASSES[currentSide]
      token.textContent = `+${SCORE_CARD_POINTS}`
      placeToken(token, start, 0, 0)
      layer.appendChild(token)

      return [{ token, card, wordIndex, start, delayMs: index * SCORE_FLIGHT_STAGGER_MS, hasLaunched: false, hasLanded: false }]
    })

    const startedAt = performance.now()
    let frameId = 0

    const tick = (now: number): void => {
      // The gauge level rises with each landing, so the target is read every frame.
      const target = readGaugeTarget(currentSide)
      tokens.forEach((flight) => {
        const elapsed = now - startedAt - flight.delayMs
        if (elapsed >= 0 && !flight.hasLaunched) {
          flight.hasLaunched = true
          launchFromCard(layer, flight.card, currentSide)
          onTokenLaunchRef.current?.(flight.wordIndex)
        }

        const frame = readTokenFrame(elapsed)
        if (frame.hasLanded) {
          if (!flight.hasLanded) {
            flight.hasLanded = true
            flight.token.remove()
            if (target)
              spawnEffect(layer, 'score-impact', { left: `${target.x}px`, top: `${target.y}px` })
            onTokenLandRef.current?.(currentSide)
          }
          return
        }

        const end = target ?? flight.start
        const point = readQuadraticPoint({
          start: flight.start,
          control: readFlightControlPoint(flight.start, end),
          end,
          t: frame.t,
        })
        placeToken(flight.token, point, frame.scale, frame.opacity)
      })

      if (now - startedAt < readScoreFlightTotalMs(tokens.length))
        frameId = window.requestAnimationFrame(tick)
    }

    frameId = window.requestAnimationFrame(tick)

    const timeoutId = window.setTimeout(() => {
      tokens.forEach(({ token }) => token.remove())
      onFlightCompleteRef.current?.()
    }, readScoreFlightTotalMs(tokens.length) + 40)

    return () => {
      window.cancelAnimationFrame(frameId)
      window.clearTimeout(timeoutId)
      tokens.forEach(({ token }) => token.remove())
    }
  }, [flightKey])

  return <div ref={layerRef} className="pointer-events-none fixed inset-0 z-50" aria-hidden />
}
