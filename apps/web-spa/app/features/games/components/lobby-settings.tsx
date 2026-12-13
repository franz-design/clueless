import type { AppliedCustomWordPool, GameRules, GameTimerSettings, GameWordPackSlug } from '../types'
import { LobbyRulesSettingsPanel } from './lobby-rules-settings-panel'
import { LobbyTimerSettingsPanel } from './lobby-timer-settings-panel'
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
  return (
    <div className="flex flex-col gap-4">
      <LobbyWordPackPanel
        wordPack={wordPack}
        customPool={customPool}
        onWordPackChange={onWordPackChange}
        onApplyCustomPool={onApplyCustomPool}
      />
      <LobbyRulesSettingsPanel rules={rules} onRulesChange={onRulesChange} />
      <LobbyTimerSettingsPanel
        timerSettings={timerSettings}
        onTimerChange={(settings) => {
          onTimerChange(settings)
        }}
      />
    </div>
  )
}
