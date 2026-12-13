import { Button } from '@clueless/ui/components/primitives/button'
import { toast } from '@clueless/ui/components/primitives/sonner'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { useHeaderRight } from '@/contexts/header-right-context'
import { GameHeaderLeaveButton } from '../components/game-header-leave-button'
import { GameLobbyView } from '../components/game-lobby-view'
import { GamePlayView } from '../components/game-play-view'
import {
  adminUnwatchGame,
  createGamesApiClient,
  PENDING_REDIRECT_KEY,
  readAdminTokenFromLocalStorage,
  useGameSession,
  useGameTimeline,
  useGameWebSocket,
} from '../index'

function getErrorStatus(err: unknown): number | undefined {
  if (typeof err === 'object' && err !== null) {
    const o = err as Record<string, unknown>
    if (typeof o.status === 'number')
      return o.status
    if (typeof o.statusCode === 'number')
      return o.statusCode
  }
  return undefined
}

export default function GamePlayPage() {
  const { gameId } = useParams<{ gameId: string }>()
  const navigate = useNavigate()
  const { setRight } = useHeaderRight()
  const {
    playerName,
    hasSession,
    playerId,
    clearSession,
    isCreator,
    isAdminSpectator,
  } = useGameSession()
  const { gameState: wsGameState, isConnected, error: wsError } = useGameWebSocket({
    gameId: gameId ?? null,
    playerId: playerId ?? null,
    enabled: Boolean(gameId) && hasSession,
  })

  const shouldFetchState = Boolean(gameId) && hasSession && Boolean(playerId)
  const { data: fetchedState, isFetching, error: fetchError } = useQuery({
    queryKey: ['gameState', gameId, playerId],
    queryFn: () => {
      if (!gameId || !playerId)
        throw new Error('Missing gameId or playerId')
      return createGamesApiClient(playerId).getGameState(gameId)
    },
    enabled: shouldFetchState && (!wsGameState || Boolean(wsError)),
    retry: (failureCount, error) => {
      const status = getErrorStatus(error)
      if (status === 401 || status === 404)
        return false
      return failureCount < 2
    },
  })

  const gameState = wsGameState ?? fetchedState ?? null
  const isLoading = !gameState && (isFetching || (isConnected && !wsError))
  const error = wsError ?? fetchError

  const currentPlayerSide
    = playerId && gameState
      ? gameState.players.find(p => p.id === playerId)?.side ?? null
      : null

  const timeline = useGameTimeline({
    gameId: gameId ?? null,
    playerId: playerId ?? null,
    playerName,
    playerSide: currentPlayerSide,
    currentRoundId: gameState?.currentRound?.id ?? null,
    enabled: Boolean(gameId && playerId && hasSession && gameState?.currentRound),
    readOnly: isAdminSpectator,
  })

  useEffect(() => {
    if (gameId)
      sessionStorage.removeItem(PENDING_REDIRECT_KEY)
  }, [gameId])

  const api = createGamesApiClient(playerId ?? '')
  const { mutate: leaveGame, isPending: isLeaving } = useMutation({
    mutationFn: async () => {
      if (!gameId || !playerId)
        throw new Error('Missing gameId or playerId')
      if (isAdminSpectator) {
        const token = readAdminTokenFromLocalStorage()
        if (!token)
          throw new Error('Missing admin token')
        await adminUnwatchGame(gameId, token, playerId)
        return
      }
      return api.leaveGame(gameId)
    },
    onSuccess: () => {
      clearSession()
      navigate('/')
    },
  })

  useEffect(() => {
    if (gameId) {
      setRight(
        <GameHeaderLeaveButton
          onLeave={() => leaveGame()}
          isLeaving={isLeaving}
        />,
      )
    }
    return () => setRight(null)
  }, [gameId, leaveGame, isLeaving, setRight])

  const { mutate: giveClue, isPending: isCluePending } = useMutation({
    mutationFn: ({ wordIndices, secretWord }: { wordIndices: number[], secretWord: string }) =>
      api.giveClue(gameId!, wordIndices, secretWord),
    onError: () => {
      toast.error('Impossible d\'envoyer l\'indice')
    },
  })

  const { mutate: submitGuess, isPending: isGuessPending } = useMutation({
    mutationFn: (guess: string) => api.submitGuess(gameId!, guess),
    onError: () => {
      toast.error('Proposition refusée : le tour a peut-être changé')
    },
  })

  const { mutate: restartGame, isPending: isRestartPending } = useMutation({
    mutationFn: () => api.restartGame(gameId!),
    onError: (err) => {
      toast.error(
        err instanceof Error ? err.message : 'Impossible de démarrer une nouvelle partie',
      )
    },
  })

  useEffect(() => {
    if (!gameState || !playerId || isAdminSpectator)
      return
    const isPlayerInGame = gameState.players.some(p => p.id === playerId)
    if (!isPlayerInGame) {
      clearSession()
      toast.info('Vous avez été éjecté du lobby')
      navigate('/')
    }
  }, [gameState, playerId, clearSession, navigate, isAdminSpectator])

  useEffect(() => {
    if (!fetchError || !playerId || !gameId || isAdminSpectator)
      return
    if (getErrorStatus(fetchError) === 401) {
      clearSession()
      toast.error('Session expirée. Veuillez rejoindre la partie.')
      navigate(`/games/${gameId}/join`)
    }
  }, [fetchError, playerId, clearSession, navigate, gameId, isAdminSpectator])

  if (!gameId) {
    return (
      <div className="w-full flex flex-col items-center justify-center p-4">
        <p className="text-muted-foreground">Partie introuvable</p>
      </div>
    )
  }

  if (!hasSession) {
    return (
      <div className="w-full flex flex-col items-center justify-center p-4">
        <p className="text-muted-foreground">Vous devez rejoindre cette partie</p>
        <Link to={`/games/${gameId}/join`} className="mt-4 text-sm underline hover:no-underline">
          <Button>Rejoindre la partie</Button>
        </Link>
      </div>
    )
  }

  if (error && !gameState) {
    const is404 = getErrorStatus(error) === 404
    return (
      <div className="w-full flex flex-col items-center justify-center p-4">
        <p className="text-muted-foreground text-center">
          {is404
            ? 'Partie introuvable.'
            : `Erreur : ${error instanceof Error ? error.message : String(error)}`}
        </p>
        <Link
          to="/"
          className="mt-4 text-sm font-medium underline hover:no-underline"
        >
          Retour à l&apos;accueil
        </Link>
      </div>
    )
  }

  if (!gameState) {
    return (
      <div className="w-full flex flex-col items-center justify-center p-4">
        <p className="text-muted-foreground">
          {isLoading ? 'Chargement...' : 'Connexion en cours...'}
        </p>
      </div>
    )
  }

  if (gameState.status === 'LOBBY') {
    return (
      <div className="flex flex-grow w-full min-h-full flex-col items-center justify-center p-4">
        <GameLobbyView
          gameId={gameId}
          gameState={gameState}
          readOnly={isAdminSpectator}
        />
      </div>
    )
  }

  return (
    <GamePlayView
      gameState={gameState}
      playerId={playerId ?? ''}
      playerName={playerName}
      isReadOnly={isAdminSpectator}
      isConnected={isConnected}
      isCreator={isCreator}
      onGiveClue={input => giveClue(input)}
      isCluePending={isCluePending}
      onSubmitGuess={guess => submitGuess(guess)}
      isGuessPending={isGuessPending}
      onRestart={() => restartGame()}
      isRestartPending={isRestartPending}
      timelineItems={timeline.items}
      timelineIsLoading={timeline.isLoading}
      onSendChatMessage={timeline.sendMessage}
      isSendingChat={timeline.isSending}
    />
  )
}
