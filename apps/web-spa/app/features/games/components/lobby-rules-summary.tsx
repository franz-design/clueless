import type { Difficulty, GameRules, GameTimerSettings } from '../types'
import { cn } from '@clueless/ui/lib/utils'

interface LobbyRulesSummaryProps {
  rules: GameRules
  timerSettings?: GameTimerSettings | null
  className?: string
}

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Facile',
  medium: 'Moyen',
  hard: 'Difficile',
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count > 1 ? 's' : ''}`
}

/**
 * The host's settings in one line of chips, for guests who cannot change them.
 */
export function LobbyRulesSummary({ rules, timerSettings, className }: LobbyRulesSummaryProps) {
  const isCoop = rules.playMode === 'coop'
  const chips = [
    isCoop ? 'Coop à deux' : 'Équipes',
    DIFFICULTY_LABELS[rules.difficulty],
    `${plural(rules.attemptsCount, 'essai')} par indice`,
    `${plural(rules.minCardsPerClue, 'carte')} min.`,
    !isCoop && rules.spyRotation ? 'Rotation de l’espion' : null,
    timerSettings?.isEnabled ? `${Math.round(timerSettings.durationSeconds / 60)} min par tour` : null,
  ].filter((chip): chip is string => chip !== null)

  return (
    <ul className={cn('flex flex-wrap gap-1.5', className)} aria-label="Réglages de la partie">
      {chips.map(chip => (
        <li key={chip} className="rounded-full border border-primary-border bg-white px-2.5 py-0.5 text-xs font-medium">
          {chip}
        </li>
      ))}
    </ul>
  )
}
