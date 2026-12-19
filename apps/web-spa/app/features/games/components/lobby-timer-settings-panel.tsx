import type { GameTimerSettings } from '../types'
import { Switch } from '@clueless/ui/components/primitives/switch'
import { NumberStepper, SettingRow } from './lobby-setting-controls'

interface LobbyTimerSettingsPanelProps {
  timerSettings: GameTimerSettings
  onTimerChange: (settings: GameTimerSettings) => void
}

const MIN_MINUTES = 1
const MAX_MINUTES = 60

export function readTimerMinutes(timerSettings: GameTimerSettings): number {
  return Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, Math.round(timerSettings.durationSeconds / 60)))
}

export function LobbyTimerSettingsPanel({
  timerSettings,
  onTimerChange,
}: LobbyTimerSettingsPanelProps) {
  const durationMinutes = readTimerMinutes(timerSettings)

  return (
    <SettingRow label={<label htmlFor="game-timer-enabled">Limite par tour</label>}>
      <div className="flex items-center gap-2">
        {timerSettings.isEnabled && (
          <NumberStepper
            label="Durée du tour en minutes"
            value={durationMinutes}
            min={MIN_MINUTES}
            max={MAX_MINUTES}
            suffix="min"
            onChange={minutes => onTimerChange({ ...timerSettings, durationSeconds: Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, minutes)) * 60 })}
          />
        )}
        <Switch
          id="game-timer-enabled"
          checked={timerSettings.isEnabled}
          onCheckedChange={checked => onTimerChange({ isEnabled: checked, durationSeconds: durationMinutes * 60 })}
        />
      </div>
    </SettingRow>
  )
}
