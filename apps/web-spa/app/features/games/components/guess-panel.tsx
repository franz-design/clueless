import type { FormEvent } from 'react'
import type { CurrentClue, RoundPhase, Side } from '../types'
import { Button } from '@clueless/ui/components/primitives/button'
import { cn } from '@clueless/ui/lib/utils'
import { useEffect, useRef, useState } from 'react'
import { countHiddenLetters, fillHintPattern } from '../utils/secret-word'
import { HintPattern } from './hint-pattern'

const SIDE_LABELS: Record<Side, string> = {
  red: 'rouge',
  blue: 'bleue',
  coop: 'coop',
}

const STEAL_BANNER_STYLES: Record<Side, string> = {
  red: 'bg-red text-white',
  blue: 'bg-blue text-white',
  coop: 'bg-blue text-white',
}

const NON_LETTER = /\P{L}/gu

/**
 * Counts wrong guesses seen since mount, so each new miss replays the shake.
 */
function useMissCount(wrongGuessCount: number): number {
  const [seen, setSeen] = useState({ wrongGuessCount, missCount: 0 })
  if (wrongGuessCount !== seen.wrongGuessCount) {
    setSeen({
      wrongGuessCount,
      missCount: wrongGuessCount > seen.wrongGuessCount ? seen.missCount + 1 : seen.missCount,
    })
  }
  return seen.missCount
}

export interface GuessPanelProps {
  clue: CurrentClue
  phase: Exclude<RoundPhase, 'CLUE'>
  currentTurn: Side
  canGuess: boolean
  onSubmit: (guess: string) => void
  onPass?: () => void
  isPending?: boolean
  isCoop?: boolean
}

export function GuessPanel({
  clue,
  phase,
  currentTurn,
  canGuess,
  onSubmit,
  onPass,
  isPending = false,
  isCoop = false,
}: GuessPanelProps) {
  const stealingSide: Side = currentTurn === 'red' ? 'blue' : 'red'
  const wrongGuesses = clue.guesses.filter(submittedGuess => !submittedGuess.isCorrect)

  const hasFooter = Boolean(clue.secretWord) || wrongGuesses.length > 0
  const missCount = useMissCount(wrongGuesses.length)
  const hasMissed = missCount > 0
  const lastWrongGuess = wrongGuesses.at(-1)

  return (
    <div className="relative flex flex-col items-center gap-2 rounded-lg border border-primary-border bg-white px-3 pt-3 pb-2.5 shadow-sm">
      {phase === 'STEAL'
        ? (
            <p className={cn('w-full rounded-md px-3 py-1 text-center text-xs font-bold', STEAL_BANNER_STYLES[stealingSide])}>
              {`Vol de l'équipe ${SIDE_LABELS[stealingSide]} : un seul essai !`}
            </p>
          )
        : (
            <span
              key={missCount}
              className={cn(
                'absolute -top-2.5 right-3 rounded-full border bg-white px-2 py-0.5 text-[11px] font-bold tabular-nums',
                hasMissed ? 'score-bump border-red text-red' : 'border-primary-border text-muted-foreground',
              )}
            >
              {`${clue.attemptsRemaining} essai${clue.attemptsRemaining > 1 ? 's' : ''}`}
            </span>
          )}

      <div className={cn('w-full', hasMissed && (missCount % 2 === 1 ? 'guess-miss' : 'guess-miss-alt'))}>
        {canGuess
          ? <PatternGuessForm pattern={clue.pattern} onSubmit={onSubmit} onPass={onPass} isPending={isPending} missCount={missCount} />
          : <HintPattern pattern={clue.pattern} />}
      </div>
      <p className="sr-only" aria-live="polite">
        {hasMissed && lastWrongGuess ? `Raté : ${lastWrongGuess.guess}` : ''}
      </p>

      {hasFooter && (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
          {clue.secretWord && <SecretWordReveal secretWord={clue.secretWord} />}
          {wrongGuesses.length > 0 && (
            <ul className="flex flex-wrap justify-center gap-1" aria-label="Mauvaises propositions">
              {wrongGuesses.map(wrongGuess => (
                <li
                  key={`${wrongGuess.playerId}-${wrongGuess.guess}-${wrongGuess.phase}`}
                  className={cn(
                    'rounded bg-muted px-1.5 py-0.5 text-muted-foreground line-through',
                    hasMissed && wrongGuess === lastWrongGuess && 'guess-miss-chip',
                  )}
                  title={wrongGuess.playerName}
                >
                  {wrongGuess.guess}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {isCoop && phase === 'GUESS' && (
        <p className="sr-only">Mode coopératif : pas de vol après un échec.</p>
      )}
    </div>
  )
}

function SecretWordReveal({ secretWord }: { secretWord: string }) {
  const [isRevealed, setIsRevealed] = useState(false)

  return (
    <p>
      Votre mot :
      {' '}
      <button
        type="button"
        className="font-bold tracking-widest"
        onMouseEnter={() => setIsRevealed(true)}
        onMouseLeave={() => setIsRevealed(false)}
        onFocus={() => setIsRevealed(true)}
        onBlur={() => setIsRevealed(false)}
        aria-label={isRevealed ? `Mot secret : ${secretWord}` : 'Survolez pour révéler le mot secret'}
      >
        {isRevealed ? secretWord : '••••••'}
      </button>
    </p>
  )
}

interface PatternGuessFormProps {
  pattern: string
  onSubmit: (guess: string) => void
  onPass?: () => void
  isPending: boolean
  /** Changes on each wrong guess, to bring the focus back for a retry. */
  missCount: number
}

function PatternGuessForm({ pattern, onSubmit, onPass, isPending, missCount }: PatternGuessFormProps) {
  const [typedLetters, setTypedLetters] = useState('')
  const [isFocused, setIsFocused] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // The input is disabled while a guess is pending, which drops the focus: take it back
  // once it is enabled again, and after every miss, so a retry needs no click.
  useEffect(() => {
    if (!isPending)
      inputRef.current?.focus()
  }, [isPending, missCount])
  const hiddenLetterCount = countHiddenLetters(pattern)
  const isComplete = [...typedLetters].length === hiddenLetterCount

  const handleChange = (value: string): void => {
    setTypedLetters([...value.replace(NON_LETTER, '')].slice(0, hiddenLetterCount).join(''))
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    if (!isComplete || isPending)
      return
    onSubmit(fillHintPattern({ pattern, typedLetters }))
    setTypedLetters('')
  }

  return (
    <form className="flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-2" onSubmit={handleSubmit}>
      <div className="relative">
        <HintPattern pattern={pattern} typedLetters={typedLetters} isFocused={isFocused} />
        <input
          ref={inputRef}
          aria-label="Votre proposition"
          className="absolute inset-0 h-full w-full cursor-text opacity-0"
          value={typedLetters}
          onChange={event => handleChange(event.target.value)}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          autoFocus
          disabled={isPending}
        />
      </div>
      <div className="flex items-center gap-1.5">
        <Button type="submit" size="sm" disabled={isPending || !isComplete}>
          Proposer
        </Button>
        {onPass && (
          <Button type="button" variant="ghost" size="sm" onClick={onPass} disabled={isPending}>
            Passer
          </Button>
        )}
      </div>
    </form>
  )
}
