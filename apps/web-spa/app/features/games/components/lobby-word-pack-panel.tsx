import type { AppliedCustomWordPool, GameWordPackSlug, SelectableGameWordPackSlug } from '../types'
import { Button } from '@clueless/ui/components/primitives/button'
import { ChevronDownIcon, ListPlusIcon } from '@clueless/ui/icons'
import { cn } from '@clueless/ui/lib/utils'
import { useState } from 'react'
import { GAME_WORD_PACK_OPTIONS } from '../types'
import {
  readStoredCustomWords,
  writeStoredCustomWords,
} from '../utils/custom-word-list-storage'
import { formatCustomPoolSummary } from '../utils/custom-word-pool-summary'
import { LobbyCustomWordPoolDialog } from './lobby-custom-word-pool-dialog'

interface LobbyWordPackPanelProps {
  wordPack: GameWordPackSlug
  customPool: AppliedCustomWordPool | null
  onWordPackChange: (wordPack: GameWordPackSlug) => void
  onApplyCustomPool: (pool: AppliedCustomWordPool) => void
}

export function LobbyWordPackPanel({
  wordPack,
  customPool,
  onWordPackChange,
  onApplyCustomPool,
}: LobbyWordPackPanelProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [selectedSlugs, setSelectedSlugs] = useState<SelectableGameWordPackSlug[]>([])
  const [customWords, setCustomWords] = useState<string[]>([])

  const handleOpenDialog = (): void => {
    setCustomWords(readStoredCustomWords())
    setIsDialogOpen(true)
  }

  const handleWordsChange = (nextWords: string[]): void => {
    setCustomWords(nextWords)
    writeStoredCustomWords(nextWords)
  }

  const isCustom = customPool !== null

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <select
            id="lobby-word-pack"
            aria-label="Thématique des mots"
            className={cn(
              'h-8 w-full appearance-none rounded-md border border-primary-border bg-primary pl-2.5 pr-8 text-sm font-medium',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              isCustom && 'text-muted-foreground',
            )}
            value={isCustom ? '' : wordPack}
            onChange={(e) => {
              onWordPackChange(e.target.value as GameWordPackSlug)
            }}
          >
            {isCustom && <option value="" disabled>Liste personnalisée</option>}
            {GAME_WORD_PACK_OPTIONS.map(option => (
              <option key={option.slug} value={option.slug}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDownIcon
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn('h-8 shrink-0 py-0', isCustom && 'border-blue-dark text-blue-dark')}
          onClick={handleOpenDialog}
        >
          <ListPlusIcon />
          {isCustom ? 'Modifier' : 'Perso'}
        </Button>
      </div>
      {isCustom && (
        <p className="text-xs text-muted-foreground">
          {formatCustomPoolSummary(customPool)}
        </p>
      )}
      <LobbyCustomWordPoolDialog
        open={isDialogOpen}
        words={customWords}
        selectedSlugs={selectedSlugs}
        onWordsChange={handleWordsChange}
        onSelectedSlugsChange={setSelectedSlugs}
        onOpenChange={setIsDialogOpen}
        onApply={onApplyCustomPool}
      />
    </div>
  )
}
