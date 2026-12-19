import type { Side } from '../types'
import { cn } from '@clueless/ui/lib/utils'
import { useState } from 'react'
import { WINNING_SCORE } from '../types'

export const GAUGE_FILL_DURATION_MS = 500

export interface ScoreGaugeProps {
  side: Side
  score: number
  winningScore: number
  className?: string
}

interface ScoreGain {
  id: number
  points: number
}

interface GainState {
  lastScore: number
  gainCount: number
  gains: ScoreGain[]
}

const TRACK_STYLES: Record<Side, string> = {
  red: 'bg-red-dark/70 shadow-[2px_2px_0_0_#A11734]',
  blue: 'bg-blue-dark/70 shadow-[2px_2px_0_0_#42689F]',
  coop: 'bg-blue-dark/70 shadow-[2px_2px_0_0_#42689F]',
}

const BADGE_STYLES: Record<Side, string> = {
  red: 'text-red shadow-[2px_2px_0_0_#A11734]',
  blue: 'text-blue-dark shadow-[2px_2px_0_0_#42689F]',
  coop: 'text-blue-dark shadow-[2px_2px_0_0_#42689F]',
}

/** Quarter marks, so progress towards the target reads at a glance. */
const TICK_RATIOS = [0.25, 0.5, 0.75]

/**
 * Remembers each rise of the score, so the gauge can bounce and show `+N`.
 */
function useScoreGains(score: number): { gainCount: number, gains: ScoreGain[], dismissGain: (id: number) => void } {
  const [state, setState] = useState<GainState>({ lastScore: score, gainCount: 0, gains: [] })

  if (score !== state.lastScore) {
    const points = score - state.lastScore
    const gainCount = points > 0 ? state.gainCount + 1 : state.gainCount
    setState({
      lastScore: score,
      gainCount,
      gains: points > 0 ? [...state.gains, { id: gainCount, points }] : state.gains,
    })
  }

  const dismissGain = (id: number): void => {
    setState(previous => ({ ...previous, gains: previous.gains.filter(gain => gain.id !== id) }))
  }

  return { gainCount: state.gainCount, gains: state.gains, dismissGain }
}

export function ScoreGauge({
  side,
  score,
  winningScore,
  className,
}: ScoreGaugeProps) {
  const safeWinningScore = winningScore || WINNING_SCORE
  const progressRatio = safeWinningScore > 0 ? Math.min(1, score / safeWinningScore) : 0
  const { gainCount, gains, dismissGain } = useScoreGains(score)
  const hasGained = gainCount > 0

  return (
    <div className={cn('flex h-full min-h-36 w-11 shrink-0 flex-col items-center gap-2 self-stretch', className)}>
      <div className={cn('relative flex flex-col items-center rounded-md bg-white px-1.5 py-0.5 leading-none', BADGE_STYLES[side])}>
        <span
          key={gainCount}
          className={cn('inline-block text-base font-black tabular-nums', hasGained && 'score-bump')}
        >
          {score}
        </span>
        <span className="text-[9px] font-bold tabular-nums text-muted-foreground">{`/ ${safeWinningScore}`}</span>
        {gains.map(gain => (
          <span
            key={gain.id}
            className="score-gain pointer-events-none absolute -top-4 left-1/2 whitespace-nowrap text-xs font-black text-white [text-shadow:1px_1px_0_rgb(0_0_0/0.35)]"
            onAnimationEnd={() => dismissGain(gain.id)}
            aria-hidden
          >
            {`+${gain.points}`}
          </span>
        ))}
      </div>
      <div
        className={cn('relative w-4 min-h-0 flex-1 overflow-hidden rounded-full border-2 border-white', TRACK_STYLES[side])}
        role="progressbar"
        aria-valuenow={score}
        aria-valuemin={0}
        aria-valuemax={safeWinningScore}
        aria-label={`Score : ${score} sur ${safeWinningScore}`}
        data-score-gauge={side}
      >
        {TICK_RATIOS.map(ratio => (
          <span
            key={ratio}
            className="absolute inset-x-0 h-px bg-white/30"
            style={{ bottom: `${ratio * 100}%` }}
            aria-hidden
          />
        ))}
        <div
          className="score-gauge-fill absolute inset-x-0 bottom-0 rounded-full bg-white transition-[height] ease-[cubic-bezier(0.3,1.4,0.5,1)]"
          style={{ height: `${progressRatio * 100}%`, transitionDuration: `${GAUGE_FILL_DURATION_MS}ms` }}
          data-score-gauge-fill={side}
        />
        {hasGained && (
          <span key={gainCount} className="score-gauge-flash pointer-events-none absolute inset-0 bg-white" aria-hidden />
        )}
      </div>
    </div>
  )
}
