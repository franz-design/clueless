import type { GameState } from '../types'

export function canStartGame(gameState: GameState): boolean {
  if ((gameState.rulesSettings.playMode ?? 'teams') === 'coop') {
    const spies = gameState.players.filter(player => player.isSpy)
    return gameState.players.length === 2 && spies.length === 1
  }

  const redPlayers = gameState.players.filter(p => p.side === 'red')
  const bluePlayers = gameState.players.filter(p => p.side === 'blue')
  const redSpy = redPlayers.some(p => p.isSpy)
  const blueSpy = bluePlayers.some(p => p.isSpy)

  return (
    redPlayers.length >= 1
    && bluePlayers.length >= 1
    && redSpy
    && blueSpy
  )
}

export function getStartBlockedMessage(gameState: GameState): string {
  if ((gameState.rulesSettings.playMode ?? 'teams') === 'coop')
    return 'Il faut exactement deux joueurs et un espion'
  return 'Chaque équipe doit avoir au moins un joueur et un espion'
}
