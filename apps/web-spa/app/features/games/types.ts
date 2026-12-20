export type Side = 'red' | 'blue' | 'coop'

export type PlayMode = 'teams' | 'coop'

export const GAME_WORD_PACK_SLUG = {
  BASE: 'base',
  MUSIC_ARTISTS_FR: 'music-artists-fr',
  MUSIC_ARTISTS_INTL: 'music-artists-intl',
  MUSIC_ARTISTS_MIXED: 'music-artists-mixed',
  FILMS_SERIES: 'films-series',
} as const

export type GameWordPackSlug = (typeof GAME_WORD_PACK_SLUG)[keyof typeof GAME_WORD_PACK_SLUG]

export interface GameWordPackOption {
  slug: GameWordPackSlug
  label: string
}

export const GAME_WORD_PACK_OPTIONS: GameWordPackOption[] = [
  { slug: GAME_WORD_PACK_SLUG.BASE, label: 'Mots de base' },
  { slug: GAME_WORD_PACK_SLUG.MUSIC_ARTISTS_FR, label: 'Artistes musicaux (FR)' },
  { slug: GAME_WORD_PACK_SLUG.MUSIC_ARTISTS_INTL, label: 'Artistes musicaux (internationaux)' },
  { slug: GAME_WORD_PACK_SLUG.MUSIC_ARTISTS_MIXED, label: 'Artistes FR + internationaux (mélange)' },
  { slug: GAME_WORD_PACK_SLUG.FILMS_SERIES, label: 'Films et séries' },
]

export const SELECTABLE_GAME_WORD_PACK_SLUGS = [
  GAME_WORD_PACK_SLUG.BASE,
  GAME_WORD_PACK_SLUG.MUSIC_ARTISTS_FR,
  GAME_WORD_PACK_SLUG.MUSIC_ARTISTS_INTL,
  GAME_WORD_PACK_SLUG.FILMS_SERIES,
] as const

export type SelectableGameWordPackSlug = (typeof SELECTABLE_GAME_WORD_PACK_SLUGS)[number]

export const SELECTABLE_GAME_WORD_PACK_OPTIONS = GAME_WORD_PACK_OPTIONS.filter(
  (option): option is GameWordPackOption & { slug: SelectableGameWordPackSlug } =>
    option.slug !== GAME_WORD_PACK_SLUG.MUSIC_ARTISTS_MIXED,
)

export const CUSTOM_WORD_MAX_LENGTH = 40
export const CUSTOM_WORDS_MAX_COUNT = 400

export interface AppliedCustomWordPool {
  slugs: SelectableGameWordPackSlug[]
  customWords: string[]
}

export type Difficulty = 'easy' | 'medium' | 'hard'

export type RoundPhase = 'CLUE' | 'GUESS' | 'STEAL'

export type ClueOutcome = 'found' | 'stolen' | 'failed'

export const MIN_ATTEMPTS_COUNT = 1
export const MAX_ATTEMPTS_COUNT = 5
export const MIN_CARDS_PER_CLUE = 2
export const MAX_CARDS_PER_CLUE = 9
export const SECRET_WORD_MAX_LENGTH = 50
/** Mirrors the API: longest pseudo a player may pick. */
export const PSEUDO_MAX_LENGTH = 14
export const SECRET_WORD_MIN_LETTERS = 5
export const WINNING_SCORE = 40

/** Mirrors the API's `DEFAULT_GAME_RULES` (`game-core.logic.ts`): rules of a new game before the host tunes them. */
export const DEFAULT_GAME_RULES: GameRules = {
  attemptsCount: 3,
  difficulty: 'medium',
  minCardsPerClue: 2,
  spyRotation: false,
  playMode: 'teams',
}
export const MAX_SCORED_LETTERS = 12

export interface GameRules {
  attemptsCount: number
  difficulty: Difficulty
  minCardsPerClue: number
  spyRotation: boolean
  playMode: PlayMode
}

export interface GameStatePlayer {
  id: string
  name: string
  side: Side | null
  isSpy?: boolean
}

export interface GameTimerSettings {
  isEnabled: boolean
  durationSeconds: number
}

export interface ValidatedCard {
  wordIndex: number
  side: Side
}

export interface SubmittedGuess {
  playerId: string
  playerName: string
  side: Side
  guess: string
  isCorrect: boolean
  phase: 'GUESS' | 'STEAL'
}

export interface CurrentClue {
  spyId: string
  spyName: string
  wordIndices: number[]
  letterCount: number
  pattern: string
  attemptsRemaining: number
  guesses: SubmittedGuess[]
  /** Only sent to the clue author */
  secretWord?: string
}

export interface ResolvedClue {
  clueSide: Side
  wordIndices: number[]
  outcome: ClueOutcome
  validatedBy: Side | null
  /** Null when the clue failed: its word is never revealed */
  secretWord: string | null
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
  scores: Record<Side, number>
  remainingCount: number
  winningScore: number
  turnStartedAt?: string | null
}

export interface GameState {
  status: 'LOBBY' | 'PLAYING' | 'FINISHED'
  players: GameStatePlayer[]
  currentRound: RoundState | null
  winningSide: Side | null
  isDraw: boolean
  timerSettings?: GameTimerSettings | null
  rulesSettings: GameRules
}

export interface Game {
  id: string
  creatorPseudo: string
  isPublic: boolean
  maxPlayers: number
  createdAt: string
}

export interface CreateGameResponse {
  game: Game
  creatorToken: string
  playerId: string
  gameState: GameState
}

export interface JoinGameResponse {
  gameState: GameState
  playerId: string
}

export interface PublicGame {
  id: string
  creatorPseudo: string
  status: 'LOBBY' | 'PLAYING'
  currentPlayersCount: number
  maxPlayers: number
  createdAt: string
}

export interface TimelineItem {
  id: string
  type: 'event' | 'chat'
  eventType?: string
  payload: Record<string, unknown>
  triggeredBy: string | null
  playerName?: string
  createdAt: string
  roundId?: string | null
}

export interface TimelineResponse {
  data: TimelineItem[]
  meta: {
    itemCount: number
    pageSize: number
    offset: number
    hasMore: boolean
  }
}
