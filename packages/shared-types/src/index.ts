export type Locale = 'en' | 'te' | 'hi' | 'ta' | 'kn' | 'ml' | 'bn' | 'mr' | 'gu' | 'pa' | 'or';

export type AppearanceMode = 'light' | 'dark' | 'system';

export type AnimationIntensity = 'off' | 'subtle' | 'full';

export type FontOverride = 'theme' | 'sans' | 'rounded' | 'classic' | 'mono';

export type GlobalTheme =
  | 'comic-pop'
  | 'ludo-party'
  | 'festive-india'
  | 'candy-pop'
  | 'retro-arcade'
  | 'pocket-handheld'
  | 'neon-arcade'
  | 'turbo-racer'
  | 'esports-pro'
  | 'wooden-classic'
  | 'royal-kingdom'
  | 'block-world'
  | 'brick-box'
  | 'crystal-cave'
  | 'pixel-farm'
  | 'block-drop'
  | 'dot-maze'
  | 'star-blaster'
  | 'scifi-galaxy'
  | 'dark-fantasy'
  | 'jungle-adventure'
  | 'high-contrast';

export type TicketTheme =
  | 'traditional-paper'
  | 'classic-colorful'
  | 'modern-minimal'
  | 'premium'
  | 'festival'
  | 'high-contrast';

export type UserRole = 'guest' | 'user' | 'admin';

export type GamingMode =
  | 'online_private'
  | 'solo'
  | 'same_device'
  | 'offline'
  | 'online_public'
  | 'local_network';

export type GameId =
  | 'jaldi-five'
  | 'tic-tac-toe'
  | 'connect-four'
  | 'memory-match'
  | 'number-rush'
  | 'color-rush'
  | 'reaction-battle'
  | 'ludo'
  | 'snake-and-ladder'
  | 'carrom'
  | 'word-hunt'
  | 'quiz-battle'
  | 'draw-and-guess'
  | 'maze-race'
  | 'battle-2048'
  | 'chess'
  | 'checkers'
  | 'sudoku'
  | 'brainvita'
  | 'minesweeper'
  | 'sliding-puzzle'
  | 'nine-mens-morris'
  | 'reversi'
  | 'vamana-guntalu'
  | 'ashta-chamma'
  | 'last-card'
  | '8-ball-pool'
  | 'magic-cube'
  | 'one-path'
  | 'sun-and-moon'
  | 'crowns'
  | 'sum-up'
  | 'word-trails'
  | 'quilt'
  | 'hidden-picture'
  | 'bridges'
  | 'diyas'
  | 'water-sort';

export type GameCategory = 'traditional' | 'strategy' | 'puzzle' | 'brain' | 'quick' | 'party';

export type GameAvailabilityStatus = 'available' | 'coming_soon' | 'disabled';

export interface GameCatalogItem {
  id: GameId;
  name: string;
  teluguName?: string;
  shortDescription: string;
  category: GameCategory;
  status: GameAvailabilityStatus;
  supportedModes: GamingMode[];
  minPlayers: number;
  maxPlayers: number;
  recommendedPlayers: string;
  approxDurationMinutes: string;
  offlineCapable: boolean;
  difficulty?: 'easy' | 'medium' | 'hard' | 'configurable';
  featured: boolean;
  popular: boolean;
  version: string;
}

export type RoomMode = 'private' | 'party' | 'single_game';

export type RoomStatus =
  | 'CREATED'
  | 'LOBBY'
  | 'CONFIGURING'
  | 'READY'
  | 'IN_PROGRESS'
  | 'PAUSED'
  | 'COMPLETED'
  | 'CLOSED';

export type CoinTransactionType =
  | 'INITIAL_ALLOCATION'
  | 'ENTRY_RESERVATION'
  | 'ENTRY_COMMIT'
  | 'REWARD'
  | 'REFUND'
  | 'RESERVATION_RELEASE'
  | 'ROOM_RESET';

export interface RoomCoinConfig {
  enabled: boolean;
  startingCoins: number;
  resetBetweenRounds: boolean;
  persistAcrossGames: boolean;
}

export interface PlayerSessionDto {
  playerId: string;
  nickname: string;
  avatarId: string;
  role: UserRole;
  isGuest: boolean;
  linkedUserId?: string;
  preferences?: UserPreferences;
  expiresAt: string;
}

export interface UserPreferences {
  locale: Locale;
  theme: GlobalTheme;
  appearance: AppearanceMode;
  customPrimary: string | null;
  customAccent: string | null;
  fontOverride: FontOverride;
  fontScale: number;
  animationIntensity: AnimationIntensity;
  celebrationsEnabled: boolean;
  ticketTheme: TicketTheme;
  largeText: boolean;
  reducedMotion: boolean;
  voiceEnabled: boolean;
  voiceRate: number;
  sfxEnabled: boolean;
  volume: number;
}

export interface RoomPlayerDto {
  playerId: string;
  nickname: string;
  avatarId: string;
  isHost: boolean;
  isReady: boolean;
  isConnected: boolean;
  requestedTickets: number;
  coinBalance: number;
  reservedCoins: number;
  partyWins: number;
  joinedAt: string;
}

export interface RoomDto {
  roomCode: string;
  spectatorCode: string;
  name: string;
  mode: RoomMode;
  status: RoomStatus;
  hostPlayerId: string;
  locked: boolean;
  hasPassword: boolean;
  maxPlayers: number;
  selectedGameId: GameId;
  coinConfig: RoomCoinConfig;
  players: RoomPlayerDto[];
  pendingConfig: Record<string, unknown> | null;
  activeGameId: string | null;
  lastGameId: string | null;
  stateVersion: number;
  expiresAt: string;
  createdAt: string;
}

export interface CoinAccountDto {
  roomCode: string;
  playerId: string;
  balance: number;
  reserved: number;
  version: number;
}

export interface CoinTransactionDto {
  txId: string;
  roomCode: string;
  gameId: string | null;
  playerId: string;
  type: CoinTransactionType;
  amount: number;
  balanceAfter: number;
  idempotencyKey: string;
  meta: Record<string, unknown>;
  createdAt: string;
}

export type RewardDistributionMode = 'manual' | 'equal' | 'percentage' | 'preset';

export type TiePolicy = 'same_draw_shared' | 'first_valid_claim' | 'multiple_winners';

export type UnclaimedPolicy = 'refund_proportional' | 'allocate_to_full_house' | 'return_to_contributors';

export type ClaimMode = 'manual' | 'automatic' | 'auto_detect_manual_confirm';

export type CallingMode = 'manual' | 'automatic';

export type HostParticipationMode = 'play_and_call' | 'only_play' | 'only_call';

export type JaldiPaymentMode = 'prepaid' | 'postpaid';

export interface SettlementTransferDto {
  fromPlayerId: string;
  fromNickname: string;
  toPlayerId: string;
  toNickname: string;
  amount: number;
}

export type TambolaCell = number | null;
export type TambolaGrid = [
  [TambolaCell, TambolaCell, TambolaCell, TambolaCell, TambolaCell, TambolaCell, TambolaCell, TambolaCell, TambolaCell],
  [TambolaCell, TambolaCell, TambolaCell, TambolaCell, TambolaCell, TambolaCell, TambolaCell, TambolaCell, TambolaCell],
  [TambolaCell, TambolaCell, TambolaCell, TambolaCell, TambolaCell, TambolaCell, TambolaCell, TambolaCell, TambolaCell],
];

export type JaldiPatternType =
  | 'early_five'
  | 'early_seven'
  | 'early_ten'
  | 'top_line'
  | 'middle_line'
  | 'bottom_line'
  | 'four_corners'
  | 'top_corners'
  | 'bottom_corners'
  | 'breakfast'
  | 'lunch'
  | 'dinner'
  | 'full_house'
  | 'second_full_house'
  | 'third_full_house'
  | 'center_number'
  | 'first_column'
  | 'last_column'
  | 'top_and_middle'
  | 'middle_and_bottom'
  | 'top_and_bottom'
  | 'odd_numbers'
  | 'even_numbers'
  | 'custom';

export interface CustomPatternRule {
  kind: 'count' | 'range' | 'positions';
  targetCount?: number;
  rangeMin?: number;
  rangeMax?: number;
  positions?: Array<{ row: 0 | 1 | 2; col: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 }>;
  minEligibleCells?: number;
}

export interface JaldiPatternConfig {
  id: string;
  type: JaldiPatternType;
  label: string;
  description: string;
  enabled: boolean;
  rewardCoins: number;
  order: number;
  maxWinners: number;
  rankRewards?: number[];
  customRule?: CustomPatternRule;
}

export interface JaldiFiveConfig {
  mode: 'classic' | 'custom';
  hostMode: HostParticipationMode;
  paymentMode: JaldiPaymentMode;
  ticketsPerPlayer: number;
  playerTicketOverrides: Record<string, number>;
  coinsPerTicket: number;
  coinFree: boolean;
  rewardDistributionMode: RewardDistributionMode;
  unclaimedPolicy: UnclaimedPolicy;
  tiePolicy: TiePolicy;
  claimMode: ClaimMode;
  callingMode: CallingMode;
  autoIntervalSeconds: number;
  voiceEnabled: boolean;
  voiceLocale: Locale;
  autoMark: boolean;
  allowMultiPatternPerTicket: boolean;
  allowPriorFullHouseTicket: boolean;
  allowClaimsDuringPause: boolean;
  autoPauseOnClaimReview: boolean;
  /** What a wrong claim costs: nothing, or the ticket */
  bogeyRule?: 'warn' | 'ticket_out';
  finishCondition: 'all_patterns_or_90' | 'full_house_or_90' | 'all_90';
  distributionConfirmed: boolean;
  patterns: JaldiPatternConfig[];
}

export interface JaldiTicketDto {
  ticketId: string;
  gameId: string;
  playerId: string;
  ticketIndex: number;
  grid: TambolaGrid;
  marks: number[];
  issuedAt: string;
}

export interface JaldiWinnerDto {
  claimId: string;
  patternId: string;
  patternLabel: string;
  playerId: string;
  playerNickname: string;
  ticketId: string;
  drawIndex: number;
  rewardCoins: number;
  rank: number;
  claimedAt: string;
  /** The winning ticket, read out to the whole room as in a real hall */
  grid?: TambolaGrid;
}

export interface JaldiPendingClaimDto {
  claimId: string;
  patternId: string;
  patternLabel: string;
  playerId: string;
  playerNickname: string;
  ticketId: string;
  drawIndex: number;
  status: 'accepted' | 'rejected' | 'pending_review';
  reason?: string;
  rewardCoins: number;
  claimedAt: string;
  /** Wrong claim: the pattern was not complete */
  bogey?: boolean;
}

export interface FairnessCommitmentPublicDto {
  gameId: string;
  algorithmVersion: string;
  ruleCommitment: string;
  ticketCommitment: string;
  sequenceCommitment: string;
  masterCommitment: string;
  publishedAt: string;
  revealed: boolean;
  revealedAt?: string;
}

export interface FairnessRevealDto extends FairnessCommitmentPublicDto {
  sequence?: number[];
  nonce?: string;
  calledNumbers: number[];
  tickets?: Array<{ ticketId: string; playerId: string; ticketIndex: number; grid: TambolaGrid }>;
  lockedConfig?: Record<string, unknown>;
}

export interface JaldiGameStateDto {
  gameId: string;
  roomCode: string;
  gameType: 'jaldi-five';
  gameVersion: string;
  status: 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
  config: JaldiFiveConfig;
  drawnNumbers: number[];
  currentNumber: number | null;
  remainingCount: number;
  totalPool: number;
  allocatedPool: number;
  distributedCoins: number;
  callingMode: CallingMode;
  autoIntervalSeconds: number;
  voiceEnabled: boolean;
  voiceLocale: Locale;
  totalTickets: number;
  myTickets: JaldiTicketDto[];
  allTicketsCountByPlayer: Record<string, number>;
  winners: JaldiWinnerDto[];
  recentClaims: JaldiPendingClaimDto[];
  claimedPatternIds: string[];
  eligiblePatternsForMe: Array<{ ticketId: string; patternId: string; patternLabel: string }>;
  fairness: FairnessCommitmentPublicDto;
  pausedAt: string | null;
  startedAt: string;
  completedAt: string | null;
  stateVersion: number;
}

export interface SpectatorSnapshotDto {
  roomCode: string;
  roomName: string;
  status: RoomStatus;
  gameType: GameId;
  playerCount: number;
  totalTickets: number;
  currentNumber: number | null;
  drawnNumbers: number[];
  remainingCount: number;
  totalPool: number;
  patterns: Array<{ id: string; label: string; rewardCoins: number; claimed: boolean }>;
  winners: Array<{ patternLabel: string; playerNickname: string; rewardCoins: number; drawIndex: number }>;
  fairnessMasterCommitment: string | null;
  stateVersion: number;
}

export interface GameResultDto {
  gameId: string;
  roomCode: string;
  gameType: GameId;
  gameName: string;
  status: 'COMPLETED' | 'CANCELLED';
  durationMs: number;
  totalPlayers: number;
  totalTickets: number;
  entryCoins: number;
  totalPool: number;
  distributedCoins: number;
  refundedCoins: number;
  unclaimedHandling: string;
  duplicateDraws: number;
  calledNumbers: number[];
  winners: JaldiWinnerDto[];
  paymentMode?: JaldiPaymentMode;
  settlementTransfers?: SettlementTransferDto[];
  playerSummaries: Array<{
    playerId: string;
    nickname: string;
    avatarId: string;
    ticketCount: number;
    entryPaid: number;
    wonCoins: number;
    refundedCoins: number;
    netCoins?: number;
    startingBalance: number;
    endingBalance: number;
  }>;
  lockedConfig: Record<string, unknown>;
  fairness: FairnessCommitmentPublicDto;
  completedAt: string;
}

export interface ApiErrorPayload {
  code: string;
  message: string;
  details?: unknown;
}

export type ApiResponse<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiErrorPayload };

export type AckCallback<T = unknown> = (response: ApiResponse<T>) => void;

export interface ReactionPayload {
  roomCode: string;
  playerId: string;
  nickname: string;
  emojiId: string;
  emoji: string;
  timestamp: string;
}

/** Where a player is holding their striker right now. Shown to the others, never stored, and no part of the shot itself. */
export interface LiveAimDto {
  gameId: string;
  /** How many shots had been played when they lined this one up */
  turn: number;
  x: number;
  /** Empty while they only slide along the line */
  angle: number | null;
  power: number;
}

export interface ServerToClientEvents {
  'room:update': (room: RoomDto) => void;
  'room:player-joined': (payload: { roomCode: string; player: RoomPlayerDto; stateVersion: number }) => void;
  'room:player-left': (payload: { roomCode: string; playerId: string; stateVersion: number }) => void;
  'room:host-transferred': (payload: { roomCode: string; newHostPlayerId: string; stateVersion: number }) => void;
  'room:reaction': (payload: ReactionPayload) => void;
  'game:state': (state: JaldiGameStateDto | GenericGameStateDto) => void;
  /** Fresh strokes from the one drawing, passed straight on */
  'draw:ink': (payload: DrawInkDto) => void;
  'game:aim': (payload: LiveAimDto & { playerId: string }) => void;
  'game:complete': (result: GameResultDto) => void;
  'game:cancel': (payload: { gameId: string; roomCode: string; reason: string; refundedCoins: number }) => void;
  'jaldi:number-called': (payload: {
    gameId: string;
    number: number;
    drawIndex: number;
    remainingCount: number;
    drawnAt: string;
    stateVersion: number;
  }) => void;
  'jaldi:claim-result': (payload: JaldiPendingClaimDto) => void;
  'jaldi:winner': (payload: { gameId: string; winners: JaldiWinnerDto[]; patternId: string; stateVersion: number }) => void;
  'coin:balance': (payload: { roomCode: string; accounts: CoinAccountDto[] }) => void;
  'coin:transaction': (payload: CoinTransactionDto) => void;
  'spectate:update': (payload: SpectatorSnapshotDto) => void;
}

export interface ClientToServerEvents {
  'room:join': (payload: { roomCode: string; password?: string }, cb: AckCallback<RoomDto>) => void;
  'room:leave': (payload: { roomCode: string }, cb: AckCallback<{ left: boolean }>) => void;
  'room:reconnect': (payload: { roomCode: string }, cb: AckCallback<{ room: RoomDto; game: JaldiGameStateDto | GenericGameStateDto | null }>) => void;
  'room:ready': (payload: { roomCode: string; isReady: boolean }, cb: AckCallback<RoomDto>) => void;
  'room:set-ticket-request': (
    payload: { roomCode: string; ticketCount: number; targetPlayerId?: string },
    cb: AckCallback<RoomDto>,
  ) => void;
  'room:kick': (payload: { roomCode: string; targetPlayerId: string }, cb: AckCallback<RoomDto>) => void;
  'room:transfer-host': (payload: { roomCode: string; targetPlayerId: string }, cb: AckCallback<RoomDto>) => void;
  'room:lock': (payload: { roomCode: string; locked: boolean }, cb: AckCallback<RoomDto>) => void;
  'room:reaction': (payload: { roomCode: string; emojiId: string }, cb: AckCallback<{ sent: boolean }>) => void;
  'game:select': (payload: { roomCode: string; gameId: GameId }, cb: AckCallback<RoomDto>) => void;
  'game:configure': (payload: { roomCode: string; gameId: GameId; config: Record<string, unknown> }, cb: AckCallback<RoomDto>) => void;
  'game:start': (payload: { roomCode: string; idempotencyKey?: string }, cb: AckCallback<JaldiGameStateDto | GenericGameStateDto>) => void;
  'game:pause': (payload: { roomCode: string; gameId: string; reason?: string }, cb: AckCallback<JaldiGameStateDto | GenericGameStateDto>) => void;
  'game:resume': (payload: { roomCode: string; gameId: string }, cb: AckCallback<JaldiGameStateDto | GenericGameStateDto>) => void;
  'game:finish': (payload: { roomCode: string; gameId: string; reason?: string }, cb: AckCallback<{ finished: boolean }>) => void;
  'game:cancel': (payload: { roomCode: string; gameId: string; reason?: string }, cb: AckCallback<{ cancelled: boolean }>) => void;
  'game:rematch': (payload: { roomCode: string; resetCoins?: boolean }, cb: AckCallback<RoomDto>) => void;
  'game:action': (payload: { roomCode: string; gameId: string; action: Record<string, unknown>; idempotencyKey?: string }, cb: AckCallback<GenericGameStateDto>) => void;
  'draw:ink': (payload: DrawInkDto & { roomCode: string }, cb?: AckCallback<{ kept: boolean }>) => void;
  'game:aim': (payload: LiveAimDto & { roomCode: string }) => void;
  /** The whole sheet, for someone who has just come in */
  'draw:sheet': (payload: { roomCode: string; gameId: string }, cb: AckCallback<{ turn: number; marks: unknown[] }>) => void;
  'jaldi:draw': (payload: { roomCode: string; gameId: string; idempotencyKey?: string }, cb: AckCallback<{ number: number; drawIndex: number }>) => void;
  'jaldi:calling-mode': (
    payload: { roomCode: string; gameId: string; callingMode: CallingMode; autoIntervalSeconds?: number; voiceEnabled?: boolean; voiceLocale?: Locale },
    cb: AckCallback<JaldiGameStateDto>,
  ) => void;
  'jaldi:mark-number': (payload: { roomCode: string; gameId: string; ticketId: string; number: number; marked: boolean }, cb: AckCallback<{ marks: number[] }>) => void;
  'jaldi:claim': (payload: { roomCode: string; gameId: string; ticketId: string; patternId: string; idempotencyKey?: string }, cb: AckCallback<JaldiPendingClaimDto>) => void;
  'spectate:join': (payload: { spectatorCode: string }, cb: AckCallback<SpectatorSnapshotDto>) => void;
}

export interface DrawInkDto {
  gameId: string;
  /** Which drawing of the match this belongs to */
  turn: number;
  /** Pieces of ink, as the drawing game describes them */
  ops: unknown[];
}

export interface GenericGameStateDto {
  gameId: string;
  roomCode: string;
  gameType: GameId;
  gameVersion: string;
  status: 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
  state: Record<string, unknown>;
  currentTurnPlayerId: string | null;
  playerOrder: string[];
  winnerPlayerIds: string[];
  isDraw: boolean;
  stateVersion: number;
  startedAt: string;
  completedAt: string | null;
  /** When the computer will move for the player whose turn it is, in server time */
  turnEndsAt?: number | null;
  serverNow?: number;
  /** Players who dropped out and are being played by the computer until they return */
  awayPlayerIds?: string[];
}

/* Accounts, progress and ranks */

export type PlayKind = 'win' | 'loss' | 'draw' | 'done';
export type PlayMode = 'solo' | 'same_device' | 'online';

export interface PlayScore {
  value: number;
  /** As shown to people, e.g. "0:42" */
  label: string;
  better: 'high' | 'low';
}

/** One finished game */
export interface PlayDto {
  /** Made by whoever records it, so sending it twice counts once */
  id: string;
  gameId: GameId;
  kind: PlayKind;
  mode: PlayMode;
  /** The settings played, e.g. "Hard" */
  variant: string;
  durationMs: number;
  playedAt: string;
  score?: PlayScore;
}

export interface GameTallyDto {
  plays: number;
  wins: number;
  losses: number;
  draws: number;
  timeMs: number;
  streak: number;
  bestStreak: number;
  lastPlayedAt: string;
  best: Record<string, PlayScore>;
  variants: Record<string, { plays: number; wins: number }>;
}

/** How somebody does at the puzzles of the day */
export interface DailyStatsDto {
  /** Puzzles solved, each counted once a day */
  solved: number;
  /** The ones solved without a hint */
  clean: number;
  /** Days on which all ten were solved */
  fullDays: number;
  /** Days in a row with at least one */
  current: number;
  best: number;
  last: string;
  /** Points for the latest solves, newest last */
  form: number[];
  /** All of `form` together, which decides the puzzle rank */
  rating: number;
  /** The best rating so far */
  peak: number;
  /** The latest day played. A time in milliseconds, or 0 for one that was solved with help. */
  today: { day: string; times: Partial<Record<GameId, number>>; score: number };
}

export interface PlayerStatsDto {
  daily?: DailyStatsDto;
  plays: number;
  wins: number;
  losses: number;
  draws: number;
  timeMs: number;
  onlinePlays: number;
  onlineWins: number;
  streak: number;
  bestStreak: number;
  xp: number;
  /** Days in a row with at least one game */
  days: { current: number; best: number; last: string };
  week: { key: string; xp: number; plays: number; wins: number; timeMs: number };
  games: Partial<Record<GameId, GameTallyDto>>;
  /** Achievement id to the time it was earned */
  achievements: Record<string, string>;
}

/** What everyone may see */
export interface PublicPlayerDto {
  username: string;
  displayName: string;
  avatarId: string;
  banner: string;
  title: string | null;
  favoriteGameId: GameId | null;
  joinedAt: string;
}

export interface AccountDto extends PublicPlayerDto {
  /** Games with a heart, the newest first. Only the player sees them. */
  favoriteGames?: GameId[];
  showOnRanks: boolean;
}

export interface ProfileDto {
  /** Set only for people who may open the admin page */
  isAdmin?: true;
  account: AccountDto;
  stats: PlayerStatsDto;
}

export interface PublicProfileDto {
  player: PublicPlayerDto;
  stats: PlayerStatsDto;
}

export type RankMetric = 'xp' | 'plays' | 'wins' | 'time' | 'streak' | 'online' | 'fast' | 'daily' | 'rating' | 'dailystreak';
export type RankPeriod = 'all' | 'week';

export interface RankRowDto {
  rank: number;
  player: PublicPlayerDto;
  xp: number;
  value: number;
}

/** One day of the site, as counts only */
export interface SiteDayDto {
  day: string;
  views: number;
  visitors: number;
  plays: number;
}

export interface SiteStatsDto {
  /** Oldest first, with quiet days filled in */
  days: SiteDayDto[];
  /** Since counting began */
  total: { since: string; views: number; visitors: number; plays: number };
  /** Over the days asked for, most first */
  pages: Array<{ page: string; views: number }>;
  games: Array<{ gameId: GameId; plays: number }>;
  devices: { phone: number; tablet: number; computer: number };
  players: number;
  /** Seen in the last five minutes */
  now: number;
}

export interface LeaderboardDto {
  metric: RankMetric;
  /** Which setup the times are for, when ranking by speed */
  variant?: string | null;
  /** Setups of this game that somebody has a time for */
  variants?: string[];
  period: RankPeriod;
  gameId: GameId | null;
  rows: RankRowDto[];
  /** The day the puzzles are from, and how many people have a place */
  day?: string;
  total?: number;
  /** The signed-in player's own place, also when they are further down */
  me: RankRowDto | null;
}

/* The admin page. None of this ever holds a password, a recovery code or a session key. */

export interface AdminDayDto { day: string; views: number; visitors: number; starts: number; signups: number; active: number; plays: number }
export interface AdminOverviewDto {
  /** Oldest first, by India's calendar */
  days: AdminDayDto[];
  now: { visitors: number; connections: number; rooms: number; gamesRunning: number; guests: number; signedIn: number };
  players: { total: number; hidden: number; newToday: number; newWeek: number; activeToday: number; activeWeek: number; activeMonth: number };
  site: { since: string; views: number; visitors: number; starts: number };
  /** Finished games of signed-in players, over the days asked for */
  finished: { total: number; timeMs: number; byGame: Array<{ gameId: GameId; plays: number; timeMs: number }>; byMode: Record<string, number> };
  /** Games started by anybody, over the same days */
  started: Array<{ gameId: GameId; plays: number }>;
  pages: Array<{ page: string; views: number }>;
  devices: { phone: number; tablet: number; computer: number };
  openMessages: number;
}
export interface AdminHealthDto {
  uptimeSec: number;
  storage: string;
  databaseMs: number;
  databaseBytes: number | null;
  collections: Array<{ name: string; count: number }>;
  memoryMb: number;
  node: string;
  version: string | null;
  ledgerIssues: number;
}
export type AdminPlayerSort = 'joined' | 'seen' | 'xp' | 'plays' | 'time' | 'streak' | 'rating' | 'name';
export interface AdminPlayerDto {
  username: string;
  displayName: string;
  avatarId: string;
  joinedAt: string;
  lastPlayedAt: string | null;
  showOnRanks: boolean;
  isAdmin: boolean;
  xp: number;
  plays: number;
  wins: number;
  timeMs: number;
  dailyStreak: number;
  puzzles: number;
  rating: number;
}
export interface AdminPlayerListDto { total: number; rows: AdminPlayerDto[] }
export interface AdminPlayerDetailDto {
  player: AdminPlayerDto;
  stats: PlayerStatsDto;
  favoriteGames: GameId[];
  tzOffset: number;
  /** Where they are signed in, by when each session ends */
  sessions: Array<{ expiresAt: string }>;
  plays: PlayDto[];
}
export interface AdminRoomDto {
  roomCode: string;
  name: string;
  status: string;
  gameId: GameId;
  locked: boolean;
  createdAt: string;
  expiresAt: string;
  players: Array<{ nickname: string; isHost: boolean; isConnected: boolean }>;
}
export interface AdminMatchDto {
  gameId: string;
  gameType: GameId;
  roomCode: string;
  status: string;
  startedAt: string;
  completedAt: string | null;
  players: string[];
  winners: string[];
}
export interface AdminMessageDto { reportId: string; category: string; message: string; contactEmail: string; status: 'new' | 'reviewed' | 'resolved' | 'dismissed'; createdAt: string }
export interface AdminLogDto { logId: string; adminId: string; action: string; targetType: string; targetId: string; details: Record<string, unknown>; createdAt: string }
export interface AdminGameDto { gameId: GameId; online: boolean; enabled: boolean; started: number; finished: number; timeMs: number }
