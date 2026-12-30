import mongoose, { Schema, type Model } from 'mongoose';

const UserSchema = new Schema(
  {
    userId: { type: String, required: true, unique: true },
    username: { type: String, required: true, unique: true },
    displayName: { type: String, required: true },
    avatarId: { type: String, required: true },
    banner: { type: String, default: 'sky' },
    title: { type: String, default: null },
    favoriteGameId: { type: String, default: null },
    favoriteGames: { type: [String], default: [] },
    showOnRanks: { type: Boolean, default: true },
    passwordHash: { type: String, required: true },
    recoveryHash: { type: String, required: true },
    preferences: { type: Schema.Types.Mixed },
    tzOffset: { type: Number, default: 0 },
    stats: { type: Schema.Types.Mixed, required: true },
    createdAt: { type: String, required: true },
  },
  { minimize: false },
);
for (const path of ['xp', 'plays', 'wins', 'timeMs', 'bestStreak', 'onlineWins']) UserSchema.index({ [`stats.${path}`]: -1 });
UserSchema.index({ 'stats.week.key': 1, 'stats.week.xp': -1 });
UserSchema.index({ 'stats.daily.today.day': 1, 'stats.daily.today.score': -1 });

const PlaySchema = new Schema({
  userId: { type: String, required: true },
  id: { type: String, required: true },
  gameId: { type: String, required: true },
  kind: { type: String, required: true },
  mode: { type: String, required: true },
  variant: { type: String, default: '' },
  durationMs: { type: Number, required: true },
  playedAt: { type: Date, required: true, expires: 400 * 24 * 3600 },
  score: { type: Schema.Types.Mixed },
});
PlaySchema.index({ userId: 1, id: 1 }, { unique: true });
PlaySchema.index({ userId: 1, playedAt: -1 });

const GuestSessionSchema = new Schema(
  {
    playerId: { type: String, required: true, unique: true },
    tokenHash: { type: String, required: true, unique: true },
    nickname: { type: String, required: true },
    avatarId: { type: String, required: true },
    role: { type: String, enum: ['guest', 'user', 'admin'], default: 'guest' },
    linkedUserId: { type: String, index: true },
    preferences: { type: Schema.Types.Mixed },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

const RoomSchema = new Schema(
  {
    roomCode: { type: String, required: true, unique: true },
    spectatorCode: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    mode: { type: String, enum: ['private', 'party', 'single_game'], required: true },
    hostPlayerId: { type: String, required: true },
    passwordHash: { type: String, default: null },
    status: { type: String, required: true },
    locked: { type: Boolean, default: false },
    maxPlayers: { type: Number, required: true },
    selectedGameId: { type: String, required: true },
    coinConfig: { type: Schema.Types.Mixed, required: true },
    pendingConfig: { type: Schema.Types.Mixed, default: null },
    activeGameId: { type: String, default: null },
    lastGameId: { type: String, default: null },
    stateVersion: { type: Number, default: 1 },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true, minimize: false },
);
RoomSchema.index({ status: 1, expiresAt: 1 });

const RoomMembershipSchema = new Schema(
  {
    roomCode: { type: String, required: true },
    playerId: { type: String, required: true },
    nickname: { type: String, required: true },
    avatarId: { type: String, required: true },
    isReady: { type: Boolean, default: false },
    isConnected: { type: Boolean, default: true },
    requestedTickets: { type: Number, default: 1 },
    partyWins: { type: Number, default: 0 },
    joinedAt: { type: String, required: true },
    removedAt: { type: String, default: null },
  },
  { timestamps: true },
);
RoomMembershipSchema.index({ roomCode: 1, playerId: 1 }, { unique: true });

const GameSessionSchema = new Schema(
  {
    gameId: { type: String, required: true, unique: true },
    roomCode: { type: String, required: true },
    gameType: { type: String, required: true },
    gameVersion: { type: String, required: true },
    status: { type: String, required: true },
    config: { type: Schema.Types.Mixed, required: true },
    genericState: { type: Schema.Types.Mixed },
    sequence: { type: [Number], default: [] },
    nonce: { type: String, default: '' },
    drawnNumbers: { type: [Number], default: [] },
    totalPool: { type: Number, default: 0 },
    allocatedPool: { type: Number, default: 0 },
    distributedCoins: { type: Number, default: 0 },
    contributionsByPlayer: { type: Schema.Types.Mixed, default: {} },
    startingBalancesByPlayer: { type: Schema.Types.Mixed, default: {} },
    callingMode: { type: String, default: 'manual' },
    autoIntervalSeconds: { type: Number, default: 8 },
    voiceEnabled: { type: Boolean, default: true },
    voiceLocale: { type: String, default: 'en' },
    timerGeneration: { type: Number, default: 0 },
    duplicateDrawsPrevented: { type: Number, default: 0 },
    stateVersion: { type: Number, default: 1 },
    pausedAt: { type: String, default: null },
    startedAt: { type: String, required: true },
    completedAt: { type: String, default: null },
    playerOrder: { type: [String], default: [] },
    currentTurnPlayerId: { type: String, default: null },
    winnerPlayerIds: { type: [String], default: [] },
    isDraw: { type: Boolean, default: false },
  },
  { timestamps: true, minimize: false },
);
GameSessionSchema.index({ roomCode: 1, createdAt: -1 });

const GameTicketSchema = new Schema({
  ticketId: { type: String, required: true, unique: true },
  gameId: { type: String, required: true },
  roomCode: { type: String, required: true },
  playerId: { type: String, required: true },
  ticketIndex: { type: Number, required: true },
  grid: { type: Schema.Types.Mixed, required: true },
  signature: { type: String, required: true },
  marks: { type: [Number], default: [] },
  issuedAt: { type: String, required: true },
});
GameTicketSchema.index({ gameId: 1, signature: 1 }, { unique: true });
GameTicketSchema.index({ gameId: 1, playerId: 1 });

const WinningClaimSchema = new Schema({
  claimId: { type: String, required: true, unique: true },
  gameId: { type: String, required: true },
  roomCode: { type: String, required: true },
  patternId: { type: String, required: true },
  patternLabel: { type: String, required: true },
  playerId: { type: String, required: true },
  playerNickname: { type: String, required: true },
  ticketId: { type: String, required: true },
  drawIndex: { type: Number, required: true },
  status: { type: String, enum: ['accepted', 'rejected', 'pending_review'], required: true },
  reason: { type: String },
  rewardCoins: { type: Number, default: 0 },
  rank: { type: Number, default: 1 },
  claimedAt: { type: String, required: true },
  bogey: { type: Boolean },
  grid: { type: Schema.Types.Mixed },
});
WinningClaimSchema.index({ gameId: 1, patternId: 1, drawIndex: 1 });

const GameResultSchema = new Schema({
  gameId: { type: String, required: true, unique: true },
  roomCode: { type: String, required: true },
  data: { type: Schema.Types.Mixed, required: true },
  completedAt: { type: String, required: true },
});
GameResultSchema.index({ roomCode: 1, completedAt: -1 });

const CoinAccountSchema = new Schema({
  roomCode: { type: String, required: true },
  playerId: { type: String, required: true },
  balance: { type: Number, required: true, min: 0 },
  reserved: { type: Number, required: true, min: 0 },
  version: { type: Number, default: 1 },
});
CoinAccountSchema.index({ roomCode: 1, playerId: 1 }, { unique: true });

const CoinTransactionSchema = new Schema({
  txId: { type: String, required: true, unique: true },
  roomCode: { type: String, required: true },
  gameId: { type: String, default: null },
  playerId: { type: String, required: true },
  type: { type: String, required: true },
  amount: { type: Number, required: true },
  balanceAfter: { type: Number, required: true },
  idempotencyKey: { type: String, required: true, unique: true },
  meta: { type: Schema.Types.Mixed, default: {} },
  createdAt: { type: String, required: true },
});
CoinTransactionSchema.index({ roomCode: 1, createdAt: -1 });

const FairnessCommitmentSchema = new Schema({
  gameId: { type: String, required: true, unique: true },
  algorithmVersion: { type: String, required: true },
  ruleCommitment: { type: String, required: true },
  ticketCommitment: { type: String, required: true },
  sequenceCommitment: { type: String, required: true },
  masterCommitment: { type: String, required: true },
  publishedAt: { type: String, required: true },
  revealed: { type: Boolean, default: false },
  revealedAt: { type: String, default: null },
});

const GameAvailabilitySchema = new Schema({
  gameId: { type: String, required: true, unique: true },
  enabled: { type: Boolean, default: true },
  updatedBy: { type: String, default: 'system' },
  updatedAt: { type: String, required: true },
});

const FeedbackReportSchema = new Schema({
  reportId: { type: String, required: true, unique: true },
  category: { type: String, required: true },
  message: { type: String, required: true },
  contactEmail: { type: String, default: '' },
  status: { type: String, enum: ['new', 'reviewed', 'resolved', 'dismissed'], default: 'new' },
  createdAt: { type: String, required: true },
});

const AdminAuditLogSchema = new Schema({
  logId: { type: String, required: true, unique: true },
  adminId: { type: String, required: true },
  action: { type: String, required: true },
  targetType: { type: String, required: true },
  targetId: { type: String, required: true },
  details: { type: Schema.Types.Mixed, default: {} },
  createdAt: { type: String, required: true },
});
AdminAuditLogSchema.index({ createdAt: -1 });

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const m = (name: string, schema: Schema): Model<any> =>
  (mongoose.models[name] as Model<any> | undefined) ?? mongoose.model<any>(name, schema);

/** One document for each day, and one called 'total'. Only counts, never who. */
const SiteDaySchema = new Schema({
  day: { type: String, required: true, unique: true },
  views: { type: Number, default: 0 },
  visitors: { type: Number, default: 0 },
  plays: { type: Number, default: 0 },
  pages: { type: Schema.Types.Mixed, default: {} },
  games: { type: Schema.Types.Mixed, default: {} },
  devices: { type: Schema.Types.Mixed, default: {} },
  since: { type: String },
}, { minimize: false });
/** Remembers for a day that a browser was counted. The key cannot be turned back into an address. */
const SiteVisitorSchema = new Schema({ key: { type: String, required: true, unique: true }, at: { type: Date, default: Date.now, expires: 2 * 24 * 3600 } });
const SiteSaltSchema = new Schema({ day: { type: String, required: true, unique: true }, salt: { type: String, required: true }, at: { type: Date, default: Date.now, expires: 2 * 24 * 3600 } });

export const Models = {
  SiteDay: m('SiteDay', SiteDaySchema),
  SiteVisitor: m('SiteVisitor', SiteVisitorSchema),
  SiteSalt: m('SiteSalt', SiteSaltSchema),
  User: m('User', UserSchema),
  Play: m('Play', PlaySchema),
  GuestSession: m('GuestSession', GuestSessionSchema),
  Room: m('Room', RoomSchema),
  RoomMembership: m('RoomMembership', RoomMembershipSchema),
  GameSession: m('GameSession', GameSessionSchema),
  GameTicket: m('GameTicket', GameTicketSchema),
  WinningClaim: m('WinningClaim', WinningClaimSchema),
  GameResult: m('GameResult', GameResultSchema),
  CoinAccount: m('CoinAccount', CoinAccountSchema),
  CoinTransaction: m('CoinTransaction', CoinTransactionSchema),
  FairnessCommitment: m('FairnessCommitment', FairnessCommitmentSchema),
  GameAvailability: m('GameAvailability', GameAvailabilitySchema),
  FeedbackReport: m('FeedbackReport', FeedbackReportSchema),
  AdminAuditLog: m('AdminAuditLog', AdminAuditLogSchema),
};
