import type { Side } from '../types'
import { cn } from '@clueless/ui/lib/utils'
import { WINNING_SCORE } from '../types'

export const GAUGE_FILL_DURATION_MS = 700

export interface ScoreGaugeProps {
  side: Side
  score: number
  winningScore: number
  className?: string
}

const FILL_STYLES: Record<Side, string> = {
  red: 'bg-gradient-to-t from-red-dark via-red to-red-light',
  blue: 'bg-gradient-to-t from-blue-dark via-blue to-blue-light',
  coop: 'bg-gradient-to-t from-blue-dark via-blue to-blue-light',
}

export function ScoreGauge({
  side,
  score,
  winningScore,
  className,
}: ScoreGaugeProps) {
  const safeWinningScore = winningScore || WINNING_SCORE
  const progressRatio = safeWinningScore > 0 ? Math.min(1, score / safeWinningScore) : 0

  return (
    <div className={cn('flex h-full min-h-36 w-10 shrink-0 flex-col items-center gap-1.5 self-stretch', className)}>
      <p className="whitespace-nowrap text-center text-[10px] font-bold tabular-nums text-white">
        {`${score} / ${safeWinningScore}`}
      </p>
      <div
        className="flex min-h-0 flex-1 items-stretch justify-center rounded-full bg-white p-[2px]"
        role="progressbar"
        aria-valuenow={score}
        aria-valuemin={0}
        aria-valuemax={safeWinningScore}
        aria-label={`Score : ${score} sur ${safeWinningScore}`}
        data-score-gauge={side}
      >
        <div className="relative w-1.5 overflow-hidden rounded-full bg-primary">
          <div
            className={cn(
              'absolute inset-x-0 bottom-0 rounded-full transition-[height] ease-in-out',
              FILL_STYLES[side],
            )}
            style={{ height: `${progressRatio * 100}%`, transitionDuration: `${GAUGE_FILL_DURATION_MS}ms` }}
          />
        </div>
      </div>
    </div>
  )
}
