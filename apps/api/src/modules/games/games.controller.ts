import {
  PaginationParams,
  TypedBody,
  TypedController,
  TypedParam,
  TypedRoute,
} from '@lonestone/nzoth/server'
import {
  ForbiddenException,
  Headers,
  Query,
} from '@nestjs/common'
import { z } from 'zod'
import { OptionalPlayerId, PlayerId } from '../../common/decorators/player-id.decorator'
import { config } from '../../config/env.config'
import { isAdminSpectatorTokenValid } from './admin-spectator-token.util'
import {
  adminOngoingGamesResponseSchema,
  adminUnwatchOkSchema,
  adminWatchResponseSchema,
  assignPlayerSideByCreatorSchema,
  chooseSideSchema,
  CreateGameInput,
  createGameResponseSchema,
  createGameSchema,
  DesignatePlayerAsSpyInput,
  designatePlayerAsSpySchema,
  gameStateSchema,
  GiveClueInput,
  giveClueSchema,
  JoinGameInput,
  joinGameResponseSchema,
  joinGameSchema,
  KickPlayerInput,
  kickPlayerSchema,
  publicGamesResponseSchema,
  sendChatSchema,
  SetRulesSettingsInput,
  setRulesSettingsSchema,
  SetTimerSettingsInput,
  setTimerSettingsSchema,
  ShuffleLobbyTeamsInput,
  shuffleLobbyTeamsSchema,
  StartRoundInput,
  startRoundSchema,
  SubmitGuessInput,
  submitGuessSchema,
  TimelinePagination,
  timelinePaginationSchema,
  timelineResponseSchema,
} from './contracts/games.contract'
import { GamesService } from './games.service'
import { CreatorAuth } from './guards/creator-auth.guard'

@TypedController('games', undefined, {
  tags: ['Games'],
})
export class GamesController {
  constructor(private readonly gamesService: GamesService) {}

  private assertAdminSpectatorEnabled(): void {
    if (!config.adminSpectatorToken)
      throw new ForbiddenException('Admin spectator API is disabled')
  }

  private assertAdminToken(headerValue: string | undefined): void {
    this.assertAdminSpectatorEnabled()
    if (!isAdminSpectatorTokenValid(headerValue, config.adminSpectatorToken))
      throw new ForbiddenException('Invalid admin token')
  }

  @TypedRoute.Get('admin/ongoing', adminOngoingGamesResponseSchema)
  async listAdminOngoingGames(
    @Headers('x-admin-token') adminToken: string | undefined,
  ) {
    this.assertAdminToken(adminToken)
    return await this.gamesService.listOngoingGamesForAdmin()
  }

  @TypedRoute.Post(':id/admin/watch', adminWatchResponseSchema)
  async adminWatchGame(
    @TypedParam('id', z.uuid()) id: string,
    @Headers('x-admin-token') adminToken: string | undefined,
  ) {
    this.assertAdminToken(adminToken)
    await this.gamesService.getGame(id)
    const playerId = this.gamesService.registerAdminSpectator()
    return { playerId }
  }

  @TypedRoute.Post(':id/admin/unwatch', adminUnwatchOkSchema)
  async adminUnwatchGame(
    @PlayerId() playerId: string,
    @TypedParam('id', z.uuid()) id: string,
    @Headers('x-admin-token') adminToken: string | undefined,
  ) {
    this.assertAdminToken(adminToken)
    await this.gamesService.getGame(id)
    this.gamesService.unregisterAdminSpectatorOrThrow(playerId)
    return { ok: true as const }
  }

  @TypedRoute.Post('', createGameResponseSchema)
  async createGame(@TypedBody(createGameSchema) body: CreateGameInput) {
    return await this.gamesService.createGame(body.pseudo, {
      isPublic: body.isPublic,
      maxPlayers: body.maxPlayers,
    })
  }

  @TypedRoute.Get('public', publicGamesResponseSchema)
  async listPublicGames() {
    return await this.gamesService.listPublicOngoingGames()
  }

  @TypedRoute.Get(':id/state', gameStateSchema)
  async getGameState(
    @OptionalPlayerId() resolvedPlayerId: string | undefined,
    @TypedParam('id', z.uuid()) id: string,
  ) {
    return await this.gamesService.getGameState(id, resolvedPlayerId)
  }

  @TypedRoute.Post(':id/join', joinGameResponseSchema)
  async joinGame(
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(joinGameSchema) body: JoinGameInput,
  ) {
    return await this.gamesService.joinGame(id, body.pseudo)
  }

  @CreatorAuth('Only the game creator can kick players')
  @TypedRoute.Delete(':id/players/:playerId', gameStateSchema)
  async kickPlayer(
    @TypedParam('id', z.uuid()) id: string,
    @TypedParam('playerId', z.uuid()) playerId: string,
    @TypedBody(kickPlayerSchema) _body: KickPlayerInput,
  ) {
    return await this.gamesService.kickPlayer(id, playerId)
  }

  @TypedRoute.Delete(':id/leave', gameStateSchema)
  async leaveGame(
    @PlayerId() playerId: string,
    @TypedParam('id', z.uuid()) id: string,
  ) {
    return await this.gamesService.leaveGame(id, playerId)
  }

  @TypedRoute.Patch(':id/players/me/side', gameStateSchema)
  async chooseSide(
    @PlayerId() playerId: string,
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(chooseSideSchema) body: { side: 'red' | 'blue' | 'coop' },
  ) {
    return await this.gamesService.chooseSide(id, playerId, body)
  }

  @CreatorAuth('Only the game creator can assign players to a team during a round')
  @TypedRoute.Patch(':id/creator/players/:playerId/side', gameStateSchema)
  async assignPlayerSideByCreator(
    @TypedParam('id', z.uuid()) id: string,
    @TypedParam('playerId', z.uuid()) playerId: string,
    @TypedBody(assignPlayerSideByCreatorSchema) body: { side: 'red' | 'blue' | 'coop', creatorToken: string },
  ) {
    return await this.gamesService.assignPlayerSideByCreator(id, playerId, body)
  }

  @CreatorAuth('Only the game creator can shuffle teams in the lobby')
  @TypedRoute.Post(':id/creator/shuffle-teams', gameStateSchema)
  async shuffleLobbyTeams(
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(shuffleLobbyTeamsSchema) body: ShuffleLobbyTeamsInput,
  ) {
    return await this.gamesService.shuffleLobbyTeams(id, body)
  }

  @TypedRoute.Patch(':id/players/me/spy', gameStateSchema)
  async designateSpy(
    @PlayerId() playerId: string,
    @TypedParam('id', z.uuid()) id: string,
  ) {
    return await this.gamesService.designateSpy(id, playerId)
  }

  @CreatorAuth('Only the game creator can designate spies')
  @TypedRoute.Patch(':id/players/:playerId/spy', gameStateSchema)
  async designatePlayerAsSpy(
    @TypedParam('id', z.uuid()) id: string,
    @TypedParam('playerId', z.uuid()) targetPlayerId: string,
    @TypedBody(designatePlayerAsSpySchema) _body: DesignatePlayerAsSpyInput,
  ) {
    return await this.gamesService.designatePlayerAsSpy(id, targetPlayerId)
  }

  @CreatorAuth('Only the game creator can change timer settings')
  @TypedRoute.Patch(':id/timer-settings', gameStateSchema)
  async setTimerSettings(
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(setTimerSettingsSchema) body: SetTimerSettingsInput,
  ) {
    return await this.gamesService.setTimerSettings(id, body)
  }

  @CreatorAuth('Only the game creator can change rules settings')
  @TypedRoute.Patch(':id/creator/rules', gameStateSchema)
  async setRulesSettings(
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(setRulesSettingsSchema) body: SetRulesSettingsInput,
  ) {
    return await this.gamesService.setRulesSettings(id, body)
  }

  @TypedRoute.Post(':id/rounds/start', gameStateSchema)
  async startRound(
    @PlayerId() playerId: string,
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(startRoundSchema.optional()) body?: StartRoundInput,
  ) {
    return await this.gamesService.startRound(id, playerId, body)
  }

  @TypedRoute.Post(':id/rounds/current/clue', gameStateSchema)
  async giveClue(
    @PlayerId() playerId: string,
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(giveClueSchema) body: GiveClueInput,
  ) {
    return await this.gamesService.giveClue(id, playerId, body)
  }

  @TypedRoute.Post(':id/rounds/current/guess', gameStateSchema)
  async submitGuess(
    @PlayerId() playerId: string,
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(submitGuessSchema) body: SubmitGuessInput,
  ) {
    return await this.gamesService.submitGuess(id, playerId, body)
  }

  @TypedRoute.Post(':id/rounds/current/pass', gameStateSchema)
  async passGuess(
    @PlayerId() playerId: string,
    @TypedParam('id', z.uuid()) id: string,
  ) {
    return await this.gamesService.passGuess(id, playerId)
  }

  @TypedRoute.Post(':id/restart', gameStateSchema)
  async restartGame(
    @PlayerId() playerId: string,
    @TypedParam('id', z.uuid()) id: string,
  ) {
    return await this.gamesService.restartGame(id, playerId)
  }

  @TypedRoute.Post(':id/chat')
  async sendChat(
    @PlayerId() playerId: string,
    @TypedParam('id', z.uuid()) id: string,
    @TypedBody(sendChatSchema) body: { content: string },
  ) {
    await this.gamesService.sendChatMessage(id, playerId, body)
  }

  @TypedRoute.Get(':id/timeline', timelineResponseSchema)
  async getTimeline(
    @OptionalPlayerId() resolvedPlayerId: string | undefined,
    @TypedParam('id', z.uuid()) id: string,
    @PaginationParams(timelinePaginationSchema) pagination: TimelinePagination,
    @Query('roundId') roundId?: string,
  ) {
    return await this.gamesService.getTimeline(id, { ...pagination, roundId }, resolvedPlayerId)
  }
}
