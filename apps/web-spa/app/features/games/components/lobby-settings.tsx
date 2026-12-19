import type { AppliedCustomWordPool, Difficulty, GameRules, GameTimerSettings, GameWordPackSlug } from '../types'
import { ChevronDownIcon } from '@clueless/ui/icons'
import { cn } from '@clueless/ui/lib/utils'
import { useId, useState } from 'react'
import { GAME_WORD_PACK_OPTIONS } from '../types'
import { LobbyPlayModeControl, LobbyRulesSettingsPanel } from './lobby-rules-settings-panel'
import { SettingSection } from './lobby-setting-controls'
import { LobbyTimerSettingsPanel, readTimerMinutes } from './lobby-timer-settings-panel'
import { LobbyWordPackPanel } from './lobby-word-pack-panel'

interface LobbySettingsProps {
  timerSettings: GameTimerSettings
  onTimerChange: (settings: GameTimerSettings) => void
  rules: GameRules
  onRulesChange: (rules: GameRules) => void
  wordPack: GameWordPackSlug
  customPool: AppliedCustomWordPool | null
  onWordPackChange: (wordPack: GameWordPackSlug) => void
  onApplyCustomPool: (pool: AppliedCustomWordPool) => void
}

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Facile',
  medium: 'Moyen',
  hard: 'Difficile',
}

interface ReadOptionsSummaryInput {
  rules: GameRules
  wordPack: GameWordPackSlug
  customPool: AppliedCustomWordPool | null
  timer: GameTimerSettings
}

/** One line telling the host what the folded options are set to */
function readOptionsSummary({ rules, wordPack, customPool, timer }: ReadOptionsSummaryInput): string {
  const wordsLabel = customPool
    ? 'Liste perso'
    : GAME_WORD_PACK_OPTIONS.find(option => option.slug === wordPack)?.label ?? 'Mots de base'
  return [
    DIFFICULTY_LABELS[rules.difficulty],
    `${rules.attemptsCount} essai${rules.attemptsCount > 1 ? 's' : ''}`,
    `${rules.minCardsPerClue} cartes min.`,
    wordsLabel,
    timer.isEnabled ? `${readTimerMinutes(timer)} min / tour` : null,
  ].filter((part): part is string => part !== null).join(' · ')
}

export function LobbySettings({
  timerSettings,
  onTimerChange,
  rules,
  onRulesChange,
  wordPack,
  customPool,
  onWordPackChange,
  onApplyCustomPool,
}: LobbySettingsProps) {
  const [isOptionsOpen, setIsOptionsOpen] = useState(false)
  // Kept here so the folded summary and the timer controls share one value.
  const [timer, setTimer] = useState(timerSettings)
  const optionsId = useId()

  const handleTimerChange = (settings: GameTimerSettings): void => {
    setTimer(settings)
    onTimerChange(settings)
  }

  return (
    <div className="flex flex-col gap-4">
      <LobbyPlayModeControl rules={rules} onRulesChange={onRulesChange} />

      <div className="flex flex-col rounded-md border border-primary-border">
        <button
          type="button"
          aria-expanded={isOptionsOpen}
          aria-controls={optionsId}
          onClick={() => setIsOptionsOpen(isOpen => !isOpen)}
          className="flex items-center justify-between gap-2 rounded-md px-3 py-2 text-left transition-colors hover:bg-primary"
        >
          <span className="flex min-w-0 flex-col">
            <span className="text-sm font-bold">Options</span>
            {!isOptionsOpen && (
              <span className="line-clamp-2 text-xs text-muted-foreground">
                {readOptionsSummary({ rules, wordPack, customPool, timer })}
              </span>
            )}
          </span>
          <ChevronDownIcon className={cn('size-4 shrink-0 text-muted-foreground transition-transform', isOptionsOpen && 'rotate-180')} />
        </button>

        {/* Hidden rather than unmounted, so the custom word list dialog keeps its draft. */}
        <div id={optionsId} hidden={!isOptionsOpen} className="flex flex-col gap-5 border-t border-primary-border px-3 pt-3 pb-4">
          <SettingSection title="Règles">
            <LobbyRulesSettingsPanel rules={rules} onRulesChange={onRulesChange} />
          </SettingSection>
          <SettingSection title="Mots">
            <LobbyWordPackPanel
              wordPack={wordPack}
              customPool={customPool}
              onWordPackChange={onWordPackChange}
              onApplyCustomPool={onApplyCustomPool}
            />
          </SettingSection>
          <SettingSection title="Timer">
            <LobbyTimerSettingsPanel timerSettings={timer} onTimerChange={handleTimerChange} />
          </SettingSection>
        </div>
      </div>
    </div>
  )
}
