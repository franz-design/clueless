import type { GameState, RoundState, Side } from '../types'
import { Button } from '@clueless/ui/components/primitives/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@clueless/ui/components/primitives/dialog'
import { cn } from '@clueless/ui/lib/utils'

const SIDE_LABELS: Record<Side, string> = {
  red: 'rouge',
  blue: 'bleue',
  coop: 'coop',
}

export interface GameFinishedPanelProps {
  gameState: GameState
  round: RoundState
  canRestart: boolean
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  onRestart?: () => void
  isRestartPending?: boolean
}

function getTitle(gameState: GameState): string {
  if (gameState.currentRound?.rules.playMode === 'coop')
    return gameState.winningSide === 'coop' ? 'Gagné !' : 'Perdu…'
  if (gameState.winningSide)
    return `Victoire de l'équipe ${SIDE_LABELS[gameState.winningSide]} !`
  return gameState.isDraw ? 'Égalité !' : 'Partie terminée'
}

export function GameFinishedPanel({
  gameState,
  round,
  canRestart,
  isOpen,
  onOpenChange,
  onRestart,
  isRestartPending = false,
}: GameFinishedPanelProps) {
  const revealedClues = round.resolvedClues.filter(clue => clue.outcome !== 'failed')
  const scoreLabel = round.rules.playMode === 'coop'
    ? `${round.scores.coop} / ${round.winningScore}`
    : `Rouge ${round.scores.red} – ${round.scores.blue} Bleue`

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-auto bg-white">
        <DialogHeader>
          <DialogTitle className="text-center">{getTitle(gameState)}</DialogTitle>
          <DialogDescription className="text-center tabular-nums">
            {scoreLabel}
          </DialogDescription>
        </DialogHeader>
        {revealedClues.length > 0 && (
          <ul className="flex w-full flex-col gap-1 text-sm">
            {revealedClues.map(clue => (
              <li
                key={clue.wordIndices.join('-')}
                className={cn(
                  'rounded-md border border-primary-border bg-white px-3 py-1.5',
                  clue.validatedBy === 'red' ? 'text-red' : 'text-blue',
                )}
              >
                <span className="font-bold">{clue.secretWord}</span>
                {clue.outcome === 'stolen' ? ' (volé) : ' : ' : '}
                {clue.wordIndices.map(index => round.words[index]).join(', ')}
              </li>
            ))}
          </ul>
        )}
        {canRestart && onRestart && (
          <DialogFooter className="sm:justify-center">
            <Button onClick={onRestart} disabled={isRestartPending}>
              {isRestartPending ? 'Chargement...' : 'Nouvelle partie'}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
