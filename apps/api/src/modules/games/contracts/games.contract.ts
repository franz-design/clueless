import { createPaginationQuerySchema } from '@lonestone/nzoth/server'
import { z } from 'zod'
import {
  CUSTOM_WORD_MAX_LENGTH,
  CUSTOM_WORDS_MAX_COUNT,
} from '../../words/draw-words.logic'
import { ROUND_WORD_CATEGORY_SLUGS } from '../../words/word-category.entity'

export const sideSchema = z.enum(['red', 'blue', 'coop']).meta({
  title: 'SideSchema',
  description: 'Player side in a game: red or blue in teams mode, coop in cooperative mode',
})

export const playModeSchema = z.enum(['teams', 'coop']).meta({
  title: 'PlayModeSchema',
  description: 'teams: red versus blue. coop: two players share one score and never steal',
})

export type Side = z.infer<typeof sideSchema>

export const difficultySchema = z.enum(['easy', 'medium', 'hard']).meta({
  title: 'DifficultySchema',
  description: 'Letters shown in the hint pattern: easy (first and last), medium (first), hard (none)',
})

export const roundPhaseSchema = z.enum(['CLUE', 'GUESS', 'STEAL']).meta({
  title: 'RoundPhaseSchema',
  description: 'Step of the current turn',
})

export const MIN_ATTEMPTS_COUNT = 1
export const MAX_ATTEMPTS_COUNT = 5
export const MIN_CARDS_PER_CLUE = 2
export const MAX_CARDS_PER_CLUE = 9
export const SECRET_WORD_MAX_LENGTH = 50
/** Longest pseudo a player may pick, so names fit the team cards. */
export const PSEUDO_MAX_LENGTH = 14
export const SECRET_WORD_MIN_LETTERS = 5
export const WINNING_SCORE = 40
export const MAX_SCORED_LETTERS = 12

export const gameRulesSchema = z.object({
  attemptsCount: z.number().int().min(MIN_ATTEMPTS_COUNT).max(MAX_ATTEMPTS_COUNT),
  difficulty: difficultySchema,
  minCardsPerClue: z.number().int().min(MIN_CARDS_PER_CLUE).max(MAX_CARDS_PER_CLUE),
  spyRotation: z.boolean(),
  playMode: playModeSchema,
}).meta({
  title: 'GameRulesSchema',
  description: 'Host rules settings, snapshotted on round start',
})

export const createGameSchema = z.object({
  pseudo: z.string().min(1).max(PSEUDO_MAX_LENGTH),
  isPublic: z.boolean().optional(),
  maxPlayers: z.number().int().min(2).max(16).optional(),
}).meta({
  title: 'CreateGameSchema',
  description: 'Schema for creating a game',
})

export type CreateGameInput = z.infer<typeof createGameSchema>

export const joinGameSchema = z.object({
  pseudo: z.string().min(1).max(PSEUDO_MAX_LENGTH),
}).meta({
  title: 'JoinGameSchema',
  description: 'Schema for joining a game',
})

export type JoinGameInput = z.infer<typeof joinGameSchema>

export const kickPlayerSchema = z.object({
  creatorToken: z.uuid(),
}).meta({
  title: 'KickPlayerSchema',
  description: 'Schema for kicking a player (creator only)',
})

export type KickPlayerInput = z.infer<typeof kickPlayerSchema>

export const designatePlayerAsSpySchema = z.object({
  creatorToken: z.uuid(),
}).meta({
  title: 'DesignatePlayerAsSpySchema',
  description: 'Schema for creator to designate a player as spy',
})

export type DesignatePlayerAsSpyInput = z.infer<typeof designatePlayerAsSpySchema>

export const gameStatePlayerSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  side: sideSchema.nullable(),
  isSpy: z.boolean().optional(),
}).meta({
  title: 'GameStatePlayerSchema',
  description: 'Player in game state',
})

export const validatedCardSchema = z.object({
  wordIndex: z.number().int().min(0),
  side: sideSchema,
}).meta({
  title: 'ValidatedCardSchema',
  description: 'Card won by a side through a found or stolen clue',
})

export const submittedGuessSchema = z.object({
  playerId: z.uuid(),
  playerName: z.string(),
  side: sideSchema,
  guess: z.string(),
  isCorrect: z.boolean(),
  phase: z.enum(['GUESS', 'STEAL']),
}).meta({
  title: 'SubmittedGuessSchema',
  description: 'A guess proposed during GUESS or STEAL',
})

export const currentClueSchema = z.object({
  spyId: z.uuid(),
  spyName: z.string(),
  wordIndices: z.array(z.number().int().min(0)),
  letterCount: z.number().int().min(1),
  pattern: z.string(),
  attemptsRemaining: z.number().int().min(0),
  guesses: z.array(submittedGuessSchema),
  secretWord: z.string().optional().meta({
    description: 'Only sent to the clue author',
  }),
}).meta({
  title: 'CurrentClueSchema',
  description: 'Clue being guessed',
})

export const resolvedClueSchema = z.object({
  clueSide: sideSchema,
  wordIndices: z.array(z.number().int().min(0)),
  outcome: z.enum(['found', 'stolen', 'failed']),
  validatedBy: sideSchema.nullable(),
  secretWord: z.string().nullable().meta({
    description: 'Null when the clue failed: its word is never revealed',
  }),
}).meta({
  title: 'ResolvedClueSchema',
  description: 'Clue resolved earlier in the round',
})

export const gameTimerSettingsSchema = z.object({
  isEnabled: z.boolean(),
  durationSeconds: z.number().int().min(60).max(3600),
}).meta({
  title: 'GameTimerSettingsSchema',
  description: 'Per-turn timer configuration for the game',
})

export const roundStateSchema = z.object({
  id: z.uuid(),
  words: z.array(z.string()),
  order: z.number().int().positive(),
  rules: gameRulesSchema,
  currentTurn: sideSchema,
  phase: roundPhaseSchema,
  currentClue: currentClueSchema.nullable(),
  validatedCards: z.array(validatedCardSchema),
  resolvedClues: z.array(resolvedClueSchema),
  scores: z.object({
    red: z.number().int().min(0),
    blue: z.number().int().min(0),
    coop: z.number().int().min(0),
  }),
  winningScore: z.number().int().positive().meta({
    description: 'Points needed to win the round',
  }),
  remainingCount: z.number().int().min(0).meta({
    description: 'Cards not validated yet',
  }),
  turnStartedAt: z.string().nullable().optional(),
}).meta({
  title: 'RoundStateSchema',
  description: 'Current round state',
})

export const gameStateSchema = z.object({
  status: z.enum(['LOBBY', 'PLAYING', 'FINISHED']),
  players: z.array(gameStatePlayerSchema),
  currentRound: roundStateSchema.nullable(),
  winningSide: sideSchema.nullable(),
  isDraw: z.boolean(),
  timerSettings: gameTimerSettingsSchema.nullable().optional(),
  rulesSettings: gameRulesSchema,
}).meta({
  title: 'GameStateSchema',
  description: 'Full game state computed from events',
})

export type GameStateResponse = z.infer<typeof gameStateSchema>

export const gameSchema = z.object({
  id: z.uuid(),
  creatorPseudo: z.string(),
  isPublic: z.boolean(),
  maxPlayers: z.number().int().min(2).max(16),
  createdAt: z.date(),
}).meta({
  title: 'GameSchema',
  description: 'Schema for a game (basic info)',
})

export type GameResponse = z.infer<typeof gameSchema>

export const createGameResponseSchema = z.object({
  game: gameSchema,
  creatorToken: z.uuid(),
  playerId: z.uuid(),
  gameState: gameStateSchema,
}).meta({
  title: 'CreateGameResponseSchema',
  description: 'Response when creating a game',
})

export type CreateGameResponse = z.infer<typeof createGameResponseSchema>

export const joinGameResponseSchema = z.object({
  gameState: gameStateSchema,
  playerId: z.uuid(),
}).meta({
  title: 'JoinGameResponseSchema',
  description: 'Response when joining a game',
})

export type JoinGameResponse = z.infer<typeof joinGameResponseSchema>

export const publicGameSchema = z.object({
  id: z.uuid(),
  creatorPseudo: z.string(),
  status: z.enum(['LOBBY', 'PLAYING']),
  currentPlayersCount: z.number().int().min(0),
  maxPlayers: z.number().int().min(2).max(16),
  createdAt: z.string(),
}).meta({
  title: 'PublicGameSchema',
  description: 'Public game row shown on home listing',
})

export const publicGamesResponseSchema = z.array(publicGameSchema)
export type PublicGameResponse = z.infer<typeof publicGameSchema>

export const chooseSideSchema = z.object({
  side: sideSchema,
}).meta({
  title: 'ChooseSideSchema',
  description: 'Schema for choosing team side',
})

export type ChooseSideInput = z.infer<typeof chooseSideSchema>

export const assignPlayerSideByCreatorSchema = z.object({
  side: sideSchema,
  creatorToken: z.uuid(),
}).meta({
  title: 'AssignPlayerSideByCreatorSchema',
  description: 'Schema for the host to assign a waiting player to a team during an active round',
})

export type AssignPlayerSideByCreatorInput = z.infer<typeof assignPlayerSideByCreatorSchema>

export const shuffleLobbyTeamsSchema = z.object({
  creatorToken: z.uuid(),
}).meta({
  title: 'ShuffleLobbyTeamsSchema',
  description: 'Schema for the host to randomly redistribute players across teams in the lobby',
})

export type ShuffleLobbyTeamsInput = z.infer<typeof shuffleLobbyTeamsSchema>

export const giveClueSchema = z.object({
  wordIndices: z.array(z.number().int().min(0)).min(1),
  secretWord: z.string().trim().min(1).max(SECRET_WORD_MAX_LENGTH),
}).meta({
  title: 'GiveClueSchema',
  description: 'Spymaster picks several available cards and a secret word linking them',
})

export type GiveClueInput = z.infer<typeof giveClueSchema>

export const submitGuessSchema = z.object({
  guess: z.string().trim().min(1).max(SECRET_WORD_MAX_LENGTH),
}).meta({
  title: 'SubmitGuessSchema',
  description: 'Guess of the secret word (GUESS or STEAL phase)',
})

export type SubmitGuessInput = z.infer<typeof submitGuessSchema>

export const setRulesSettingsSchema = gameRulesSchema.extend({
  creatorToken: z.uuid(),
}).meta({
  title: 'SetRulesSettingsSchema',
  description: 'Lobby rules settings (host only)',
})

export type SetRulesSettingsInput = z.infer<typeof setRulesSettingsSchema>

export const startRoundTimerSettingsSchema = z.object({
  creatorToken: z.uuid(),
  isEnabled: z.boolean(),
  durationSeconds: z.number().int().min(60).max(3600),
})

export const startRoundSchema = z.object({
  wordCount: z.number().int().positive().min(1).max(400).optional(),
  wordCategorySlug: z.enum(ROUND_WORD_CATEGORY_SLUGS).optional(),
  wordCategorySlugs: z.array(z.enum(ROUND_WORD_CATEGORY_SLUGS)).optional(),
  customWords: z.array(z.string().trim().min(1).max(CUSTOM_WORD_MAX_LENGTH)).max(CUSTOM_WORDS_MAX_COUNT).optional(),
  timerSettings: startRoundTimerSettingsSchema.optional(),
}).meta({
  title: 'StartRoundSchema',
  description: 'Schema for starting a round',
})

export type StartRoundInput = z.infer<typeof startRoundSchema>

export const setTimerSettingsSchema = z.object({
  creatorToken: z.uuid(),
  isEnabled: z.boolean(),
  durationSeconds: z.number().int().min(60).max(3600),
}).meta({
  title: 'SetTimerSettingsSchema',
  description: 'Lobby timer settings (host only)',
})

export type SetTimerSettingsInput = z.infer<typeof setTimerSettingsSchema>

export const sendChatSchema = z.object({
  content: z.string().min(1).max(500),
}).meta({
  title: 'SendChatSchema',
  description: 'Schema for sending a chat message',
})

export type SendChatInput = z.infer<typeof sendChatSchema>

export const timelineItemSchema = z.object({
  id: z.uuid(),
  type: z.enum(['event', 'chat']),
  eventType: z.string().optional(),
  payload: z.record(z.string(), z.unknown()),
  triggeredBy: z.uuid().nullable(),
  playerName: z.string().optional(),
  createdAt: z.string(),
  roundId: z.uuid().nullable().optional(),
}).meta({
  title: 'TimelineItemSchema',
  description: 'Timeline item (event or chat message)',
})

export type TimelineItemResponse = z.infer<typeof timelineItemSchema>

export const timelineResponseSchema = z.object({
  data: z.array(timelineItemSchema),
  meta: z.object({
    itemCount: z.number(),
    pageSize: z.number(),
    offset: z.number(),
    hasMore: z.boolean(),
  }),
}).meta({
  title: 'TimelineResponseSchema',
  description: 'Paginated timeline response',
})

export type TimelineResponse = z.infer<typeof timelineResponseSchema>

export const timelinePaginationSchema = createPaginationQuerySchema()

export type TimelinePagination = z.infer<typeof timelinePaginationSchema>

export const adminOngoingGameSchema = z.object({
  id: z.uuid(),
  status: z.enum(['LOBBY', 'PLAYING', 'FINISHED']),
  creatorPseudo: z.string(),
  createdAt: z.string(),
}).meta({
  title: 'AdminOngoingGameSchema',
  description: 'Game row for admin spectator listing',
})

export const adminOngoingGamesResponseSchema = z.array(adminOngoingGameSchema)

export const adminWatchResponseSchema = z.object({
  playerId: z.uuid(),
}).meta({
  title: 'AdminWatchResponseSchema',
  description: 'Spectator session id (X-Player-Id) for admin watch mode',
})

export const adminUnwatchOkSchema = z.object({
  ok: z.literal(true),
}).meta({
  title: 'AdminUnwatchOkSchema',
  description: 'Admin spectator session ended',
})
