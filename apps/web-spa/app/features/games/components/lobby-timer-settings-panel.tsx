import type { GameTimerSettings } from '../types'
import { Switch } from '@clueless/ui/components/primitives/switch'
import { useState } from 'react'
import { NumberStepper, SettingRow } from './lobby-setting-controls'

interface LobbyTimerSettingsPanelProps {
  timerSettings: GameTimerSettings
  onTimerChange: (settings: GameTimerSettings) => void
}

const MIN_MINUTES = 1
const MAX_MINUTES = 60

function clampMinutes(minutes: number): number {
  return Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, minutes))
}

export function LobbyTimerSettingsPanel({
  timerSettings,
  onTimerChange,
}: LobbyTimerSettingsPanelProps) {
  const [timerEnabled, setTimerEnabled] = useState(timerSettings.isEnabled)
  const [durationMinutes, setDurationMinutes] = useState(() => clampMinutes(Math.round(timerSettings.durationSeconds / 60)))

  const emitSettings = (isEnabled: boolean, minutes: number): void => {
    onTimerChange({ isEnabled, durationSeconds: clampMinutes(minutes) * 60 })
  }

  return (
    <SettingRow label={<label htmlFor="game-timer-enabled">Limite par tour</label>}>
      <div className="flex items-center gap-2">
        {timerEnabled && (
          <NumberStepper
            label="Durée du tour en minutes"
            value={durationMinutes}
            min={MIN_MINUTES}
            max={MAX_MINUTES}
            suffix="min"
            onChange={(value) => {
              const minutes = clampMinutes(value)
              setDurationMinutes(minutes)
              emitSettings(timerEnabled, minutes)
            }}
          />
        )}
        <Switch
          id="game-timer-enabled"
          checked={timerEnabled}
          onCheckedChange={(checked) => {
            setTimerEnabled(checked)
            emitSettings(checked, durationMinutes)
          }}
        />
      </div>
    </SettingRow>
  )
}
