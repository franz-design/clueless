import type { FormEvent } from 'react'
import type { Difficulty } from '../types'
import { Button } from '@clueless/ui/components/primitives/button'
import { Input } from '@clueless/ui/components/primitives/input'
import { useState } from 'react'
import { SECRET_WORD_MAX_LENGTH } from '../types'
import { buildHintPattern, findSecretWordDraftError } from '../utils/secret-word'
import { HintPattern } from './hint-pattern'

export interface SecretWordFormProps {
  words: string[]
  selectedCount: number
  minCardsPerClue: number
  difficulty: Difficulty
  onSubmit: (secretWord: string) => void
  isPending?: boolean
}

export function SecretWordForm({
  words,
  selectedCount,
  minCardsPerClue,
  difficulty,
  onSubmit,
  isPending = false,
}: SecretWordFormProps) {
  const [secretWord, setSecretWord] = useState('')
  const draftError = findSecretWordDraftError({ words, selectedCount, minCardsPerClue, secretWord })
  const hasTypedWord = secretWord.trim().length > 0

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault()
    if (draftError)
      return
    onSubmit(secretWord.trim())
    setSecretWord('')
  }

  const isSelectionComplete = selectedCount >= minCardsPerClue

  return (
    <form className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 rounded-lg border border-primary-border bg-white px-3 py-2.5 shadow-sm" onSubmit={handleSubmit}>
      <Input
        id="secret-word"
        aria-label="Mot secret"
        value={secretWord}
        onChange={event => setSecretWord(event.target.value.trimStart())}
        placeholder="Mot secret (ex : océan)"
        autoComplete="off"
        maxLength={SECRET_WORD_MAX_LENGTH}
        disabled={isPending}
        className="h-9 min-w-[180px] flex-1"
      />
      <Button type="submit" size="sm" disabled={isPending || Boolean(draftError)} className="shrink-0">
        Valider l&apos;indice
      </Button>
      {hasTypedWord && !draftError && (
        <div className="flex basis-full items-center justify-center gap-2 text-xs text-muted-foreground">
          <span>Les agents verront :</span>
          <HintPattern pattern={buildHintPattern({ secretWord, difficulty })} size="sm" />
        </div>
      )}
      {/* The missing-cards count lives in the turn indicator; only word errors show here. */}
      {hasTypedWord && isSelectionComplete && draftError && (
        <p className="basis-full text-center text-xs text-destructive">{draftError}</p>
      )}
    </form>
  )
}
