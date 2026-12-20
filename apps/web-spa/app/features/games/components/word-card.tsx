import type { Side } from '../types'
import { cn } from '@clueless/ui/lib/utils'

export interface WordCardProps {
  word: string
  wordIndex: number
  /** Side that validated the card, if any */
  validatedBy: Side | null
  /** Spymaster draft selection, or cards of the clue being guessed */
  isSelected: boolean
  isSelectable: boolean
  onToggle?: (wordIndex: number) => void
  /** `sm` is for small illustrations, such as the home page rules. */
  size?: 'md' | 'sm'
  className?: string
}

const SIZE_HEIGHT_STYLES: Record<NonNullable<WordCardProps['size']>, string> = {
  // Shorter on short screens (13" laptops), so the whole play scene fits without scrolling.
  // Phones get compact cards, so the grid and the action panel share one screen.
  md: 'h-14 sm:h-16 lg:h-20 lg:[@media(max-height:820px)]:h-[76px]',
  sm: 'h-14',
}

const SIZE_FACE_STYLES: Record<NonNullable<WordCardProps['size']>, string> = {
  md: 'p-1 sm:p-2 sm:text-sm lg:p-3',
  sm: 'p-1 text-xs',
}

/** On phones a card is about 60px wide: the longer the longest word, the smaller the text. */
function readPhoneTextStyle(word: string): string {
  const longestToken = Math.max(...word.split(/\s+/).map(token => token.length))
  if (longestToken >= 9)
    return 'max-sm:text-[10px]'
  if (longestToken >= 7)
    return 'max-sm:text-[11px]'
  return 'max-sm:text-xs'
}

const VALIDATED_FACE_STYLES: Record<Side, string> = {
  red: 'bg-red text-white border-red-dark',
  blue: 'bg-blue text-white border-blue-dark',
  coop: 'bg-blue text-white border-blue-dark',
}

const VALIDATED_LAYER_UNDER_STYLES: Record<Side, string> = {
  red: 'border-red-dark bg-red-dark',
  blue: 'border-blue-dark bg-blue-dark',
  coop: 'border-blue-dark bg-blue-dark',
}

const FACE_STYLES = 'bg-primary text-primary-foreground border-primary-border'
const SELECTED_FACE_STYLES = 'bg-white text-primary-foreground border-primary-foreground ring-2 ring-inset ring-primary-foreground'
const LAYER_UNDER_STYLES = 'border-primary-border bg-[#AEC0E0]'

export function WordCard({
  word,
  wordIndex,
  validatedBy,
  isSelected,
  isSelectable,
  onToggle,
  size = 'md',
  className,
}: WordCardProps) {
  const isClickable = isSelectable && validatedBy == null

  const getFaceStyles = (): string => {
    if (validatedBy)
      return VALIDATED_FACE_STYLES[validatedBy]
    return isSelected ? SELECTED_FACE_STYLES : FACE_STYLES
  }

  const handleToggle = (): void => {
    if (isClickable)
      onToggle?.(wordIndex)
  }

  return (
    <div className="group relative" data-word-index={wordIndex}>
      <div
        className={cn(
          'pointer-events-none absolute left-[4px] top-[4px] z-0 w-full rounded-[12px] border',
          SIZE_HEIGHT_STYLES[size],
          validatedBy ? VALIDATED_LAYER_UNDER_STYLES[validatedBy] : LAYER_UNDER_STYLES,
        )}
        aria-hidden
      />
      <button
        type="button"
        disabled={!isClickable}
        aria-pressed={isClickable ? isSelected : undefined}
        onClick={handleToggle}
        className={cn(
          'relative z-10 flex w-full flex-col items-center justify-center rounded-lg border text-center font-bold transition-all duration-200',
          SIZE_HEIGHT_STYLES[size],
          SIZE_FACE_STYLES[size],
          size === 'md' && readPhoneTextStyle(word),
          getFaceStyles(),
          isClickable ? 'cursor-pointer hover:bg-white' : 'cursor-default',
          className,
        )}
      >
        <span lang="fr" className="line-clamp-3 leading-tight break-words max-sm:hyphens-auto">{word}</span>
      </button>
    </div>
  )
}
