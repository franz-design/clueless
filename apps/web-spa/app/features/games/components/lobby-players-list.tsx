import type { ReactNode } from 'react'
import type { GameStatePlayer, Side } from '../types'
import { Button } from '@clueless/ui/components/primitives/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@clueless/ui/components/primitives/dropdown-menu'
import { cn } from '@clueless/ui/lib/utils'
import { HatGlasses, MoreVerticalIcon, UserXIcon } from 'lucide-react'

interface LobbyPlayersListProps {
  players: GameStatePlayer[]
  currentPlayerId: string | null
  isCreator: boolean
  creatorToken: string | null
  onKickPlayer: (playerId: string) => void
  onDesignateSpy?: (playerId: string) => void
  /** The current player volunteers as spy of their own team */
  onBecomeSpy: () => void
  isKicking?: boolean
  isDesignatingSpy?: boolean
  isBecomingSpy?: boolean
  currentPlayer: GameStatePlayer | null
  onSelectSide: (side: Side) => void
  playMode?: 'teams' | 'coop'
  isReadOnly?: boolean
}

const TEAM_TITLES: Record<Side, string> = {
  red: 'Équipe rouge',
  blue: 'Équipe bleue',
  coop: 'Les deux joueurs',
}

const CARD_STYLES: Record<Side, string> = {
  red: 'bg-red border-red-dark shadow-[4px_4px_0px_0px_#A11734]',
  blue: 'bg-blue border-blue-dark shadow-[4px_4px_0px_0px_#42689F]',
  coop: 'bg-blue border-blue-dark shadow-[4px_4px_0px_0px_#42689F]',
}

const HEADER_STYLES: Record<Side, string> = {
  red: 'border-red-dark bg-red-dark/60',
  blue: 'border-blue-dark bg-blue-dark/60',
  coop: 'border-blue-dark bg-blue-dark/60',
}

/** White chip with the team's hard shadow, as in the in-game team cards */
const CHIP_STYLES: Record<Side, string> = {
  red: 'bg-white text-red shadow-[2px_2px_0px_0px_#A11734]',
  blue: 'bg-white text-blue-dark shadow-[2px_2px_0px_0px_#42689F]',
  coop: 'bg-white text-blue-dark shadow-[2px_2px_0px_0px_#42689F]',
}

const SEAT_LABEL = 'mb-1 text-[11px] font-bold uppercase tracking-wide text-white/75'

export function LobbyPlayersList({
  players,
  currentPlayerId,
  isCreator,
  creatorToken,
  onKickPlayer,
  onDesignateSpy,
  onBecomeSpy,
  isKicking = false,
  isDesignatingSpy = false,
  isBecomingSpy = false,
  currentPlayer,
  onSelectSide,
  playMode = 'teams',
  isReadOnly = false,
}: LobbyPlayersListProps) {
  const canManage = isCreator && Boolean(creatorToken) && !isReadOnly
  const sides: Side[] = playMode === 'coop' ? ['coop'] : ['red', 'blue']
  const unassignedPlayers = players.filter(player => !player.side || !sides.includes(player.side))

  const renderChip = (player: GameStatePlayer, side: Side | null): ReactNode => (
    <PlayerChip
      key={player.id}
      player={player}
      side={side}
      isCurrentPlayer={player.id === currentPlayerId}
      canKick={canManage && player.id !== currentPlayerId}
      canDesignateSpy={canManage && side !== null && !player.isSpy && Boolean(onDesignateSpy)}
      onKick={() => onKickPlayer(player.id)}
      onDesignateSpy={() => onDesignateSpy?.(player.id)}
      isKicking={isKicking}
      isDesignatingSpy={isDesignatingSpy}
    />
  )

  return (
    <div className="flex flex-col gap-4">
      <div className={cn('grid gap-4', sides.length > 1 && 'sm:grid-cols-2')}>
        {sides.map((side) => {
          const team = players.filter(player => player.side === side)
          const spies = team.filter(player => player.isSpy)
          const agents = team.filter(player => !player.isSpy)
          const isMyTeam = currentPlayer?.side === side
          const canJoin = !isReadOnly && currentPlayer != null && !isMyTeam
          const canBecomeSpy = !isReadOnly && isMyTeam && !currentPlayer?.isSpy

          return (
            <section
              key={side}
              className={cn('flex flex-col overflow-hidden rounded-lg border text-white', CARD_STYLES[side])}
              aria-label={TEAM_TITLES[side]}
            >
              <header className={cn('flex min-h-11 items-center justify-between gap-2 border-b-2 px-3 py-1.5', HEADER_STYLES[side])}>
                <h3 className="text-sm font-bold">
                  {TEAM_TITLES[side]}
                  <span className="ml-1.5 font-normal text-white/70 tabular-nums">{team.length}</span>
                </h3>
                {canJoin && (
                  <button
                    type="button"
                    onClick={() => onSelectSide(side)}
                    className={cn('rounded-md px-2.5 py-1 text-xs font-bold transition-transform hover:-translate-y-px', CHIP_STYLES[side])}
                  >
                    Rejoindre
                  </button>
                )}
              </header>

              <div className="flex flex-1 flex-col gap-3 p-3">
                <div>
                  <p className={SEAT_LABEL}>Espion</p>
                  <ul className="flex flex-wrap items-center gap-1.5">
                    {spies.map(player => renderChip(player, side))}
                    {spies.length === 0 && (
                      <li className="rounded-md border border-dashed border-white/60 px-2 py-1 text-xs italic text-white/80">
                        À désigner
                      </li>
                    )}
                    {canBecomeSpy && (
                      <li>
                        <button
                          type="button"
                          onClick={onBecomeSpy}
                          disabled={isBecomingSpy}
                          className={cn('inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-bold transition-transform hover:-translate-y-px disabled:opacity-60', CHIP_STYLES[side])}
                        >
                          <HatGlasses className="size-3.5" />
                          {spies.length === 0 ? 'Devenir espion' : 'Prendre sa place'}
                        </button>
                      </li>
                    )}
                  </ul>
                </div>
                <div>
                  <p className={SEAT_LABEL}>{side === 'coop' ? 'Agent' : 'Agents'}</p>
                  <ul className="flex flex-wrap gap-1.5">
                    {agents.map(player => renderChip(player, side))}
                    {agents.length === 0 && <li className="py-1 text-xs italic text-white/70">Aucun agent</li>}
                  </ul>
                </div>
              </div>
            </section>
          )
        })}
      </div>

      {unassignedPlayers.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg border border-dashed border-primary-border px-3 py-2">
          <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
            {playMode === 'coop' ? 'En attente' : 'Sans équipe'}
          </p>
          <ul className="flex flex-wrap gap-1.5">
            {unassignedPlayers.map(player => renderChip(player, null))}
          </ul>
        </div>
      )}
    </div>
  )
}

interface PlayerChipProps {
  player: GameStatePlayer
  side: Side | null
  isCurrentPlayer: boolean
  canKick: boolean
  canDesignateSpy: boolean
  onKick: () => void
  onDesignateSpy: () => void
  isKicking: boolean
  isDesignatingSpy: boolean
}

function PlayerChip({
  player,
  side,
  isCurrentPlayer,
  canKick,
  canDesignateSpy,
  onKick,
  onDesignateSpy,
  isKicking,
  isDesignatingSpy,
}: PlayerChipProps) {
  const hasMenu = canKick || canDesignateSpy

  return (
    <li
      className={cn(
        'flex max-w-full items-center gap-1 rounded-md py-1 pl-2 text-sm font-bold',
        hasMenu ? 'pr-0.5' : 'pr-2',
        side ? CHIP_STYLES[side] : 'border border-primary-border bg-white text-primary-foreground',
      )}
    >
      <span className="truncate">{player.name}</span>
      {isCurrentPlayer && <span className="shrink-0 text-[10px] font-medium opacity-70">(vous)</span>}
      {hasMenu && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-5 shrink-0">
              <MoreVerticalIcon className="size-3.5" />
              <span className="sr-only">{`Options pour ${player.name}`}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {canDesignateSpy && (
              <DropdownMenuItem onClick={onDesignateSpy} disabled={isDesignatingSpy}>
                <HatGlasses className="size-4" />
                Désigner espion
              </DropdownMenuItem>
            )}
            {canKick && (
              <DropdownMenuItem variant="destructive" onClick={onKick} disabled={isKicking}>
                <UserXIcon className="size-4" />
                Éjecter
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </li>
  )
}
