import type { ReactNode } from 'react'
import type { GameState, GameStatePlayer, RoundState, TimelineItem } from '../types'
import type { GameTimelineSidebarProps } from './game-timeline-sidebar'
import { Button } from '@clueless/ui/components/primitives/button'
import { Card, CardContent, CardHeader, CardTitle } from '@clueless/ui/components/primitives/card'
import { cn } from '@clueless/ui/lib/utils'
import { MessageCircle, RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useFinishedRecap } from '../hooks/use-finished-recap'
import { useHeldCardReveals } from '../hooks/use-held-card-reveals'
import { useTimelineHeightToGrid } from '../hooks/use-timeline-height-to-grid'
import { useVisibleScores } from '../hooks/use-visible-scores'
import { GameFinishedPanel } from './game-finished-panel'
import { GameTimelineSidebar } from './game-timeline-sidebar'
import { GuessPanel } from './guess-panel'
import { ScoreFlightLayer } from './score-flight-layer'
import { SecretWordForm } from './secret-word-form'
import { TeamPlayersCard } from './team-players-card'
import { TurnIndicator } from './turn-indicator'
import { WordGrid } from './word-grid'

export interface GamePlayViewProps {
  gameState: GameState
  playerId: string
  playerName: string | null
  /** Read-only spectator: no actions or chat */
  isReadOnly?: boolean
  isConnected: boolean
  isCreator: boolean
  onGiveClue?: (input: { wordIndices: number[], secretWord: string }) => void
  isCluePending?: boolean
  onSubmitGuess?: (guess: string) => void
  isGuessPending?: boolean
  onPassGuess?: () => void
  isPassPending?: boolean
  onRestart?: () => void
  isRestartPending?: boolean
  isRecapOpen?: boolean
  onRecapOpenChange?: (isOpen: boolean) => void
  onRecapReadyChange?: (isReady: boolean) => void
  timelineItems: TimelineItem[]
  timelineIsLoading: boolean
  onSendChatMessage: (content: string) => void
  isSendingChat: boolean
}

interface GamePlayTimelineLayoutProps {
  isTimelineVisible: boolean
  onHideTimeline: () => void
  onShowTimeline: () => void
  mainClassName: string
  children: ReactNode
  timelineSidebarProps: Omit<GameTimelineSidebarProps, 'className' | 'id' | 'onHideTimeline'>
}

function GamePlayTimelineLayout({
  isTimelineVisible,
  onHideTimeline,
  onShowTimeline,
  mainClassName,
  children,
  timelineSidebarProps,
}: GamePlayTimelineLayoutProps) {
  useTimelineHeightToGrid(isTimelineVisible)

  return (
    <>
      <div className="flex h-full min-h-0 w-full flex-1">
        <div className={cn('flex min-h-0 min-w-0 flex-1 flex-col', mainClassName)}>
          {children}
        </div>
        {isTimelineVisible && (
          <div className="mt-4 mr-4 hidden min-h-0 shrink-0 self-start lg:flex">
            <GameTimelineSidebar
              {...timelineSidebarProps}
              id="game-timeline-sidebar"
              onHideTimeline={onHideTimeline}
              className="!mt-0 !mr-0 h-full min-h-0 w-72 shrink-0"
            />
          </div>
        )}
      </div>
      {!isTimelineVisible && (
        <Button
          type="button"
          variant="outline"
          size="icon"
          className="fixed top-24 right-0 z-40 hidden size-10 rounded-l-md rounded-r-none border-r-0 bg-background shadow-sm lg:inline-flex px-3 w-auto"
          onClick={onShowTimeline}
          aria-label="Afficher l’historique et le chat"
        >
          <MessageCircle />
        </Button>
      )}
    </>
  )
}

function canPlayerGiveClue(round: RoundState, player: GameStatePlayer | undefined): boolean {
  return round.phase === 'CLUE' && player?.side === round.currentTurn && Boolean(player.isSpy)
}

function canPlayerGuess(round: RoundState, player: GameStatePlayer | undefined): boolean {
  if (!player?.side || !round.currentClue || round.currentClue.attemptsRemaining <= 0)
    return false
  if (round.phase === 'GUESS')
    return player.side === round.currentTurn && !player.isSpy
  return round.phase === 'STEAL' && player.side !== round.currentTurn
}

/** Identifies one spymaster turn, so a draft selection never leaks into the next one. */
function buildTurnKey(round: RoundState): string {
  return `${round.id}-${round.resolvedClues.length}-${round.currentTurn}-${round.phase}`
}

export function GamePlayView({
  gameState,
  playerId,
  isReadOnly = false,
  isCreator,
  onGiveClue,
  isCluePending = false,
  onSubmitGuess,
  isGuessPending = false,
  onPassGuess,
  isPassPending = false,
  onRestart,
  isRestartPending = false,
  isRecapOpen = false,
  onRecapOpenChange,
  onRecapReadyChange,
  timelineItems,
  timelineIsLoading,
  onSendChatMessage,
  isSendingChat,
}: GamePlayViewProps) {
  const [isTimelineVisible, setIsTimelineVisible] = useState(true)
  const [draft, setDraft] = useState<{ turnKey: string, indices: number[] }>({ turnKey: '', indices: [] })
  const currentPlayer = gameState.players.find(p => p.id === playerId)
  const round = gameState.currentRound
  const { visibleScores, landScorePoints, releaseVisibleScores } = useVisibleScores(round)
  const lastResolvedClue = round?.resolvedClues.at(-1)
  const flightSide = lastResolvedClue?.validatedBy ?? null
  const flightIndices = lastResolvedClue && lastResolvedClue.outcome !== 'failed' ? lastResolvedClue.wordIndices : []
  const flightKey = round ? `${round.id}-${round.resolvedClues.length}-${flightSide ?? 'none'}` : ''
  const { heldIndices, revealCard, revealAllCards } = useHeldCardReveals({ flightKey, flightIndices })
  const finishedRecap = useFinishedRecap({
    isFinished: gameState.status === 'FINISHED',
    round,
    visibleScores,
  })
  const isRecapDialogOpen = onRecapOpenChange ? isRecapOpen : finishedRecap.isRecapOpen

  useEffect(() => {
    onRecapReadyChange?.(finishedRecap.isRecapReady)
  }, [finishedRecap.isRecapReady, onRecapReadyChange])

  useEffect(() => {
    if (!onRecapOpenChange)
      return
    onRecapOpenChange(finishedRecap.isRecapOpen)
  }, [finishedRecap.isRecapOpen, onRecapOpenChange])

  const timelineSidebarProps: Omit<GameTimelineSidebarProps, 'className' | 'id'> = {
    items: timelineItems,
    isLoading: timelineIsLoading,
    onSendMessage: onSendChatMessage,
    isSending: isSendingChat,
    currentPlayerId: playerId,
    isChatDisabled: isReadOnly,
  }

  if (!round) {
    return (
      <div className="flex flex-grow w-full min-h-full flex-col items-center justify-center p-4">
        <p className="text-muted-foreground">Aucun round en cours</p>
      </div>
    )
  }

  const isFinished = gameState.status === 'FINISHED'
  const isCoop = round.rules.playMode === 'coop'
  const isAwaitingTeamAssignment = !isReadOnly && !isFinished && currentPlayer != null && !currentPlayer.side
  const canGiveClue = !isReadOnly && !isFinished && canPlayerGiveClue(round, currentPlayer)
  const canGuess = !isReadOnly && !isFinished && canPlayerGuess(round, currentPlayer)
  const turnKey = buildTurnKey(round)
  const draftIndices = draft.turnKey === turnKey ? draft.indices : []
  const winningScore = round.winningScore
  const canRestart = !isReadOnly && isCreator
  const showRestartBelowGrid = isFinished && canRestart && Boolean(onRestart) && finishedRecap.isRecapReady

  const handleToggleCard = (wordIndex: number): void => {
    const nextIndices = draftIndices.includes(wordIndex)
      ? draftIndices.filter(index => index !== wordIndex)
      : [...draftIndices, wordIndex]
    setDraft({ turnKey, indices: nextIndices })
  }

  if (isAwaitingTeamAssignment) {
    return (
      <GamePlayTimelineLayout
        isTimelineVisible={isTimelineVisible}
        onHideTimeline={() => setIsTimelineVisible(false)}
        onShowTimeline={() => setIsTimelineVisible(true)}
        mainClassName="items-center justify-center overflow-auto p-4"
        timelineSidebarProps={timelineSidebarProps}
      >
        <Card className="w-full max-w-lg border-primary/30">
          <CardHeader>
            <CardTitle className="text-center text-lg">En attente de l&apos;hôte</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-center text-muted-foreground">
              L&apos;hôte de la partie doit vous placer dans l&apos;équipe rouge ou bleue pour que vous puissiez participer.
            </p>
          </CardContent>
        </Card>
      </GamePlayTimelineLayout>
    )
  }

  return (
    <GamePlayTimelineLayout
      isTimelineVisible={isTimelineVisible}
      onHideTimeline={() => setIsTimelineVisible(false)}
      onShowTimeline={() => setIsTimelineVisible(true)}
      mainClassName="items-center overflow-auto p-2 max-lg:overflow-visible sm:p-4"
      timelineSidebarProps={timelineSidebarProps}
    >
      <div className="flex w-full max-w-8xl flex-col gap-3 lg:gap-4">
        <ScoreFlightLayer
          cardIndices={flightIndices}
          targetSide={flightSide}
          flightKey={flightKey}
          onTokenLaunch={revealCard}
          onTokenLand={landScorePoints}
          onFlightComplete={() => {
            revealAllCards()
            releaseVisibleScores()
          }}
        />
        {finishedRecap.isRecapReady && (
          <GameFinishedPanel
            gameState={gameState}
            round={round}
            canRestart={canRestart}
            isOpen={isRecapDialogOpen}
            onOpenChange={onRecapOpenChange ?? finishedRecap.setIsRecapOpen}
            onRestart={onRestart}
            isRestartPending={isRestartPending}
          />
        )}

        {!isFinished && (
          <TurnIndicator
            round={round}
            timerSettings={gameState.timerSettings}
            isUserTurn={canGiveClue || canGuess}
            clueSelection={canGiveClue
              ? { selectedCount: draftIndices.length, minCardsPerClue: round.rules.minCardsPerClue }
              : undefined}
            className={cn(!isTimelineVisible && 'lg:max-w-[calc(100%-3rem)]')}
          />
        )}

        <div
          className={cn(
            'grid w-full grid-cols-2 gap-x-2 gap-y-3 sm:gap-4 lg:gap-x-3 lg:gap-y-4',
            isCoop
              ? 'lg:grid-cols-[18%_minmax(0,1fr)]'
              : 'lg:grid-cols-[16%_minmax(0,1fr)_16%]',
          )}
        >
          {isCoop
            ? (
                <TeamPlayersCard
                  side="coop"
                  players={gameState.players.filter(p => p.side === 'coop')}
                  score={visibleScores.coop ?? 0}
                  winningScore={winningScore}
                  className="order-1 col-span-2 w-full lg:col-span-1 lg:col-start-1 lg:row-start-1 lg:h-full"
                />
              )
            : (
                <TeamPlayersCard
                  side="red"
                  players={gameState.players.filter(p => p.side === 'red')}
                  score={visibleScores.red ?? 0}
                  winningScore={winningScore}
                  className="order-1 w-full lg:col-start-1 lg:row-start-1 lg:h-full"
                />
              )}
          <WordGrid
            round={round}
            selectedIndices={canGiveClue ? draftIndices : round.currentClue?.wordIndices ?? []}
            isSelectable={canGiveClue && !isCluePending}
            heldIndices={heldIndices}
            onToggle={handleToggleCard}
            className="order-3 col-span-2 lg:order-2 lg:col-span-1 lg:col-start-2 lg:row-start-1"
          />

          {(canGiveClue && onGiveClue) || (!isFinished && round.currentClue && round.phase !== 'CLUE')
            ? (
                <div className="order-4 col-span-2 flex min-w-0 flex-col gap-6 max-lg:sticky max-lg:bottom-2 max-lg:z-20 lg:order-3 lg:col-span-1 lg:col-start-2 lg:row-start-2">
                  {canGiveClue && onGiveClue && (
                    <SecretWordForm
                      words={round.words}
                      selectedWords={draftIndices.map(index => round.words[index])}
                      minCardsPerClue={round.rules.minCardsPerClue}
                      difficulty={round.rules.difficulty}
                      onSubmit={secretWord => onGiveClue({ wordIndices: draftIndices, secretWord })}
                      isPending={isCluePending}
                    />
                  )}

                  {!isFinished && round.currentClue && round.phase !== 'CLUE' && (
                    <GuessPanel
                      key={turnKey}
                      clue={round.currentClue}
                      clueWords={round.currentClue.wordIndices.map(index => round.words[index])}
                      phase={round.phase}
                      currentTurn={round.currentTurn}
                      canGuess={canGuess && Boolean(onSubmitGuess)}
                      onSubmit={guess => onSubmitGuess?.(guess)}
                      onPass={canGuess && onPassGuess ? onPassGuess : undefined}
                      isPending={isGuessPending || isPassPending}
                      isCoop={isCoop}
                    />
                  )}
                </div>
              )
            : null}
          {showRestartBelowGrid && (
            <div className="order-4 col-span-2 flex justify-center lg:order-3 lg:col-span-1 lg:col-start-2 lg:row-start-2">
              <Button
                variant="red"
                className="h-11 gap-2 px-6"
                onClick={onRestart}
                disabled={isRestartPending}
              >
                <RotateCcw className="size-4" aria-hidden />
                {isRestartPending ? 'Chargement...' : 'Nouvelle partie'}
              </Button>
            </div>
          )}
          {!isCoop && (
            <TeamPlayersCard
              side="blue"
              players={gameState.players.filter(p => p.side === 'blue')}
              score={visibleScores.blue ?? 0}
              winningScore={winningScore}
              className="order-2 w-full lg:order-4 lg:col-start-3 lg:row-start-1 lg:h-full"
            />
          )}
        </div>
      </div>
    </GamePlayTimelineLayout>
  )
}
