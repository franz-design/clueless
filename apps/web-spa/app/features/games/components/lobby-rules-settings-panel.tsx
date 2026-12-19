import type { Difficulty, GameRules, PlayMode } from '../types'
import { Switch } from '@clueless/ui/components/primitives/switch'
import {
  MAX_ATTEMPTS_COUNT,
  MAX_CARDS_PER_CLUE,
  MIN_ATTEMPTS_COUNT,
  MIN_CARDS_PER_CLUE,
} from '../types'
import { NumberStepper, SegmentedControl, SettingRow } from './lobby-setting-controls'

interface LobbyRulesSettingsPanelProps {
  rules: GameRules
  onRulesChange: (rules: GameRules) => void
  isDisabled?: boolean
}

const PLAY_MODE_OPTIONS = [
  { value: 'teams', label: 'Équipes' },
  { value: 'coop', label: 'Coop à deux' },
] as const satisfies readonly { value: PlayMode, label: string }[]

const DIFFICULTY_OPTIONS = [
  { value: 'easy', label: 'Facile' },
  { value: 'medium', label: 'Moyen' },
  { value: 'hard', label: 'Difficile' },
] as const satisfies readonly { value: Difficulty, label: string }[]

/** What the agents see of a 7-letter word, per difficulty */
const DIFFICULTY_EXAMPLES: Record<Difficulty, string> = {
  easy: 'S _ _ _ _ _ T',
  medium: 'S _ _ _ _ _ _',
  hard: '_ _ _ _ _ _ _',
}

const PLAY_MODE_HINTS: Record<PlayMode, string> = {
  teams: 'Deux équipes, chacune avec son espion. Vol possible après un échec.',
  coop: 'Deux joueurs, un score commun. L’espion change à chaque tour.',
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

/** The one setting always in view: it decides the shape of the lobby. */
export function LobbyPlayModeControl({
  rules,
  onRulesChange,
  isDisabled = false,
}: LobbyRulesSettingsPanelProps) {
  const playMode = rules.playMode ?? 'teams'

  const handlePlayModeChange = (nextPlayMode: PlayMode): void => {
    onRulesChange({
      ...rules,
      playMode: nextPlayMode,
      spyRotation: nextPlayMode === 'coop' ? true : rules.spyRotation,
    })
  }

  return (
    <div className="flex flex-col gap-1">
      <SegmentedControl label="Mode de jeu" options={PLAY_MODE_OPTIONS} value={playMode} onChange={handlePlayModeChange} disabled={isDisabled} />
      <p className="text-xs text-muted-foreground">{PLAY_MODE_HINTS[playMode]}</p>
    </div>
  )
}

export function LobbyRulesSettingsPanel({
  rules,
  onRulesChange,
  isDisabled = false,
}: LobbyRulesSettingsPanelProps) {
  const playMode = rules.playMode ?? 'teams'

  return (
    <div className="flex flex-col gap-3">

      <div className="flex flex-col gap-1">
        <span className="text-sm font-medium">Difficulté</span>
        <SegmentedControl
          label="Difficulté"
          options={DIFFICULTY_OPTIONS}
          value={rules.difficulty}
          onChange={difficulty => onRulesChange({ ...rules, difficulty })}
          disabled={isDisabled}
        />
        <p className="text-xs text-muted-foreground">
          Les agents voient
          <span className="ml-2 font-mono font-bold tracking-wider text-primary-foreground">{DIFFICULTY_EXAMPLES[rules.difficulty]}</span>
        </p>
      </div>

      <SettingRow label="Essais par indice">
        <NumberStepper
          label="Essais par indice"
          value={rules.attemptsCount}
          min={MIN_ATTEMPTS_COUNT}
          max={MAX_ATTEMPTS_COUNT}
          onChange={value => onRulesChange({ ...rules, attemptsCount: clamp(value, MIN_ATTEMPTS_COUNT, MAX_ATTEMPTS_COUNT) })}
          disabled={isDisabled}
        />
      </SettingRow>

      <SettingRow label="Cartes minimum">
        <NumberStepper
          label="Cartes minimum par indice"
          value={rules.minCardsPerClue}
          min={MIN_CARDS_PER_CLUE}
          max={MAX_CARDS_PER_CLUE}
          onChange={value => onRulesChange({ ...rules, minCardsPerClue: clamp(value, MIN_CARDS_PER_CLUE, MAX_CARDS_PER_CLUE) })}
          disabled={isDisabled}
        />
      </SettingRow>

      {playMode !== 'coop' && (
        <SettingRow label={<label htmlFor="rules-spy-rotation">Rotation de l&apos;espion</label>}>
          <Switch
            id="rules-spy-rotation"
            checked={rules.spyRotation}
            onCheckedChange={checked => onRulesChange({ ...rules, spyRotation: checked })}
            disabled={isDisabled}
          />
        </SettingRow>
      )}
    </div>
  )
}
