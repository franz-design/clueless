import type { RoundState, Side } from '../types'
import { cn } from '@clueless/ui/lib/utils'
import { WordCard } from './word-card'

export interface WordGridProps {
  round: RoundState
  /** Indices to emphasize: the spymaster draft, or the clue being guessed */
  selectedIndices: number[]
  isSelectable: boolean
  onToggle?: (wordIndex: number) => void
  className?: string
}

export function WordGrid({
  round,
  selectedIndices,
  isSelectable,
  onToggle,
  className,
}: WordGridProps) {
  const validatedSideByIndex = new Map<number, Side>(
    round.validatedCards.map(card => [card.wordIndex, card.side]),
  )
  const selectedIndexSet = new Set(selectedIndices)

  return (
    <div
      className={cn('grid w-full min-w-0 grid-cols-5 gap-2', className)}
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
