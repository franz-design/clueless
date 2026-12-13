import type { GameState, RoundState, Side } from '../types'
import { Button } from '@clueless/ui/components/primitives/button'
import { Card, CardContent, CardHeader, CardTitle } from '@clueless/ui/components/primitives/card'
import { cn } from '@clueless/ui/lib/utils'

const SIDE_LABELS: Record<Side, string> = {
  red: 'rouge',
  blue: 'bleue',
}

const WINNING_PANEL_STYLES: Record<Side, string> = {
  red: 'bg-red border-red-dark text-white shadow-[4px_4px_0px_0px_#A11734]',
  blue: 'bg-blue border-blue-dark text-white shadow-[4px_4px_0px_0px_#42689F]',
}

export interface GameFinishedPanelProps {
  gameState: GameState
  round: RoundState
  canRestart: boolean
  onRestart?: () => void
  isRestartPending?: boolean
}

function getTitle(gameState: GameState): string {
  if (gameState.winningSide)
    return `Victoire de l'équipe ${SIDE_LABELS[gameState.winningSide]} !`
  return gameState.isDraw ? 'Égalité !' : 'Partie terminée'
}

export function GameFinishedPanel({
  gameState,
  round,
  canRestart,
  onRestart,
  isRestartPending = false,
}: GameFinishedPanelProps) {
  const revealedClues = round.resolvedClues.filter(clue => clue.outcome !== 'failed')

  return (
    <Card className={gameState.winningSide ? WINNING_PANEL_STYLES[gameState.winningSide] : 'border-primary'}>
      <CardHeader>
        <CardTitle className="text-center">{getTitle(gameState)}</CardTitle>
        <p className="text-center text-sm tabular-nums">
          {`Rouge ${round.scores.red} – ${round.scores.blue} Bleue`}
        </p>
      </CardHeader>
      <CardContent className="flex flex-col items-center gap-4 pt-0">
        {revealedClues.length > 0 && (
          <ul className="flex w-full max-w-lg flex-col gap-1 text-sm">
            {revealedClues.map(clue => (
              <li
                key={clue.wordIndices.join('-')}
                className={cn('rounded-md bg-white px-3 py-1.5', clue.validatedBy === 'red' ? 'text-red' : 'text-blue')}
              >
                <span className="font-bold">{clue.secretWord}</span>
                {clue.outcome === 'stolen' ? ' (volé) : ' : ' : '}
                {clue.wordIndices.map(index => round.words[index]).join(', ')}
              </li>
            ))}
          </ul>
        )}
        {canRestart && onRestart && (
          <Button onClick={onRestart} disabled={isRestartPending}>
            {isRestartPending ? 'Chargement...' : 'Nouvelle partie'}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
