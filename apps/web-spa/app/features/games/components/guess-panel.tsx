import type { FormEvent } from 'react'
import type { CurrentClue, RoundPhase, Side } from '../types'
import { Button } from '@clueless/ui/components/primitives/button'
import { cn } from '@clueless/ui/lib/utils'
import { Eye, EyeOff, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { countHiddenLetters, fillHintPattern } from '../utils/secret-word'
import { HintPattern } from './hint-pattern'

const SIDE_LABELS: Record<Side, string> = {
  red: 'rouge',
  blue: 'bleue',
  coop: 'coop',
}

const STEAL_BADGE_STYLES: Record<Side, string> = {
  red: 'bg-red',
  blue: 'bg-blue',
  coop: 'bg-blue',
}

const NON_LETTER = /\P{L}/gu
const NO_CLUE_WORDS: string[] = []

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
  /** Labels of the clue's cards, recalled in the header like the spy's form. */
  clueWords?: string[]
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
  clueWords = NO_CLUE_WORDS,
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

  const missCount = useMissCount(wrongGuesses.length)
  const hasMissed = missCount > 0
  const lastWrongGuess = wrongGuesses.at(-1)

  const attemptsLabel = `${clue.attemptsRemaining} essai${clue.attemptsRemaining > 1 ? 's' : ''}`

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-[#1E2A3B] px-3 py-2.5 text-white sm:gap-2.5 sm:px-4 sm:py-3">
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#AEC0E0]">
          {clue.secretWord
            ? <SecretWordReveal secretWord={clue.secretWord} />
            : (
                <span className="inline-flex items-center gap-1.5 font-extrabold tracking-[0.08em] text-white uppercase">
                  <Search className="size-4 text-[#F0506F]" strokeWidth={2.4} aria-hidden />
                  {canGuess ? 'À vous de deviner' : 'Mot à trouver'}
                </span>
              )}
          {clueWords.length > 0 && (
            <>
              <span>pour</span>
              <ul className="flex flex-wrap gap-1.5" aria-label="Cartes de l'indice">
                {clueWords.map(word => (
                  <li key={word} className="rounded-md border border-[#536782] px-2 py-0.5 text-xs font-extrabold tracking-wide text-[#C5D2E6] uppercase">
                    {word}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {wrongGuesses.length > 0 && (
            <ul className="flex flex-wrap items-center gap-1.5 text-[13px]" aria-label="Mauvaises propositions">
              {wrongGuesses.map(wrongGuess => (
                <li
                  key={`${wrongGuess.playerId}-${wrongGuess.guess}-${wrongGuess.phase}`}
                  className={cn(
                    'rounded-md bg-[#36465E] px-2 py-0.5 text-[#AEC0E0] line-through',
                    hasMissed && wrongGuess === lastWrongGuess && 'guess-miss-chip',
                  )}
                  title={wrongGuess.playerName}
                >
                  {wrongGuess.guess}
                </li>
              ))}
            </ul>
          )}
          {phase === 'STEAL'
            ? (
                <span className={cn('rounded-full px-2.5 py-0.5 text-[13px] font-extrabold whitespace-nowrap', STEAL_BADGE_STYLES[stealingSide])}>
                  {`Vol de l'équipe ${SIDE_LABELS[stealingSide]} · un seul essai`}
                </span>
              )
            : (
                <span
                  key={missCount}
                  className={cn(
                    'rounded-full px-2.5 py-0.5 text-[13px] font-extrabold whitespace-nowrap tabular-nums',
                    hasMissed ? 'score-bump bg-red text-white' : 'bg-[#36465E] text-white',
                  )}
                >
                  {attemptsLabel}
                </span>
              )}
        </div>
      </div>

      <div className={cn('w-full', hasMissed && (missCount % 2 === 1 ? 'guess-miss' : 'guess-miss-alt'))}>
        {canGuess
          ? <PatternGuessForm pattern={clue.pattern} onSubmit={onSubmit} onPass={onPass} isPending={isPending} missCount={missCount} />
          : <HintPattern pattern={clue.pattern} className="text-[#1E2A3B]" />}
      </div>
      <p className="sr-only" aria-live="polite">
        {hasMissed && lastWrongGuess ? `Raté : ${lastWrongGuess.guess}` : ''}
      </p>
      {isCoop && phase === 'GUESS' && (
        <p className="sr-only">Mode coopératif : pas de vol après un échec.</p>
      )}
    </div>
  )
}

function SecretWordReveal({ secretWord }: { secretWord: string }) {
  const [isRevealed, setIsRevealed] = useState(false)
  const lastPointerTypeRef = useRef<string | null>(null)
  const Icon = isRevealed ? Eye : EyeOff

  return (
    <button
      type="button"
      className="inline-flex cursor-pointer items-center gap-1.5 font-extrabold tracking-[0.08em] text-white uppercase"
      // Touch screens have no hover: a tap toggles the word, and the focus it brings is ignored.
      onPointerDown={(event) => {
        lastPointerTypeRef.current = event.pointerType
      }}
      onClick={() => {
        if (lastPointerTypeRef.current === 'touch' || lastPointerTypeRef.current === 'pen')
          setIsRevealed(previous => !previous)
      }}
      onMouseEnter={() => setIsRevealed(true)}
      onMouseLeave={() => setIsRevealed(false)}
      onFocus={() => {
        if (lastPointerTypeRef.current !== 'touch' && lastPointerTypeRef.current !== 'pen')
          setIsRevealed(true)
      }}
      onBlur={() => {
        lastPointerTypeRef.current = null
        setIsRevealed(false)
      }}
      aria-label={isRevealed ? `Mot secret : ${secretWord}` : 'Survolez ou touchez pour révéler le mot secret'}
    >
      <Icon className="size-4 text-[#F0506F]" strokeWidth={2.4} aria-hidden />
      Votre mot
      <span className="min-w-[6ch] rounded-md bg-[#283850] px-2 py-0.5 tracking-[0.12em]">
        {isRevealed ? secretWord : '••••••'}
      </span>
    </button>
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
        <HintPattern pattern={pattern} typedLetters={typedLetters} isFocused={isFocused} className="text-[#1E2A3B]" />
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
      <div className="flex items-center gap-2">
        <Button type="submit" variant="red" disabled={isPending || !isComplete} className="h-10 px-5 text-[15px]">
          Proposer
        </Button>
        {onPass && (
          <button
            type="button"
            onClick={onPass}
            disabled={isPending}
            className="inline-flex min-h-10 cursor-pointer items-center px-2 text-sm font-semibold text-[#AEC0E0] underline underline-offset-4 hover:text-white disabled:opacity-50"
          >
            Passer
          </button>
        )}
      </div>
    </form>
  )
}
