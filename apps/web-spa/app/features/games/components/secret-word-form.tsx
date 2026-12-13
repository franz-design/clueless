import type { FormEvent } from 'react'
import type { Difficulty } from '../types'
import { Button } from '@clueless/ui/components/primitives/button'
import { Input } from '@clueless/ui/components/primitives/input'
import { Label } from '@clueless/ui/components/primitives/label'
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

  return (
    <form className="flex flex-col gap-3 rounded-lg border border-primary-border bg-white p-4 shadow-sm" onSubmit={handleSubmit}>
      <p className="text-sm">
        <span className="font-bold tabular-nums">{selectedCount}</span>
        {` carte${selectedCount > 1 ? 's' : ''} sélectionnée${selectedCount > 1 ? 's' : ''} (minimum ${minCardsPerClue})`}
      </p>
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex min-w-[180px] flex-grow flex-col gap-1.5">
          <Label htmlFor="secret-word">Mot secret</Label>
          <Input
            id="secret-word"
            value={secretWord}
            onChange={event => setSecretWord(event.target.value.trimStart())}
            placeholder="Ex : océan"
            autoComplete="off"
            maxLength={SECRET_WORD_MAX_LENGTH}
            disabled={isPending}
          />
        </div>
        <Button type="submit" disabled={isPending || Boolean(draftError)} className="shrink-0">
          Valider l&apos;indice
        </Button>
      </div>
      {hasTypedWord && !draftError && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>Les agents verront :</span>
          <HintPattern pattern={buildHintPattern({ secretWord, difficulty })} size="sm" />
        </div>
      )}
      {(hasTypedWord || selectedCount > 0) && draftError && (
        <p className="text-sm text-destructive">{draftError}</p>
      )}
    </form>
  )
}
