import type { ReactNode } from 'react'
import type { GameState, GameStatePlayer, RoundState, TimelineItem } from '../types'
import type { GameTimelineSidebarProps } from './game-timeline-sidebar'
import { Button } from '@clueless/ui/components/primitives/button'
import { Card, CardContent, CardHeader, CardTitle } from '@clueless/ui/components/primitives/card'
import { cn } from '@clueless/ui/lib/utils'
import { MessageCircle } from 'lucide-react'
import { useState } from 'react'
import { GameFinishedPanel } from './game-finished-panel'
import { GameTimelineSidebar } from './game-timeline-sidebar'
import { GuessPanel } from './guess-panel'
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
  onRestart?: () => void
  isRestartPending?: boolean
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
  return (
    <>
      <div className="flex w-full min-h-0 h-full">
        <div className={cn('flex min-h-0 min-w-0 flex-1 flex-col', mainClassName)}>
          {children}
        </div>
        {isTimelineVisible && (
          <div className="mt-4 mr-4 hidden h-[calc(100%-34px)] shrink-0 lg:flex">
            <GameTimelineSidebar
              {...timelineSidebarProps}
              id="game-timeline-sidebar"
              onHideTimeline={onHideTimeline}
              className="!mt-0 !mr-0 min-h-0 min-w-64 max-w-sm flex-1 shrink-0"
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
  onRestart,
  isRestartPending = false,
  timelineItems,
  timelineIsLoading,
  onSendChatMessage,
  isSendingChat,
}: GamePlayViewProps) {
  const [isTimelineVisible, setIsTimelineVisible] = useState(true)
  const [draft, setDraft] = useState<{ turnKey: string, indices: number[] }>({ turnKey: '', indices: [] })
  const currentPlayer = gameState.players.find(p => p.id === playerId)
  const round = gameState.currentRound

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
  const isAwaitingTeamAssignment = !isReadOnly && !isFinished && currentPlayer != null && !currentPlayer.side
  const canGiveClue = !isReadOnly && !isFinished && canPlayerGiveClue(round, currentPlayer)
  const canGuess = !isReadOnly && !isFinished && canPlayerGuess(round, currentPlayer)
  const turnKey = buildTurnKey(round)
  const draftIndices = draft.turnKey === turnKey ? draft.indices : []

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
      mainClassName="items-center overflow-auto p-4"
      timelineSidebarProps={timelineSidebarProps}
    >
      <div className="flex w-full max-w-8xl flex-col gap-6">
        {isFinished && (
          <GameFinishedPanel
            gameState={gameState}
            round={round}
            canRestart={!isReadOnly && isCreator}
            onRestart={onRestart}
            isRestartPending={isRestartPending}
          />
        )}

        {!isFinished && (
          <TurnIndicator
            round={round}
            timerSettings={gameState.timerSettings}
            isUserTurn={canGiveClue || canGuess}
            className={cn('flex-1', !isTimelineVisible && 'lg:max-w-[calc(100%-3rem)]')}
          />
        )}

        <div className="flex w-full items-start gap-6">
          <TeamPlayersCard
            side="red"
            players={gameState.players.filter(p => p.side === 'red')}
            round={round}
            className="w-[15%]"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-6">
            <WordGrid
              round={round}
              selectedIndices={canGiveClue ? draftIndices : round.currentClue?.wordIndices ?? []}
              isSelectable={canGiveClue && !isCluePending}
              onToggle={handleToggleCard}
            />

            {canGiveClue && onGiveClue && (
              <SecretWordForm
                words={round.words}
                selectedCount={draftIndices.length}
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
                phase={round.phase}
                currentTurn={round.currentTurn}
                canGuess={canGuess && Boolean(onSubmitGuess)}
                onSubmit={guess => onSubmitGuess?.(guess)}
                isPending={isGuessPending}
              />
            )}
          </div>
          <TeamPlayersCard
            side="blue"
            players={gameState.players.filter(p => p.side === 'blue')}
            round={round}
            className="w-[15%]"
          />
        </div>
      </div>
    </GamePlayTimelineLayout>
  )
}
