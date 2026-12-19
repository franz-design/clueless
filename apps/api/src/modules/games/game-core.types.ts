/**
 * Types for the Clueless game core logic.
 * See docs/architecture.md, docs/games.md, and docs/rules.md.
 */

import type {
  ClueOutcome,
  GameEventType,
  GameRules,
  GuessPhase,
  RoundPhase,
  Side,
} from './game-event.types'

export interface GameEventInput {
  id: string
  gameId: string
  roundId?: string | null
  eventType: GameEventType
  payload: Record<string, unknown>
  triggeredBy?: string | null
  createdAt: Date
}

export interface GameStatePlayer {
  id: string
  name: string
  side?: Side | null
  isSpy?: boolean
}

export interface GameTimerSettings {
  isEnabled: boolean
  durationSeconds: number
}

export interface SubmittedGuess {
  playerId: string
  playerName: string
  side: Side
  guess: string
  isCorrect: boolean
  phase: GuessPhase
}

export interface CurrentClue {
  spyId: string
  spyName: string
  wordIndices: number[]
  secretWord: string
  letterCount: number
  pattern: string
  attemptsRemaining: number
  guesses: SubmittedGuess[]
}

export interface ResolvedClue {
  spyId: string
  clueSide: Side
  wordIndices: number[]
  outcome: ClueOutcome
  validatedBy: Side | null
  secretWord: string | null
}

export interface ValidatedCard {
  wordIndex: number
  side: Side
}

export interface RoundState {
  id: string
  words: string[]
  order: number
  rules: GameRules
  currentTurn: Side
  phase: RoundPhase
  currentClue: CurrentClue | null
  validatedCards: ValidatedCard[]
  resolvedClues: ResolvedClue[]
  turnStartedAt?: string | null
}

export interface GameState {
  status: 'LOBBY' | 'PLAYING' | 'FINISHED'
  players: GameStatePlayer[]
  currentRound?: RoundState | null
  winningSide?: Side | null
  isDraw?: boolean
  timerSettings?: GameTimerSettings | null
  rulesSettings: GameRules
}

export interface Scores {
  red: number
  blue: number
  coop: number
}

export interface GameOverResult {
  isOver: boolean
  winningSide: Side | null
  isDraw: boolean
  scores: Scores
}

export type GameAction
  = | { type: 'giveClue' }
    | { type: 'submitGuess' }
    | { type: 'passGuess' }
