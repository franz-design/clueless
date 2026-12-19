import type { Difficulty, GameRules, PlayMode } from '../types'
import { Input } from '@clueless/ui/components/primitives/input'
import { Label } from '@clueless/ui/components/primitives/label'
import { Switch } from '@clueless/ui/components/primitives/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '@clueless/ui/components/primitives/tooltip'
import { cn } from '@clueless/ui/lib/utils'
import {
  MAX_ATTEMPTS_COUNT,
  MAX_CARDS_PER_CLUE,
  MIN_ATTEMPTS_COUNT,
  MIN_CARDS_PER_CLUE,
} from '../types'

interface LobbyRulesSettingsPanelProps {
  rules: GameRules
  onRulesChange: (rules: GameRules) => void
  isDisabled?: boolean
}

const DIFFICULTY_OPTIONS: { value: Difficulty, label: string, description: string, example: string }[] = [
  { value: 'easy', label: 'Facile', description: 'Les agents voient la première et la dernière lettre du mot.', example: 'S _ _ _ _ _ T' },
  { value: 'medium', label: 'Moyen', description: 'Les agents voient seulement la première lettre du mot.', example: 'S _ _ _ _ _ _' },
  { value: 'hard', label: 'Difficile', description: 'Les agents ne voient que le nombre de lettres.', example: '_ _ _ _ _ _ _' },
]

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

export function LobbyRulesSettingsPanel({
  rules,
  onRulesChange,
  isDisabled = false,
}: LobbyRulesSettingsPanelProps) {
  const handleNumberChange = (key: 'attemptsCount' | 'minCardsPerClue', rawValue: string, min: number, max: number): void => {
    const parsed = Number.parseInt(rawValue, 10)
    if (Number.isNaN(parsed))
      return
    onRulesChange({ ...rules, [key]: clamp(parsed, min, max) })
  }

  const handlePlayModeChange = (playMode: PlayMode): void => {
    onRulesChange({
      ...rules,
      playMode,
      spyRotation: playMode === 'coop' ? true : rules.spyRotation,
    })
  }

  return (
    <div className="flex flex-col gap-3 rounded-md border border-primary-border px-3 py-3">
      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Mode de jeu</span>
        <div className="flex gap-2" role="radiogroup" aria-label="Mode de jeu">
          {([
            { value: 'teams', label: 'Équipes' },
            { value: 'coop', label: 'Coop' },
          ] as const).map(option => (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={(rules.playMode ?? 'teams') === option.value}
              disabled={isDisabled}
              onClick={() => handlePlayModeChange(option.value)}
              className={cn(
                'flex-1 rounded-md border border-primary-border px-2 py-1 text-sm transition-colors',
                (rules.playMode ?? 'teams') === option.value ? 'bg-blue-dark text-white' : 'bg-white hover:bg-muted',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="rules-attempts-count" className="text-sm font-medium">Essais par indice</Label>
        <Input
          id="rules-attempts-count"
          type="number"
          min={MIN_ATTEMPTS_COUNT}
          max={MAX_ATTEMPTS_COUNT}
          className="w-16"
          value={rules.attemptsCount}
          onChange={event => handleNumberChange('attemptsCount', event.target.value, MIN_ATTEMPTS_COUNT, MAX_ATTEMPTS_COUNT)}
          disabled={isDisabled}
        />
      </div>

      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="rules-min-cards" className="text-sm font-medium">Cartes minimum par indice</Label>
        <Input
          id="rules-min-cards"
          type="number"
          min={MIN_CARDS_PER_CLUE}
          max={MAX_CARDS_PER_CLUE}
          className="w-16"
          value={rules.minCardsPerClue}
          onChange={event => handleNumberChange('minCardsPerClue', event.target.value, MIN_CARDS_PER_CLUE, MAX_CARDS_PER_CLUE)}
          disabled={isDisabled}
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm font-medium">Difficulté</span>
        <div className="flex gap-2" role="radiogroup" aria-label="Difficulté">
          {DIFFICULTY_OPTIONS.map(option => (
            <Tooltip key={option.value}>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  role="radio"
                  aria-checked={rules.difficulty === option.value}
                  aria-description={option.description}
                  disabled={isDisabled}
                  onClick={() => onRulesChange({ ...rules, difficulty: option.value })}
                  className={cn(
                    'flex-1 rounded-md border border-primary-border px-2 py-1 text-sm transition-colors',
                    rules.difficulty === option.value ? 'bg-blue-dark text-white' : 'bg-white hover:bg-muted',
                  )}
                >
                  {option.label}
                </button>
              </TooltipTrigger>
              <TooltipContent className="flex max-w-56 flex-col items-center gap-1 text-center">
                <span>{option.description}</span>
                <span className="font-mono font-bold tracking-wider">{option.example}</span>
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      </div>

      {(rules.playMode ?? 'teams') !== 'coop' && (
        <div className="flex items-center justify-between gap-4">
          <Label htmlFor="rules-spy-rotation" className="text-sm font-medium">Rotation de l&apos;espion</Label>
          <Switch
            id="rules-spy-rotation"
            checked={rules.spyRotation}
            onCheckedChange={checked => onRulesChange({ ...rules, spyRotation: checked })}
            disabled={isDisabled}
          />
        </div>
      )}
    </div>
  )
}
