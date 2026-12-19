import supertest from 'supertest'
import {
  closeTestApp,
  initializeTestApp,
} from '../../../test/test.utils'
import { WORD_CATEGORY_SLUG, WordCategory } from '../../words/word-category.entity'
import { Word } from '../../words/words.entity'
import { GamesModule } from '../games.module'

describe('GamesController (e2e)', () => {
  let context: Awaited<ReturnType<typeof initializeTestApp>>
  let creatorToken: string
  let gameId: string

  beforeAll(async () => {
    context = await initializeTestApp({
      imports: [GamesModule],
      controllers: [],
    })

    const { orm } = context
    const em = orm.em.fork()

    const baseCategory = em.create(WordCategory, {
      slug: WORD_CATEGORY_SLUG.BASE,
      name: 'Mots de base',
    })
    const frCategory = em.create(WordCategory, {
      slug: WORD_CATEGORY_SLUG.MUSIC_ARTISTS_FR,
      name: 'Artistes FR',
    })
    const intlCategory = em.create(WordCategory, {
      slug: WORD_CATEGORY_SLUG.MUSIC_ARTISTS_INTL,
      name: 'Artistes intl',
    })
    const filmsSeriesCategory = em.create(WordCategory, {
      slug: WORD_CATEGORY_SLUG.FILMS_SERIES,
      name: 'Films et séries',
    })
    await em.persistAndFlush([baseCategory, frCategory, intlCategory, filmsSeriesCategory])

    const words = Array.from({ length: 25 }, (_, i) =>
      em.create(Word, { label: `Word${i}`, category: baseCategory }))
    const frWords = Array.from({ length: 30 }, (_, i) =>
      em.create(Word, { label: `FrArtist${i}`, category: frCategory }))
    const intlWords = Array.from({ length: 30 }, (_, i) =>
      em.create(Word, { label: `IntlArtist${i}`, category: intlCategory }))
    const filmsSeriesWords = Array.from({ length: 25 }, (_, i) =>
      em.create(Word, { label: `FilmWord${i}`, category: filmsSeriesCategory }))
    await em.persistAndFlush([...words, ...frWords, ...intlWords, ...filmsSeriesWords])
  }, 60_000)

  afterAll(async () => {
    await closeTestApp(context)
  }, 60_000)

  it('should create game and return game info with creatorToken and playerId', async () => {
    const res = await supertest(context.app.getHttpServer())
      .post('/games')
      .set('Content-Type', 'application/json')
      .send({ pseudo: 'Alice' })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      game: {
        id: expect.any(String),
        creatorPseudo: 'Alice',
        isPublic: false,
        maxPlayers: 8,
      },
      creatorToken: expect.any(String),
      playerId: expect.any(String),
      gameState: expect.any(Object),
    })
    expect(res.body.game.createdAt).toBeDefined()
    expect(res.body.gameState.players).toHaveLength(1)
    expect(res.body.gameState.players[0].name).toBe('Alice')

    creatorToken = res.body.creatorToken
    gameId = res.body.game.id
  })

  it('should join game with pseudo and return playerId', async () => {
    const res = await supertest(context.app.getHttpServer())
      .post(`/games/${gameId}/join`)
      .set('Content-Type', 'application/json')
      .send({ pseudo: 'Bob' })

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({
      gameState: expect.any(Object),
      playerId: expect.any(String),
    })
    expect(res.body.gameState.players).toHaveLength(2)
    expect(res.body.gameState.players.map((p: { name: string }) => p.name)).toContain('Bob')
  })

  it('should kick player when creator provides valid creatorToken', async () => {
    const joinRes = await supertest(context.app.getHttpServer())
      .post(`/games/${gameId}/join`)
      .set('Content-Type', 'application/json')
      .send({ pseudo: 'ToKick' })

    const playerToKickId = joinRes.body.playerId

    const kickRes = await supertest(context.app.getHttpServer())
      .delete(`/games/${gameId}/players/${playerToKickId}`)
      .set('Content-Type', 'application/json')
      .send({ creatorToken })

    expect(kickRes.status).toBe(200)
    expect(kickRes.body.players.map((p: { name: string }) => p.name)).not.toContain('ToKick')
  })

  describe('Reverse play', () => {
    interface PlayingGame {
      gameId: string
      roundId: string
      redSpyId: string
      redOperativeId: string
      blueSpyId: string
      blueOperativeId: string
    }

    interface RulesInput {
      attemptsCount: number
      difficulty: 'easy' | 'medium' | 'hard'
      minCardsPerClue: number
      spyRotation: boolean
      playMode: 'teams' | 'coop'
    }

    const DEFAULT_RULES: RulesInput = { attemptsCount: 2, difficulty: 'easy', minCardsPerClue: 2, spyRotation: false, playMode: 'teams' }

    const api = (): ReturnType<typeof supertest> => supertest(context.app.getHttpServer())

    async function joinGame(targetGameId: string, pseudo: string): Promise<string> {
      const res = await api().post(`/games/${targetGameId}/join`).send({ pseudo })
      return res.body.playerId
    }

    async function chooseSide(targetGameId: string, playerId: string, side: 'red' | 'blue'): Promise<void> {
      await api().patch(`/games/${targetGameId}/players/me/side`).set('X-Player-Id', playerId).send({ side })
    }

    async function setupPlayingGame({ wordCount = 25, rules = DEFAULT_RULES }: { wordCount?: number, rules?: RulesInput } = {}): Promise<PlayingGame> {
      const createRes = await api().post('/games').send({ pseudo: 'RedSpy' })
      const targetGameId: string = createRes.body.game.id
      const redSpyId: string = createRes.body.playerId
      const redOperativeId = await joinGame(targetGameId, 'RedOperative')
      const blueSpyId = await joinGame(targetGameId, 'BlueSpy')
      const blueOperativeId = await joinGame(targetGameId, 'BlueOperative')

      await chooseSide(targetGameId, redSpyId, 'red')
      await chooseSide(targetGameId, redOperativeId, 'red')
      await chooseSide(targetGameId, blueSpyId, 'blue')
      await chooseSide(targetGameId, blueOperativeId, 'blue')
      await api().patch(`/games/${targetGameId}/players/me/spy`).set('X-Player-Id', redSpyId)
      await api().patch(`/games/${targetGameId}/players/me/spy`).set('X-Player-Id', blueSpyId)

      const rulesRes = await api()
        .patch(`/games/${targetGameId}/creator/rules`)
        .send({ ...rules, creatorToken: createRes.body.creatorToken })
      expect(rulesRes.status).toBe(200)

      const startRes = await api().post(`/games/${targetGameId}/rounds/start`).set('X-Player-Id', redSpyId).send({ wordCount })
      expect(startRes.status).toBe(201)

      return { gameId: targetGameId, roundId: startRes.body.currentRound.id, redSpyId, redOperativeId, blueSpyId, blueOperativeId }
    }

    const giveClue = (game: PlayingGame, playerId: string, wordIndices: number[], secretWord: string): ReturnType<ReturnType<typeof supertest>['post']> =>
      api().post(`/games/${game.gameId}/rounds/current/clue`).set('X-Player-Id', playerId).send({ wordIndices, secretWord })

    const submitGuess = (game: PlayingGame, playerId: string, guess: string): ReturnType<ReturnType<typeof supertest>['post']> =>
      api().post(`/games/${game.gameId}/rounds/current/guess`).set('X-Player-Id', playerId).send({ guess })

    async function getClueGivenPayloads(game: PlayingGame, viewerId: string): Promise<Record<string, unknown>[]> {
      const res = await api()
        .get(`/games/${game.gameId}/timeline`)
        .query({ roundId: game.roundId, offset: 0, pageSize: 100 })
        .set('X-Player-Id', viewerId)
      return res.body.data
        .filter((item: { eventType?: string }) => item.eventType === 'CLUE_GIVEN')
        .map((item: { payload: Record<string, unknown> }) => item.payload)
    }

    it('should snapshot the host rules on round start', async () => {
      const game = await setupPlayingGame({ rules: { attemptsCount: 4, difficulty: 'hard', minCardsPerClue: 3, spyRotation: true, playMode: 'teams' } })
      const res = await api().get(`/games/${game.gameId}/state`).set('X-Player-Id', game.redSpyId)
      expect(res.body.currentRound.rules).toEqual({ attemptsCount: 4, difficulty: 'hard', minCardsPerClue: 3, spyRotation: true, playMode: 'teams' })
      expect(res.body.currentRound.phase).toBe('CLUE')
    })

    it('should hide the secret word from everyone but its author', async () => {
      const game = await setupPlayingGame()
      const clueRes = await giveClue(game, game.redSpyId, [0, 1], 'Liens')
      expect(clueRes.status).toBe(201)
      expect(clueRes.body.currentRound.currentClue).toMatchObject({ secretWord: 'Liens', pattern: 'l___s', letterCount: 5, attemptsRemaining: 2 })

      const operativeState = await api().get(`/games/${game.gameId}/state`).set('X-Player-Id', game.redOperativeId)
      expect(operativeState.body.currentRound.phase).toBe('GUESS')
      expect(operativeState.body.currentRound.currentClue.secretWord).toBeUndefined()
      expect(operativeState.body.currentRound.currentClue.wordIndices).toEqual([0, 1])

      const [operativeClue] = await getClueGivenPayloads(game, game.redOperativeId)
      expect(operativeClue.secretWord).toBeUndefined()
      const [authorClue] = await getClueGivenPayloads(game, game.redSpyId)
      expect(authorClue.secretWord).toBeUndefined()
    })

    it('should reject a clue with fewer cards than the minimum', async () => {
      const game = await setupPlayingGame()
      const res = await giveClue(game, game.redSpyId, [0], 'liens')
      expect(res.status).toBe(400)
    })

    it('should only let the current side operatives guess', async () => {
      const game = await setupPlayingGame()
      await giveClue(game, game.redSpyId, [0, 1], 'liens')
      expect((await submitGuess(game, game.redSpyId, 'liens')).status).toBe(403)
      expect((await submitGuess(game, game.blueOperativeId, 'liens')).status).toBe(403)
    })

    it('should validate the cards for the guessing side and reveal the word when found', async () => {
      const game = await setupPlayingGame()
      await giveClue(game, game.redSpyId, [0, 1], 'liens')

      const wrongRes = await submitGuess(game, game.redOperativeId, 'chaine')
      expect(wrongRes.body.currentRound.currentClue.attemptsRemaining).toBe(1)

      const foundRes = await submitGuess(game, game.redOperativeId, 'LIENS')
      expect(foundRes.status).toBe(201)
      expect(foundRes.body.currentRound).toMatchObject({
        phase: 'CLUE',
        currentTurn: 'blue',
        validatedCards: [{ wordIndex: 0, side: 'red' }, { wordIndex: 1, side: 'red' }],
        scores: { red: 9, blue: 0, coop: 0 },
        resolvedClues: [{ outcome: 'found', validatedBy: 'red', secretWord: 'liens' }],
      })

      const [clue] = await getClueGivenPayloads(game, game.blueOperativeId)
      expect(clue.secretWord).toBeUndefined()
      const timelineRes = await api()
        .get(`/games/${game.gameId}/timeline`)
        .query({ roundId: game.roundId, offset: 0, pageSize: 100 })
        .set('X-Player-Id', game.blueOperativeId)
      const resolvedItem = timelineRes.body.data.find((item: { eventType?: string }) => item.eventType === 'CLUE_RESOLVED')
      expect(resolvedItem.payload.secretWord).toBe('liens')
    })

    it('should validate the cards for the opposite side when it steals the word', async () => {
      const game = await setupPlayingGame()
      await giveClue(game, game.redSpyId, [2, 3], 'liens')
      await submitGuess(game, game.redOperativeId, 'nope')
      const stealRes = await submitGuess(game, game.redOperativeId, 'encore')
      expect(stealRes.body.currentRound.phase).toBe('STEAL')

      expect((await submitGuess(game, game.redOperativeId, 'liens')).status).toBe(403)
      const stolenRes = await submitGuess(game, game.blueSpyId, 'liens')
      expect(stolenRes.body.currentRound).toMatchObject({
        phase: 'CLUE',
        currentTurn: 'blue',
        validatedCards: [{ wordIndex: 2, side: 'blue' }, { wordIndex: 3, side: 'blue' }],
        resolvedClues: [{ outcome: 'stolen', validatedBy: 'blue', secretWord: 'liens' }],
      })
    })

    it('should never reveal the word of a failed clue', async () => {
      const game = await setupPlayingGame({ rules: { ...DEFAULT_RULES, attemptsCount: 1 } })
      await giveClue(game, game.redSpyId, [4, 5], 'mystere')
      await submitGuess(game, game.redOperativeId, 'nope')
      const failedRes = await submitGuess(game, game.blueOperativeId, 'raté')

      expect(failedRes.body.currentRound).toMatchObject({
        currentTurn: 'blue',
        validatedCards: [],
        resolvedClues: [{ outcome: 'failed', validatedBy: null, secretWord: null }],
      })

      const timelineRes = await api()
        .get(`/games/${game.gameId}/timeline`)
        .query({ roundId: game.roundId, offset: 0, pageSize: 100 })
        .set('X-Player-Id', game.blueOperativeId)
      expect(JSON.stringify(timelineRes.body)).not.toContain('mystere')
    })

    it('should end the game once a side reaches the winning score', async () => {
      const game = await setupPlayingGame({ wordCount: 25 })
      await giveClue(game, game.redSpyId, [0, 1, 2, 3, 4], 'abcdefghijkl')
      await submitGuess(game, game.redOperativeId, 'abcdefghijkl')
      await giveClue(game, game.blueSpyId, [5, 6], 'mnopqr')
      await submitGuess(game, game.blueOperativeId, 'zzzzzz')
      await submitGuess(game, game.blueOperativeId, 'yyyyyy')
      await submitGuess(game, game.redOperativeId, 'xxxxxx')
      await giveClue(game, game.redSpyId, [7, 8, 9, 10, 11], 'mnopqrstuvwx')
      const res = await submitGuess(game, game.redOperativeId, 'mnopqrstuvwx')

      expect(res.body.status).toBe('FINISHED')
      expect(res.body.winningSide).toBe('red')
      expect(res.body.isDraw).toBe(false)
      expect(res.body.currentRound.scores.red).toBeGreaterThanOrEqual(40)
    })

    it('should give coop agents every attempt before failing the clue', async () => {
      const createRes = await api().post('/games').send({ pseudo: 'CoopSpy' })
      const coopGameId: string = createRes.body.game.id
      const coopSpyId: string = createRes.body.playerId
      const rulesRes = await api()
        .patch(`/games/${coopGameId}/creator/rules`)
        .send({ ...DEFAULT_RULES, attemptsCount: 3, playMode: 'coop', creatorToken: createRes.body.creatorToken })
      expect(rulesRes.status).toBe(200)
      const coopAgentId = await joinGame(coopGameId, 'CoopAgent')
      await api().patch(`/games/${coopGameId}/players/me/spy`).set('X-Player-Id', coopSpyId)
      const startRes = await api().post(`/games/${coopGameId}/rounds/start`).set('X-Player-Id', coopSpyId).send({ wordCount: 25 })
      expect(startRes.status).toBe(201)

      const coopGame = { gameId: coopGameId, roundId: startRes.body.currentRound.id } as PlayingGame
      expect((await giveClue(coopGame, coopSpyId, [0, 1], 'Liens')).status).toBe(201)

      const firstMiss = await submitGuess(coopGame, coopAgentId, 'lions')
      expect(firstMiss.body.currentRound).toMatchObject({ phase: 'GUESS', currentClue: { attemptsRemaining: 2 } })
      const secondMiss = await submitGuess(coopGame, coopAgentId, 'liane')
      expect(secondMiss.body.currentRound).toMatchObject({ phase: 'GUESS', currentClue: { attemptsRemaining: 1 } })

      const lastMiss = await submitGuess(coopGame, coopAgentId, 'liste')
      expect(lastMiss.body.currentRound.phase).toBe('CLUE')
      expect(lastMiss.body.currentRound.resolvedClues.at(-1)).toMatchObject({ outcome: 'failed', validatedBy: null })
    })

    it('should open the steal when an operative passes', async () => {
      const game = await setupPlayingGame()
      await giveClue(game, game.redSpyId, [0, 1], 'liens')
      const res = await api().post(`/games/${game.gameId}/rounds/current/pass`).set('X-Player-Id', game.redOperativeId)
      expect(res.status).toBe(201)
      expect(res.body.currentRound.phase).toBe('STEAL')
    })

    it('should rotate the spymaster of the side whose turn ended', async () => {
      const game = await setupPlayingGame({ rules: { ...DEFAULT_RULES, spyRotation: true } })
      await giveClue(game, game.redSpyId, [0, 1], 'liens')
      const res = await submitGuess(game, game.redOperativeId, 'liens')

      const spyIds = res.body.players.filter((player: { isSpy?: boolean }) => player.isSpy).map((player: { id: string }) => player.id)
      expect(spyIds).toEqual(expect.arrayContaining([game.redOperativeId, game.blueSpyId]))
      expect(spyIds).not.toContain(game.redSpyId)
    })
  })

  describe('Mid-game join and host team assignment', () => {
    let midGameId: string
    let midCreatorToken: string
    let midRedSpyId: string
    let midLateJoinerId: string

    beforeAll(async () => {
      const createRes = await supertest(context.app.getHttpServer())
        .post('/games')
        .set('Content-Type', 'application/json')
        .send({ pseudo: 'MidHost', isPublic: true, maxPlayers: 6 })
      midCreatorToken = createRes.body.creatorToken
      midGameId = createRes.body.game.id
      midRedSpyId = createRes.body.playerId

      const joinBlue = await supertest(context.app.getHttpServer())
        .post(`/games/${midGameId}/join`)
        .set('Content-Type', 'application/json')
        .send({ pseudo: 'MidBlueSpy' })
      const blueSpyId = joinBlue.body.playerId

      const joinRedG = await supertest(context.app.getHttpServer())
        .post(`/games/${midGameId}/join`)
        .set('Content-Type', 'application/json')
        .send({ pseudo: 'MidRedG' })
      const redGuesserId = joinRedG.body.playerId

      await supertest(context.app.getHttpServer())
        .patch(`/games/${midGameId}/players/me/side`)
        .set('X-Player-Id', midRedSpyId)
        .set('Content-Type', 'application/json')
        .send({ side: 'red' })

      await supertest(context.app.getHttpServer())
        .patch(`/games/${midGameId}/players/me/side`)
        .set('X-Player-Id', blueSpyId)
        .set('Content-Type', 'application/json')
        .send({ side: 'blue' })

      await supertest(context.app.getHttpServer())
        .patch(`/games/${midGameId}/players/me/side`)
        .set('X-Player-Id', redGuesserId)
        .set('Content-Type', 'application/json')
        .send({ side: 'red' })

      await supertest(context.app.getHttpServer())
        .patch(`/games/${midGameId}/players/me/spy`)
        .set('X-Player-Id', midRedSpyId)

      await supertest(context.app.getHttpServer())
        .patch(`/games/${midGameId}/players/me/spy`)
        .set('X-Player-Id', blueSpyId)

      await supertest(context.app.getHttpServer())
        .post(`/games/${midGameId}/rounds/start`)
        .set('X-Player-Id', midRedSpyId)
        .set('Content-Type', 'application/json')
        .send({})

      const joinLate = await supertest(context.app.getHttpServer())
        .post(`/games/${midGameId}/join`)
        .set('Content-Type', 'application/json')
        .send({ pseudo: 'LateJoiner' })
      expect(joinLate.status).toBe(201)
      expect(joinLate.body.playerId).toEqual(expect.any(String))
      midLateJoinerId = joinLate.body.playerId
    })

    it('should reject self-service choose side while a round is in progress', async () => {
      const res = await supertest(context.app.getHttpServer())
        .patch(`/games/${midGameId}/players/me/side`)
        .set('X-Player-Id', midLateJoinerId)
        .set('Content-Type', 'application/json')
        .send({ side: 'red' })

      expect(res.status).toBe(400)
    })

    it('should assign a waiting player to a team when the creator provides a valid token', async () => {
      const res = await supertest(context.app.getHttpServer())
        .patch(`/games/${midGameId}/creator/players/${midLateJoinerId}/side`)
        .set('Content-Type', 'application/json')
        .send({ side: 'blue', creatorToken: midCreatorToken })

      expect(res.status).toBe(200)
      const late = res.body.players.find((p: { id: string }) => p.id === midLateJoinerId)
      expect(late?.side).toBe('blue')
      expect(Boolean(late?.isSpy)).toBe(false)
    })
  })

  describe('Word pack when starting a round', () => {
    let packGameId: string
    let packCreatorPlayerId: string
    let packBlueSpyId: string
    beforeAll(async () => {
      const createRes = await supertest(context.app.getHttpServer())
        .post('/games')
        .set('Content-Type', 'application/json')
        .send({ pseudo: 'PackHost' })
      packGameId = createRes.body.game.id
      packCreatorPlayerId = createRes.body.playerId

      const joinBlue = await supertest(context.app.getHttpServer())
        .post(`/games/${packGameId}/join`)
        .set('Content-Type', 'application/json')
        .send({ pseudo: 'PackBlueSpy' })
      packBlueSpyId = joinBlue.body.playerId

      const joinRedG = await supertest(context.app.getHttpServer())
        .post(`/games/${packGameId}/join`)
        .set('Content-Type', 'application/json')
        .send({ pseudo: 'PackRedG' })
      const redGuesserId = joinRedG.body.playerId

      await supertest(context.app.getHttpServer())
        .patch(`/games/${packGameId}/players/me/side`)
        .set('X-Player-Id', packCreatorPlayerId)
        .set('Content-Type', 'application/json')
        .send({ side: 'red' })

      await supertest(context.app.getHttpServer())
        .patch(`/games/${packGameId}/players/me/side`)
        .set('X-Player-Id', packBlueSpyId)
        .set('Content-Type', 'application/json')
        .send({ side: 'blue' })

      await supertest(context.app.getHttpServer())
        .patch(`/games/${packGameId}/players/me/side`)
        .set('X-Player-Id', redGuesserId)
        .set('Content-Type', 'application/json')
        .send({ side: 'red' })

      await supertest(context.app.getHttpServer())
        .patch(`/games/${packGameId}/players/me/spy`)
        .set('X-Player-Id', packCreatorPlayerId)

      await supertest(context.app.getHttpServer())
        .patch(`/games/${packGameId}/players/me/spy`)
        .set('X-Player-Id', packBlueSpyId)
    })

    it('should start round with mixed artist word pack', async () => {
      const startRes = await supertest(context.app.getHttpServer())
        .post(`/games/${packGameId}/rounds/start`)
        .set('X-Player-Id', packCreatorPlayerId)
        .set('Content-Type', 'application/json')
        .send({ wordCategorySlug: WORD_CATEGORY_SLUG.MUSIC_ARTISTS_MIXED })

      expect(startRes.status).toBe(201)
      expect(startRes.body.currentRound?.words).toHaveLength(25)
      const labels: string[] = startRes.body.currentRound.words
      const fromFr = labels.filter((w: string) => w.startsWith('FrArtist'))
      const fromIntl = labels.filter((w: string) => w.startsWith('IntlArtist'))
      expect(fromFr.length).toBeGreaterThan(0)
      expect(fromIntl.length).toBeGreaterThan(0)
    })

    it('should start round with films and series word pack', async () => {
      const createRes = await supertest(context.app.getHttpServer())
        .post('/games')
        .set('Content-Type', 'application/json')
        .send({ pseudo: 'FilmsHost' })
      const gameId = createRes.body.game.id
      const playerId = createRes.body.playerId

      const join = await supertest(context.app.getHttpServer())
        .post(`/games/${gameId}/join`)
        .set('Content-Type', 'application/json')
        .send({ pseudo: 'FilmsP2' })
      const p2 = join.body.playerId

      await supertest(context.app.getHttpServer())
        .patch(`/games/${gameId}/players/me/side`)
        .set('X-Player-Id', playerId)
        .set('Content-Type', 'application/json')
        .send({ side: 'red' })
      await supertest(context.app.getHttpServer())
        .patch(`/games/${gameId}/players/me/side`)
        .set('X-Player-Id', p2)
        .set('Content-Type', 'application/json')
        .send({ side: 'blue' })
      await supertest(context.app.getHttpServer())
        .patch(`/games/${gameId}/players/me/spy`)
        .set('X-Player-Id', playerId)
      await supertest(context.app.getHttpServer())
        .patch(`/games/${gameId}/players/me/spy`)
        .set('X-Player-Id', p2)

      const startRes = await supertest(context.app.getHttpServer())
        .post(`/games/${gameId}/rounds/start`)
        .set('X-Player-Id', playerId)
        .set('Content-Type', 'application/json')
        .send({ wordCategorySlug: WORD_CATEGORY_SLUG.FILMS_SERIES })

      expect(startRes.status).toBe(201)
      expect(startRes.body.currentRound?.words).toHaveLength(25)
      const labels: string[] = startRes.body.currentRound.words
      expect(labels.every((word: string) => word.startsWith('FilmWord'))).toBe(true)
    })

    it('should reject invalid wordCategorySlug', async () => {
      const createRes = await supertest(context.app.getHttpServer())
        .post('/games')
        .set('Content-Type', 'application/json')
        .send({ pseudo: 'BadSlugHost' })
      const gameId = createRes.body.game.id
      const playerId = createRes.body.playerId

      const join = await supertest(context.app.getHttpServer())
        .post(`/games/${gameId}/join`)
        .set('Content-Type', 'application/json')
        .send({ pseudo: 'BadSlugP2' })
      const p2 = join.body.playerId

      await supertest(context.app.getHttpServer())
        .patch(`/games/${gameId}/players/me/side`)
        .set('X-Player-Id', playerId)
        .set('Content-Type', 'application/json')
        .send({ side: 'red' })
      await supertest(context.app.getHttpServer())
        .patch(`/games/${gameId}/players/me/side`)
        .set('X-Player-Id', p2)
        .set('Content-Type', 'application/json')
        .send({ side: 'blue' })
      await supertest(context.app.getHttpServer())
        .patch(`/games/${gameId}/players/me/spy`)
        .set('X-Player-Id', playerId)
      await supertest(context.app.getHttpServer())
        .patch(`/games/${gameId}/players/me/spy`)
        .set('X-Player-Id', p2)

      const startRes = await supertest(context.app.getHttpServer())
        .post(`/games/${gameId}/rounds/start`)
        .set('X-Player-Id', playerId)
        .set('Content-Type', 'application/json')
        .send({ wordCategorySlug: 'not-a-real-pack' })

      expect(startRes.status).toBeGreaterThanOrEqual(400)
    })
  })

  describe('Custom word pool when starting a round', () => {
    async function createReadyGame(prefix: string): Promise<{ gameId: string, playerId: string }> {
      const createRes = await supertest(context.app.getHttpServer())
        .post('/games')
        .set('Content-Type', 'application/json')
        .send({ pseudo: `${prefix}Host` })
      const gameId = createRes.body.game.id as string
      const playerId = createRes.body.playerId as string

      const join = await supertest(context.app.getHttpServer())
        .post(`/games/${gameId}/join`)
        .set('Content-Type', 'application/json')
        .send({ pseudo: `${prefix}P2` })
      const p2 = join.body.playerId as string

      await supertest(context.app.getHttpServer())
        .patch(`/games/${gameId}/players/me/side`)
        .set('X-Player-Id', playerId)
        .set('Content-Type', 'application/json')
        .send({ side: 'red' })
      await supertest(context.app.getHttpServer())
        .patch(`/games/${gameId}/players/me/side`)
        .set('X-Player-Id', p2)
        .set('Content-Type', 'application/json')
        .send({ side: 'blue' })
      await supertest(context.app.getHttpServer())
        .patch(`/games/${gameId}/players/me/spy`)
        .set('X-Player-Id', playerId)
      await supertest(context.app.getHttpServer())
        .patch(`/games/${gameId}/players/me/spy`)
        .set('X-Player-Id', p2)

      return { gameId, playerId }
    }

    it('should mix custom-only words with the base list', async () => {
      const { gameId, playerId } = await createReadyGame('CustomOnly')
      const customWords = Array.from({ length: 25 }, (_, i) => `CustomWord${i}`)

      const startRes = await supertest(context.app.getHttpServer())
        .post(`/games/${gameId}/rounds/start`)
        .set('X-Player-Id', playerId)
        .set('Content-Type', 'application/json')
        .send({ customWords })

      expect(startRes.status).toBe(201)
      const labels: string[] = startRes.body.currentRound.words
      expect(labels).toHaveLength(25)
      expect(labels.filter((word: string) => word.startsWith('CustomWord'))).toHaveLength(10)
      expect(labels.filter((word: string) => /^Word\d+$/.test(word))).toHaveLength(15)
    })

    it('should mix several selected lists', async () => {
      const { gameId, playerId } = await createReadyGame('MultiList')

      const startRes = await supertest(context.app.getHttpServer())
        .post(`/games/${gameId}/rounds/start`)
        .set('X-Player-Id', playerId)
        .set('Content-Type', 'application/json')
        .send({
          wordCategorySlugs: [WORD_CATEGORY_SLUG.FILMS_SERIES, WORD_CATEGORY_SLUG.MUSIC_ARTISTS_FR],
        })

      expect(startRes.status).toBe(201)
      const labels: string[] = startRes.body.currentRound.words
      expect(labels).toHaveLength(25)
      expect(labels.some((word: string) => word.startsWith('FilmWord'))).toBe(true)
      expect(labels.some((word: string) => word.startsWith('FrArtist'))).toBe(true)
    })

    it('should mix selected lists with custom words', async () => {
      const { gameId, playerId } = await createReadyGame('ListPlusCustom')
      const customWords = Array.from({ length: 25 }, (_, i) => `HouseWord${i}`)

      const startRes = await supertest(context.app.getHttpServer())
        .post(`/games/${gameId}/rounds/start`)
        .set('X-Player-Id', playerId)
        .set('Content-Type', 'application/json')
        .send({
          wordCategorySlugs: [WORD_CATEGORY_SLUG.FILMS_SERIES],
          customWords,
        })

      expect(startRes.status).toBe(201)
      const labels: string[] = startRes.body.currentRound.words
      expect(labels).toHaveLength(25)
      expect(labels.filter((word: string) => word.startsWith('HouseWord'))).toHaveLength(10)
      expect(labels.filter((word: string) => word.startsWith('FilmWord'))).toHaveLength(15)
    })

    it('should reject a pool smaller than the requested word count', async () => {
      const { gameId, playerId } = await createReadyGame('TooSmall')

      const startRes = await supertest(context.app.getHttpServer())
        .post(`/games/${gameId}/rounds/start`)
        .set('X-Player-Id', playerId)
        .set('Content-Type', 'application/json')
        .send({
          wordCount: 400,
          wordCategorySlugs: [WORD_CATEGORY_SLUG.FILMS_SERIES],
          customWords: ['OnlyOne'],
        })

      expect(startRes.status).toBeGreaterThanOrEqual(400)
    })
  })

  it('should list only public ongoing games', async () => {
    const privateRes = await supertest(context.app.getHttpServer())
      .post('/games')
      .set('Content-Type', 'application/json')
      .send({ pseudo: 'PrivateHost' })
    const publicRes = await supertest(context.app.getHttpServer())
      .post('/games')
      .set('Content-Type', 'application/json')
      .send({ pseudo: 'PublicHost', isPublic: true, maxPlayers: 7 })

    expect(privateRes.status).toBe(201)
    expect(publicRes.status).toBe(201)

    const listRes = await supertest(context.app.getHttpServer())
      .get('/games/public')

    expect(listRes.status).toBe(200)
    const publicIds = listRes.body.map((item: { id: string }) => item.id)
    expect(publicIds).toContain(publicRes.body.game.id)
    expect(publicIds).not.toContain(privateRes.body.game.id)
  })
})
