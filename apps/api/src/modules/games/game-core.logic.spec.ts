import type { GameEventInput, GameState, GameStatePlayer, ResolvedClue, ValidatedCard } from './game-core.types'
import type { GameRules, RoundPhase } from './game-event.types'
import {
  buildHintPattern,
  canPerformAction,
  canStartRound,
  checkGameOver,
  computeCluePoints,
  computeGameState,
  computeNextSpy,
  computeScores,
  findRevealedClueEventIds,
  isGuessCorrect,
  normalizeWord,
  validateClue,
} from './game-core.logic'
import { GameEventType } from './game-event.types'

describe('game-core.logic', () => {
  describe('normalizeWord', () => {
    it('should lowercase, trim and strip accents', () => {
      expect(normalizeWord('  Éléphant ')).toBe('elephant')
    })

    it('should keep hyphens', () => {
      expect(normalizeWord('Arc-En-Ciel')).toBe('arc-en-ciel')
    })
  })

  describe('buildHintPattern', () => {
    it('should show first and last letters in easy mode', () => {
      expect(buildHintPattern({ secretWord: 'Baguette', difficulty: 'easy' })).toBe('b______e')
    })

    it('should show the first letter only in medium mode', () => {
      expect(buildHintPattern({ secretWord: 'baguette', difficulty: 'medium' })).toBe('b_______')
    })

    it('should show no letter in hard mode', () => {
      expect(buildHintPattern({ secretWord: 'baguette', difficulty: 'hard' })).toBe('________')
    })

    it('should always show hyphens', () => {
      expect(buildHintPattern({ secretWord: 'arc-en-ciel', difficulty: 'easy' })).toBe('a__-__-___l')
      expect(buildHintPattern({ secretWord: 'arc-en-ciel', difficulty: 'hard' })).toBe('___-__-____')
    })
  })

  describe('isGuessCorrect', () => {
    it('should match ignoring case and accents', () => {
      expect(isGuessCorrect({ guess: ' ELEPHANT', secretWord: 'éléphant' })).toBe(true)
    })

    it('should reject a different word', () => {
      expect(isGuessCorrect({ guess: 'girafe', secretWord: 'éléphant' })).toBe(false)
    })
  })

  describe('validateClue', () => {
    const inputWords = ['Pomme', 'Banane', 'Été', 'Mer', 'Soleil']

    it('should accept enough available cards and a word outside the grid', () => {
      const actual = validateClue({
        words: inputWords,
        validatedCards: [],
        minCardsPerClue: 2,
        wordIndices: [0, 1],
        secretWord: 'fruit',
      })
      expect(actual).toEqual({ isValid: true })
    })

    it('should reject fewer cards than the minimum', () => {
      const actual = validateClue({
        words: inputWords,
        validatedCards: [],
        minCardsPerClue: 3,
        wordIndices: [0, 1],
        secretWord: 'fruit',
      })
      expect(actual).toEqual({ isValid: false, error: 'NOT_ENOUGH_CARDS' })
    })

    it('should not count the same card twice', () => {
      const actual = validateClue({
        words: inputWords,
        validatedCards: [],
        minCardsPerClue: 2,
        wordIndices: [0, 0],
        secretWord: 'fruit',
      })
      expect(actual).toEqual({ isValid: false, error: 'INVALID_CARDS' })
    })

    it('should reject an index outside the grid', () => {
      const actual = validateClue({
        words: inputWords,
        validatedCards: [],
        minCardsPerClue: 2,
        wordIndices: [0, 9],
        secretWord: 'fruit',
      })
      expect(actual).toEqual({ isValid: false, error: 'INVALID_CARDS' })
    })

    it('should reject an already validated card', () => {
      const actual = validateClue({
        words: inputWords,
        validatedCards: [{ wordIndex: 1, side: 'blue' }],
        minCardsPerClue: 2,
        wordIndices: [0, 1],
        secretWord: 'fruit',
      })
      expect(actual).toEqual({ isValid: false, error: 'CARD_ALREADY_VALIDATED' })
    })

    it.each(['deux mots', 'r2d2', '-tiret', 'tiret-', ''])('should reject the malformed word "%s"', (inputSecretWord) => {
      const actual = validateClue({
        words: inputWords,
        validatedCards: [],
        minCardsPerClue: 2,
        wordIndices: [0, 1],
        secretWord: inputSecretWord,
      })
      expect(actual).toEqual({ isValid: false, error: 'INVALID_SECRET_WORD' })
    })

    it('should accept hyphens and accents', () => {
      const actual = validateClue({
        words: inputWords,
        validatedCards: [],
        minCardsPerClue: 2,
        wordIndices: [3, 4],
        secretWord: 'bord-de-mer-été',
      })
      expect(actual).toEqual({ isValid: true })
    })

    it('should reject a word shorter than 5 letters', () => {
      const actual = validateClue({
        words: inputWords,
        validatedCards: [],
        minCardsPerClue: 2,
        wordIndices: [3, 4],
        secretWord: 'ETE',
      })
      expect(actual).toEqual({ isValid: false, error: 'SECRET_WORD_TOO_SHORT' })
    })

    it('should reject a grid label ignoring case and accents', () => {
      const actual = validateClue({
        words: inputWords,
        validatedCards: [],
        minCardsPerClue: 2,
        wordIndices: [3, 4],
        secretWord: 'POMME',
      })
      expect(actual).toEqual({ isValid: false, error: 'SECRET_WORD_IN_GRID' })
    })
  })

  describe('computeCluePoints', () => {
    it('should score more for extra cards and a longer word', () => {
      expect(computeCluePoints({ cardCount: 2, letterCount: 5 })).toBe(9)
      expect(computeCluePoints({ cardCount: 3, letterCount: 7 })).toBe(13)
      expect(computeCluePoints({ cardCount: 4, letterCount: 10 })).toBe(18)
    })

    it('should cap the letter contribution so one clue cannot win alone', () => {
      expect(computeCluePoints({ cardCount: 9, letterCount: 20 })).toBe(30)
    })
  })

  describe('computeScores', () => {
    it('should add clue points to the side that validated the cards', () => {
      const actual = computeScores([
        { spyId: 'r', clueSide: 'red', wordIndices: [0, 1], outcome: 'found', validatedBy: 'red', secretWord: 'fruit' },
        { spyId: 'r', clueSide: 'red', wordIndices: [2, 3, 4], outcome: 'stolen', validatedBy: 'blue', secretWord: 'baguette' },
        { spyId: 'b', clueSide: 'blue', wordIndices: [5, 6], outcome: 'failed', validatedBy: null, secretWord: null },
      ])
      expect(actual).toEqual({ red: 9, blue: 14, coop: 0 })
    })
  })

  describe('checkGameOver', () => {
    const buildCards = (side: 'red' | 'blue' | 'coop', indices: number[]): ValidatedCard[] =>
      indices.map(wordIndex => ({ wordIndex, side }))

    const foundClue = (side: 'red' | 'blue' | 'coop', indices: number[], secretWord: string): ResolvedClue => ({
      spyId: 'spy',
      clueSide: side === 'blue' ? 'red' : side,
      wordIndices: indices,
      outcome: side === 'blue' ? 'stolen' : 'found',
      validatedBy: side,
      secretWord,
    })

    it('should continue while no side has reached the winning score', () => {
      const actual = checkGameOver({
        wordCount: 25,
        minCardsPerClue: 2,
        validatedCards: [...buildCards('red', [0, 1]), ...buildCards('blue', [2, 3, 4])],
        resolvedClues: [foundClue('red', [0, 1], 'fruit'), foundClue('blue', [2, 3, 4], 'baguette')],
        playMode: 'teams',
      })
      expect(actual).toEqual({ isOver: false, winningSide: null, isDraw: false, scores: { red: 9, blue: 14, coop: 0 } })
    })

    it('should end as soon as a side reaches 40 points', () => {
      const actual = checkGameOver({
        wordCount: 25,
        minCardsPerClue: 2,
        validatedCards: buildCards('red', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
        resolvedClues: [
          foundClue('red', [0, 1, 2, 3, 4], 'abcdefghijkl'),
          foundClue('red', [5, 6, 7, 8, 9], 'mnopqrstuvwx'),
        ],
        playMode: 'teams',
      })
      expect(actual).toEqual({ isOver: true, winningSide: 'red', isDraw: false, scores: { red: 44, blue: 0, coop: 0 } })
    })

    it('should end on the best score when fewer cards remain than the minimum per clue', () => {
      const actual = checkGameOver({
        wordCount: 10,
        minCardsPerClue: 3,
        validatedCards: [...buildCards('red', [0, 1, 2, 3, 4]), ...buildCards('blue', [5, 6, 7])],
        resolvedClues: [foundClue('red', [0, 1, 2, 3, 4], 'fruit'), foundClue('blue', [5, 6, 7], 'fruit')],
        playMode: 'teams',
      })
      expect(actual).toEqual({ isOver: true, winningSide: 'red', isDraw: false, scores: { red: 15, blue: 11, coop: 0 } })
    })

    it('should end on a draw when scores are equal and cards run out', () => {
      const actual = checkGameOver({
        wordCount: 4,
        minCardsPerClue: 2,
        validatedCards: [...buildCards('red', [0, 1]), ...buildCards('blue', [2, 3])],
        resolvedClues: [foundClue('red', [0, 1], 'fruit'), foundClue('blue', [2, 3], 'fruit')],
        playMode: 'teams',
      })
      expect(actual).toEqual({ isOver: true, winningSide: null, isDraw: true, scores: { red: 9, blue: 9, coop: 0 } })
    })

    it('should let the coop pair win at 40 points', () => {
      const actual = checkGameOver({
        wordCount: 25,
        minCardsPerClue: 2,
        validatedCards: buildCards('coop', [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]),
        resolvedClues: [
          foundClue('coop', [0, 1, 2, 3, 4], 'abcdefghijkl'),
          foundClue('coop', [5, 6, 7, 8, 9], 'mnopqrstuvwx'),
        ],
        playMode: 'coop',
      })
      expect(actual).toEqual({ isOver: true, winningSide: 'coop', isDraw: false, scores: { red: 0, blue: 0, coop: 44 } })
    })

    it('should make the coop pair lose when the grid runs out before 40', () => {
      const actual = checkGameOver({
        wordCount: 4,
        minCardsPerClue: 2,
        validatedCards: buildCards('coop', [0, 1, 2]),
        resolvedClues: [foundClue('coop', [0, 1, 2], 'fruit')],
        playMode: 'coop',
      })
      expect(actual).toEqual({ isOver: true, winningSide: null, isDraw: false, scores: { red: 0, blue: 0, coop: 11 } })
    })
  })

  describe('canStartRound', () => {
    it('should require two teams with a spy each in teams mode', () => {
      const state: GameState = {
        status: 'LOBBY',
        rulesSettings: { attemptsCount: 3, difficulty: 'medium', minCardsPerClue: 2, spyRotation: false, playMode: 'teams' },
        players: [
          { id: 'r1', name: 'A', side: 'red', isSpy: true },
          { id: 'b1', name: 'B', side: 'blue', isSpy: true },
        ],
      }
      expect(canStartRound(state)).toBe(true)
    })

    it('should require exactly two players and one spy in coop mode', () => {
      const rules: GameRules = { attemptsCount: 3, difficulty: 'medium', minCardsPerClue: 2, spyRotation: true, playMode: 'coop' }
      expect(canStartRound({
        status: 'LOBBY',
        rulesSettings: rules,
        players: [
          { id: 'p1', name: 'A', side: 'coop', isSpy: true },
          { id: 'p2', name: 'B', side: 'coop', isSpy: false },
        ],
      })).toBe(true)
      expect(canStartRound({
        status: 'LOBBY',
        rulesSettings: rules,
        players: [{ id: 'p1', name: 'A', side: 'coop', isSpy: true }],
      })).toBe(false)
    })
  })

  describe('computeNextSpy', () => {
    const inputPlayers: GameStatePlayer[] = [
      { id: 'r1', name: 'Red 1', side: 'red', isSpy: true },
      { id: 'b1', name: 'Blue 1', side: 'blue', isSpy: true },
      { id: 'r2', name: 'Red 2', side: 'red', isSpy: false },
      { id: 'r3', name: 'Red 3', side: 'red', isSpy: false },
    ]

    it('should pick the next player of the side in join order', () => {
      expect(computeNextSpy({ players: inputPlayers, side: 'red' })?.id).toBe('r2')
    })

    it('should loop back to the first player of the side', () => {
      const players = inputPlayers.map(player => ({ ...player, isSpy: player.id === 'r3' || player.id === 'b1' }))
      expect(computeNextSpy({ players, side: 'red' })?.id).toBe('r1')
    })

    it('should keep the same spymaster on a one-player side', () => {
      expect(computeNextSpy({ players: inputPlayers, side: 'blue' })?.id).toBe('b1')
    })

    it('should pick the first player when the side has no spymaster', () => {
      const players = inputPlayers.map(player => ({ ...player, isSpy: false }))
      expect(computeNextSpy({ players, side: 'red' })?.id).toBe('r1')
    })

    it('should return null for an empty side', () => {
      expect(computeNextSpy({ players: [], side: 'red' })).toBeNull()
    })
  })

  describe('computeGameState', () => {
    const inputRules: GameRules = { attemptsCount: 2, difficulty: 'easy', minCardsPerClue: 2, spyRotation: false, playMode: 'teams' }
    const inputWords = ['pomme', 'banane', 'mer', 'soleil', 'lune', 'chat']
    let eventCounter = 0

    const buildEvent = (
      eventType: GameEventType,
      payload: Record<string, unknown>,
      triggeredBy: string | null = null,
    ): GameEventInput => ({
      id: String(++eventCounter),
      gameId: 'g1',
      roundId: [GameEventType.GAME_CREATED, GameEventType.PLAYER_JOINED, GameEventType.PLAYER_CHOSE_SIDE, GameEventType.PLAYER_DESIGNATED_SPY, GameEventType.GAME_RULES_SETTINGS, GameEventType.GAME_RESTARTED].includes(eventType) ? null : 'r1',
      eventType,
      payload,
      triggeredBy,
      createdAt: new Date(),
    })

    const lobbyEvents = (): GameEventInput[] => [
      buildEvent(GameEventType.GAME_CREATED, { creatorPseudo: 'Alice', creatorToken: 't' }, 'red-spy'),
      buildEvent(GameEventType.PLAYER_JOINED, { playerId: 'red-spy', playerName: 'Alice' }, 'red-spy'),
      buildEvent(GameEventType.PLAYER_JOINED, { playerId: 'red-op', playerName: 'Bob' }, 'red-op'),
      buildEvent(GameEventType.PLAYER_JOINED, { playerId: 'blue-spy', playerName: 'Carol' }, 'blue-spy'),
      buildEvent(GameEventType.PLAYER_CHOSE_SIDE, { playerId: 'red-op', playerName: 'Bob', side: 'red' }, 'red-op'),
      buildEvent(GameEventType.PLAYER_DESIGNATED_SPY, { playerId: 'red-spy', playerName: 'Alice', side: 'red' }, 'red-spy'),
      buildEvent(GameEventType.PLAYER_DESIGNATED_SPY, { playerId: 'blue-spy', playerName: 'Carol', side: 'blue' }, 'blue-spy'),
      buildEvent(GameEventType.GAME_RULES_SETTINGS, { ...inputRules }, 'red-spy'),
    ]

    const roundStartedEvent = (): GameEventInput =>
      buildEvent(GameEventType.ROUND_STARTED, { words: inputWords, order: 1, startingSide: 'red', rules: inputRules, turnStartedAt: 't0' }, 'red-spy')

    const clueGivenEvent = (): GameEventInput =>
      buildEvent(GameEventType.CLUE_GIVEN, {
        playerName: 'Alice',
        wordIndices: [0, 1],
        words: ['pomme', 'banane'],
        secretWord: 'fruit',
        letterCount: 5,
        pattern: 'f___t',
        turnStartedAt: 't1',
      }, 'red-spy')

    const wrongGuessEvent = (phase: 'GUESS' | 'STEAL', playerId = 'red-op', side: 'red' | 'blue' = 'red'): GameEventInput =>
      buildEvent(GameEventType.GUESS_SUBMITTED, { playerId, playerName: playerId, side, guess: 'nope', isCorrect: false, phase }, playerId)

    it('should default the game rules in the lobby', () => {
      const actual = computeGameState([buildEvent(GameEventType.GAME_CREATED, { creatorPseudo: 'Alice', creatorToken: 't' })])
      expect(actual.rulesSettings).toEqual({ attemptsCount: 3, difficulty: 'medium', minCardsPerClue: 2, spyRotation: false, playMode: 'teams' })
    })

    it('should apply host rules settings', () => {
      const actual = computeGameState(lobbyEvents())
      expect(actual.status).toBe('LOBBY')
      expect(actual.rulesSettings).toEqual(inputRules)
      expect(actual.players.filter(player => player.isSpy).map(player => player.id)).toEqual(['red-spy', 'blue-spy'])
    })

    it('should start a round in CLUE phase with a snapshot of the rules', () => {
      const actual = computeGameState([...lobbyEvents(), roundStartedEvent()])
      expect(actual.status).toBe('PLAYING')
      expect(actual.currentRound).toEqual({
        id: 'r1',
        words: inputWords,
        order: 1,
        rules: inputRules,
        currentTurn: 'red',
        phase: 'CLUE',
        currentClue: null,
        validatedCards: [],
        resolvedClues: [],
        turnStartedAt: 't0',
      })
    })

    it('should move to GUESS with all attempts once a clue is given', () => {
      const actual = computeGameState([...lobbyEvents(), roundStartedEvent(), clueGivenEvent()])
      expect(actual.currentRound?.phase).toBe('GUESS')
      expect(actual.currentRound?.turnStartedAt).toBe('t1')
      expect(actual.currentRound?.currentClue).toEqual({
        spyId: 'red-spy',
        spyName: 'Alice',
        wordIndices: [0, 1],
        secretWord: 'fruit',
        letterCount: 5,
        pattern: 'f___t',
        attemptsRemaining: 2,
        guesses: [],
      })
    })

    it('should spend an attempt on each wrong guess', () => {
      const actual = computeGameState([...lobbyEvents(), roundStartedEvent(), clueGivenEvent(), wrongGuessEvent('GUESS')])
      expect(actual.currentRound?.currentClue?.attemptsRemaining).toBe(1)
      expect(actual.currentRound?.currentClue?.guesses).toHaveLength(1)
    })

    it('should give a single attempt to the opposite side in STEAL', () => {
      const actual = computeGameState([
        ...lobbyEvents(),
        roundStartedEvent(),
        clueGivenEvent(),
        wrongGuessEvent('GUESS'),
        wrongGuessEvent('GUESS'),
        buildEvent(GameEventType.STEAL_STARTED, { stealingSide: 'blue', reason: 'ATTEMPTS_EXHAUSTED', turnStartedAt: 't2' }),
      ])
      expect(actual.currentRound?.phase).toBe('STEAL')
      expect(actual.currentRound?.currentTurn).toBe('red')
      expect(actual.currentRound?.currentClue?.attemptsRemaining).toBe(1)
      expect(actual.currentRound?.turnStartedAt).toBe('t2')
    })

    it('should validate the cards and pass the turn when the clue is found', () => {
      const actual = computeGameState([
        ...lobbyEvents(),
        roundStartedEvent(),
        clueGivenEvent(),
        buildEvent(GameEventType.CLUE_RESOLVED, {
          outcome: 'found',
          clueSide: 'red',
          validatedBy: 'red',
          wordIndices: [0, 1],
          words: ['pomme', 'banane'],
          secretWord: 'fruit',
          nextTurnStartedAt: 't3',
        }),
      ])
      expect(actual.currentRound).toMatchObject({
        currentTurn: 'blue',
        phase: 'CLUE',
        currentClue: null,
        turnStartedAt: 't3',
        validatedCards: [{ wordIndex: 0, side: 'red' }, { wordIndex: 1, side: 'red' }],
        resolvedClues: [{ spyId: 'red-spy', clueSide: 'red', wordIndices: [0, 1], outcome: 'found', validatedBy: 'red', secretWord: 'fruit' }],
      })
    })

    it('should validate the cards for the stealing side when stolen', () => {
      const actual = computeGameState([
        ...lobbyEvents(),
        roundStartedEvent(),
        clueGivenEvent(),
        buildEvent(GameEventType.CLUE_RESOLVED, { outcome: 'stolen', clueSide: 'red', validatedBy: 'blue', wordIndices: [0, 1], words: [], secretWord: 'fruit' }),
      ])
      expect(actual.currentRound?.validatedCards).toEqual([{ wordIndex: 0, side: 'blue' }, { wordIndex: 1, side: 'blue' }])
      expect(actual.currentRound?.currentTurn).toBe('blue')
    })

    it('should keep the cards available and the word unknown when the clue fails', () => {
      const actual = computeGameState([
        ...lobbyEvents(),
        roundStartedEvent(),
        clueGivenEvent(),
        buildEvent(GameEventType.CLUE_RESOLVED, { outcome: 'failed', clueSide: 'red', validatedBy: null, wordIndices: [0, 1], words: [] }),
      ])
      expect(actual.currentRound?.validatedCards).toEqual([])
      expect(actual.currentRound?.resolvedClues[0]?.secretWord).toBeNull()
      expect(actual.currentRound?.currentTurn).toBe('blue')
      expect(actual.currentRound?.phase).toBe('CLUE')
    })

    it('should pass the turn when the timer expires in CLUE phase', () => {
      const actual = computeGameState([
        ...lobbyEvents(),
        roundStartedEvent(),
        buildEvent(GameEventType.TURN_PASSED, { nextTurn: 'blue', reason: 'TIMER', nextTurnStartedAt: 't4' }),
      ])
      expect(actual.currentRound).toMatchObject({ currentTurn: 'blue', phase: 'CLUE', currentClue: null, turnStartedAt: 't4' })
    })

    it('should finish the game with its winner or a draw', () => {
      const actual = computeGameState([
        ...lobbyEvents(),
        roundStartedEvent(),
        buildEvent(GameEventType.GAME_FINISHED, { winningSide: null, isDraw: true, scores: { red: 2, blue: 2 } }),
      ])
      expect(actual.status).toBe('FINISHED')
      expect(actual.winningSide).toBeNull()
      expect(actual.isDraw).toBe(true)
    })

    it('should go back to the lobby on restart and keep the rules', () => {
      const actual = computeGameState([
        ...lobbyEvents(),
        roundStartedEvent(),
        buildEvent(GameEventType.GAME_FINISHED, { winningSide: 'red', isDraw: false }),
        buildEvent(GameEventType.GAME_RESTARTED, {}),
      ])
      expect(actual.status).toBe('LOBBY')
      expect(actual.currentRound).toBeUndefined()
      expect(actual.players.some(player => player.isSpy)).toBe(false)
      expect(actual.rulesSettings).toEqual(inputRules)
    })
  })

  describe('findRevealedClueEventIds', () => {
    it('should reveal only the clues that were found or stolen', () => {
      const inputEvents = [
        { id: 'clue-1', eventType: GameEventType.CLUE_GIVEN, payload: {} },
        { id: 'resolve-1', eventType: GameEventType.CLUE_RESOLVED, payload: { outcome: 'found' } },
        { id: 'clue-2', eventType: GameEventType.CLUE_GIVEN, payload: {} },
        { id: 'resolve-2', eventType: GameEventType.CLUE_RESOLVED, payload: { outcome: 'failed' } },
        { id: 'clue-3', eventType: GameEventType.CLUE_GIVEN, payload: {} },
        { id: 'resolve-3', eventType: GameEventType.CLUE_RESOLVED, payload: { outcome: 'stolen' } },
        { id: 'clue-4', eventType: GameEventType.CLUE_GIVEN, payload: {} },
      ]
      expect(findRevealedClueEventIds(inputEvents)).toEqual(new Set(['clue-1', 'clue-3']))
    })
  })

  describe('canPerformAction', () => {
    const buildState = (phase: RoundPhase, attemptsRemaining = 2): GameState => ({
      status: 'PLAYING',
      rulesSettings: { attemptsCount: 2, difficulty: 'medium', minCardsPerClue: 2, spyRotation: false, playMode: 'teams' },
      players: [
        { id: 'red-spy', name: 'A', side: 'red', isSpy: true },
        { id: 'red-op', name: 'B', side: 'red', isSpy: false },
        { id: 'blue-spy', name: 'C', side: 'blue', isSpy: true },
        { id: 'blue-op', name: 'D', side: 'blue', isSpy: false },
      ],
      currentRound: {
        id: 'r1',
        words: ['a', 'b', 'c'],
        order: 1,
        rules: { attemptsCount: 2, difficulty: 'medium', minCardsPerClue: 2, spyRotation: false, playMode: 'teams' },
        currentTurn: 'red',
        phase,
        currentClue: phase === 'CLUE'
          ? null
          : { spyId: 'red-spy', spyName: 'A', wordIndices: [0, 1], secretWord: 'x', letterCount: 1, pattern: 'x', attemptsRemaining, guesses: [] },
        validatedCards: [],
        resolvedClues: [],
      },
    })

    it.each([
      ['red-spy', true],
      ['red-op', false],
      ['blue-spy', false],
      ['unknown', false],
    ])('giveClue in CLUE phase: %s → %s', (inputPlayerId, expected) => {
      expect(canPerformAction(buildState('CLUE'), { type: 'giveClue' }, inputPlayerId)).toBe(expected)
    })

    it('should deny giveClue once the clue is given', () => {
      expect(canPerformAction(buildState('GUESS'), { type: 'giveClue' }, 'red-spy')).toBe(false)
    })

    it.each([
      ['red-op', true],
      ['red-spy', false],
      ['blue-op', false],
      ['blue-spy', false],
    ])('submitGuess in GUESS phase: %s → %s', (inputPlayerId, expected) => {
      expect(canPerformAction(buildState('GUESS'), { type: 'submitGuess' }, inputPlayerId)).toBe(expected)
    })

    it('should deny submitGuess without attempts left', () => {
      expect(canPerformAction(buildState('GUESS', 0), { type: 'submitGuess' }, 'red-op')).toBe(false)
    })

    it.each([
      ['blue-op', true],
      ['blue-spy', true],
      ['red-op', false],
      ['red-spy', false],
    ])('submitGuess in STEAL phase: %s → %s', (inputPlayerId, expected) => {
      expect(canPerformAction(buildState('STEAL', 1), { type: 'submitGuess' }, inputPlayerId)).toBe(expected)
    })

    it('should deny submitGuess in CLUE phase', () => {
      expect(canPerformAction(buildState('CLUE'), { type: 'submitGuess' }, 'red-op')).toBe(false)
    })

    it('should deny any action outside a playing game', () => {
      const state = { ...buildState('CLUE'), status: 'FINISHED' as const }
      expect(canPerformAction(state, { type: 'giveClue' }, 'red-spy')).toBe(false)
    })

    it.each([
      ['red-op', true],
      ['red-spy', false],
      ['blue-op', false],
    ])('passGuess in GUESS phase: %s → %s', (inputPlayerId, expected) => {
      expect(canPerformAction(buildState('GUESS'), { type: 'passGuess' }, inputPlayerId)).toBe(expected)
    })
  })
})
