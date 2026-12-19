/**
 * Pure game logic for Clueless.
 * State is computed from events (event-sourcing).
 * See docs/architecture.md, docs/games.md, and docs/rules.md.
 */

import type {
  GameAction,
  GameEventInput,
  GameOverResult,
  GameState,
  GameStatePlayer,
  GameTimerSettings,
  ResolvedClue,
  RoundState,
  Scores,
  ValidatedCard,
} from './game-core.types'
import type {
  ClueGivenPayload,
  ClueResolvedPayload,
  Difficulty,
  GameFinishedPayload,
  GameRules,
  GameRulesSettingsPayload,
  GuessSubmittedPayload,
  PlayerChoseSidePayload,
  PlayerDesignatedSpyPayload,
  PlayerJoinedPayload,
  PlayerLeftPayload,
  PlayMode,
  RoundStartedPayload,
  Side,
  StealStartedPayload,
  TurnPassedPayload,
} from './game-event.types'
import { GameEventType } from './game-event.types'

export type {
  GameAction,
  GameEventInput,
  GameOverResult,
  GameState,
  GameStatePlayer,
  GameTimerSettings,
  RoundState,
} from './game-core.types'

const HIDDEN_LETTER = '_'
const HYPHEN = '-'
export const STEAL_ATTEMPTS_COUNT = 1
export const SECRET_WORD_MIN_LETTERS = 5
export const WINNING_SCORE = 40
export const MAX_SCORED_LETTERS = 12

export const DEFAULT_GAME_RULES: GameRules = {
  attemptsCount: 3,
  difficulty: 'medium',
  minCardsPerClue: 2,
  spyRotation: false,
  playMode: 'teams',
}

/**
 * Lowercases, trims and strips accents so words compare case- and accent-insensitively.
 */
export function normalizeWord(word: string): string {
  return word
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
}

interface BuildHintPatternInput {
  secretWord: string
  difficulty: Difficulty
}

/**
 * Builds what guessers see of the secret word: length, hyphens and the letters allowed by the difficulty.
 */
export function buildHintPattern({ secretWord, difficulty }: BuildHintPatternInput): string {
  const letters = [...secretWord.trim().toLowerCase()]
  const lastIndex = letters.length - 1
  const isLetterShown = (index: number): boolean =>
    (index === 0 && difficulty !== 'hard')
    || (index === lastIndex && difficulty === 'easy')

  return letters
    .map((letter, index) => letter === HYPHEN || isLetterShown(index) ? letter : HIDDEN_LETTER)
    .join('')
}

interface IsGuessCorrectInput {
  guess: string
  secretWord: string
}

export function isGuessCorrect({ guess, secretWord }: IsGuessCorrectInput): boolean {
  return normalizeWord(guess) === normalizeWord(secretWord)
}

/**
 * Counts letters of a secret word, ignoring hyphens.
 */
export function countSecretWordLetters(secretWord: string): number {
  return secretWord.trim().replaceAll(HYPHEN, '').length
}

interface ComputeCluePointsInput {
  cardCount: number
  letterCount: number
}

/**
 * Points for a found or stolen clue: more cards and a longer word both score higher.
 * Letter contribution is capped so a single clue cannot reach the winning score.
 */
export function computeCluePoints({ cardCount, letterCount }: ComputeCluePointsInput): number {
  return cardCount * 2 + Math.min(letterCount, MAX_SCORED_LETTERS)
}

export function normalizeGameRules(rules: Partial<GameRules> | GameRules): GameRules {
  const playMode = rules.playMode ?? 'teams'
  return {
    attemptsCount: rules.attemptsCount ?? DEFAULT_GAME_RULES.attemptsCount,
    difficulty: rules.difficulty ?? DEFAULT_GAME_RULES.difficulty,
    minCardsPerClue: rules.minCardsPerClue ?? DEFAULT_GAME_RULES.minCardsPerClue,
    spyRotation: playMode === 'coop' ? true : (rules.spyRotation ?? DEFAULT_GAME_RULES.spyRotation),
    playMode,
  }
}

const SECRET_WORD_FORMAT = /^\p{L}+(?:-\p{L}+)*$/u

export type ClueValidationError
  = | 'NOT_ENOUGH_CARDS'
    | 'INVALID_CARDS'
    | 'CARD_ALREADY_VALIDATED'
    | 'INVALID_SECRET_WORD'
    | 'SECRET_WORD_TOO_SHORT'
    | 'SECRET_WORD_IN_GRID'

export type ClueValidationResult
  = | { isValid: true }
    | { isValid: false, error: ClueValidationError }

interface ValidateClueInput {
  words: string[]
  validatedCards: ValidatedCard[]
  minCardsPerClue: number
  wordIndices: number[]
  secretWord: string
}

/**
 * Checks a spymaster clue against the grid and the round rules.
 */
export function validateClue({
  words,
  validatedCards,
  minCardsPerClue,
  wordIndices,
  secretWord,
}: ValidateClueInput): ClueValidationResult {
  const error = findClueValidationError({ words, validatedCards, minCardsPerClue, wordIndices, secretWord })
  return error ? { isValid: false, error } : { isValid: true }
}

function findClueValidationError({
  words,
  validatedCards,
  minCardsPerClue,
  wordIndices,
  secretWord,
}: ValidateClueInput): ClueValidationError | null {
  const isInGrid = (index: number): boolean => Number.isInteger(index) && index >= 0 && index < words.length
  if (new Set(wordIndices).size !== wordIndices.length || !wordIndices.every(isInGrid))
    return 'INVALID_CARDS'
  if (wordIndices.length < minCardsPerClue)
    return 'NOT_ENOUGH_CARDS'
  const validatedIndices = new Set(validatedCards.map(card => card.wordIndex))
  if (wordIndices.some(index => validatedIndices.has(index)))
    return 'CARD_ALREADY_VALIDATED'
  if (!SECRET_WORD_FORMAT.test(secretWord.trim()))
    return 'INVALID_SECRET_WORD'
  if (countSecretWordLetters(secretWord) < SECRET_WORD_MIN_LETTERS)
    return 'SECRET_WORD_TOO_SHORT'
  const normalizedSecretWord = normalizeWord(secretWord)
  if (words.some(word => normalizeWord(word) === normalizedSecretWord))
    return 'SECRET_WORD_IN_GRID'
  return null
}

export function computeScores(resolvedClues: ResolvedClue[]): Scores {
  const scores: Scores = { red: 0, blue: 0, coop: 0 }
  for (const clue of resolvedClues) {
    if (!clue.validatedBy || !clue.secretWord)
      continue
    scores[clue.validatedBy] += computeCluePoints({
      cardCount: clue.wordIndices.length,
      letterCount: countSecretWordLetters(clue.secretWord),
    })
  }
  return scores
}

interface CheckGameOverInput {
  wordCount: number
  minCardsPerClue: number
  validatedCards: ValidatedCard[]
  resolvedClues: ResolvedClue[]
  playMode: PlayMode
}

/**
 * Teams: first side to WINNING_SCORE wins; if the grid runs out, the higher score wins.
 * Coop: the shared score must reach WINNING_SCORE; if the grid runs out first, the pair loses.
 */
export function checkGameOver({
  wordCount,
  minCardsPerClue,
  validatedCards,
  resolvedClues,
  playMode,
}: CheckGameOverInput): GameOverResult {
  const scores = computeScores(resolvedClues)
  const remainingCount = wordCount - validatedCards.length

  if (playMode === 'coop') {
    if (scores.coop >= WINNING_SCORE)
      return { isOver: true, winningSide: 'coop', isDraw: false, scores }
    if (remainingCount >= minCardsPerClue)
      return { isOver: false, winningSide: null, isDraw: false, scores }
    return { isOver: true, winningSide: null, isDraw: false, scores }
  }

  if (scores.red >= WINNING_SCORE)
    return { isOver: true, winningSide: 'red', isDraw: false, scores }
  if (scores.blue >= WINNING_SCORE)
    return { isOver: true, winningSide: 'blue', isDraw: false, scores }
  if (remainingCount >= minCardsPerClue)
    return { isOver: false, winningSide: null, isDraw: false, scores }
  if (scores.red === scores.blue)
    return { isOver: true, winningSide: null, isDraw: true, scores }
  return { isOver: true, winningSide: scores.red > scores.blue ? 'red' : 'blue', isDraw: false, scores }
}

export function canStartRound(state: GameState): boolean {
  if (state.rulesSettings.playMode === 'coop') {
    const spies = state.players.filter(player => player.isSpy)
    return state.players.length === 2 && spies.length === 1
  }
  const redPlayers = state.players.filter(player => player.side === 'red')
  const bluePlayers = state.players.filter(player => player.side === 'blue')
  return redPlayers.length >= 1
    && bluePlayers.length >= 1
    && redPlayers.some(player => player.isSpy)
    && bluePlayers.some(player => player.isSpy)
}

interface ComputeNextSpyInput {
  players: GameStatePlayer[]
  side: Side
}

/**
 * Spy rotation: the player after the current spymaster of the side, in join order, looping.
 */
export function computeNextSpy({ players, side }: ComputeNextSpyInput): GameStatePlayer | null {
  const sidePlayers = players.filter(player => player.side === side)
  if (sidePlayers.length === 0)
    return null
  const currentSpyIndex = sidePlayers.findIndex(player => player.isSpy)
  return sidePlayers[(currentSpyIndex + 1) % sidePlayers.length]
}

export function getOppositeSide(side: Side): Side {
  if (side === 'coop')
    return 'coop'
  return side === 'red' ? 'blue' : 'red'
}

export function getNextTurn(side: Side): Side {
  return getOppositeSide(side)
}

type GameStateReducer = (state: GameState, event: GameEventInput) => GameState
type RoundStateReducer = (round: RoundState, event: GameEventInput) => RoundState

function withRound(reduceRound: RoundStateReducer): GameStateReducer {
  return (state, event) =>
    state.currentRound
      ? { ...state, currentRound: reduceRound(state.currentRound, event) }
      : state
}

const removePlayer: GameStateReducer = (state, { payload }) => {
  const { playerId } = payload as unknown as PlayerLeftPayload
  return { ...state, players: state.players.filter(player => player.id !== playerId) }
}

const GAME_STATE_REDUCERS: Partial<Record<GameEventType, GameStateReducer>> = {
  [GameEventType.GAME_CREATED]: state => ({ ...state, status: 'LOBBY', players: [] }),

  [GameEventType.GAME_TIMER_SETTINGS]: (state, { payload }) => {
    const { isEnabled, durationSeconds } = payload as unknown as GameTimerSettings
    return { ...state, timerSettings: { isEnabled, durationSeconds } }
  },

  [GameEventType.GAME_RULES_SETTINGS]: (state, { payload }) => {
    return { ...state, rulesSettings: normalizeGameRules(payload as unknown as GameRulesSettingsPayload) }
  },

  [GameEventType.PLAYER_JOINED]: (state, { payload }) => {
    const { playerId, playerName } = payload as unknown as PlayerJoinedPayload
    if (state.players.some(player => player.id === playerId))
      return state
    return { ...state, players: [...state.players, { id: playerId, name: playerName }] }
  },

  [GameEventType.PLAYER_LEFT]: removePlayer,
  [GameEventType.PLAYER_KICKED]: removePlayer,

  [GameEventType.PLAYER_CHOSE_SIDE]: (state, { payload }) => {
    const { playerId, playerName, side } = payload as unknown as PlayerChoseSidePayload
    const players = state.players.map(player =>
      player.id === playerId ? { ...player, name: playerName, side, isSpy: false } : player,
    )
    if (!players.some(player => player.id === playerId))
      players.push({ id: playerId, name: playerName, side })
    return { ...state, players }
  },

  [GameEventType.PLAYER_DESIGNATED_SPY]: (state, { payload }) => {
    const { playerId, playerName, side } = payload as unknown as PlayerDesignatedSpyPayload
    const players = state.players.map((player) => {
      if (player.id === playerId)
        return { ...player, name: playerName, side, isSpy: true }
      return player.side === side && player.isSpy ? { ...player, isSpy: false } : player
    })
    if (!players.some(player => player.id === playerId))
      players.push({ id: playerId, name: playerName, side, isSpy: true })
    return { ...state, players }
  },

  [GameEventType.GAME_FINISHED]: (state, { payload }) => {
    const { winningSide, isDraw } = payload as unknown as GameFinishedPayload
    return { ...state, status: 'FINISHED', winningSide: winningSide ?? null, isDraw: isDraw ?? false }
  },

  [GameEventType.GAME_RESTARTED]: state => ({
    ...state,
    status: 'LOBBY',
    players: state.players.map(player => ({ ...player, isSpy: false })),
    currentRound: undefined,
    winningSide: undefined,
    isDraw: undefined,
  }),

  [GameEventType.ROUND_STARTED]: (state, { payload, roundId }) => {
    const { words, order, startingSide, rules, turnStartedAt } = payload as unknown as RoundStartedPayload
    return {
      ...state,
      status: 'PLAYING',
      currentRound: {
        id: roundId!,
        words,
        order,
        rules: normalizeGameRules(rules),
        currentTurn: startingSide,
        phase: 'CLUE',
        currentClue: null,
        validatedCards: [],
        resolvedClues: [],
        turnStartedAt: turnStartedAt ?? null,
      },
    }
  },

  [GameEventType.CLUE_GIVEN]: withRound((round, { payload, triggeredBy }) => {
    const { playerName, wordIndices, secretWord, letterCount, pattern, turnStartedAt } = payload as unknown as ClueGivenPayload
    return {
      ...round,
      phase: 'GUESS',
      currentClue: {
        spyId: triggeredBy ?? '',
        spyName: playerName,
        wordIndices,
        secretWord,
        letterCount,
        pattern,
        attemptsRemaining: round.rules.attemptsCount,
        guesses: [],
      },
      turnStartedAt: turnStartedAt ?? null,
    }
  }),

  [GameEventType.GUESS_SUBMITTED]: withRound((round, { payload }) => {
    if (!round.currentClue)
      return round
    const guess = payload as unknown as GuessSubmittedPayload
    return {
      ...round,
      currentClue: {
        ...round.currentClue,
        attemptsRemaining: guess.isCorrect ? round.currentClue.attemptsRemaining : round.currentClue.attemptsRemaining - 1,
        guesses: [...round.currentClue.guesses, guess],
      },
    }
  }),

  [GameEventType.STEAL_STARTED]: withRound((round, { payload }) => {
    if (!round.currentClue)
      return round
    const { turnStartedAt } = payload as unknown as StealStartedPayload
    return {
      ...round,
      phase: 'STEAL',
      currentClue: { ...round.currentClue, attemptsRemaining: STEAL_ATTEMPTS_COUNT },
      turnStartedAt: turnStartedAt ?? null,
    }
  }),

  [GameEventType.CLUE_RESOLVED]: withRound((round, { payload }) => {
    const { outcome, clueSide, validatedBy, wordIndices, secretWord, nextTurnStartedAt } = payload as unknown as ClueResolvedPayload
    const newlyValidatedCards = validatedBy ? wordIndices.map(wordIndex => ({ wordIndex, side: validatedBy })) : []
    return {
      ...round,
      currentTurn: getNextTurn(clueSide),
      phase: 'CLUE',
      currentClue: null,
      validatedCards: [...round.validatedCards, ...newlyValidatedCards],
      resolvedClues: [
        ...round.resolvedClues,
        {
          spyId: round.currentClue?.spyId ?? '',
          clueSide,
          wordIndices,
          outcome,
          validatedBy,
          secretWord: secretWord ?? null,
        },
      ],
      turnStartedAt: nextTurnStartedAt ?? null,
    }
  }),

  [GameEventType.TURN_PASSED]: withRound((round, { payload }) => {
    const { nextTurnStartedAt } = payload as unknown as TurnPassedPayload
    return {
      ...round,
      currentTurn: getNextTurn(round.currentTurn),
      phase: 'CLUE',
      currentClue: null,
      turnStartedAt: nextTurnStartedAt ?? null,
    }
  }),
}

/**
 * Applies a single event to the state (incremental update).
 */
export function applyEvent(state: GameState, event: GameEventInput): GameState {
  const reduce = GAME_STATE_REDUCERS[event.eventType]
  return reduce ? reduce(state, event) : state
}

/**
 * Computes the full game state by replaying all events.
 * Round-scoped events of a previous round are ignored.
 */
export function computeGameState(events: GameEventInput[]): GameState {
  const initialState: GameState = {
    status: 'LOBBY',
    players: [],
    timerSettings: { isEnabled: false, durationSeconds: 120 },
    rulesSettings: { ...DEFAULT_GAME_RULES },
  }

  let state = initialState
  let currentRoundId: string | null = null

  for (const event of events) {
    if (event.eventType === GameEventType.ROUND_STARTED)
      currentRoundId = event.roundId ?? null
    else if (event.roundId != null && event.roundId !== currentRoundId)
      continue
    state = applyEvent(state, event)
    if (event.eventType === GameEventType.GAME_RESTARTED)
      currentRoundId = null
  }

  return state
}

interface ClueTimelineEvent {
  id: string
  eventType: GameEventType
  payload: Record<string, unknown>
}

/**
 * Ids of the `CLUE_GIVEN` events whose secret word may be shown to everyone:
 * the clue that a found or stolen `CLUE_RESOLVED` closes. Events must be in chronological order.
 */
export function findRevealedClueEventIds(events: ClueTimelineEvent[]): Set<string> {
  const revealedIds = new Set<string>()
  let pendingClueId: string | null = null
  for (const event of events) {
    if (event.eventType === GameEventType.CLUE_GIVEN)
      pendingClueId = event.id
    if (event.eventType !== GameEventType.CLUE_RESOLVED || !pendingClueId)
      continue
    if ((event.payload as unknown as ClueResolvedPayload).outcome !== 'failed')
      revealedIds.add(pendingClueId)
    pendingClueId = null
  }
  return revealedIds
}

function canSubmitGuess(round: RoundState, player: GameStatePlayer): boolean {
  if (!round.currentClue || round.currentClue.attemptsRemaining <= 0)
    return false
  if (round.phase === 'GUESS')
    return player.side === round.currentTurn && !player.isSpy
  if (round.phase === 'STEAL')
    return round.rules.playMode !== 'coop' && player.side === getOppositeSide(round.currentTurn)
  return false
}

export function canPassGuess(round: RoundState, player: GameStatePlayer): boolean {
  return canSubmitGuess(round, player)
}

/**
 * Validates if a player can perform an action.
 */
export function canPerformAction(state: GameState, action: GameAction, playerId: string): boolean {
  const player = state.players.find(statePlayer => statePlayer.id === playerId)
  const round = state.currentRound
  if (!player || state.status !== 'PLAYING' || !round)
    return false

  if (action.type === 'giveClue')
    return round.phase === 'CLUE' && player.side === round.currentTurn && Boolean(player.isSpy)
  if (action.type === 'passGuess')
    return canPassGuess(round, player)

  return canSubmitGuess(round, player)
}
