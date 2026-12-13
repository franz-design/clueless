import type { Side, TimelineItem } from '../types'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createGamesApiClient } from '../utils/games-api'
import { useGameWebSocket } from './use-game-websocket'

const TIMELINE_PAGE_SIZE = 100

function sortByCreatedAt(items: TimelineItem[]): TimelineItem[] {
  return [...items].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  )
}

const ROUND_EVENT_TYPES = new Set([
  'ROUND_STARTED',
  'CLUE_GIVEN',
  'GUESS_SUBMITTED',
  'STEAL_STARTED',
  'CLUE_RESOLVED',
  'PLAYER_DESIGNATED_SPY',
  'TURN_PASSED',
  'GAME_FINISHED',
  'CHAT_MESSAGE',
])

function isRelevantItem(item: TimelineItem): boolean {
  if (item.type === 'chat')
    return true
  return item.eventType !== undefined && ROUND_EVENT_TYPES.has(item.eventType)
}

export interface UseGameTimelineOptions {
  gameId: string | null
  playerId: string | null
  playerName?: string | null
  /** Équipe du joueur courant (pour le style du pseudo en optimistic chat) */
  playerSide?: Side | null
  currentRoundId: string | null
  enabled?: boolean
  /** No outbound chat (admin spectator mode) */
  readOnly?: boolean
}

export interface UseGameTimelineResult {
  items: TimelineItem[]
  isLoading: boolean
  sendMessage: (content: string) => void
  isSending: boolean
}

export function useGameTimeline({
  gameId,
  playerId,
  playerName = null,
  playerSide = null,
  currentRoundId,
  enabled = true,
  readOnly = false,
}: UseGameTimelineOptions): UseGameTimelineResult {
  const queryClient = useQueryClient()
  const [wsItems, setWsItems] = useState<TimelineItem[]>([])
  const seenIdsRef = useRef<Set<string>>(new Set())
  const [timelineRoundId, setTimelineRoundId] = useState(currentRoundId)

  if (timelineRoundId !== currentRoundId) {
    setTimelineRoundId(currentRoundId)
    setWsItems([])
    seenIdsRef.current.clear()
  }

  const { data: timelineData } = useQuery({
    queryKey: ['gameTimeline', gameId, currentRoundId],
    queryFn: () => {
      if (!gameId)
        throw new Error('Missing gameId')
      return createGamesApiClient(playerId ?? '').getTimeline(
        gameId,
        TIMELINE_PAGE_SIZE,
        0,
        currentRoundId ?? undefined,
      )
    },
    enabled: Boolean(enabled && gameId && playerId && currentRoundId),
  })

  const handleTimelineItem = useCallback((item: TimelineItem) => {
    if (!currentRoundId)
      return
    if (item.roundId !== undefined && item.roundId !== null && item.roundId !== currentRoundId)
      return
    if (seenIdsRef.current.has(item.id))
      return
    seenIdsRef.current.add(item.id)
    setWsItems(prev => [...prev, item])
  }, [currentRoundId])

  useGameWebSocket({
    gameId,
    playerId,
    onTimelineItem: handleTimelineItem,
    enabled: Boolean(enabled && gameId),
  })

  useEffect(() => {
    if (timelineData?.data) {
      timelineData.data.forEach(item => seenIdsRef.current.add(item.id))
    }
  }, [timelineData])

  const items = useMemo(() => {
    const fromQuery = (timelineData?.data ?? []).filter(isRelevantItem)
    const merged = [...fromQuery]
    const fromQueryIds = new Set(fromQuery.map(i => i.id))
    wsItems.filter(isRelevantItem).forEach((item) => {
      if (!fromQueryIds.has(item.id)) {
        merged.push(item)
        fromQueryIds.add(item.id)
      }
    })
    return sortByCreatedAt(merged)
  }, [timelineData?.data, wsItems])

  const { mutate: sendMessage, isPending: isSending } = useMutation({
    mutationFn: (content: string) => {
      if (readOnly)
        return Promise.resolve()
      if (!gameId || !playerId)
        throw new Error('Missing gameId or playerId')
      return createGamesApiClient(playerId).sendChatMessage(gameId, content)
    },
    onMutate: async (content) => {
      const optimisticItem: TimelineItem = {
        id: `optimistic-${Date.now()}`,
        type: 'chat',
        payload: {
          content,
          playerName: playerName ?? undefined,
          ...(playerSide ? { side: playerSide } : {}),
        },
        playerName: playerName ?? undefined,
        triggeredBy: playerId,
        createdAt: new Date().toISOString(),
        roundId: currentRoundId,
      }
      setWsItems(prev => [...prev, optimisticItem])
      return { optimisticItem }
    },
    onSuccess: async (_, __, context) => {
      await queryClient.refetchQueries({ queryKey: ['gameTimeline', gameId, currentRoundId] })
      if (context?.optimisticItem)
        setWsItems(prev => prev.filter(i => i.id !== context.optimisticItem.id))
    },
    onError: (_, __, context) => {
      if (context?.optimisticItem)
        setWsItems(prev => prev.filter(i => i.id !== context.optimisticItem.id))
    },
  })

  const safeSendMessage = useCallback(
    (content: string) => {
      if (!readOnly)
        sendMessage(content)
    },
    [readOnly, sendMessage],
  )

  return {
    items,
    isLoading: !timelineData && Boolean(enabled && gameId),
    sendMessage: safeSendMessage,
    isSending: readOnly ? false : isSending,
  }
}
