import type { RoundState, Side } from '../types'
import { useState } from 'react'

const EMPTY_SCORES: Record<Side, number> = { red: 0, blue: 0, coop: 0 }

function readFlightKey(round: RoundState | null): string {
  if (!round)
    return ''
  const lastResolvedClue = round.resolvedClues.at(-1)
  const flightSide = lastResolvedClue?.validatedBy ?? 'none'
  return `${round.id}-${round.resolvedClues.length}-${flightSide}`
}

function shouldHoldScoreFill(round: RoundState | null): boolean {
  const lastResolvedClue = round?.resolvedClues.at(-1)
  return Boolean(
    lastResolvedClue
    && lastResolvedClue.outcome !== 'failed'
    && lastResolvedClue.validatedBy,
  )
}

/**
 * Holds the previous scores until flying +2 tokens reach the gauge.
 */
export function useVisibleScores(round: RoundState | null): {
  visibleScores: Record<Side, number>
  releaseVisibleScores: () => void
} {
  const flightKey = readFlightKey(round)
  const currentScores = round?.scores ?? EMPTY_SCORES
  const [seenFlightKey, setSeenFlightKey] = useState(flightKey)
  const [visibleScores, setVisibleScores] = useState(currentScores)

  if (flightKey !== seenFlightKey) {
    setSeenFlightKey(flightKey)
    if (!shouldHoldScoreFill(round))
      setVisibleScores(currentScores)
  }
  else if (!shouldHoldScoreFill(round) && (
    visibleScores.red !== currentScores.red
    || visibleScores.blue !== currentScores.blue
    || visibleScores.coop !== currentScores.coop
  )) {
    setVisibleScores(currentScores)
  }

  const releaseVisibleScores = (): void => {
    setVisibleScores(currentScores)
  }

  return { visibleScores, releaseVisibleScores }
}
