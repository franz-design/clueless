import { useState } from 'react'

interface HeldState {
  seenFlightKey: string
  heldIndices: number[]
}

/**
 * Keeps freshly validated cards in their neutral look until their `+2` token
 * leaves them, so the winning color spreads card by card.
 */
export function useHeldCardReveals({ flightKey, flightIndices }: { flightKey: string, flightIndices: number[] }): {
  heldIndices: number[]
  revealCard: (wordIndex: number) => void
  revealAllCards: () => void
} {
  const [state, setState] = useState<HeldState>({ seenFlightKey: flightKey, heldIndices: [] })

  if (flightKey !== state.seenFlightKey)
    setState({ seenFlightKey: flightKey, heldIndices: flightIndices })

  const revealCard = (wordIndex: number): void => {
    setState(previous => ({ ...previous, heldIndices: previous.heldIndices.filter(index => index !== wordIndex) }))
  }

  const revealAllCards = (): void => {
    setState(previous => ({ ...previous, heldIndices: [] }))
  }

  return { heldIndices: state.heldIndices, revealCard, revealAllCards }
}
