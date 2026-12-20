import type { FormEvent } from 'react'
import type { Difficulty } from '../types'
import { Button } from '@clueless/ui/components/primitives/button'
import { cn } from '@clueless/ui/lib/utils'
import { EyeOff } from 'lucide-react'
import { useState } from 'react'
import { SECRET_WORD_MAX_LENGTH } from '../types'
import { buildHintPattern, computeCluePoints, findSecretWordDraftError } from '../utils/secret-word'

const HIDDEN_LETTER = '_'
const HYPHEN = '-'

export interface SecretWordFormProps {
  words: string[]
  /** Labels of the cards the spymaster selected, in selection order. */
  selectedWords: string[]
  minCardsPerClue: number
  difficulty: Difficulty
  onSubmit: (secretWord: string) => void
  isPending?: boolean
}

export function SecretWordForm({
  words,
  selectedWords,
  minCardsPerClue,
  difficulty,
  onSubmit,
  isPending = false,
}: SecretWordFormProps) {
  const [secretWord, setSecretWord] = useState('')
  const selectedCount = selectedWords.length
  const draftError = findSecretWordDraftError({ words, selectedCount, minCardsPerClue, secretWord })
  const hasTypedWord = secretWord.trim().length > 0
  const isSelectionComplete = selectedCount >= minCardsPerClue
  // The missing-cards count lives in the turn indicator; only word errors show here.
  const wordError = hasTypedWord && isSelectionComplete ? draftError : null
  const isReady = hasTypedWord && !draftError

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    if (draftError)
      return
    onSubmit(secretWord.trim())
    setSecretWord('')
  }

  return (
    <form className="flex flex-col gap-2 rounded-2xl bg-[#1E2A3B] px-3 py-2.5 text-white sm:gap-2.5 sm:px-4 sm:py-3" onSubmit={handleSubmit}>
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-x-4 gap-y-1.5">
        <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#AEC0E0]">
          <label htmlFor="secret-word" className="inline-flex items-center gap-1.5 font-extrabold tracking-[0.08em] text-white uppercase">
            <EyeOff className="size-4 text-[#F0506F]" strokeWidth={2.4} aria-hidden />
            Mot secret
          </label>
          {selectedCount > 0
            ? (
                <>
                  <span>pour</span>
                  <ul className="flex flex-wrap gap-1.5" aria-label="Cartes sélectionnées">
                    {selectedWords.map(word => (
                      <li key={word} className="rounded-md border border-[#536782] px-2 py-0.5 text-xs font-extrabold tracking-wide text-[#C5D2E6] uppercase">
                        {word}
                      </li>
                    ))}
                  </ul>
                </>
              )
            : <span>Choisissez d’abord des cartes dans la grille</span>}
        </div>

        <div id="secret-word-feedback" aria-live="polite" className="flex items-center gap-3 empty:hidden">
          {isReady && (
            <>
              <span className="flex items-center gap-2.5 text-[13px] text-[#AEC0E0]">
                Les agents verront
                <SlotPattern pattern={buildHintPattern({ secretWord, difficulty })} />
              </span>
              <span className="rounded-full bg-[#36465E] px-2.5 py-0.5 text-[13px] font-extrabold whitespace-nowrap">
                {`+${computeCluePoints({ cardCount: selectedCount, secretWord })} pts si trouvé`}
              </span>
            </>
          )}
          {wordError && <p className="text-sm font-semibold text-[#F0506F]">{wordError}</p>}
        </div>
      </div>

      <div className="flex gap-2 sm:flex-wrap sm:gap-3">
        <input
          id="secret-word"
          value={secretWord}
          onChange={event => setSecretWord(event.target.value.trimStart())}
          placeholder="Un mot qui relie ces cartes"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={SECRET_WORD_MAX_LENGTH}
          disabled={isPending}
          aria-invalid={wordError ? true : undefined}
          aria-describedby="secret-word-feedback"
          className={cn(
            'h-11 min-w-0 flex-1 rounded-[10px] border-2 bg-[#283850] px-3 text-lg font-extrabold tracking-[0.12em] text-white uppercase caret-red outline-none transition-colors sm:min-w-[200px] sm:px-4 sm:text-xl sm:tracking-[0.18em]',
            'placeholder:text-base placeholder:font-medium placeholder:tracking-normal placeholder:normal-case placeholder:text-[#849CBB]',
            'focus:border-[#AEC0E0] disabled:opacity-60',
            wordError ? 'border-[#F0506F] focus:border-[#F0506F]' : 'border-[#536782]',
          )}
        />
        <Button type="submit" variant="red" disabled={isPending || Boolean(draftError)} className="h-11 shrink-0 px-4 text-[15px] sm:px-5">
          <span className="sm:hidden">Envoyer</span>
          <span className="max-sm:hidden">Envoyer l’indice</span>
        </Button>
      </div>
    </form>
  )
}

/** The hint pattern drawn as the logo's blanks: letters sit on short square-edged slots. */
function SlotPattern({ pattern }: { pattern: string }) {
  return (
    <span className="flex items-end gap-1" role="img" aria-label={`Motif : ${pattern}`}>
      {[...pattern].map((character, index) => {
        const key = `${index}-${character}`
        if (character === HYPHEN)
          return <span key={key} className="pb-1 text-[15px] leading-none font-extrabold">-</span>
        return (
          <span key={key} className="flex w-[15px] flex-col items-center gap-0.5">
            <span className="h-4 text-[15px] leading-none font-extrabold uppercase">
              {character === HIDDEN_LETTER ? '' : character}
            </span>
            <span className="block h-[5px] w-full border-[2.5px] border-t-0 border-[#AEC0E0]" />
          </span>
        )
      })}
    </span>
  )
}
