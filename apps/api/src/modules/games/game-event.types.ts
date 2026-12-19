/**
 * Event types for the Clueless game (event-sourcing).
 * See docs/architecture.md, docs/games.md, and docs/rules.md.
 */

export enum GameEventType {
  GAME_CREATED = 'GAME_CREATED',
  GAME_TIMER_SETTINGS = 'GAME_TIMER_SETTINGS',
  GAME_RULES_SETTINGS = 'GAME_RULES_SETTINGS',
  PLAYER_JOINED = 'PLAYER_JOINED',
  PLAYER_LEFT = 'PLAYER_LEFT',
  PLAYER_CHOSE_SIDE = 'PLAYER_CHOSE_SIDE',
  PLAYER_DESIGNATED_SPY = 'PLAYER_DESIGNATED_SPY',
  GAME_FINISHED = 'GAME_FINISHED',
  GAME_RESTARTED = 'GAME_RESTARTED',
  ROUND_STARTED = 'ROUND_STARTED',
  CLUE_GIVEN = 'CLUE_GIVEN',
  GUESS_SUBMITTED = 'GUESS_SUBMITTED',
  STEAL_STARTED = 'STEAL_STARTED',
  CLUE_RESOLVED = 'CLUE_RESOLVED',
  TURN_PASSED = 'TURN_PASSED',
  PLAYER_KICKED = 'PLAYER_KICKED',
  CHAT_MESSAGE = 'CHAT_MESSAGE',
}

export type Side = 'red' | 'blue' | 'coop'

export type PlayMode = 'teams' | 'coop'

export type Difficulty = 'easy' | 'medium' | 'hard'

export type RoundPhase = 'CLUE' | 'GUESS' | 'STEAL'

export type GuessPhase = 'GUESS' | 'STEAL'

export type ClueOutcome = 'found' | 'stolen' | 'failed'

export interface GameRules {
  attemptsCount: number
  difficulty: Difficulty
  minCardsPerClue: number
  spyRotation: boolean
  playMode: PlayMode
}

export interface GameCreatedPayload {
  creatorPseudo: string
  creatorToken: string
}

export interface GameRulesSettingsPayload extends GameRules {}

export interface PlayerJoinedPayload {
  playerId: string
  playerName: string
}

export interface PlayerLeftPayload {
  playerId: string
}

export interface PlayerChoseSidePayload {
  playerId: string
  playerName: string
  side: Side
}

export interface PlayerDesignatedSpyPayload {
  playerId: string
  playerName: string
  side: Side
  reason?: 'ROTATION'
}

export interface GameFinishedPayload {
  winningSide?: Side | null
  isDraw?: boolean
  scores?: Record<Side, number>
  reason?: 'STALE_SESSION'
}

export interface GameRestartedPayload {
  // Empty - no additional data
}

export interface RoundStartedPayload {
  words: string[]
  order: number
  startingSide: Side
  rules: GameRules
  turnStartedAt?: string | null
}

/**
 * The secret word is persisted in `secretWord` but must never be exposed to
 * players other than its author until the clue is found or stolen.
 */
export interface ClueGivenPayload {
  playerName: string
  wordIndices: number[]
  words: string[]
  secretWord: string
  letterCount: number
  pattern: string
  turnStartedAt?: string | null
}

export interface GuessSubmittedPayload {
  playerId: string
  playerName: string
  side: Side
  guess: string
  isCorrect: boolean
  phase: GuessPhase
}

export interface StealStartedPayload {
  stealingSide: Side
  reason: 'ATTEMPTS_EXHAUSTED' | 'TIMER' | 'PASS'
  turnStartedAt?: string | null
}

/**
 * `secretWord` is only present when the clue was found or stolen: a failed
 * clue keeps its word hidden forever.
 */
export interface ClueResolvedPayload {
  outcome: ClueOutcome
  clueSide: Side
  validatedBy: Side | null
  wordIndices: number[]
  words: string[]
  secretWord?: string
  reason?: 'TIMER'
  nextTurnStartedAt?: string | null
}

export interface TurnPassedPayload {
  nextTurn?: Side
  reason?: 'TIMER'
  nextTurnStartedAt?: string | null
}

export interface ChatMessagePayload {
  playerId: string
  playerName: string
  content: string
}

export type GameEventPayload
  = | GameCreatedPayload
    | GameRulesSettingsPayload
    | PlayerJoinedPayload
    | PlayerLeftPayload
    | PlayerChoseSidePayload
    | PlayerDesignatedSpyPayload
    | GameFinishedPayload
    | GameRestartedPayload
    | RoundStartedPayload
    | ClueGivenPayload
    | GuessSubmittedPayload
    | StealStartedPayload
    | ClueResolvedPayload
    | TurnPassedPayload
    | ChatMessagePayload
