import { z } from 'zod';
import {
  AVATAR_PRESETS,
  EMOJI_REACTIONS,
  isKnownThemeId,
  LEGACY_AVATAR_MAP,
  MAX_AUTO_CALL_SECONDS,
  MAX_PLAYERS_HARD_LIMIT,
  MAX_TICKETS_PER_PLAYER,
  MIN_AUTO_CALL_SECONDS,
  normalizeThemeId,
  PROFILE_BANNERS,
  ROOM_CODE_LENGTH,
} from '@vinodam/config';

const avatarIds = [...AVATAR_PRESETS.map((a) => a.id), ...Object.keys(LEGACY_AVATAR_MAP)];
const emojiIds = EMOJI_REACTIONS.map((e) => e.id);

export const localeSchema = z.enum(['en', 'te', 'hi', 'ta', 'kn', 'ml', 'bn', 'mr', 'gu', 'pa', 'or']);

export const appearanceModeSchema = z.enum(['light', 'dark', 'system']);

export const animationIntensitySchema = z.enum(['off', 'subtle', 'full']);

export const fontOverrideSchema = z.enum(['theme', 'sans', 'rounded', 'classic', 'mono']);

/** Retired theme ids still arrive from saved settings and older app versions, so they map to a live one */
export const globalThemeSchema = z
  .string()
  .refine(isKnownThemeId, { message: 'Unknown theme' })
  .transform(normalizeThemeId);

export const ticketThemeSchema = z.enum([
  'traditional-paper',
  'classic-colorful',
  'modern-minimal',
  'premium',
  'festival',
  'high-contrast',
]);

export const nicknameSchema = z
  .string()
  .trim()
  .min(2, 'Nickname must be at least 2 characters')
  .max(24, 'Nickname must be 24 characters or fewer')
  .regex(/^[\p{L}\p{M}\p{N} _.-]+$/u, 'Nickname contains unsupported characters');

export const avatarIdSchema = z
  .string()
  .refine((v) => avatarIds.includes(v), { message: 'Please choose a valid avatar' });

export const emojiIdSchema = z
  .string()
  .refine((v) => emojiIds.includes(v), { message: 'Invalid reaction emoji' });

export const userPreferencesSchema = z.object({
  locale: localeSchema,
  theme: globalThemeSchema,
  appearance: appearanceModeSchema.optional(),
  customPrimary: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  customAccent: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  fontOverride: fontOverrideSchema.optional(),
  fontScale: z.number().min(0.9).max(1.25).optional(),
  animationIntensity: animationIntensitySchema.optional(),
  celebrationsEnabled: z.boolean().optional(),
  ticketTheme: ticketThemeSchema,
  largeText: z.boolean(),
  reducedMotion: z.boolean(),
  voiceEnabled: z.boolean(),
  voiceRate: z.number().min(0.6).max(1.4).optional(),
  sfxEnabled: z.boolean(),
  volume: z.number().min(0).max(1),
});

export const guestSessionCreateSchema = z.object({
  nickname: nicknameSchema,
  avatarId: avatarIdSchema,
  preferences: userPreferencesSchema.partial().optional(),
});

export const profileUpdateSchema = z.object({
  nickname: nicknameSchema.optional(),
  avatarId: avatarIdSchema.optional(),
  preferences: userPreferencesSchema.partial().optional(),
});

export const roomCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .length(ROOM_CODE_LENGTH, `Room code must be ${ROOM_CODE_LENGTH} characters`)
  .regex(/^[A-Z2-9]+$/, 'Invalid room code format');

export const spectatorCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .min(6)
  .max(12)
  .regex(/^[A-Z2-9]+$/);

export const gameIdSchema = z.enum([
  'jaldi-five',
  'tic-tac-toe',
  'connect-four',
  'memory-match',
  'number-rush',
  'color-rush',
  'reaction-battle',
  'ludo',
  'snake-and-ladder',
  'carrom',
  'word-hunt',
  'quiz-battle',
  'draw-and-guess',
  'maze-race',
  'battle-2048',
  'chess',
  'checkers',
  'sudoku',
  'brainvita',
  'minesweeper',
  'sliding-puzzle',
  'nine-mens-morris',
  'reversi',
  'vamana-guntalu',
  'ashta-chamma',
  'last-card',
  '8-ball-pool',
  'magic-cube',
  'one-path',
  'sun-and-moon',
  'crowns',
  'sum-up',
  'word-trails',
  'quilt',
  'hidden-picture',
  'bridges',
  'diyas',
  'water-sort',
]);

export const roomCoinConfigSchema = z.object({
  enabled: z.boolean().default(true),
  startingCoins: z.number().int().min(0).max(100_000).default(100),
  resetBetweenRounds: z.boolean().default(false),
  persistAcrossGames: z.boolean().default(true),
});

export const createRoomSchema = z.object({
  name: z.string().trim().min(2, 'Room name must be at least 2 characters').max(40),
  mode: z.enum(['private', 'party', 'single_game']).default('party'),
  password: z.string().max(40).optional(),
  maxPlayers: z.number().int().min(2).max(MAX_PLAYERS_HARD_LIMIT).default(20),
  selectedGameId: gameIdSchema.default('jaldi-five'),
  coinConfig: roomCoinConfigSchema.optional(),
});

export const joinRoomSchema = z.object({
  password: z.string().max(40).optional(),
});

export const customPatternRuleSchema = z
  .object({
    kind: z.enum(['count', 'range', 'positions']),
    targetCount: z.number().int().min(1).max(15).optional(),
    rangeMin: z.number().int().min(1).max(90).optional(),
    rangeMax: z.number().int().min(1).max(90).optional(),
    positions: z
      .array(
        z.object({
          row: z.union([z.literal(0), z.literal(1), z.literal(2)]),
          col: z.union([
            z.literal(0),
            z.literal(1),
            z.literal(2),
            z.literal(3),
            z.literal(4),
            z.literal(5),
            z.literal(6),
            z.literal(7),
            z.literal(8),
          ]),
        }),
      )
      .min(1)
      .max(15)
      .optional(),
    minEligibleCells: z.number().int().min(1).max(15).optional(),
  })
  .superRefine((rule, ctx) => {
    if (rule.kind === 'count' && !rule.targetCount) {
      ctx.addIssue({ code: 'custom', message: 'targetCount is required for count pattern' });
    }
    if (rule.kind === 'range') {
      if (rule.rangeMin === undefined || rule.rangeMax === undefined) {
        ctx.addIssue({ code: 'custom', message: 'rangeMin and rangeMax are required' });
      } else if (rule.rangeMin > rule.rangeMax) {
        ctx.addIssue({ code: 'custom', message: 'rangeMin cannot exceed rangeMax' });
      }
    }
    if (rule.kind === 'positions' && (!rule.positions || rule.positions.length === 0)) {
      ctx.addIssue({ code: 'custom', message: 'At least one position is required' });
    }
  });

export const jaldiPatternConfigSchema = z.object({
  id: z.string().trim().min(1).max(60).regex(/^[a-z0-9_-]+$/),
  type: z.enum([
    'early_five',
    'early_seven',
    'early_ten',
    'top_line',
    'middle_line',
    'bottom_line',
    'four_corners',
    'top_corners',
    'bottom_corners',
    'breakfast',
    'lunch',
    'dinner',
    'full_house',
    'second_full_house',
    'third_full_house',
    'center_number',
    'first_column',
    'last_column',
    'top_and_middle',
    'middle_and_bottom',
    'top_and_bottom',
    'odd_numbers',
    'even_numbers',
    'custom',
  ]),
  label: z.string().trim().min(2).max(50),
  description: z.string().trim().min(2).max(200),
  enabled: z.boolean(),
  rewardCoins: z.number().int().min(0).max(1_000_000),
  order: z.number().int().min(0).max(100),
  maxWinners: z.number().int().min(1).max(5).default(1),
  rankRewards: z.array(z.number().int().min(0).max(1_000_000)).optional(),
  customRule: customPatternRuleSchema.optional(),
});

export const jaldiFiveConfigSchema = z.object({
  mode: z.enum(['classic', 'custom']).default('classic'),
  hostMode: z.enum(['play_and_call', 'only_play', 'only_call']).default('play_and_call'),
  paymentMode: z.enum(['prepaid', 'postpaid']).default('postpaid'),
  ticketsPerPlayer: z.number().int().min(1).max(MAX_TICKETS_PER_PLAYER).default(1),
  playerTicketOverrides: z
    .record(z.string(), z.number().int().min(0).max(MAX_TICKETS_PER_PLAYER))
    .default({}),
  coinsPerTicket: z.number().int().min(0).max(10_000).default(10),
  coinFree: z.boolean().default(false),
  rewardDistributionMode: z.enum(['manual', 'equal', 'percentage', 'preset']).default('preset'),
  unclaimedPolicy: z
    .enum(['refund_proportional', 'allocate_to_full_house', 'return_to_contributors'])
    .default('refund_proportional'),
  tiePolicy: z
    .enum(['same_draw_shared', 'first_valid_claim', 'multiple_winners'])
    .default('same_draw_shared'),
  claimMode: z.enum(['manual', 'automatic', 'auto_detect_manual_confirm']).default('manual'),
  callingMode: z.enum(['manual', 'automatic']).default('manual'),
  autoIntervalSeconds: z
    .number()
    .int()
    .min(MIN_AUTO_CALL_SECONDS)
    .max(MAX_AUTO_CALL_SECONDS)
    .default(8),
  voiceEnabled: z.boolean().default(true),
  voiceLocale: localeSchema.default('en'),
  autoMark: z.boolean().default(false),
  allowMultiPatternPerTicket: z.boolean().default(true),
  allowPriorFullHouseTicket: z.boolean().default(false),
  allowClaimsDuringPause: z.boolean().default(false),
  autoPauseOnClaimReview: z.boolean().default(false),
  bogeyRule: z.enum(['warn', 'ticket_out']).default('warn'),
  finishCondition: z
    .enum(['all_patterns_or_90', 'full_house_or_90', 'all_90'])
    .default('full_house_or_90'),
  distributionConfirmed: z.boolean().default(false),
  patterns: z.array(jaldiPatternConfigSchema).min(1).max(30),
});

export const feedbackSchema = z.object({
  category: z.enum(['bug', 'suggestion', 'fairness', 'accessibility', 'other']),
  message: z.string().trim().min(10, 'Please enter at least 10 characters').max(2000),
  contactEmail: z.string().trim().email().optional().or(z.literal('')),
});

export const adminGameAvailabilitySchema = z.object({
  enabled: z.boolean(),
});

export const adminFeedbackStatusSchema = z.object({
  status: z.enum(['new', 'reviewed', 'resolved', 'dismissed']),
});

export const socketRoomJoinSchema = z.object({
  roomCode: roomCodeSchema,
  password: z.string().max(40).optional(),
});

export const socketRoomReadySchema = z.object({
  roomCode: roomCodeSchema,
  isReady: z.boolean(),
});

export const socketRoomTicketRequestSchema = z.object({
  roomCode: roomCodeSchema,
  ticketCount: z.number().int().min(0).max(MAX_TICKETS_PER_PLAYER),
  targetPlayerId: z.string().min(4).max(80).optional(),
});

export const socketRoomTargetSchema = z.object({
  roomCode: roomCodeSchema,
  targetPlayerId: z.string().min(4).max(80),
});

export const socketRoomLockSchema = z.object({
  roomCode: roomCodeSchema,
  locked: z.boolean(),
});

export const socketReactionSchema = z.object({
  roomCode: roomCodeSchema,
  emojiId: emojiIdSchema,
});

export const socketGameSelectSchema = z.object({
  roomCode: roomCodeSchema,
  gameId: gameIdSchema,
});

export const socketGameConfigureSchema = z.object({
  roomCode: roomCodeSchema,
  gameId: gameIdSchema,
  config: z.record(z.unknown()),
});

export const socketJaldiDrawSchema = z.object({
  roomCode: roomCodeSchema,
  gameId: z.string().min(4).max(80),
  idempotencyKey: z.string().min(4).max(100).optional(),
});

export const socketJaldiCallingModeSchema = z.object({
  roomCode: roomCodeSchema,
  gameId: z.string().min(4).max(80),
  callingMode: z.enum(['manual', 'automatic']),
  autoIntervalSeconds: z
    .number()
    .int()
    .min(MIN_AUTO_CALL_SECONDS)
    .max(MAX_AUTO_CALL_SECONDS)
    .optional(),
  voiceEnabled: z.boolean().optional(),
  voiceLocale: localeSchema.optional(),
});

export const socketJaldiMarkSchema = z.object({
  roomCode: roomCodeSchema,
  gameId: z.string().min(4).max(80),
  ticketId: z.string().min(4).max(100),
  number: z.number().int().min(1).max(90),
  marked: z.boolean(),
});

export const socketJaldiClaimSchema = z.object({
  roomCode: roomCodeSchema,
  gameId: z.string().min(4).max(80),
  ticketId: z.string().min(4).max(100),
  patternId: z.string().min(1).max(60),
  idempotencyKey: z.string().min(4).max(100).optional(),
});

export const socketGameActionSchema = z.object({
  roomCode: roomCodeSchema,
  gameId: z.string().min(4).max(80),
  action: z.record(z.unknown()),
  idempotencyKey: z.string().min(4).max(100).optional(),
});

/* Accounts */

const RESERVED_USERNAMES = new Set(['admin', 'administrator', 'moderator', 'support', 'help', 'system', 'vinodamtime', 'vinodam', 'me', 'root', 'official']);

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/, 'Use 3 to 20 letters, numbers or underscores')
  .refine((v) => !RESERVED_USERNAMES.has(v), { message: 'That username is reserved' });

const EASY_PASSWORDS = new Set(['password', 'password1', 'password123', '12345678', '123456789', '1234567890', 'qwertyui', 'qwerty123', '11111111', 'iloveyou', 'abcd1234', 'vinodamtime']);

export const newPasswordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(100, 'Use 100 characters or fewer')
  .refine((v) => !EASY_PASSWORDS.has(v.toLowerCase()), { message: 'That password is too easy to guess' });

const typedPasswordSchema = z.string().min(1, 'Enter your password').max(100);

export const registerSchema = z
  .object({
    username: usernameSchema,
    password: newPasswordSchema,
    displayName: nicknameSchema,
    avatarId: avatarIdSchema,
    showOnRanks: z.boolean().default(true),
    preferences: userPreferencesSchema.partial().optional(),
  })
  .refine((v) => v.password.toLowerCase() !== v.username, { message: 'Your password cannot be your username', path: ['password'] });

export const loginSchema = z.object({
  username: z.string().trim().toLowerCase().min(1, 'Enter your username').max(40),
  password: typedPasswordSchema,
});

export const recoverSchema = z.object({
  username: z.string().trim().toLowerCase().min(1, 'Enter your username').max(40),
  recoveryCode: z.string().trim().min(8, 'Enter your recovery code').max(60),
  newPassword: newPasswordSchema,
});

export const accountUpdateSchema = z.object({
  displayName: nicknameSchema.optional(),
  avatarId: avatarIdSchema.optional(),
  banner: z.enum(PROFILE_BANNERS).optional(),
  title: z.string().max(40).nullable().optional(),
  favoriteGameId: gameIdSchema.nullable().optional(),
  favoriteGames: z.array(gameIdSchema).max(100).transform((ids) => [...new Set(ids)]).optional(),
  showOnRanks: z.boolean().optional(),
});

export const passwordChangeSchema = z.object({ current: typedPasswordSchema, next: newPasswordSchema });
export const passwordConfirmSchema = z.object({ password: typedPasswordSchema });

/** Online games are recorded by the server that ran them, so a browser may only report the other kinds */
export const playSchema = z.object({
  id: z.string().min(8).max(80).regex(/^[\w-]+$/),
  gameId: gameIdSchema,
  kind: z.enum(['win', 'loss', 'draw', 'done']),
  mode: z.enum(['solo', 'same_device']),
  variant: z.string().max(80),
  durationMs: z.number().int().min(0).max(4 * 3_600_000),
  playedAt: z.string().datetime(),
  score: z
    .object({ value: z.number().finite().min(0).max(1e9), label: z.string().max(30), better: z.enum(['high', 'low']) })
    .optional(),
});

export const playsSchema = z.object({
  tzOffset: z.number().int().min(-840).max(720),
  /** The sender's clock, so games from a phone that is set wrong still land at the right time */
  sentAt: z.string().datetime().optional(),
  plays: z.array(playSchema).min(1).max(50),
});

export const leaderboardQuerySchema = z.object({
  metric: z.enum(['xp', 'plays', 'wins', 'time', 'streak', 'online', 'fast', 'daily', 'rating', 'dailystreak']).default('xp'),
  period: z.enum(['all', 'week']).default('all'),
  game: gameIdSchema.optional(),
  variant: z.string().max(80).optional(),
  /** The puzzles change at each player's own midnight, so the browser says which day it is there */
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

/** What a browser says about a visit: which page, or which game was started. Nothing about who. */
export const visitSchema = z.object({
  kind: z.enum(['view', 'play']),
  page: z.string().max(60).regex(/^[a-z0-9-]+$/).optional(),
  game: gameIdSchema.optional(),
  device: z.enum(['phone', 'tablet', 'computer']).default('phone'),
  /** The first view of this page load */
  first: z.boolean().default(false),
});
export const siteStatsQuerySchema = z.object({ days: z.coerce.number().int().min(7).max(90).default(30) });

/* The admin page */
export const adminDaysSchema = z.object({ days: z.coerce.number().int().min(1).max(365).default(30) });
export const adminPlayersSchema = z.object({
  q: z.string().trim().max(40).default(''),
  sort: z.enum(['joined', 'seen', 'xp', 'plays', 'time', 'streak', 'rating', 'name']).default('joined'),
  skip: z.coerce.number().int().min(0).max(1_000_000).default(0),
  limit: z.coerce.number().int().min(1).max(200).default(25),
});
export const adminPlayerPatchSchema = z.object({ showOnRanks: z.boolean().optional(), displayName: nicknameSchema.optional() }).refine((p) => p.showOnRanks !== undefined || p.displayName !== undefined, 'Nothing to change.');
/** The username again, typed by hand */
export const adminDeleteSchema = z.object({ confirm: z.string().max(40) });
