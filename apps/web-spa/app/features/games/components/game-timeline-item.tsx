import type { ReactNode } from 'react'
import type { Side, TimelineItem } from '../types'
import { cn } from '@clueless/ui/lib/utils'

const SIDE_LABELS: Record<string, string> = {
  red: 'rouge',
  blue: 'bleue',
  coop: 'coop',
}

const TEAM_TURN_TEXT_CLASS: Record<Side, string> = {
  red: 'text-red',
  blue: 'text-blue',
  coop: 'text-blue',
}

const CHAT_BUBBLE_BG_BY_SIDE: Record<Side, string> = {
  red: 'bg-red text-white',
  blue: 'bg-blue text-white',
  coop: 'bg-blue text-white',
}

function formatWordList(payload: Record<string, unknown>): string {
  const words = Array.isArray(payload.words) ? payload.words as string[] : []
  return words.map(word => `« ${word} »`).join(', ')
}

function renderSideText(side: Side, text: string): ReactNode {
  return <span className={cn('font-semibold not-italic', TEAM_TURN_TEXT_CLASS[side])}>{text}</span>
}

function renderClueResolved(payload: Record<string, unknown>): ReactNode {
  const secretWord = payload.secretWord as string | undefined
  const validatedBy = isSide(payload.validatedBy) ? payload.validatedBy : null
  if (payload.outcome === 'failed' || !validatedBy)
    return 'Personne n\'a trouvé : le mot reste secret'
  const verb = payload.outcome === 'stolen' ? 'vole' : 'trouve'
  return renderSideText(validatedBy, `L'équipe ${SIDE_LABELS[validatedBy]} ${verb} « ${secretWord ?? '?'} » et valide ${formatWordList(payload)}`)
}

function isSide(value: unknown): value is Side {
  return value === 'red' || value === 'blue' || value === 'coop'
}

function getChatPlayerSide(item: TimelineItem): Side | null {
  if (item.type !== 'chat')
    return null
  return isSide(item.payload.side) ? item.payload.side : null
}

function renderEventContent(item: TimelineItem): ReactNode {
  const { type, eventType, payload } = item
  const playerName = item.playerName ?? (payload.playerName as string | undefined)

  if (type === 'chat') {
    return `${(payload.content as string) ?? ''}`
  }

  switch (eventType) {
    case 'ROUND_STARTED': {
      const sideRaw = (payload.startingSide as string) ?? 'red'
      const side = isSide(sideRaw) ? sideRaw : 'red'
      const label = SIDE_LABELS[side] ?? side
      return (
        <span className={cn('font-semibold not-italic', TEAM_TURN_TEXT_CLASS[side])}>
          {`Tour de l'équipe ${label}`}
        </span>
      )
    }
    case 'CLUE_GIVEN': {
      const pattern = (payload.pattern as string) ?? '?'
      return `${playerName ?? 'L\'espion'} relie ${formatWordList(payload)} par un mot de ${payload.letterCount ?? '?'} lettres : ${pattern}`
    }
    case 'GUESS_SUBMITTED': {
      const result = payload.isCorrect ? 'trouvé !' : 'raté'
      return `${playerName ?? 'Un joueur'} propose « ${(payload.guess as string) ?? '?'} » : ${result}`
    }
    case 'STEAL_STARTED': {
      const stealingSide = isSide(payload.stealingSide) ? payload.stealingSide : 'red'
      return renderSideText(stealingSide, `Tentative de vol de l'équipe ${SIDE_LABELS[stealingSide]}`)
    }
    case 'CLUE_RESOLVED':
      return renderClueResolved(payload)
    case 'TURN_PASSED': {
      const nextRaw = (payload.nextTurn as string) ?? 'blue'
      const side = isSide(nextRaw) ? nextRaw : 'blue'
      const label = SIDE_LABELS[side] ?? nextRaw
      return (
        <span className={cn('font-semibold not-italic', TEAM_TURN_TEXT_CLASS[side])}>
          {`Tour de l'équipe ${label}`}
        </span>
      )
    }
    case 'GAME_FINISHED': {
      const winningSide = payload.winningSide as string | undefined
      if (winningSide === 'coop')
        return 'Gagné !'
      if (winningSide)
        return `Victoire de l'équipe ${SIDE_LABELS[winningSide] ?? winningSide} !`
      if (payload.isDraw)
        return 'Égalité !'
      if (!winningSide)
        return 'Perdu…'
      return 'Partie terminée'
    }
    case 'GAME_RESTARTED':
      return 'Nouvelle partie'
    case 'PLAYER_JOINED':
      return `${payload.playerName ?? 'Un joueur'} a rejoint la partie`
    case 'PLAYER_LEFT':
      return 'Un joueur a quitté la partie'
    case 'PLAYER_CHOSE_SIDE':
      return `${playerName ?? 'Un joueur'} a rejoint l'équipe ${SIDE_LABELS[(payload.side as string) ?? 'red'] ?? '?'}`
    case 'PLAYER_DESIGNATED_SPY': {
      const prefix = payload.reason === 'ROTATION' ? 'Rotation : ' : ''
      return `${prefix}${playerName ?? 'Un joueur'} est l'espion de l'équipe ${SIDE_LABELS[(payload.side as string) ?? 'red'] ?? '?'}`
    }
    default:
      return ''
  }
}

export interface GameTimelineItemProps {
  item: TimelineItem
  currentPlayerId?: string | null
}

const CHAT_BUBBLE_BASE_CLASS
  = 'flex flex-col gap-1 rounded-md px-3 py-2 text-sm break-words relative bottom-[8px]'

export function GameTimelineItem({ item, currentPlayerId = null }: GameTimelineItemProps) {
  const content = renderEventContent(item)
  if (content === '' || content === null)
    return null

  const isChat = item.type === 'chat'
  const playerName = item.playerName
  const chatPlayerSide = getChatPlayerSide(item)

  if (!isChat) {
    return (
      <div
        className="flex w-full flex-col items-center px-2 py-1.5 text-sm"
        data-testid="timeline-event"
      >
        <div className="max-w-full text-center italic text-muted-foreground/90">
          {content}
        </div>
      </div>
    )
  }

  const isOwnMessage
    = Boolean(currentPlayerId && item.triggeredBy && item.triggeredBy === currentPlayerId)

  const chatBubbleBgClass
    = chatPlayerSide != null
      ? CHAT_BUBBLE_BG_BY_SIDE[chatPlayerSide]
      : 'bg-blue-light text-white'

  return (
    <div
      className={cn(
        'flex w-full px-2 py-1.5 text-sm',
        isOwnMessage ? 'justify-end' : 'justify-start',
      )}
      data-testid="timeline-chat"
    >
      <div
        className={cn(
          CHAT_BUBBLE_BASE_CLASS,
          chatBubbleBgClass,
          'min-w-[80px] max-w-[min(100%,18rem)]',
          isOwnMessage ? 'rounded-tr-none' : 'rounded-tl-none',
        )}
      >
        {playerName && (
          <span className="font-bold text-white">{playerName}</span>
        )}
        {content}
      </div>
    </div>
  )
}
