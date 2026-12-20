import type { RoundState, Side } from '../types'
import { useEffect, useState } from 'react'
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
  /** True once the game was seen in play, so the recap waits for the gauge to fill. */
  const [hasSeenPlay, setHasSeenPlay] = useState(false)
  const actualScores = round?.scores ?? EMPTY_SCORES
  const isScoreSettled = areScoresEqual(visibleScores, actualScores)

  // Reset while the game is in play, during render rather than in an effect.
  if (!isFinished && (isRecapReady || isRecapOpen || !hasSeenPlay)) {
    setIsRecapReady(false)
    setIsRecapOpen(false)
    setHasSeenPlay(true)
  }

  useEffect(() => {
    if (!isFinished || !isScoreSettled)
      return

    const delayMs = hasSeenPlay ? GAUGE_FILL_DURATION_MS : 0
    const timeoutId = window.setTimeout(() => {
      setIsRecapReady(true)
      setIsRecapOpen(true)
    }, delayMs)

    return () => window.clearTimeout(timeoutId)
  }, [isFinished, isScoreSettled, hasSeenPlay])

  return { isRecapReady, isRecapOpen, setIsRecapOpen }
}
