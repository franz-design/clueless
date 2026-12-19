import type { GameEventInput, GameState, RoundState } from './game-core.logic'
import type { ClueOutcome, ClueResolvedPayload, Side } from './game-event.types'
import { randomUUID } from 'node:crypto'
import { EntityManager } from '@mikro-orm/core'
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common'
import { subHours } from 'date-fns'
import { WordsService } from '../words/words.service'
import {
  AssignPlayerSideByCreatorInput,
  ChooseSideInput,
  CreateGameResponse,
  GameResponse,
  GameStateResponse,
  GiveClueInput,
  JoinGameResponse,
  PublicGameResponse,
  SendChatInput,
  SetRulesSettingsInput,
  SetTimerSettingsInput,
  ShuffleLobbyTeamsInput,
  StartRoundInput,
  SubmitGuessInput,
  TimelineItemResponse,
  TimelinePagination,
  TimelineResponse,
} from './contracts/games.contract'
import { GameEvent } from './entities/game-event.entity'
import { Round } from './entities/round.entity'
import {
  buildHintPattern,
  canPerformAction,
  canStartRound,
  checkGameOver,
  computeGameState,
  computeNextSpy,
  computeScores,
  countSecretWordLetters,
  findRevealedClueEventIds,
  getOppositeSide,
  isGuessCorrect,
  validateClue,
  WINNING_SCORE,
} from './game-core.logic'
import { GameEventType } from './game-event.types'
import { Game } from './games.entity'
import { GamesGateway } from './games.gateway'

const STALE_UNFINISHED_GAME_MAX_AGE_HOURS = 24
const MIN_PLAYERS_PER_GAME = 2
const MAX_PLAYERS_PER_GAME = 16
const DEFAULT_MAX_PLAYERS_PER_GAME = 8

interface PersistEventInput {
  game: Game
  round?: Round | null
  eventType: GameEventType
  payload: object
  triggeredBy: string | null
}

interface ResolveClueInput {
  game: Game
  roundEntity: Round
  state: GameState
  outcome: ClueOutcome
  validatedBy: Side | null
  triggeredBy: string | null
  reason?: 'TIMER'
}

@Injectable()
export class GamesService {
  private readonly logger = new Logger(GamesService.name)
  private readonly adminSpectatorPlayerIds = new Set<string>()
  private readonly turnTimerHandles = new Map<string, ReturnType<typeof setTimeout>>()
  private readonly gameLocks = new Map<string, Promise<unknown>>()

  constructor(
    private readonly em: EntityManager,
    private readonly wordsService: WordsService,
    // eslint-disable-next-line react/no-forward-ref, react/no-useless-forward-ref
    @Inject(forwardRef(() => GamesGateway))
    private readonly gamesGateway: GamesGateway,
  ) {}

  isAdminSpectatorPlayer(playerId: string): boolean {
    return this.adminSpectatorPlayerIds.has(playerId)
  }

  registerAdminSpectator(): string {
    const playerId = randomUUID()
    this.adminSpectatorPlayerIds.add(playerId)
    return playerId
  }

  unregisterAdminSpectatorIfExists(playerId: string): void {
    this.adminSpectatorPlayerIds.delete(playerId)
  }

  unregisterAdminSpectatorOrThrow(playerId: string): void {
    if (!this.adminSpectatorPlayerIds.has(playerId))
      throw new ForbiddenException('Invalid spectator session')
    this.adminSpectatorPlayerIds.delete(playerId)
  }

  /**
   * Closes unfinished games whose `Game.createdAt` is older than 24 hours by appending `GAME_FINISHED`.
   * Intended for the daily cron job.
   */
  async expireStaleUnfinishedGames(): Promise<number> {
    const cutoff = subHours(new Date(), STALE_UNFINISHED_GAME_MAX_AGE_HOURS)
    const games = await this.em.find(Game, { createdAt: { $lt: cutoff } })
    let closed = 0
    for (const game of games) {
      try {
        const events = await this.loadGameEvents(game.id)
        const state = computeGameState(events)
        if (state.status === 'FINISHED')
          continue

        const finishEvent = new GameEvent()
        finishEvent.game = game
        finishEvent.eventType = GameEventType.GAME_FINISHED
        if (state.currentRound) {
          const roundEntity = await this.em.findOne(Round, { id: state.currentRound.id })
          if (roundEntity)
            finishEvent.round = roundEntity
        }
        finishEvent.payload = { reason: 'STALE_SESSION' }
        finishEvent.triggeredBy = null
        await this.em.persistAndFlush(finishEvent)
        await this.emitTimelineItem(game.id, finishEvent)

        const eventsAfter = await this.loadGameEvents(game.id)
        const stateAfter = computeGameState(eventsAfter)
        await this.emitGameState(game.id, stateAfter)
        closed++
      }
      catch (err) {
        this.logger.warn(
          `expireStaleUnfinishedGames: failed for game ${game.id}: ${err instanceof Error ? err.message : String(err)}`,
        )
      }
    }
    return closed
  }

  async listOngoingGamesForAdmin(): Promise<
    { id: string, status: 'LOBBY' | 'PLAYING' | 'FINISHED', creatorPseudo: string, createdAt: string }[]
  > {
    const games = await this.em.find(Game, {}, { orderBy: { createdAt: 'DESC' }, limit: 150 })
    const ongoing: { id: string, status: 'LOBBY' | 'PLAYING' | 'FINISHED', creatorPseudo: string, createdAt: string }[] = []
    for (const game of games) {
      const events = await this.loadGameEvents(game.id)
      const state = computeGameState(events)
      if (state.status === 'FINISHED')
        continue
      ongoing.push({
        id: game.id,
        status: state.status,
        creatorPseudo: game.creatorPseudo,
        createdAt: game.createdAt.toISOString(),
      })
    }
    return ongoing
  }

  async listPublicOngoingGames(): Promise<PublicGameResponse[]> {
    const games = await this.em.find(Game, { isPublic: true }, { orderBy: { createdAt: 'DESC' }, limit: 150 })
    const ongoing: PublicGameResponse[] = []
    for (const game of games) {
      const events = await this.loadGameEvents(game.id)
      const state = computeGameState(events)
      if (state.status === 'FINISHED')
        continue
      ongoing.push({
        id: game.id,
        status: state.status,
        creatorPseudo: game.creatorPseudo,
        createdAt: game.createdAt.toISOString(),
        currentPlayersCount: state.players.length,
        maxPlayers: game.maxPlayers,
      })
    }
    return ongoing
  }

  private assertPlayerCanMutate(playerId: string): void {
    if (this.isAdminSpectatorPlayer(playerId)) {
      throw new ForbiddenException('Spectator session cannot modify the game')
    }
  }

  async createGame(
    pseudo: string,
    options?: { isPublic?: boolean, maxPlayers?: number },
  ): Promise<CreateGameResponse> {
    const creatorToken = randomUUID()
    const playerId = randomUUID()

    const game = new Game()
    game.creatorPseudo = pseudo.trim()
    game.creatorToken = creatorToken
    game.isPublic = options?.isPublic ?? false
    game.maxPlayers = options?.maxPlayers ?? DEFAULT_MAX_PLAYERS_PER_GAME
    if (game.maxPlayers < MIN_PLAYERS_PER_GAME || game.maxPlayers > MAX_PLAYERS_PER_GAME) {
      throw new BadRequestException('maxPlayers must be between 2 and 16')
    }
    await this.em.persistAndFlush(game)

    const gameEvent = new GameEvent()
    gameEvent.game = game
    gameEvent.eventType = GameEventType.GAME_CREATED
    gameEvent.payload = { creatorPseudo: pseudo.trim(), creatorToken }
    await this.em.persistAndFlush(gameEvent)
    await this.emitTimelineItem(game.id, gameEvent)

    const joinEvent = new GameEvent()
    joinEvent.game = game
    joinEvent.eventType = GameEventType.PLAYER_JOINED
    joinEvent.payload = { playerId, playerName: pseudo.trim() }
    joinEvent.triggeredBy = playerId
    await this.em.persistAndFlush(joinEvent)
    await this.emitTimelineItem(game.id, joinEvent)

    const eventsAfterCreate = await this.loadGameEvents(game.id)
    const stateAfterCreate = computeGameState(eventsAfterCreate)
    await this.emitGameState(game.id, stateAfterCreate)
    const gameState = this.buildGameStateResponseFromComputed(stateAfterCreate, eventsAfterCreate, playerId)
    return {
      game: this.mapGameToResponse(game),
      creatorToken,
      playerId,
      gameState,
    }
  }

  async getGame(gameId: string): Promise<GameResponse> {
    const game = await this.em.findOne(Game, { id: gameId })
    if (!game)
      throw new NotFoundException('Game not found')

    return this.mapGameToResponse(game)
  }

  async getGameState(gameId: string, playerId?: string): Promise<GameStateResponse> {
    const game = await this.em.findOne(Game, { id: gameId })
    if (!game)
      throw new NotFoundException('Game not found')

    const events = await this.loadGameEvents(gameId)
    const state = computeGameState(events)
    return this.buildGameStateResponseFromComputed(state, events, playerId)
  }

  private buildGameStateResponseFromComputed(
    state: GameState,
    _events: GameEventInput[],
    playerId?: string,
  ): GameStateResponse {
    return this.mapStateToResponse(state, playerId)
  }

  async joinGame(gameId: string, pseudo: string): Promise<JoinGameResponse> {
    const game = await this.em.findOne(Game, { id: gameId })
    if (!game)
      throw new NotFoundException('Game not found')

    const eventsBeforeJoin = await this.loadGameEvents(gameId)
    const stateBeforeJoin = computeGameState(eventsBeforeJoin)
    if (stateBeforeJoin.status === 'FINISHED')
      throw new BadRequestException('GAME_FINISHED')
    if (stateBeforeJoin.players.length >= game.maxPlayers)
      throw new ConflictException('GAME_FULL')

    const normalizedPseudo = pseudo.trim()

    const playerId = randomUUID()
    const joinEvent = new GameEvent()
    joinEvent.game = game
    joinEvent.eventType = GameEventType.PLAYER_JOINED
    joinEvent.payload = { playerId, playerName: normalizedPseudo }
    joinEvent.triggeredBy = playerId
    await this.em.persistAndFlush(joinEvent)
    await this.emitTimelineItem(gameId, joinEvent)

    let stateAfterJoin = computeGameState(await this.loadGameEvents(gameId))
    if (stateAfterJoin.status === 'LOBBY' && stateAfterJoin.rulesSettings.playMode === 'coop') {
      await this.assignPlayerToSide({ game, playerId, playerName: normalizedPseudo, side: 'coop' })
      stateAfterJoin = computeGameState(await this.loadGameEvents(gameId))
    }
    await this.emitGameState(gameId, stateAfterJoin)
    const gameState = this.buildGameStateResponseFromComputed(stateAfterJoin, await this.loadGameEvents(gameId), playerId)
    return { gameState, playerId }
  }

  async kickPlayer(
    gameId: string,
    playerIdToKick: string,
  ): Promise<GameStateResponse> {
    const game = await this.em.findOne(Game, { id: gameId })
    if (!game)
      throw new NotFoundException('Game not found')

    const events = await this.loadGameEvents(gameId)
    const state = computeGameState(events)

    if (!state.players.some(p => p.id === playerIdToKick))
      throw new BadRequestException('Player not in game')

    const gameEvent = new GameEvent()
    gameEvent.game = game
    gameEvent.eventType = GameEventType.PLAYER_KICKED
    gameEvent.payload = { playerId: playerIdToKick }
    gameEvent.triggeredBy = null
    await this.em.persistAndFlush(gameEvent)
    await this.emitTimelineItem(gameId, gameEvent)

    const eventsAfterKick = await this.loadGameEvents(gameId)
    const stateAfterKick = computeGameState(eventsAfterKick)
    await this.emitGameState(gameId, stateAfterKick)
    return this.buildGameStateResponseFromComputed(stateAfterKick, eventsAfterKick, undefined)
  }

  async leaveGame(gameId: string, playerId: string): Promise<GameStateResponse> {
    this.assertPlayerCanMutate(playerId)

    const game = await this.em.findOne(Game, { id: gameId })
    if (!game)
      throw new NotFoundException('Game not found')

    const events = await this.loadGameEvents(gameId)
    const state = computeGameState(events)

    if (!state.players.some(p => p.id === playerId))
      throw new BadRequestException('Player not in game')

    const gameEvent = new GameEvent()
    gameEvent.game = game
    gameEvent.eventType = GameEventType.PLAYER_LEFT
    gameEvent.payload = { playerId }
    gameEvent.triggeredBy = playerId
    await this.em.persistAndFlush(gameEvent)
    await this.emitTimelineItem(gameId, gameEvent)

    const eventsAfterLeave = await this.loadGameEvents(gameId)
    const stateAfterLeave = computeGameState(eventsAfterLeave)
    await this.emitGameState(gameId, stateAfterLeave)
    return this.buildGameStateResponseFromComputed(stateAfterLeave, eventsAfterLeave, playerId)
  }

  async chooseSide(
    gameId: string,
    playerId: string,
    data: ChooseSideInput,
  ): Promise<GameStateResponse> {
    this.assertPlayerCanMutate(playerId)

    const game = await this.em.findOne(Game, { id: gameId })
    if (!game)
      throw new NotFoundException('Game not found')

    const events = await this.loadGameEvents(gameId)
    const state = computeGameState(events)

    const player = state.players.find(p => p.id === playerId)
    if (!player)
      throw new BadRequestException('Player not in game')

    if (state.status !== 'LOBBY')
      throw new BadRequestException('Team choice is only available in the lobby')
    this.assertSideMatchesPlayMode(state.rulesSettings.playMode, data.side)

    const gameEvent = new GameEvent()
    gameEvent.game = game
    gameEvent.eventType = GameEventType.PLAYER_CHOSE_SIDE
    gameEvent.payload = {
      playerId,
      playerName: player.name,
      side: data.side,
    }
    gameEvent.triggeredBy = playerId
    await this.em.persistAndFlush(gameEvent)
    await this.emitTimelineItem(gameId, gameEvent)

    const eventsAfterChooseSide = await this.loadGameEvents(gameId)
    const stateAfterChooseSide = computeGameState(eventsAfterChooseSide)
    await this.emitGameState(gameId, stateAfterChooseSide)
    return this.buildGameStateResponseFromComputed(stateAfterChooseSide, eventsAfterChooseSide, playerId)
  }

  async assignPlayerSideByCreator(
    gameId: string,
    targetPlayerId: string,
    data: AssignPlayerSideByCreatorInput,
  ): Promise<GameStateResponse> {
    const { side } = data
    const game = await this.em.findOne(Game, { id: gameId })
    if (!game)
      throw new NotFoundException('Game not found')

    const events = await this.loadGameEvents(gameId)
    const state = computeGameState(events)

    if (state.status !== 'PLAYING')
      throw new BadRequestException('Players can only be assigned by the host while a round is in progress')

    const player = state.players.find(p => p.id === targetPlayerId)
    if (!player)
      throw new BadRequestException('Player not in game')
    if (player.side)
      throw new BadRequestException('Player already has a team')
    this.assertSideMatchesPlayMode(state.currentRound?.rules.playMode ?? state.rulesSettings.playMode, side)

    const gameEvent = new GameEvent()
    gameEvent.game = game
    gameEvent.eventType = GameEventType.PLAYER_CHOSE_SIDE
    gameEvent.payload = {
      playerId: targetPlayerId,
      playerName: player.name,
      side,
    }
    gameEvent.triggeredBy = targetPlayerId
    await this.em.persistAndFlush(gameEvent)
    await this.emitTimelineItem(gameId, gameEvent)

    const eventsAfter = await this.loadGameEvents(gameId)
    const stateAfter = computeGameState(eventsAfter)
    await this.emitGameState(gameId, stateAfter)
    return this.buildGameStateResponseFromComputed(stateAfter, eventsAfter, undefined)
  }

  async shuffleLobbyTeams(
    gameId: string,
    _data: ShuffleLobbyTeamsInput,
  ): Promise<GameStateResponse> {
    const game = await this.em.findOne(Game, { id: gameId })
    if (!game)
      throw new NotFoundException('Game not found')

    const events = await this.loadGameEvents(gameId)
    const state = computeGameState(events)

    if (state.status !== 'LOBBY')
      throw new BadRequestException('Teams can only be shuffled in the lobby')
    if (state.rulesSettings.playMode === 'coop')
      throw new BadRequestException('Teams cannot be shuffled in cooperative mode')

    const roster = [...state.players]
    if (roster.length === 0)
      throw new BadRequestException('No players to assign')

    for (let i = roster.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[roster[i], roster[j]] = [roster[j], roster[i]]
    }

    const n = roster.length
    const redGetsMore = Math.random() < 0.5
    const redCount = redGetsMore ? Math.ceil(n / 2) : Math.floor(n / 2)

    for (let index = 0; index < roster.length; index++) {
      const player = roster[index]
      const side: Side = index < redCount ? 'red' : 'blue'
      const gameEvent = new GameEvent()
      gameEvent.game = game
      gameEvent.eventType = GameEventType.PLAYER_CHOSE_SIDE
      gameEvent.payload = {
        playerId: player.id,
        playerName: player.name,
        side,
      }
      gameEvent.triggeredBy = player.id
      await this.em.persistAndFlush(gameEvent)
      await this.emitTimelineItem(gameId, gameEvent)
    }

    const eventsAfter = await this.loadGameEvents(gameId)
    const stateAfter = computeGameState(eventsAfter)
    await this.emitGameState(gameId, stateAfter)
    return this.buildGameStateResponseFromComputed(stateAfter, eventsAfter, undefined)
  }

  async designateSpy(gameId: string, playerId: string): Promise<GameStateResponse> {
    this.assertPlayerCanMutate(playerId)

    const game = await this.em.findOne(Game, { id: gameId })
    if (!game)
      throw new NotFoundException('Game not found')

    const events = await this.loadGameEvents(gameId)
    const state = computeGameState(events)

    const player = state.players.find(p => p.id === playerId)
    if (!player)
      throw new BadRequestException('Player not in game')
    const side = await this.ensurePlayerSideForSpy({ game, state, player })

    const gameEvent = new GameEvent()
    gameEvent.game = game
    gameEvent.eventType = GameEventType.PLAYER_DESIGNATED_SPY
    gameEvent.payload = {
      playerId,
      playerName: player.name,
      side,
    }
    gameEvent.triggeredBy = playerId
    await this.em.persistAndFlush(gameEvent)
    await this.emitTimelineItem(gameId, gameEvent)

    const eventsAfterDesignateSpy = await this.loadGameEvents(gameId)
    const stateAfterDesignateSpy = computeGameState(eventsAfterDesignateSpy)
    await this.emitGameState(gameId, stateAfterDesignateSpy)
    return this.buildGameStateResponseFromComputed(stateAfterDesignateSpy, eventsAfterDesignateSpy, playerId)
  }

  async designatePlayerAsSpy(
    gameId: string,
    targetPlayerId: string,
  ): Promise<GameStateResponse> {
    const game = await this.em.findOne(Game, { id: gameId })
    if (!game)
      throw new NotFoundException('Game not found')

    const events = await this.loadGameEvents(gameId)
    const state = computeGameState(events)

    const player = state.players.find(p => p.id === targetPlayerId)
    if (!player)
      throw new BadRequestException('Player not in game')
    const side = await this.ensurePlayerSideForSpy({ game, state, player })

    const gameEvent = new GameEvent()
    gameEvent.game = game
    gameEvent.eventType = GameEventType.PLAYER_DESIGNATED_SPY
    gameEvent.payload = {
      playerId: targetPlayerId,
      playerName: player.name,
      side,
    }
    gameEvent.triggeredBy = targetPlayerId
    await this.em.persistAndFlush(gameEvent)
    await this.emitTimelineItem(gameId, gameEvent)

    const eventsAfterDesignateTarget = await this.loadGameEvents(gameId)
    const stateAfterDesignateTarget = computeGameState(eventsAfterDesignateTarget)
    await this.emitGameState(gameId, stateAfterDesignateTarget)
    return this.buildGameStateResponseFromComputed(stateAfterDesignateTarget, eventsAfterDesignateTarget, undefined)
  }

  async setTimerSettings(
    gameId: string,
    data: SetTimerSettingsInput,
  ): Promise<GameStateResponse> {
    const game = await this.em.findOne(Game, { id: gameId })
    if (!game)
      throw new NotFoundException('Game not found')

    const events = await this.loadGameEvents(gameId)
    const state = computeGameState(events)

    if (state.status !== 'LOBBY')
      throw new BadRequestException('Timer settings can only be changed in the lobby')

    const gameEvent = new GameEvent()
    gameEvent.game = game
    gameEvent.eventType = GameEventType.GAME_TIMER_SETTINGS
    gameEvent.payload = {
      isEnabled: data.isEnabled,
      durationSeconds: data.durationSeconds,
    }
    gameEvent.triggeredBy = null
    await this.em.persistAndFlush(gameEvent)
    await this.emitTimelineItem(gameId, gameEvent)

    const eventsAfter = await this.loadGameEvents(gameId)
    const stateAfter = computeGameState(eventsAfter)
    await this.emitGameState(gameId, stateAfter)
    return this.buildGameStateResponseFromComputed(stateAfter, eventsAfter, undefined)
  }

  async setRulesSettings(
    gameId: string,
    data: SetRulesSettingsInput,
  ): Promise<GameStateResponse> {
    const game = await this.findGameOrThrow(gameId)
    const state = computeGameState(await this.loadGameEvents(gameId))
    if (state.status !== 'LOBBY')
      throw new BadRequestException('Rules settings can only be changed in the lobby')

    const { attemptsCount, difficulty, minCardsPerClue, spyRotation, playMode } = data
    await this.persistEvent({
      game,
      eventType: GameEventType.GAME_RULES_SETTINGS,
      payload: {
        attemptsCount,
        difficulty,
        minCardsPerClue,
        spyRotation: playMode === 'coop' ? true : spyRotation,
        playMode,
      },
      triggeredBy: null,
    })
    if (playMode === 'coop')
      await this.assignAllPlayersToCoop(game)
    return this.emitAndBuildResponse(gameId)
  }

  async startRound(
    gameId: string,
    playerId: string,
    data?: StartRoundInput,
  ): Promise<GameStateResponse> {
    this.assertPlayerCanMutate(playerId)

    const game = await this.em.findOne(Game, { id: gameId })
    if (!game)
      throw new NotFoundException('Game not found')

    let events = await this.loadGameEvents(gameId)
    let state = computeGameState(events)

    if (state.status === 'PLAYING')
      throw new BadRequestException('Round already in progress')
    if (!canStartRound(state))
      throw new BadRequestException('The lobby is not ready to start')

    if (data?.timerSettings) {
      if (state.status !== 'LOBBY')
        throw new BadRequestException('Timer settings can only be applied from the lobby')
      if (game.creatorToken !== data.timerSettings.creatorToken)
        throw new ForbiddenException('Only the game creator can set timer settings')

      const timerEvent = new GameEvent()
      timerEvent.game = game
      timerEvent.eventType = GameEventType.GAME_TIMER_SETTINGS
      timerEvent.payload = {
        isEnabled: data.timerSettings.isEnabled,
        durationSeconds: data.timerSettings.durationSeconds,
      }
      timerEvent.triggeredBy = null
      await this.em.persistAndFlush(timerEvent)
      await this.emitTimelineItem(gameId, timerEvent)

      events = await this.loadGameEvents(gameId)
      state = computeGameState(events)
    }

    const wordCount = data?.wordCount ?? 25
    const wordsResult = await this.wordsService.getRandomWords({
      count: wordCount,
      categorySlug: data?.wordCategorySlug,
      categorySlugs: data?.wordCategorySlugs,
      customWords: data?.customWords,
    })
    const words = wordsResult.map(w => w.label)
    const order = state.currentRound ? state.currentRound.order + 1 : 1
    const startingSide: Side = state.rulesSettings.playMode === 'coop'
      ? 'coop'
      : (order % 2 === 0 ? 'blue' : 'red')
    const turnStartedAt = this.buildTurnStartedAt(state)

    const round = new Round()
    round.game = game
    round.order = order
    round.words = words
    await this.em.persistAndFlush(round)

    const gameEvent = new GameEvent()
    gameEvent.game = game
    gameEvent.round = round
    gameEvent.eventType = GameEventType.ROUND_STARTED
    gameEvent.payload = {
      words,
      order,
      startingSide,
      rules: state.rulesSettings,
      turnStartedAt,
    }
    gameEvent.triggeredBy = playerId
    await this.em.persistAndFlush(gameEvent)
    await this.emitTimelineItem(gameId, gameEvent)

    const eventsAfterStartRound = await this.loadGameEvents(gameId)
    const stateAfterStartRound = computeGameState(eventsAfterStartRound)
    await this.emitGameState(gameId, stateAfterStartRound)
    this.syncTurnTimer(gameId)
    return this.buildGameStateResponseFromComputed(stateAfterStartRound, eventsAfterStartRound, playerId)
  }

  async giveClue(
    gameId: string,
    playerId: string,
    data: GiveClueInput,
  ): Promise<GameStateResponse> {
    this.assertPlayerCanMutate(playerId)
    return this.runExclusive(gameId, async () => {
      const game = await this.findGameOrThrow(gameId)
      await this.enforceTurnTimerIfExpired(gameId)
      const state = computeGameState(await this.loadGameEvents(gameId))

      if (!canPerformAction(state, { type: 'giveClue' }, playerId))
        throw new ForbiddenException('Cannot give clue')

      const round = state.currentRound!
      const secretWord = data.secretWord.trim()
      const validation = validateClue({
        words: round.words,
        validatedCards: round.validatedCards,
        minCardsPerClue: round.rules.minCardsPerClue,
        wordIndices: data.wordIndices,
        secretWord,
      })
      if (!validation.isValid)
        throw new BadRequestException(validation.error)

      const player = state.players.find(p => p.id === playerId)!
      await this.persistEvent({
        game,
        round: await this.findRoundOrThrow(round.id),
        eventType: GameEventType.CLUE_GIVEN,
        payload: {
          playerName: player.name,
          wordIndices: data.wordIndices,
          words: data.wordIndices.map(index => round.words[index]),
          secretWord,
          letterCount: countSecretWordLetters(secretWord),
          pattern: buildHintPattern({ secretWord, difficulty: round.rules.difficulty }),
          turnStartedAt: this.buildTurnStartedAt(state),
        },
        triggeredBy: playerId,
      })

      const response = await this.emitAndBuildResponse(gameId, playerId)
      this.syncTurnTimer(gameId)
      return response
    })
  }

  async submitGuess(
    gameId: string,
    playerId: string,
    data: SubmitGuessInput,
  ): Promise<GameStateResponse> {
    this.assertPlayerCanMutate(playerId)
    return this.runExclusive(gameId, async () => {
      const game = await this.findGameOrThrow(gameId)
      await this.enforceTurnTimerIfExpired(gameId)
      const state = computeGameState(await this.loadGameEvents(gameId))

      if (!canPerformAction(state, { type: 'submitGuess' }, playerId))
        throw new ForbiddenException('Cannot guess')

      const round = state.currentRound!
      const clue = round.currentClue!
      const player = state.players.find(p => p.id === playerId)!
      const guessingPhase = round.phase as 'GUESS' | 'STEAL'
      const isCorrect = isGuessCorrect({ guess: data.guess, secretWord: clue.secretWord })
      const roundEntity = await this.findRoundOrThrow(round.id)

      await this.persistEvent({
        game,
        round: roundEntity,
        eventType: GameEventType.GUESS_SUBMITTED,
        payload: {
          playerId,
          playerName: player.name,
          side: player.side,
          guess: data.guess.trim(),
          isCorrect,
          phase: guessingPhase,
        },
        triggeredBy: playerId,
      })

      if (isCorrect) {
        await this.resolveClue({
          game,
          roundEntity,
          state,
          outcome: guessingPhase === 'GUESS' ? 'found' : 'stolen',
          validatedBy: player.side!,
          triggeredBy: playerId,
        })
      }
      else if (guessingPhase === 'STEAL') {
        await this.resolveClue({ game, roundEntity, state, outcome: 'failed', validatedBy: null, triggeredBy: playerId })
      }
      else if (clue.attemptsRemaining <= 1) {
        // Coop has no steal: running out of attempts fails the clue.
        if (round.rules.playMode === 'coop')
          await this.resolveClue({ game, roundEntity, state, outcome: 'failed', validatedBy: null, triggeredBy: playerId })
        else
          await this.startSteal({ game, roundEntity, state, reason: 'ATTEMPTS_EXHAUSTED' })
      }

      const response = await this.emitAndBuildResponse(gameId, playerId)
      this.syncTurnTimer(gameId)
      return response
    })
  }

  async passGuess(gameId: string, playerId: string): Promise<GameStateResponse> {
    this.assertPlayerCanMutate(playerId)
    return this.runExclusive(gameId, async () => {
      const game = await this.findGameOrThrow(gameId)
      await this.enforceTurnTimerIfExpired(gameId)
      const state = computeGameState(await this.loadGameEvents(gameId))

      if (!canPerformAction(state, { type: 'passGuess' }, playerId))
        throw new ForbiddenException('Cannot pass')

      const round = state.currentRound!
      const roundEntity = await this.findRoundOrThrow(round.id)
      if (round.phase === 'GUESS' && round.rules.playMode !== 'coop')
        await this.startSteal({ game, roundEntity, state, reason: 'PASS' })
      else
        await this.resolveClue({ game, roundEntity, state, outcome: 'failed', validatedBy: null, triggeredBy: playerId })

      const response = await this.emitAndBuildResponse(gameId, playerId)
      this.syncTurnTimer(gameId)
      return response
    })
  }

  private async startSteal({ game, roundEntity, state, reason }: {
    game: Game
    roundEntity: Round
    state: GameState
    reason: 'ATTEMPTS_EXHAUSTED' | 'TIMER' | 'PASS'
  }): Promise<void> {
    await this.persistEvent({
      game,
      round: roundEntity,
      eventType: GameEventType.STEAL_STARTED,
      payload: {
        stealingSide: getOppositeSide(state.currentRound!.currentTurn),
        reason,
        turnStartedAt: this.buildTurnStartedAt(state),
      },
      triggeredBy: null,
    })
  }

  /**
   * Closes the current clue, then ends the game if a score can no longer be caught up,
   * or rotates the spymaster of the side whose turn just ended.
   */
  private async resolveClue({
    game,
    roundEntity,
    state,
    outcome,
    validatedBy,
    triggeredBy,
    reason,
  }: ResolveClueInput): Promise<void> {
    const round = state.currentRound!
    const clue = round.currentClue!
    const payload: ClueResolvedPayload = {
      outcome,
      clueSide: round.currentTurn,
      validatedBy,
      wordIndices: clue.wordIndices,
      words: clue.wordIndices.map(index => round.words[index]),
      ...(outcome === 'failed' ? {} : { secretWord: clue.secretWord }),
      ...(reason ? { reason } : {}),
      nextTurnStartedAt: this.buildTurnStartedAt(state),
    }
    await this.persistEvent({ game, round: roundEntity, eventType: GameEventType.CLUE_RESOLVED, payload, triggeredBy })
    await this.endTurn({ game, roundEntity, endedSide: round.currentTurn })
  }

  private async endTurn({ game, roundEntity, endedSide }: {
    game: Game
    roundEntity: Round
    endedSide: Side
  }): Promise<void> {
    const state = computeGameState(await this.loadGameEvents(game.id))
    const round = state.currentRound!
    const gameOver = checkGameOver({
      wordCount: round.words.length,
      minCardsPerClue: round.rules.minCardsPerClue,
      validatedCards: round.validatedCards,
      resolvedClues: round.resolvedClues,
      playMode: round.rules.playMode,
    })

    if (gameOver.isOver) {
      await this.persistEvent({
        game,
        round: roundEntity,
        eventType: GameEventType.GAME_FINISHED,
        payload: { winningSide: gameOver.winningSide, isDraw: gameOver.isDraw, scores: gameOver.scores },
        triggeredBy: null,
      })
      return
    }

    if (!round.rules.spyRotation)
      return
    const nextSpy = computeNextSpy({ players: state.players, side: endedSide })
    if (!nextSpy || nextSpy.isSpy)
      return
    await this.persistEvent({
      game,
      round: roundEntity,
      eventType: GameEventType.PLAYER_DESIGNATED_SPY,
      payload: { playerId: nextSpy.id, playerName: nextSpy.name, side: endedSide, reason: 'ROTATION' },
      triggeredBy: null,
    })
  }

  async restartGame(gameId: string, playerId: string): Promise<GameStateResponse> {
    this.assertPlayerCanMutate(playerId)

    const game = await this.em.findOne(Game, { id: gameId })
    if (!game)
      throw new NotFoundException('Game not found')

    this.cancelTurnTimer(gameId)

    const gameEvent = new GameEvent()
    gameEvent.game = game
    gameEvent.eventType = GameEventType.GAME_RESTARTED
    gameEvent.payload = {}
    gameEvent.triggeredBy = playerId
    await this.em.persistAndFlush(gameEvent)
    await this.emitTimelineItem(gameId, gameEvent)

    const eventsAfterRestart = await this.loadGameEvents(gameId)
    const stateAfterRestart = computeGameState(eventsAfterRestart)
    await this.emitGameState(gameId, stateAfterRestart)
    return this.buildGameStateResponseFromComputed(stateAfterRestart, eventsAfterRestart, playerId)
  }

  async sendChatMessage(
    gameId: string,
    playerId: string,
    data: SendChatInput,
  ): Promise<void> {
    this.assertPlayerCanMutate(playerId)

    const game = await this.em.findOne(Game, { id: gameId })
    if (!game)
      throw new NotFoundException('Game not found')

    const events = await this.loadGameEvents(gameId)
    const state = computeGameState(events)

    const player = state.players.find(p => p.id === playerId)
    if (!player)
      throw new BadRequestException('Player not in game')

    if (state.status === 'PLAYING' && !player.side) {
      throw new ForbiddenException(
        'Cannot send chat until the host assigns you to a team',
      )
    }

    const content = data.content.trim()
    if (!content)
      throw new BadRequestException('Chat message cannot be empty')

    const gameEvent = new GameEvent()
    gameEvent.game = game
    if (state.currentRound) {
      const roundEntity = await this.em.findOne(Round, { id: state.currentRound.id })
      if (roundEntity)
        gameEvent.round = roundEntity
    }
    gameEvent.eventType = GameEventType.CHAT_MESSAGE
    gameEvent.payload = {
      playerId,
      playerName: player.name,
      content,
      ...(player.side ? { side: player.side } : {}),
    }
    gameEvent.triggeredBy = playerId
    await this.em.persistAndFlush(gameEvent)

    await this.emitTimelineItem(gameId, gameEvent)
  }

  async getTimeline(
    gameId: string,
    pagination: TimelinePagination & { roundId?: string },
    viewerId?: string,
  ): Promise<TimelineResponse> {
    const game = await this.em.findOne(Game, { id: gameId })
    if (!game)
      throw new NotFoundException('Game not found')

    const filter: { game: string, round?: { id: string } } = { game: gameId }
    if (pagination.roundId) {
      filter.round = { id: pagination.roundId }
    }
    else {
      return {
        data: [],
        meta: {
          itemCount: 0,
          pageSize: pagination.pageSize,
          offset: pagination.offset,
          hasMore: false,
        },
      }
    }

    const [events, total] = await this.em.findAndCount(
      GameEvent,
      filter,
      {
        orderBy: { createdAt: 'ASC' },
        populate: ['round'],
        limit: pagination.pageSize,
        offset: pagination.offset,
      },
    )

    const clueEvents = await this.em.find(
      GameEvent,
      { ...filter, eventType: { $in: [GameEventType.CLUE_GIVEN, GameEventType.CLUE_RESOLVED] } },
      { orderBy: { createdAt: 'ASC' } },
    )
    const revealedClueEventIds = findRevealedClueEventIds(clueEvents)
    const data: TimelineItemResponse[] = events.map(e => this.mapEventToTimelineItem(e, { viewerId, revealedClueEventIds }))

    return {
      data,
      meta: {
        itemCount: data.length,
        pageSize: pagination.pageSize,
        offset: pagination.offset,
        hasMore: pagination.offset + data.length < total,
      },
    }
  }

  private canSeeSecretWord(viewerId: string | undefined, authorId: string | null | undefined): boolean {
    if (!viewerId)
      return false
    return viewerId === authorId || this.isAdminSpectatorPlayer(viewerId)
  }

  private mapEventToTimelineItem(
    event: GameEvent,
    { viewerId: _viewerId, revealedClueEventIds: _revealedClueEventIds }: { viewerId?: string, revealedClueEventIds: Set<string> },
  ): TimelineItemResponse {
    const type = event.eventType === GameEventType.CHAT_MESSAGE ? 'chat' : 'event'
    const { secretWord: _secretWord, ...publicPayload } = event.payload
    const payload = event.eventType === GameEventType.CLUE_GIVEN ? publicPayload : event.payload

    return {
      id: event.id,
      type,
      eventType: type === 'event' ? event.eventType : undefined,
      payload,
      triggeredBy: event.triggeredBy ?? null,
      playerName: payload.playerName as string | undefined,
      createdAt: event.createdAt.toISOString(),
      roundId: event.round?.id ?? null,
    }
  }

  private async emitTimelineItem(gameId: string, event: GameEvent): Promise<void> {
    try {
      const revealedClueEventIds = new Set<string>()
      await this.gamesGateway.broadcastTimelineItem(
        gameId,
        viewerId => this.mapEventToTimelineItem(event, { viewerId, revealedClueEventIds }),
      )
    }
    catch {
      // Ignore emit errors
    }
  }

  private async loadGameEvents(gameId: string): Promise<GameEventInput[]> {
    const events = await this.em.find(
      GameEvent,
      { game: gameId },
      { orderBy: { createdAt: 'ASC' }, populate: ['round'] },
    )

    return events.map(e => ({
      id: e.id,
      gameId: e.game.id,
      roundId: e.round?.id ?? null,
      eventType: e.eventType,
      payload: e.payload as Record<string, unknown>,
      triggeredBy: e.triggeredBy ?? null,
      createdAt: e.createdAt,
    }))
  }

  private async findGameOrThrow(gameId: string): Promise<Game> {
    const game = await this.em.findOne(Game, { id: gameId })
    if (!game)
      throw new NotFoundException('Game not found')
    return game
  }

  private async findRoundOrThrow(roundId: string): Promise<Round> {
    const round = await this.em.findOne(Round, { id: roundId })
    if (!round)
      throw new NotFoundException('Round not found')
    return round
  }

  private async persistEvent({ game, round, eventType, payload, triggeredBy }: PersistEventInput): Promise<GameEvent> {
    const gameEvent = new GameEvent()
    gameEvent.game = game
    if (round)
      gameEvent.round = round
    gameEvent.eventType = eventType
    gameEvent.payload = payload as Record<string, unknown>
    gameEvent.triggeredBy = triggeredBy
    await this.em.persistAndFlush(gameEvent)
    await this.emitTimelineItem(game.id, gameEvent)
    return gameEvent
  }

  private async emitAndBuildResponse(gameId: string, playerId?: string): Promise<GameStateResponse> {
    const state = computeGameState(await this.loadGameEvents(gameId))
    await this.emitGameState(gameId, state)
    return this.mapStateToResponse(state, playerId)
  }

  private buildTurnStartedAt(state: GameState): string | null {
    return state.timerSettings?.isEnabled ? new Date().toISOString() : null
  }

  /**
   * Serializes play mutations per game so that concurrent guesses are evaluated
   * against the phase left by the previous one (single API instance).
   */
  private async runExclusive<T>(gameId: string, task: () => Promise<T>): Promise<T> {
    const previous = this.gameLocks.get(gameId) ?? Promise.resolve()
    const current = previous.catch(() => undefined).then(task)
    this.gameLocks.set(gameId, current)
    try {
      return await current
    }
    finally {
      if (this.gameLocks.get(gameId) === current)
        this.gameLocks.delete(gameId)
    }
  }

  private cancelTurnTimer(gameId: string): void {
    const handle = this.turnTimerHandles.get(gameId)
    if (handle !== undefined) {
      clearTimeout(handle)
      this.turnTimerHandles.delete(gameId)
    }
  }

  private syncTurnTimer(gameId: string): void {
    this.cancelTurnTimer(gameId)
    void this.scheduleTurnTimer(gameId)
  }

  private async scheduleTurnTimer(gameId: string): Promise<void> {
    const events = await this.loadGameEvents(gameId)
    const state = computeGameState(events)
    if (state.status !== 'PLAYING' || !state.currentRound?.turnStartedAt || !state.timerSettings?.isEnabled)
      return
    const deadlineMs = new Date(state.currentRound.turnStartedAt).getTime() + state.timerSettings.durationSeconds * 1000
    const delay = Math.max(0, deadlineMs - Date.now())
    const expectedAt = state.currentRound.turnStartedAt
    const handle = setTimeout(() => {
      void this.handleTurnTimerElapsed(gameId, expectedAt)
    }, delay)
    this.turnTimerHandles.set(gameId, handle)
  }

  private async handleTurnTimerElapsed(
    gameId: string,
    expectedTurnStartedAt: string | null,
  ): Promise<void> {
    this.turnTimerHandles.delete(gameId)
    await this.runExclusive(gameId, async () => {
      const state = computeGameState(await this.loadGameEvents(gameId))
      if (state.status !== 'PLAYING' || !state.currentRound)
        return
      if (state.currentRound.turnStartedAt !== expectedTurnStartedAt)
        return
      await this.enforceTurnTimerIfExpired(gameId)
    })
  }

  /**
   * Timer expiry fails the current phase: CLUE passes the turn, GUESS opens the steal, STEAL fails the clue.
   * Callers must hold the game lock.
   */
  private async enforceTurnTimerIfExpired(gameId: string): Promise<void> {
    const state = computeGameState(await this.loadGameEvents(gameId))
    const round = state.currentRound
    if (state.status !== 'PLAYING' || !round || !this.isTurnDeadlinePassed(state, round))
      return

    const game = await this.findGameOrThrow(gameId)
    const roundEntity = await this.findRoundOrThrow(round.id)
    if (round.phase === 'GUESS' && round.rules.playMode === 'coop') {
      await this.resolveClue({ game, roundEntity, state, outcome: 'failed', validatedBy: null, triggeredBy: null, reason: 'TIMER' })
    }
    else if (round.phase === 'GUESS') {
      await this.startSteal({ game, roundEntity, state, reason: 'TIMER' })
    }
    else if (round.phase === 'STEAL') {
      await this.resolveClue({ game, roundEntity, state, outcome: 'failed', validatedBy: null, triggeredBy: null, reason: 'TIMER' })
    }
    else {
      await this.persistEvent({
        game,
        round: roundEntity,
        eventType: GameEventType.TURN_PASSED,
        payload: { nextTurn: round.rules.playMode === 'coop' ? 'coop' : getOppositeSide(round.currentTurn), reason: 'TIMER', nextTurnStartedAt: this.buildTurnStartedAt(state) },
        triggeredBy: null,
      })
      await this.endTurn({ game, roundEntity, endedSide: round.currentTurn })
    }

    await this.emitGameState(gameId, computeGameState(await this.loadGameEvents(gameId)))
    this.syncTurnTimer(gameId)
  }

  private isTurnDeadlinePassed(state: GameState, round: RoundState): boolean {
    const timerSettings = state.timerSettings
    if (!timerSettings?.isEnabled || !round.turnStartedAt)
      return false
    const deadlineMs = new Date(round.turnStartedAt).getTime() + timerSettings.durationSeconds * 1000
    return Date.now() >= deadlineMs
  }

  private mapGameToResponse(game: Game): GameResponse {
    return {
      id: game.id,
      creatorPseudo: game.creatorPseudo,
      isPublic: game.isPublic,
      maxPlayers: game.maxPlayers,
      createdAt: game.createdAt,
    }
  }

  private async emitGameState(gameId: string, state: GameState): Promise<void> {
    try {
      await this.gamesGateway.broadcastGameState(gameId, playerId => this.mapStateToResponse(state, playerId))
    }
    catch {
      // Ignore emit errors (e.g. no clients in room)
    }
  }

  private mapStateToResponse(state: GameState, viewerId?: string): GameStateResponse {
    return {
      status: state.status,
      players: state.players.map(p => ({
        id: p.id,
        name: p.name,
        side: p.side ?? null,
        isSpy: p.isSpy,
      })),
      currentRound: state.currentRound ? this.mapRoundToResponse(state.currentRound, viewerId) : null,
      winningSide: state.winningSide ?? null,
      isDraw: state.isDraw ?? false,
      timerSettings: state.timerSettings ?? null,
      rulesSettings: state.rulesSettings,
    }
  }

  private mapRoundToResponse(round: RoundState, viewerId?: string): NonNullable<GameStateResponse['currentRound']> {
    const { currentClue, resolvedClues, validatedCards, ...rest } = round
    const mapCurrentClue = (clue: NonNullable<RoundState['currentClue']>): NonNullable<NonNullable<GameStateResponse['currentRound']>['currentClue']> => {
      const { secretWord, ...publicClue } = clue
      return this.canSeeSecretWord(viewerId, clue.spyId) ? { ...publicClue, secretWord } : publicClue
    }
    return {
      ...rest,
      currentClue: currentClue ? mapCurrentClue(currentClue) : null,
      validatedCards,
      resolvedClues: resolvedClues.map(({ spyId: _spyId, ...resolvedClue }) => resolvedClue),
      scores: computeScores(resolvedClues),
      remainingCount: round.words.length - validatedCards.length,
      winningScore: WINNING_SCORE,
    }
  }

  private assertSideMatchesPlayMode(playMode: GameState['rulesSettings']['playMode'], side: Side): void {
    if (playMode === 'coop' && side !== 'coop')
      throw new BadRequestException('Cooperative mode only uses the coop side')
    if (playMode === 'teams' && side === 'coop')
      throw new BadRequestException('Teams mode only uses red or blue')
  }

  private async assignPlayerToSide({ game, playerId, playerName, side }: {
    game: Game
    playerId: string
    playerName: string
    side: Side
  }): Promise<void> {
    await this.persistEvent({
      game,
      eventType: GameEventType.PLAYER_CHOSE_SIDE,
      payload: { playerId, playerName, side },
      triggeredBy: playerId,
    })
  }

  private async assignAllPlayersToCoop(game: Game): Promise<void> {
    const state = computeGameState(await this.loadGameEvents(game.id))
    for (const player of state.players) {
      if (player.side === 'coop')
        continue
      await this.assignPlayerToSide({ game, playerId: player.id, playerName: player.name, side: 'coop' })
    }
  }

  private async ensurePlayerSideForSpy({ game, state, player }: {
    game: Game
    state: GameState
    player: GameState['players'][number]
  }): Promise<Side> {
    if (player.side)
      return player.side
    if (state.rulesSettings.playMode !== 'coop')
      throw new BadRequestException('Player must choose a side first')
    await this.assignPlayerToSide({ game, playerId: player.id, playerName: player.name, side: 'coop' })
    return 'coop'
  }
}
