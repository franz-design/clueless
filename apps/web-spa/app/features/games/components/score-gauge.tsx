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

/** The score pill riding on the level: outlined in the team's dark colour, no shadow. */
const PILL_STYLES: Record<Side, string> = {
  red: 'border-red-dark text-red-dark',
  blue: 'border-blue-dark text-blue-dark',
  coop: 'border-blue-dark text-blue-dark',
}

/** Half the pill's height, so it never pokes past either end of the track. */
const PILL_EDGE_INSET = '0.75rem'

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

  const levelPercent = `${progressRatio * 100}%`
  const fillTransition = { transitionDuration: `${GAUGE_FILL_DURATION_MS}ms` }

  return (
    <div className={cn('flex h-full min-h-36 w-11 shrink-0 flex-col items-center gap-1.5 self-stretch', className)}>
      <div className="flex flex-col items-center leading-none text-white">
        <span className="text-[8px] leading-none font-extrabold tracking-[0.1em] text-white/75">OBJECTIF</span>
        <span className="text-lg leading-none font-black tabular-nums">{safeWinningScore}</span>
      </div>
      <div className="relative flex min-h-0 w-full flex-1 justify-center">
        <div
          className={cn('relative w-4 overflow-hidden rounded-full border-2 border-white', TRACK_STYLES[side])}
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
            style={{ height: levelPercent, ...fillTransition }}
            data-score-gauge-fill={side}
          />
          {hasGained && (
            <span key={gainCount} className="score-gauge-flash pointer-events-none absolute inset-0 bg-white" aria-hidden />
          )}
        </div>
        <div
          className="absolute left-1/2 z-10 -translate-x-1/2 translate-y-1/2 transition-[bottom] ease-[cubic-bezier(0.3,1.4,0.5,1)]"
          style={{ bottom: `clamp(${PILL_EDGE_INSET}, ${levelPercent}, calc(100% - ${PILL_EDGE_INSET}))`, ...fillTransition }}
          aria-hidden
        >
          <span
            key={gainCount}
            className={cn(
              'inline-block min-w-[calc(1.28em+1.25rem)] whitespace-nowrap rounded-full border-2 bg-white px-2 py-1 text-center text-[15px] font-black leading-none tabular-nums',
              PILL_STYLES[side],
              hasGained && 'score-bump',
            )}
          >
            {score}
          </span>
          {gains.map(gain => (
            <span
              key={gain.id}
              className="score-gain pointer-events-none absolute -top-4 left-1/2 whitespace-nowrap text-xs font-black text-white [text-shadow:1px_1px_0_rgb(0_0_0/0.35)]"
              onAnimationEnd={() => dismissGain(gain.id)}
            >
              {`+${gain.points}`}
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}
