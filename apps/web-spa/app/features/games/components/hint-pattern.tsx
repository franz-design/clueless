import { cn } from '@clueless/ui/lib/utils'

const HIDDEN_LETTER = '_'
const HYPHEN = '-'

export interface HintPatternProps {
  pattern: string
  typedLetters?: string
  isFocused?: boolean
  size?: 'sm' | 'md'
  className?: string
}

const BOX_SIZE_STYLES: Record<NonNullable<HintPatternProps['size']>, string> = {
  sm: 'h-7 w-6 text-sm',
  md: 'h-9 w-7 text-base sm:h-10 sm:w-8 sm:text-lg',
}

export function HintPattern({ pattern, typedLetters = '', isFocused = false, size = 'md', className }: HintPatternProps) {
  const letters = [...typedLetters]
  let hiddenIndex = -1

  return (
    <div className={cn('flex flex-wrap items-center justify-center gap-1', className)} aria-label={`Motif : ${pattern}`}>
      {[...pattern].map((character, index) => {
        const key = `${index}-${character}`
        if (character === HYPHEN)
          return <span key={key} className="px-0.5 font-bold" aria-hidden>-</span>

        const isHidden = character === HIDDEN_LETTER
        if (isHidden)
          hiddenIndex += 1
        const typedLetter = isHidden ? letters[hiddenIndex] : undefined
        const isActive = isFocused && isHidden && hiddenIndex === letters.length

        return (
          <span
            key={key}
            className={cn(
              'flex items-center justify-center rounded-md border-2 border-primary-border bg-white font-bold uppercase transition-colors',
              BOX_SIZE_STYLES[size],
              !isHidden && 'bg-muted text-muted-foreground',
              typedLetter && 'border-blue-dark',
              isActive && 'border-blue-dark ring-2 ring-blue-dark/30',
            )}
            data-hint-box={isHidden ? '' : undefined}
            aria-hidden
          >
            {isHidden ? typedLetter ?? '' : character}
          </span>
        )
      })}
    </div>
  )
}
