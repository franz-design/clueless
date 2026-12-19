import type { GameState, GameStatePlayer } from '../types'

export type LobbyStepTone = 'action' | 'waiting' | 'ready'

export interface LobbyStep {
  tone: LobbyStepTone
  message: string
}

const TEAM_LABELS = { red: 'rouge', blue: 'bleue' } as const

/**
 * What still prevents the round from starting, in plain words. Empty when ready.
 */
export function readStartBlockers(gameState: GameState): string[] {
  const players = gameState.players
  if ((gameState.rulesSettings.playMode ?? 'teams') === 'coop') {
    const blockers: string[] = []
    if (players.length < 2)
      blockers.push('Il manque un deuxième joueur')
    if (players.length > 2)
      blockers.push('Le mode coop se joue à deux exactement')
    if (!players.some(player => player.isSpy))
      blockers.push('Personne n’est espion pour le premier tour')
    return blockers
  }

  return (['red', 'blue'] as const).flatMap((side) => {
    const team = players.filter(player => player.side === side)
    if (team.length === 0)
      return [`L’équipe ${TEAM_LABELS[side]} est vide`]
    if (!team.some(player => player.isSpy))
      return [`L’équipe ${TEAM_LABELS[side]} n’a pas d’espion`]
    return []
  })
}

interface ReadLobbyStepInput {
  gameState: GameState
  currentPlayer: GameStatePlayer | null
  isCreator: boolean
}

/**
 * The one thing the current player should do (or wait for) next.
 */
export function readLobbyStep({ gameState, currentPlayer, isCreator }: ReadLobbyStepInput): LobbyStep {
  const isCoop = (gameState.rulesSettings.playMode ?? 'teams') === 'coop'

  if (currentPlayer) {
    const isSeated = isCoop ? currentPlayer.side === 'coop' : currentPlayer.side === 'red' || currentPlayer.side === 'blue'
    if (!isSeated)
      return { tone: 'action', message: isCoop ? 'Rejoignez la partie' : 'Choisissez votre équipe' }

    const team = gameState.players.filter(player => player.side === currentPlayer.side)
    if (!team.some(player => player.isSpy))
      return { tone: 'action', message: isCoop ? 'Qui commence comme espion ? Proposez-vous' : 'Votre équipe n’a pas d’espion : proposez-vous' }
  }

  const blockers = readStartBlockers(gameState)
  if (blockers.length > 0)
    return { tone: 'waiting', message: isCreator ? blockers[0] : 'En attente des autres joueurs…' }

  return isCreator
    ? { tone: 'ready', message: 'Tout le monde est prêt : lancez la partie !' }
    : { tone: 'ready', message: 'Tout le monde est prêt, en attente de l’hôte…' }
}
