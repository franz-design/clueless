import type { RoundState, Side } from '../types'
import { useEffect, useRef, useState } from 'react'
import { GAUGE_FILL_DURATION_MS } from '../components/score-gauge'

const EMPTY_SCORES: Record<Side, number> = { red: 0, blue: 0, coop: 0 }

function areScoresEqual(left: Record<Side, number>, right: Record<Side, number>): boolean {
  return left.red === right.red && left.blue === right.blue && left.coop === right.coop
}

interface UseFinishedRecapInput {
  isFinished: boolean
  round: RoundState | null
  visibleScores: Record<Side, number>
}

/**
 * Reveals the end-of-game recap only after the score gauge has finished filling.
 */
export function useFinishedRecap({
  isFinished,
  round,
  visibleScores,
}: UseFinishedRecapInput): {
  isRecapReady: boolean
  isRecapOpen: boolean
  setIsRecapOpen: (isOpen: boolean) => void
} {
  const [isRecapReady, setIsRecapReady] = useState(false)
  const [isRecapOpen, setIsRecapOpen] = useState(false)
  const hasSeenPlay = useRef(false)
  const actualScores = round?.scores ?? EMPTY_SCORES
  const isScoreSettled = areScoresEqual(visibleScores, actualScores)

  useEffect(() => {
    if (!isFinished) {
      hasSeenPlay.current = true
      setIsRecapReady(false)
      setIsRecapOpen(false)
      return
    }

    if (!isScoreSettled)
      return

    const delayMs = hasSeenPlay.current ? GAUGE_FILL_DURATION_MS : 0
    const timeoutId = window.setTimeout(() => {
      setIsRecapReady(true)
      setIsRecapOpen(true)
    }, delayMs)

    return () => window.clearTimeout(timeoutId)
  }, [isFinished, isScoreSettled])

  return { isRecapReady, isRecapOpen, setIsRecapOpen }
}
