import type { Side } from '../types'
import { useLayoutEffect, useRef } from 'react'
import {
  easeInOutCubic,
  readFlightControlPoint,
  readFlightOpacity,
  readQuadraticPoint,
  readScoreFlightTotalMs,
  SCORE_CARD_POINTS,
  SCORE_FLIGHT_DURATION_MS,
  SCORE_FLIGHT_STAGGER_MS,
} from '../utils/score-flight-path'

export interface ScoreFlightLayerProps {
  cardIndices: number[]
  targetSide: Side | null
  flightKey: string
  onFlightComplete?: () => void
}

const SIDE_TOKEN_CLASSES: Record<Side, string> = {
  red: 'score-token score-token-red absolute',
  blue: 'score-token score-token-blue absolute',
  coop: 'score-token score-token-blue absolute',
}

function readCenter(element: Element | null): { x: number, y: number } | null {
  if (!element)
    return null
  const rect = element.getBoundingClientRect()
  return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
}

function placeToken(token: HTMLSpanElement, x: number, y: number, opacity: number): void {
  token.style.left = `${x}px`
  token.style.top = `${y}px`
  token.style.opacity = `${opacity}`
}

export function ScoreFlightLayer({
  cardIndices,
  targetSide,
  flightKey,
  onFlightComplete,
}: ScoreFlightLayerProps) {
  const layerRef = useRef<HTMLDivElement>(null)
  const hasMounted = useRef(false)
  const lastFlightKey = useRef(flightKey)
  const cardIndicesRef = useRef(cardIndices)
  const targetSideRef = useRef(targetSide)
  const onFlightCompleteRef = useRef(onFlightComplete)
  cardIndicesRef.current = cardIndices
  targetSideRef.current = targetSide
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
    const target = readCenter(document.querySelector(`[data-score-gauge="${currentSide}"]`))
    if (!target) {
      onFlightCompleteRef.current?.()
      return
    }

    const tokens = currentIndices.flatMap((wordIndex, index) => {
      const start = readCenter(document.querySelector(`[data-word-index="${wordIndex}"]`))
      if (!start)
        return []

      const token = document.createElement('span')
      token.className = SIDE_TOKEN_CLASSES[currentSide]
      token.textContent = `+${SCORE_CARD_POINTS}`
      placeToken(token, start.x, start.y, 0)
      layer.appendChild(token)

      return [{ token, start, delayMs: index * SCORE_FLIGHT_STAGGER_MS }]
    })

    const startedAt = performance.now()
    let frameId = 0

    const tick = (now: number): void => {
      tokens.forEach(({ token, start, delayMs }) => {
        const elapsed = now - startedAt - delayMs
        const t = Math.min(1, Math.max(0, elapsed / SCORE_FLIGHT_DURATION_MS))
        const point = readQuadraticPoint({
          start,
          control: readFlightControlPoint(start, target),
          end: target,
          t: easeInOutCubic(t),
        })
        placeToken(token, point.x, point.y, elapsed < 0 ? 0 : readFlightOpacity(t))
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
