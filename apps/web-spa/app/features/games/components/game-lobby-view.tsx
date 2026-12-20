import type { LucideIcon } from '@clueless/ui/icons'
import type { AppliedCustomWordPool, GameRules, GameState, GameTimerSettings, GameWordPackSlug, Side } from '../types'
import type { LobbyStepTone } from '../utils/lobby-status'
import { Button } from '@clueless/ui/components/primitives/button'
import { Card, CardContent, CardHeader, CardTitle } from '@clueless/ui/components/primitives/card'
import { toast } from '@clueless/ui/components/primitives/sonner'
import { CircleCheckIcon, HourglassIcon, Link2Icon, MousePointerClickIcon, Shuffle } from '@clueless/ui/icons'
import { cn } from '@clueless/ui/lib/utils'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import {
  createGamesApiClient,
  useGameSession,
} from '../index'
import { GAME_WORD_PACK_SLUG } from '../types'
import { readLobbyStep, readStartBlockers } from '../utils/lobby-status'
import { LobbyPlayersList } from './lobby-players-list'
import { LobbyRulesSummary } from './lobby-rules-summary'
import { LobbySettings } from './lobby-settings'

const STEP_ICONS: Record<LobbyStepTone, LucideIcon> = {
  action: MousePointerClickIcon,
  waiting: HourglassIcon,
  ready: CircleCheckIcon,
}

const STEP_STYLES: Record<LobbyStepTone, string> = {
  action: 'border-blue-dark bg-blue-dark text-white shadow-[3px_3px_0_0_#243449]',
  waiting: 'border-primary-border bg-white text-primary-foreground',
  ready: 'border-primary-border bg-white text-blue-dark',
}

interface GameLobbyViewProps {
  gameId: string
  gameState: GameState
  readOnly?: boolean
}

export function GameLobbyView({ gameId, gameState, readOnly = false }: GameLobbyViewProps) {
  const queryClient = useQueryClient()
  const { playerId, creatorToken, isCreator } = useGameSession()
  const currentPlayer = gameState.players.find(p => p.id === playerId)
  const api = createGamesApiClient(playerId ?? '')

  const { mutate: chooseSide } = useMutation({
    mutationFn: (side: Side) => api.chooseSide(gameId, side),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['gameState', gameId, playerId] })
    },
  })

  const { mutate: designateSpy, isPending: isDesignatingSpy } = useMutation({
    mutationFn: () => api.designateSpy(gameId),
  })

  const { mutate: kickPlayer, isPending: isKicking } = useMutation({
    mutationFn: (targetPlayerId: string) => {
      if (!creatorToken)
        throw new Error('Creator token required')
      return api.kickPlayer(gameId, targetPlayerId, creatorToken)
    },
  })

  const { mutate: designatePlayerAsSpy, isPending: isDesignatingPlayerSpy } = useMutation({
    mutationFn: (targetPlayerId: string) => {
      if (!creatorToken)
        throw new Error('Creator token required')
      return api.designatePlayerAsSpy(gameId, targetPlayerId, creatorToken)
    },
  })

  const { mutate: setRulesSettings } = useMutation({
    mutationFn: (rules: GameRules) => {
      if (!creatorToken)
        throw new Error('Creator token required')
      return api.setRulesSettings(gameId, creatorToken, rules)
    },
    onError: () => {
      toast.error('Impossible de modifier les règles')
    },
  })

  const serverTimer = gameState.timerSettings ?? { isEnabled: false, durationSeconds: 120 }

  const timerForStartRef = useRef<GameTimerSettings>({
    isEnabled: serverTimer.isEnabled,
    durationSeconds: serverTimer.durationSeconds,
  })

  const [wordPack, setWordPack] = useState<GameWordPackSlug>(GAME_WORD_PACK_SLUG.BASE)
  const [customPool, setCustomPool] = useState<AppliedCustomWordPool | null>(null)

  const { mutate: startRound, isPending: isStartingRound } = useMutation({
    mutationFn: () => {
      if (!creatorToken)
        throw new Error('Creator token required')
      const timer = timerForStartRef.current
      const timerSettings = {
        creatorToken,
        isEnabled: timer.isEnabled,
        durationSeconds: timer.durationSeconds,
      }

      if (customPool) {
        return api.startRound(gameId, {
          wordCategorySlugs: customPool.slugs,
          customWords: customPool.customWords,
          timerSettings,
        })
      }

      return api.startRound(gameId, {
        wordCategorySlug: wordPack,
        timerSettings,
      })
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['gameState', gameId, playerId] })
    },
  })

  const { mutate: shuffleLobbyTeams, isPending: isShufflingTeams } = useMutation({
    mutationFn: () => {
      if (!creatorToken)
        throw new Error('Creator token required')
      return api.shuffleLobbyTeams(gameId, creatorToken)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['gameState', gameId, playerId] })
    },
    onError: () => {
      toast.error('Impossible de répartir les équipes')
    },
  })

  const isCoop = gameState.rulesSettings.playMode === 'coop'

  const handleCopyJoinLink = () => {
    const joinUrl = `${window.location.origin}/games/${gameId}/join`
    navigator.clipboard.writeText(joinUrl).then(
      () => toast.success('Lien copié dans le presse-papier', {
        position: 'top-right',
        style: {
          textAlign: 'center',
          justifyContent: 'center',
          width: 'auto',
          margin: 'auto',
          marginLeft: 'auto',
        },
      }),
      () => toast.error('Impossible de copier le lien'),
    )
  }

  const handleShufflePlayers = () => {
    if (!isCreator || !creatorToken) {
      toast.error('Seul l\'hôte peut répartir les équipes')
      return
    }
    if (gameState.players.length === 0)
      return
    shuffleLobbyTeams()
  }

  const lobbyStep = readLobbyStep({ gameState, currentPlayer: currentPlayer ?? null, isCreator })
  const startBlockers = readStartBlockers(gameState)
  const canStart = isCreator && startBlockers.length === 0
  const StepIcon = STEP_ICONS[lobbyStep.tone]

  const startControls = (
    <>
      {startBlockers.some(blocker => blocker !== lobbyStep.message) && (
        <ul className="flex flex-col gap-0.5 text-xs text-muted-foreground">
          {startBlockers.map(blocker => <li key={blocker}>{`• ${blocker}`}</li>)}
        </ul>
      )}
      <Button
        onClick={() => startRound()}
        disabled={!canStart || isStartingRound}
        className="w-full"
      >
        {isStartingRound ? 'Démarrage...' : 'Démarrer la partie'}
      </Button>
    </>
  )

  return (
    <div className="flex flex-col items-center">
      <div className={cn('flex w-full flex-col gap-4', isCreator ? 'max-w-5xl' : 'max-w-3xl')}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-bold">Lobby</h1>
            {!isCreator && <LobbyRulesSummary rules={gameState.rulesSettings} timerSettings={gameState.timerSettings} />}
          </div>
          {!readOnly && (
            <Button variant="outline" size="sm" onClick={handleCopyJoinLink}>
              <Link2Icon />
              Copier le lien d&apos;invitation
            </Button>
          )}
        </div>

        {!readOnly && (
          <p
            className={cn('flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium', STEP_STYLES[lobbyStep.tone])}
            role="status"
          >
            <StepIcon className="size-4 shrink-0" />
            {lobbyStep.message}
          </p>
        )}

        <div className={cn('grid items-start gap-4', isCreator && 'lg:grid-cols-[minmax(0,1fr)_20rem]')}>
          <Card className="gap-4 py-4">
            <CardHeader className="flex flex-row items-center justify-between gap-3 px-4">
              <CardTitle className="text-base">
                Joueurs
                <span className="ml-1.5 font-normal text-muted-foreground tabular-nums">{gameState.players.length}</span>
              </CardTitle>
              {isCreator && !isCoop && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={readOnly || gameState.players.length === 0 || isShufflingTeams}
                  onClick={handleShufflePlayers}
                >
                  <Shuffle />
                  Mélanger les équipes
                </Button>
              )}
            </CardHeader>
            <CardContent className="px-4">
              <LobbyPlayersList
                players={gameState.players}
                currentPlayerId={playerId}
                isCreator={isCreator}
                creatorToken={creatorToken}
                onKickPlayer={targetId => kickPlayer(targetId)}
                onDesignateSpy={targetId => designatePlayerAsSpy(targetId)}
                onBecomeSpy={() => designateSpy()}
                isKicking={isKicking}
                isDesignatingSpy={isDesignatingPlayerSpy}
                isBecomingSpy={isDesignatingSpy}
                currentPlayer={currentPlayer ?? null}
                onSelectSide={side => chooseSide(side)}
                playMode={gameState.rulesSettings.playMode}
                isReadOnly={readOnly}
              />
            </CardContent>
          </Card>

          {isCreator && (
            <Card className="gap-0 py-0 lg:sticky lg:top-4">
              <CardHeader className="px-4 pt-4 pb-3">
                <CardTitle className="text-base">Réglages</CardTitle>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                <LobbySettings
                  timerSettings={serverTimer}
                  onTimerChange={(settings) => {
                    timerForStartRef.current = settings
                  }}
                  rules={{ ...gameState.rulesSettings, playMode: gameState.rulesSettings.playMode ?? 'teams' }}
                  onRulesChange={rules => setRulesSettings(rules)}
                  wordPack={wordPack}
                  customPool={customPool}
                  onWordPackChange={(nextPack) => {
                    setWordPack(nextPack)
                    setCustomPool(null)
                  }}
                  onApplyCustomPool={setCustomPool}
                />
              </CardContent>
              <div className="hidden flex-col gap-2 border-t border-primary-border bg-primary/60 px-4 py-3 lg:flex">
                {startControls}
              </div>
            </Card>
          )}
        </div>

        {/* On narrow screens the settings card ends far below: the start button stays pinned to the bottom. */}
        {isCreator && (
          <div className="sticky bottom-2 z-20 flex flex-col gap-2 rounded-xl border border-primary-border bg-primary px-4 py-3 shadow-[0_4px_16px_0_rgb(36_52_73/0.18)] lg:hidden">
            {startControls}
          </div>
        )}
      </div>
    </div>
  )
}
