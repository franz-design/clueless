import type { RoundState, Side } from '../types'
import { cn } from '@clueless/ui/lib/utils'
import { WordCard } from './word-card'

const NO_HELD_INDICES: number[] = []

export interface WordGridProps {
  round: RoundState
  /** Indices to emphasize: the spymaster draft, or the clue being guessed */
  selectedIndices: number[]
  isSelectable: boolean
  /** Validated cards still shown neutral while their score token is about to leave */
  heldIndices?: number[]
  onToggle?: (wordIndex: number) => void
  className?: string
}

export function WordGrid({
  round,
  selectedIndices,
  isSelectable,
  heldIndices = NO_HELD_INDICES,
  onToggle,
  className,
}: WordGridProps) {
  const heldIndexSet = new Set(heldIndices)
  const validatedSideByIndex = new Map<number, Side>(
    round.validatedCards
      .filter(card => !heldIndexSet.has(card.wordIndex))
      .map(card => [card.wordIndex, card.side]),
  )
  const selectedIndexSet = new Set(selectedIndices)

  return (
    <div
      className={cn('grid w-full min-w-0 grid-cols-5 gap-1.5 sm:gap-2', className)}
      role="grid"
      aria-label="Grille de mots"
      data-word-grid
    >
      {round.words.map((word, index) => (
        <div key={word} className="min-w-0">
          <WordCard
            word={word}
            wordIndex={index}
            validatedBy={validatedSideByIndex.get(index) ?? null}
            isSelected={selectedIndexSet.has(index)}
            isSelectable={isSelectable}
            onToggle={onToggle}
          />
        </div>
      ))}
    </div>
  )
}
