import type { GameStatePlayer, Side } from '../types'
import { Card, CardContent, CardHeader, CardTitle } from '@clueless/ui/components/primitives/card'
import { cn } from '@clueless/ui/lib/utils'
import { ScoreGauge } from './score-gauge'

const SIDE_LABELS: Record<Side, string> = {
  red: 'rouge',
  blue: 'bleue',
  coop: 'coop',
}

const SIDE_STYLES: Record<Side, string> = {
  red: 'bg-red border-red-dark text-white shadow-[4px_4px_0px_0px_#A11734]',
  blue: 'bg-blue border-blue-dark text-white shadow-[4px_4px_0px_0px_#42689F]',
  coop: 'bg-blue border-blue-dark text-white shadow-[4px_4px_0px_0px_#42689F]',
}

const HEADER_STYLES: Record<Side, string> = {
  red: 'border-b-2 border-red-dark bg-red-dark/60',
  blue: 'border-b-2 border-blue-dark bg-blue-dark/60',
  coop: 'border-b-2 border-blue-dark bg-blue-dark/60',
}

const USER_NAME_STYLES: Record<Side, string> = {
  red: 'bg-white text-red shadow-[4px_4px_0px_0px_#A11734]',
  blue: 'bg-white text-blue shadow-[4px_4px_0px_0px_#42689F]',
  coop: 'bg-white text-blue shadow-[4px_4px_0px_0px_#42689F]',
}

export interface TeamPlayersCardProps {
  side: Side
  players: GameStatePlayer[]
  score: number
  winningScore: number
  className?: string
}

function getSpy(players: GameStatePlayer[]): GameStatePlayer | undefined {
  return players.find(p => p.isSpy)
}

function getOperatives(players: GameStatePlayer[]): GameStatePlayer[] {
  return players.filter(p => !p.isSpy)
}

export function TeamPlayersCard({
  side,
  players,
  score,
  winningScore,
  className,
}: TeamPlayersCardProps) {
  const spy = getSpy(players)
  const operatives = getOperatives(players)
  const title = side === 'coop' ? 'Équipe' : `Équipe ${SIDE_LABELS[side]}`
  const isGaugeOnStart = side === 'blue'
  const isAlignedEnd = side === 'blue'

  const gauge = (
    <ScoreGauge
      side={side}
      score={score}
      winningScore={winningScore}
      className="max-lg:min-h-24"
    />
  )

  return (
    <Card className={cn('flex h-full flex-col py-0 gap-0 overflow-hidden', SIDE_STYLES[side], className)}>
      <CardHeader className={cn('px-3 py-3 w-full border-b border-primary-border max-lg:hidden', HEADER_STYLES[side])}>
        <CardTitle className={cn('text-sm w-full text-center font-bold')}>
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-row items-stretch gap-2 p-2 lg:px-3 lg:pt-3 lg:pb-3">
        {isGaugeOnStart && gauge}
        <div className={cn('flex min-w-0 flex-1 flex-col gap-2', isAlignedEnd && 'items-end')}>
          {spy && (
            <div className={cn(isAlignedEnd && 'flex w-full flex-col items-end')}>
              <p className={cn('mb-0.5 text-[11px] font-bold uppercase tracking-wide text-destructive', isAlignedEnd && 'text-right')}>
                Espion
              </p>
              <div className={cn('flex gap-0.5 flex-wrap items-start', isAlignedEnd && 'justify-end')}>
                <p className={`max-lg:max-w-full truncate text-xs font-bold py-0.5 px-1.5 rounded-md lg:text-sm lg:py-1 lg:px-2 ${USER_NAME_STYLES[side]}`}>{spy.name}</p>
              </div>
            </div>
          )}
          <div className={cn(isAlignedEnd && 'flex w-full flex-col items-end')}>
            <p className={cn('mb-0.5 text-[11px] font-bold uppercase tracking-wide text-destructive', isAlignedEnd && 'text-right')}>
              Agents
            </p>
            <ul className={cn('flex gap-0.5 flex-wrap items-start', isAlignedEnd && 'justify-end')}>
              {operatives.length > 0
                ? operatives.map(p => (
                    <li key={p.id} className={`max-lg:max-w-full truncate text-xs font-bold py-0.5 px-1.5 rounded-md lg:text-sm lg:py-1 lg:px-2 ${USER_NAME_STYLES[side]}`}>
                      {p.name}
                    </li>
                  ))
                : (
                    <li className="text-xs text-muted-foreground italic lg:text-sm">
                      Aucun
                    </li>
                  )}
            </ul>
          </div>
        </div>
        {!isGaugeOnStart && gauge}
      </CardContent>
    </Card>
  )
}
