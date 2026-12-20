import type { GameTimerSettings, RoundState, Side } from '../types'
import { cn } from '@clueless/ui/lib/utils'
import { useEffect, useMemo, useState } from 'react'

export interface ClueSelectionProgress {
  selectedCount: number
  minCardsPerClue: number
}

export interface TurnIndicatorProps {
  round: RoundState
  timerSettings: GameTimerSettings | null | undefined
  isUserTurn: boolean
  /** Spy's card selection, shown while they build their clue */
  clueSelection?: ClueSelectionProgress
  className?: string
}

const SIDE_LABELS: Record<Side, string> = {
  red: 'rouge',
  blue: 'bleue',
  coop: 'coop',
}

const SIDE_BG_CLASSES: Record<Side, string> = {
  red: 'bg-red',
  blue: 'bg-blue',
  coop: 'bg-blue',
}

const CLUE_BG_COLORS: Record<Side, string> = {
  red: 'bg-red-dark',
  blue: 'bg-blue-dark',
  coop: 'bg-blue-dark',
}

function getPhaseMessage(round: RoundState): string {
  if (round.rules.playMode === 'coop') {
    if (round.phase === 'CLUE')
      return 'L\'espion choisit ses cartes...'
    return 'L\'agent cherche le mot'
  }
  const sideLabel = SIDE_LABELS[round.currentTurn]
  if (round.phase === 'CLUE')
    return `L'espion de l'équipe ${sideLabel} choisit ses cartes...`
  if (round.phase === 'GUESS')
    return `Les agents de l'équipe ${sideLabel} cherchent le mot`
  const stealingSide: Side = round.currentTurn === 'red' ? 'blue' : 'red'
  return `L'équipe ${SIDE_LABELS[stealingSide]} tente un vol`
}

function getClueSelectionMessage({ selectedCount, minCardsPerClue }: ClueSelectionProgress): string {
  if (selectedCount < minCardsPerClue)
    return `Sélectionnez au moins ${minCardsPerClue} carte${minCardsPerClue > 1 ? 's' : ''}`
  return `${selectedCount} cartes sélectionnées`
}

export function TurnIndicator({
  round,
  timerSettings,
  isUserTurn,
  clueSelection,
  className,
}: TurnIndicatorProps) {
  const { currentTurn, turnStartedAt } = round
  const displayedSide: Side = round.phase === 'STEAL'
    ? (currentTurn === 'red' ? 'blue' : 'red')
    : currentTurn

  const [renderPulse, setRenderPulse] = useState(0)
  const isTimerVisible
    = Boolean(timerSettings?.isEnabled && turnStartedAt && timerSettings.durationSeconds > 0)

  useEffect(() => {
    if (!isTimerVisible || !turnStartedAt || !timerSettings)
      return
    const id = window.setInterval(() => {
      setRenderPulse(c => c + 1)
    }, 200)
    return () => window.clearInterval(id)
  }, [isTimerVisible, turnStartedAt, timerSettings])

  const timerProgress = useMemo(() => {
    void renderPulse
    if (!isTimerVisible || !turnStartedAt || !timerSettings)
      return 0
    const durationMs = timerSettings.durationSeconds * 1000
    const startMs = new Date(turnStartedAt).getTime()
    const elapsed = Date.now() - startMs
    return Math.min(1, Math.max(0, elapsed / durationMs))
  }, [isTimerVisible, turnStartedAt, timerSettings, renderPulse])

  return (
    <div
      className={cn(
        'relative flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg px-3 py-2 text-white overflow-hidden lg:gap-3 lg:px-4 lg:py-3',
        SIDE_BG_CLASSES[displayedSide],
        className,
      )}
    >
      {isTimerVisible && (
        <div
          className={cn(
            'pointer-events-none absolute inset-y-0 left-0 z-0 h-full transition-[width] duration-200 ease-linear',
            CLUE_BG_COLORS[displayedSide],
          )}
          style={{ width: `${timerProgress * 100}%` }}
          aria-hidden
        />
      )}

      <span className="relative z-10 text-sm max-lg:empty:hidden">
        {isUserTurn && <span className="font-bold">C&apos;est à vous !</span>}
        {isUserTurn && clueSelection && (
          <span className="ml-2 rounded-full bg-white/20 px-2 py-0.5 text-xs font-bold tabular-nums">
            {getClueSelectionMessage(clueSelection)}
          </span>
        )}
      </span>
      <span className="relative z-10 text-sm">
        {getPhaseMessage(round)}
      </span>
    </div>
  )
}
