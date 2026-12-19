import type { FormEvent } from 'react'
import type { CurrentClue, RoundPhase, Side } from '../types'
import { Button } from '@clueless/ui/components/primitives/button'
import { cn } from '@clueless/ui/lib/utils'
import { useState } from 'react'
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

  return (
    <div className="relative flex flex-col items-center gap-4 rounded-lg border border-primary-border bg-white p-4 shadow-sm">
      {phase === 'STEAL'
        ? (
            <p className={cn('w-full rounded-md px-3 py-2 text-center text-sm font-bold', STEAL_BANNER_STYLES[stealingSide])}>
              {`Tentative de vol de l'équipe ${SIDE_LABELS[stealingSide]} : un seul essai !`}
            </p>
          )
        : (
            <span className="absolute -top-3 right-3 rounded-full border border-primary-border bg-white px-2 py-0.5 text-xs font-bold text-muted-foreground tabular-nums">
              {`${clue.attemptsRemaining} essai${clue.attemptsRemaining > 1 ? 's' : ''}`}
            </span>
          )}

      {canGuess
        ? <PatternGuessForm pattern={clue.pattern} onSubmit={onSubmit} isPending={isPending} />
        : <HintPattern pattern={clue.pattern} />}

      {clue.secretWord && <SecretWordReveal secretWord={clue.secretWord} />}

      {canGuess && onPass && (
        <Button type="button" variant="outline" size="sm" onClick={onPass} disabled={isPending}>
          Passer
        </Button>
      )}

      {wrongGuesses.length > 0 && (
        <ul className="flex flex-wrap justify-center gap-2" aria-label="Mauvaises propositions">
          {wrongGuesses.map(wrongGuess => (
            <li
              key={`${wrongGuess.playerId}-${wrongGuess.guess}-${wrongGuess.phase}`}
              className="rounded-md bg-muted px-2 py-1 text-sm text-muted-foreground line-through"
              title={wrongGuess.playerName}
            >
              {wrongGuess.guess}
            </li>
          ))}
        </ul>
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
    <p className="text-sm">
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
  isPending: boolean
}

function PatternGuessForm({ pattern, onSubmit, isPending }: PatternGuessFormProps) {
  const [typedLetters, setTypedLetters] = useState('')
  const [isFocused, setIsFocused] = useState(false)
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
    <form className="flex w-full flex-col items-center gap-3" onSubmit={handleSubmit}>
      <div className="relative w-full">
        <HintPattern pattern={pattern} typedLetters={typedLetters} isFocused={isFocused} />
        <input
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
      <Button type="submit" size="sm" disabled={isPending || !isComplete}>
        Proposer
      </Button>
    </form>
  )
}
