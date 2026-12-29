import type {
  CoinAccountDto,
  CoinTransactionDto,
  CoinTransactionType,
  FairnessCommitmentPublicDto,
  GameId,
  GameResultDto,
  JaldiPendingClaimDto,
  JaldiTicketDto,
  Locale,
  RoomCoinConfig,
  RoomMode,
  RoomStatus,
  TambolaGrid,
  UserPreferences,
  UserRole,
} from '@vinodam/shared-types';
import mongoose from 'mongoose';
import { Models } from './models.js';

export interface SessionRecord {
  playerId: string;
  tokenHash: string;
  nickname: string;
  avatarId: string;
  role: UserRole;
  linkedUserId?: string;
  preferences?: UserPreferences;
  expiresAt: string;
  revokedAt: string | null;
}

export interface RoomRecord {
  roomCode: string;
  spectatorCode: string;
  name: string;
  mode: RoomMode;
  hostPlayerId: string;
  passwordHash: string | null;
  status: RoomStatus;
  locked: boolean;
  maxPlayers: number;
  selectedGameId: GameId;
  coinConfig: RoomCoinConfig;
  pendingConfig: Record<string, unknown> | null;
  activeGameId: string | null;
  lastGameId: string | null;
  stateVersion: number;
  expiresAt: string;
  createdAt: string;
}

export interface MembershipRecord {
  roomCode: string;
  playerId: string;
  nickname: string;
  avatarId: string;
  isReady: boolean;
  isConnected: boolean;
  requestedTickets?: number;
  partyWins: number;
  joinedAt: string;
  removedAt: string | null;
}

export interface GameRecord {
  gameId: string;
  roomCode: string;
  gameType: GameId;
  gameVersion: string;
  status: 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';
  config: Record<string, unknown>;
  genericState?: Record<string, unknown>;
  sequence: number[];
  nonce: string;
  drawnNumbers: number[];
  totalPool: number;
  allocatedPool: number;
  distributedCoins: number;
  contributionsByPlayer: Record<string, number>;
  startingBalancesByPlayer: Record<string, number>;
  callingMode: 'manual' | 'automatic';
  autoIntervalSeconds: number;
  voiceEnabled: boolean;
  voiceLocale: Locale;
  timerGeneration: number;
  duplicateDrawsPrevented: number;
  stateVersion: number;
  pausedAt: string | null;
  startedAt: string;
  completedAt: string | null;
  playerOrder: string[];
  currentTurnPlayerId: string | null;
  winnerPlayerIds: string[];
  isDraw: boolean;
}

export interface TicketRecord extends JaldiTicketDto {
  roomCode: string;
  signature: string;
}

export interface ClaimRecord extends JaldiPendingClaimDto {
  gameId: string;
  roomCode: string;
  rank: number;
  grid?: TambolaGrid;
}

export interface FeedbackRecord {
  reportId: string;
  category: string;
  message: string;
  contactEmail: string;
  status: 'new' | 'reviewed' | 'resolved' | 'dismissed';
  createdAt: string;
}

export interface AuditLogRecord {
  logId: string;
  adminId: string;
  action: string;
  targetType: string;
  targetId: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface DataStore {
  readonly mode: 'memory' | 'mongo';
  close(): Promise<void>;

  // Sessions
  createSession(rec: SessionRecord): Promise<void>;
  getSessionByTokenHash(hash: string): Promise<SessionRecord | null>;
  updateSession(playerId: string, patch: Partial<SessionRecord>): Promise<SessionRecord | null>;
  revokeSession(tokenHash: string): Promise<void>;
  countActiveSessions(): Promise<number>;

  // Rooms
  createRoom(room: RoomRecord): Promise<void>;
  getRoom(roomCode: string): Promise<RoomRecord | null>;
  getRoomBySpectatorCode(spectatorCode: string): Promise<RoomRecord | null>;
  updateRoom(roomCode: string, patch: Partial<RoomRecord>): Promise<RoomRecord | null>;
  listActiveRooms(): Promise<RoomRecord[]>;

  // Memberships
  upsertMembership(m: MembershipRecord): Promise<void>;
  getMembership(roomCode: string, playerId: string): Promise<MembershipRecord | null>;
  listMemberships(roomCode: string, includeRemoved?: boolean): Promise<MembershipRecord[]>;
  updateMembership(roomCode: string, playerId: string, patch: Partial<MembershipRecord>): Promise<void>;

  // Games
  createGame(game: GameRecord): Promise<void>;
  getGame(gameId: string): Promise<GameRecord | null>;
  updateGame(gameId: string, patch: Partial<GameRecord>): Promise<GameRecord | null>;
  listCompletedGamesCount(): Promise<number>;
  listActiveGameCountByType(): Promise<Record<string, number>>;

  // Tickets
  createTickets(tickets: TicketRecord[]): Promise<void>;
  listTickets(gameId: string): Promise<TicketRecord[]>;
  getTicket(ticketId: string): Promise<TicketRecord | null>;
  updateTicketMarks(ticketId: string, marks: number[]): Promise<void>;

  // Claims
  createClaim(claim: ClaimRecord): Promise<void>;
  listClaims(gameId: string): Promise<ClaimRecord[]>;
  updateClaim(claimId: string, patch: Partial<ClaimRecord>): Promise<void>;

  // Results
  saveResult(result: GameResultDto): Promise<void>;
  getResult(gameId: string): Promise<GameResultDto | null>;

  // Coins
  upsertCoinAccount(acc: CoinAccountDto): Promise<void>;
  getCoinAccount(roomCode: string, playerId: string): Promise<CoinAccountDto | null>;
  listCoinAccounts(roomCode: string): Promise<CoinAccountDto[]>;
  listAllCoinRooms(): Promise<string[]>;
  addCoinTransaction(tx: CoinTransactionDto): Promise<boolean>;
  listCoinTransactions(roomCode: string): Promise<CoinTransactionDto[]>;

  // Fairness
  saveFairness(f: FairnessCommitmentPublicDto): Promise<void>;
  getFairness(gameId: string): Promise<FairnessCommitmentPublicDto | null>;
  markFairnessRevealed(gameId: string, revealedAt: string): Promise<void>;

  // Availability / Feedback / Audit
  setGameAvailability(gameId: GameId, enabled: boolean, updatedBy: string): Promise<void>;
  getGameAvailabilityMap(): Promise<Record<string, boolean>>;
  createFeedback(rec: FeedbackRecord): Promise<void>;
  listFeedback(): Promise<FeedbackRecord[]>;
  updateFeedbackStatus(reportId: string, status: FeedbackRecord['status']): Promise<FeedbackRecord | null>;
  appendAuditLog(rec: AuditLogRecord): Promise<void>;
  listAuditLogs(limit?: number): Promise<AuditLogRecord[]>;
}

/**
 * Explicit development/test-only in-memory store.
 * Blocked in production by env validation.
 */
export class MemoryDataStore implements DataStore {
  readonly mode = 'memory' as const;
  private sessionsByHash = new Map<string, SessionRecord>();
  private sessionsByPlayer = new Map<string, SessionRecord>();
  private rooms = new Map<string, RoomRecord>();
  private roomsBySpectator = new Map<string, string>();
  private memberships = new Map<string, MembershipRecord>();
  private games = new Map<string, GameRecord>();
  private tickets = new Map<string, TicketRecord>();
  private claims = new Map<string, ClaimRecord>();
  private results = new Map<string, GameResultDto>();
  private coinAccounts = new Map<string, CoinAccountDto>();
  private coinTransactions: CoinTransactionDto[] = [];
  private txIdempotencyKeys = new Set<string>();
  private fairness = new Map<string, FairnessCommitmentPublicDto>();
  private availability = new Map<string, boolean>();
  private feedback = new Map<string, FeedbackRecord>();
  private audits: AuditLogRecord[] = [];

  async close(): Promise<void> {}

  private clone<T>(v: T): T {
    return structuredClone(v);
  }

  async createSession(rec: SessionRecord): Promise<void> {
    this.sessionsByHash.set(rec.tokenHash, this.clone(rec));
    this.sessionsByPlayer.set(rec.playerId, this.clone(rec));
  }
  async getSessionByTokenHash(hash: string): Promise<SessionRecord | null> {
    const s = this.sessionsByHash.get(hash);
    return s ? this.clone(s) : null;
  }
  async updateSession(playerId: string, patch: Partial<SessionRecord>): Promise<SessionRecord | null> {
    const cur = this.sessionsByPlayer.get(playerId);
    if (!cur) return null;
    const next = { ...cur, ...patch };
    this.sessionsByPlayer.set(playerId, this.clone(next));
    this.sessionsByHash.set(cur.tokenHash, this.clone(next));
    return this.clone(next);
  }
  async revokeSession(tokenHash: string): Promise<void> {
    const s = this.sessionsByHash.get(tokenHash);
    if (!s) return;
    s.revokedAt = new Date().toISOString();
    const p = this.sessionsByPlayer.get(s.playerId);
    if (p) p.revokedAt = s.revokedAt;
  }
  async countActiveSessions(): Promise<number> {
    const now = Date.now();
    let count = 0;
    for (const s of this.sessionsByPlayer.values()) {
      if (!s.revokedAt && Date.parse(s.expiresAt) > now) count++;
    }
    return count;
  }

  async createRoom(room: RoomRecord): Promise<void> {
    this.rooms.set(room.roomCode, this.clone(room));
    this.roomsBySpectator.set(room.spectatorCode, room.roomCode);
  }
  async getRoom(roomCode: string): Promise<RoomRecord | null> {
    const r = this.rooms.get(roomCode.toUpperCase());
    return r ? this.clone(r) : null;
  }
  async getRoomBySpectatorCode(spectatorCode: string): Promise<RoomRecord | null> {
    const code = this.roomsBySpectator.get(spectatorCode.toUpperCase());
    return code ? this.getRoom(code) : null;
  }
  async updateRoom(roomCode: string, patch: Partial<RoomRecord>): Promise<RoomRecord | null> {
    const cur = this.rooms.get(roomCode.toUpperCase());
    if (!cur) return null;
    const next = { ...cur, ...patch };
    this.rooms.set(cur.roomCode, this.clone(next));
    return this.clone(next);
  }
  async listActiveRooms(): Promise<RoomRecord[]> {
    const now = Date.now();
    return Array.from(this.rooms.values())
      .filter((r) => r.status !== 'CLOSED' && Date.parse(r.expiresAt) > now)
      .map((r) => this.clone(r));
  }

  async upsertMembership(m: MembershipRecord): Promise<void> {
    this.memberships.set(`${m.roomCode}:${m.playerId}`, this.clone(m));
  }
  async getMembership(roomCode: string, playerId: string): Promise<MembershipRecord | null> {
    const m = this.memberships.get(`${roomCode}:${playerId}`);
    return m ? this.clone(m) : null;
  }
  async listMemberships(roomCode: string, includeRemoved = false): Promise<MembershipRecord[]> {
    const out: MembershipRecord[] = [];
    for (const m of this.memberships.values()) {
      if (m.roomCode === roomCode && (includeRemoved || !m.removedAt)) out.push(this.clone(m));
    }
    return out.sort((a, b) => a.joinedAt.localeCompare(b.joinedAt));
  }
  async updateMembership(roomCode: string, playerId: string, patch: Partial<MembershipRecord>): Promise<void> {
    const k = `${roomCode}:${playerId}`;
    const cur = this.memberships.get(k);
    if (!cur) return;
    this.memberships.set(k, this.clone({ ...cur, ...patch }));
  }

  async createGame(game: GameRecord): Promise<void> {
    this.games.set(game.gameId, this.clone(game));
  }
  async getGame(gameId: string): Promise<GameRecord | null> {
    const g = this.games.get(gameId);
    return g ? this.clone(g) : null;
  }
  async updateGame(gameId: string, patch: Partial<GameRecord>): Promise<GameRecord | null> {
    const cur = this.games.get(gameId);
    if (!cur) return null;
    const next = { ...cur, ...patch };
    this.games.set(gameId, this.clone(next));
    return this.clone(next);
  }
  async listCompletedGamesCount(): Promise<number> {
    return this.results.size;
  }
  async listActiveGameCountByType(): Promise<Record<string, number>> {
    const map: Record<string, number> = {};
    for (const g of this.games.values()) {
      map[g.gameType] = (map[g.gameType] ?? 0) + 1;
    }
    return map;
  }

  async createTickets(tickets: TicketRecord[]): Promise<void> {
    const seen = new Set<string>();
    for (const t of tickets) {
      const k = `${t.gameId}:${t.signature}`;
      if (seen.has(k)) throw new Error('Duplicate ticket signature in game');
      seen.add(k);
      this.tickets.set(t.ticketId, this.clone(t));
    }
  }
  async listTickets(gameId: string): Promise<TicketRecord[]> {
    return Array.from(this.tickets.values())
      .filter((t) => t.gameId === gameId)
      .sort((a, b) => a.ticketIndex - b.ticketIndex)
      .map((t) => this.clone(t));
  }
  async getTicket(ticketId: string): Promise<TicketRecord | null> {
    const t = this.tickets.get(ticketId);
    return t ? this.clone(t) : null;
  }
  async updateTicketMarks(ticketId: string, marks: number[]): Promise<void> {
    const t = this.tickets.get(ticketId);
    if (t) t.marks = marks.slice();
  }

  async createClaim(claim: ClaimRecord): Promise<void> {
    this.claims.set(claim.claimId, this.clone(claim));
  }
  async listClaims(gameId: string): Promise<ClaimRecord[]> {
    return Array.from(this.claims.values())
      .filter((c) => c.gameId === gameId)
      .sort((a, b) => a.claimedAt.localeCompare(b.claimedAt))
      .map((c) => this.clone(c));
  }
  async updateClaim(claimId: string, patch: Partial<ClaimRecord>): Promise<void> {
    const c = this.claims.get(claimId);
    if (!c) return;
    this.claims.set(claimId, this.clone({ ...c, ...patch }));
  }

  async saveResult(result: GameResultDto): Promise<void> {
    this.results.set(result.gameId, this.clone(result));
  }
  async getResult(gameId: string): Promise<GameResultDto | null> {
    const r = this.results.get(gameId);
    return r ? this.clone(r) : null;
  }

  async upsertCoinAccount(acc: CoinAccountDto): Promise<void> {
    if (acc.balance < 0 || acc.reserved < 0) {
      throw new Error('Coin account cannot have negative balance or reserved amount');
    }
    this.coinAccounts.set(`${acc.roomCode}:${acc.playerId}`, this.clone(acc));
  }
  async getCoinAccount(roomCode: string, playerId: string): Promise<CoinAccountDto | null> {
    const a = this.coinAccounts.get(`${roomCode}:${playerId}`);
    return a ? this.clone(a) : null;
  }
  async listCoinAccounts(roomCode: string): Promise<CoinAccountDto[]> {
    return Array.from(this.coinAccounts.values())
      .filter((a) => a.roomCode === roomCode)
      .map((a) => this.clone(a));
  }
  async listAllCoinRooms(): Promise<string[]> {
    const set = new Set<string>();
    for (const a of this.coinAccounts.values()) set.add(a.roomCode);
    return Array.from(set);
  }
  async addCoinTransaction(tx: CoinTransactionDto): Promise<boolean> {
    if (this.txIdempotencyKeys.has(tx.idempotencyKey)) return false;
    this.txIdempotencyKeys.add(tx.idempotencyKey);
    this.coinTransactions.push(this.clone(tx));
    return true;
  }
  async listCoinTransactions(roomCode: string): Promise<CoinTransactionDto[]> {
    return this.coinTransactions
      .filter((t) => t.roomCode === roomCode)
      .map((t) => this.clone(t));
  }

  async saveFairness(f: FairnessCommitmentPublicDto): Promise<void> {
    this.fairness.set(f.gameId, this.clone(f));
  }
  async getFairness(gameId: string): Promise<FairnessCommitmentPublicDto | null> {
    const f = this.fairness.get(gameId);
    return f ? this.clone(f) : null;
  }
  async markFairnessRevealed(gameId: string, revealedAt: string): Promise<void> {
    const f = this.fairness.get(gameId);
    if (f) {
      f.revealed = true;
      f.revealedAt = revealedAt;
    }
  }

  async setGameAvailability(gameId: GameId, enabled: boolean): Promise<void> {
    this.availability.set(gameId, enabled);
  }
  async getGameAvailabilityMap(): Promise<Record<string, boolean>> {
    const out: Record<string, boolean> = {};
    for (const [k, v] of this.availability.entries()) out[k] = v;
    return out;
  }

  async createFeedback(rec: FeedbackRecord): Promise<void> {
    this.feedback.set(rec.reportId, this.clone(rec));
  }
  async listFeedback(): Promise<FeedbackRecord[]> {
    return Array.from(this.feedback.values())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map((f) => this.clone(f));
  }
  async updateFeedbackStatus(reportId: string, status: FeedbackRecord['status']): Promise<FeedbackRecord | null> {
    const f = this.feedback.get(reportId);
    if (!f) return null;
    f.status = status;
    return this.clone(f);
  }

  async appendAuditLog(rec: AuditLogRecord): Promise<void> {
    this.audits.unshift(this.clone(rec));
  }
  async listAuditLogs(limit = 100): Promise<AuditLogRecord[]> {
    return this.audits.slice(0, limit).map((a) => this.clone(a));
  }
}

/**
 * Production MongoDB (Mongoose) DataStore implementation.
 */
export class MongoDataStore implements DataStore {
  readonly mode = 'mongo' as const;

  private constructor() {}

  static async connect(uri: string): Promise<MongoDataStore> {
    await mongoose.connect(uri);
    return new MongoDataStore();
  }

  async close(): Promise<void> {
    await mongoose.disconnect();
  }

  async createSession(rec: SessionRecord): Promise<void> {
    await Models.GuestSession.create({
      ...rec,
      expiresAt: new Date(rec.expiresAt),
      revokedAt: rec.revokedAt ? new Date(rec.revokedAt) : null,
    });
  }
  async getSessionByTokenHash(hash: string): Promise<SessionRecord | null> {
    const doc = await Models.GuestSession.findOne({ tokenHash: hash }).lean<Record<string, unknown>>();
    if (!doc) return null;
    return {
      playerId: String(doc.playerId),
      tokenHash: String(doc.tokenHash),
      nickname: String(doc.nickname),
      avatarId: String(doc.avatarId),
      role: (doc.role as UserRole) ?? 'guest',
      linkedUserId: doc.linkedUserId ? String(doc.linkedUserId) : undefined,
      preferences: doc.preferences as UserPreferences | undefined,
      expiresAt: (doc.expiresAt as Date).toISOString(),
      revokedAt: doc.revokedAt ? (doc.revokedAt as Date).toISOString() : null,
    };
  }
  async updateSession(playerId: string, patch: Partial<SessionRecord>): Promise<SessionRecord | null> {
    const doc = await Models.GuestSession.findOneAndUpdate(
      { playerId },
      { $set: patch },
      { new: true },
    ).lean<Record<string, unknown>>();
    if (!doc) return null;
    return {
      playerId: String(doc.playerId),
      tokenHash: String(doc.tokenHash),
      nickname: String(doc.nickname),
      avatarId: String(doc.avatarId),
      role: (doc.role as UserRole) ?? 'guest',
      preferences: doc.preferences as UserPreferences | undefined,
      expiresAt: (doc.expiresAt as Date).toISOString(),
      revokedAt: doc.revokedAt ? (doc.revokedAt as Date).toISOString() : null,
    };
  }
  async revokeSession(tokenHash: string): Promise<void> {
    await Models.GuestSession.updateOne({ tokenHash }, { $set: { revokedAt: new Date() } });
  }
  async countActiveSessions(): Promise<number> {
    return Models.GuestSession.countDocuments({ revokedAt: null, expiresAt: { $gt: new Date() } });
  }

  async createRoom(room: RoomRecord): Promise<void> {
    await Models.Room.create({ ...room, expiresAt: new Date(room.expiresAt) });
  }
  private mapRoom(doc: Record<string, unknown>): RoomRecord {
    return {
      roomCode: String(doc.roomCode),
      spectatorCode: String(doc.spectatorCode),
      name: String(doc.name),
      mode: doc.mode as RoomMode,
      hostPlayerId: String(doc.hostPlayerId),
      passwordHash: (doc.passwordHash as string | null) ?? null,
      status: doc.status as RoomStatus,
      locked: Boolean(doc.locked),
      maxPlayers: Number(doc.maxPlayers),
      selectedGameId: doc.selectedGameId as GameId,
      coinConfig: doc.coinConfig as RoomCoinConfig,
      pendingConfig: (doc.pendingConfig as Record<string, unknown> | null) ?? null,
      activeGameId: (doc.activeGameId as string | null) ?? null,
      lastGameId: (doc.lastGameId as string | null) ?? null,
      stateVersion: Number(doc.stateVersion ?? 1),
      expiresAt: doc.expiresAt instanceof Date ? doc.expiresAt.toISOString() : String(doc.expiresAt),
      createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : String(doc.createdAt ?? new Date().toISOString()),
    };
  }
  async getRoom(roomCode: string): Promise<RoomRecord | null> {
    const doc = await Models.Room.findOne({ roomCode: roomCode.toUpperCase() }).lean<Record<string, unknown>>();
    return doc ? this.mapRoom(doc) : null;
  }
  async getRoomBySpectatorCode(spectatorCode: string): Promise<RoomRecord | null> {
    const doc = await Models.Room.findOne({ spectatorCode: spectatorCode.toUpperCase() }).lean<Record<string, unknown>>();
    return doc ? this.mapRoom(doc) : null;
  }
  async updateRoom(roomCode: string, patch: Partial<RoomRecord>): Promise<RoomRecord | null> {
    const nextPatch: Record<string, unknown> = { ...patch };
    if (patch.expiresAt) nextPatch.expiresAt = new Date(patch.expiresAt);
    const doc = await Models.Room.findOneAndUpdate(
      { roomCode: roomCode.toUpperCase() },
      { $set: nextPatch },
      { new: true },
    ).lean<Record<string, unknown>>();
    return doc ? this.mapRoom(doc) : null;
  }
  async listActiveRooms(): Promise<RoomRecord[]> {
    const docs = await Models.Room.find({ status: { $ne: 'CLOSED' }, expiresAt: { $gt: new Date() } }).lean<Array<Record<string, unknown>>>();
    return docs.map((d) => this.mapRoom(d));
  }

  async upsertMembership(m: MembershipRecord): Promise<void> {
    await Models.RoomMembership.findOneAndUpdate(
      { roomCode: m.roomCode, playerId: m.playerId },
      { $set: m },
      { upsert: true },
    );
  }
  async getMembership(roomCode: string, playerId: string): Promise<MembershipRecord | null> {
    const doc = await Models.RoomMembership.findOne({ roomCode, playerId }).lean<MembershipRecord>();
    return doc ?? null;
  }
  async listMemberships(roomCode: string, includeRemoved = false): Promise<MembershipRecord[]> {
    const query: Record<string, unknown> = { roomCode };
    if (!includeRemoved) query.removedAt = null;
    const docs = await Models.RoomMembership.find(query).sort({ joinedAt: 1 }).lean<MembershipRecord[]>();
    return docs;
  }
  async updateMembership(roomCode: string, playerId: string, patch: Partial<MembershipRecord>): Promise<void> {
    await Models.RoomMembership.updateOne({ roomCode, playerId }, { $set: patch });
  }

  async createGame(game: GameRecord): Promise<void> {
    await Models.GameSession.create(game);
  }
  async getGame(gameId: string): Promise<GameRecord | null> {
    const doc = await Models.GameSession.findOne({ gameId }).lean<GameRecord>();
    return doc ?? null;
  }
  async updateGame(gameId: string, patch: Partial<GameRecord>): Promise<GameRecord | null> {
    const doc = await Models.GameSession.findOneAndUpdate({ gameId }, { $set: patch }, { new: true }).lean<GameRecord>();
    return doc ?? null;
  }
  async listCompletedGamesCount(): Promise<number> {
    return Models.GameResult.countDocuments();
  }
  async listActiveGameCountByType(): Promise<Record<string, number>> {
    const rows = await Models.GameSession.aggregate<{ _id: string; count: number }>([
      { $group: { _id: '$gameType', count: { $sum: 1 } } },
    ]);
    const out: Record<string, number> = {};
    for (const r of rows) out[r._id] = r.count;
    return out;
  }

  async createTickets(tickets: TicketRecord[]): Promise<void> {
    await Models.GameTicket.insertMany(tickets);
  }
  async listTickets(gameId: string): Promise<TicketRecord[]> {
    const docs = await Models.GameTicket.find({ gameId }).sort({ ticketIndex: 1 }).lean<Array<Record<string, unknown>>>();
    return docs.map((d) => ({
      ticketId: String(d.ticketId),
      gameId: String(d.gameId),
      roomCode: String(d.roomCode),
      playerId: String(d.playerId),
      ticketIndex: Number(d.ticketIndex),
      grid: d.grid as TambolaGrid,
      signature: String(d.signature),
      marks: (d.marks as number[]) ?? [],
      issuedAt: String(d.issuedAt),
    }));
  }
  async getTicket(ticketId: string): Promise<TicketRecord | null> {
    const d = await Models.GameTicket.findOne({ ticketId }).lean<TicketRecord>();
    return d ?? null;
  }
  async updateTicketMarks(ticketId: string, marks: number[]): Promise<void> {
    await Models.GameTicket.updateOne({ ticketId }, { $set: { marks } });
  }

  async createClaim(claim: ClaimRecord): Promise<void> {
    await Models.WinningClaim.create(claim);
  }
  async listClaims(gameId: string): Promise<ClaimRecord[]> {
    return Models.WinningClaim.find({ gameId }).sort({ claimedAt: 1 }).lean<ClaimRecord[]>();
  }
  async updateClaim(claimId: string, patch: Partial<ClaimRecord>): Promise<void> {
    await Models.WinningClaim.updateOne({ claimId }, { $set: patch });
  }

  async saveResult(result: GameResultDto): Promise<void> {
    await Models.GameResult.findOneAndUpdate(
      { gameId: result.gameId },
      { $set: { gameId: result.gameId, roomCode: result.roomCode, data: result, completedAt: result.completedAt } },
      { upsert: true },
    );
  }
  async getResult(gameId: string): Promise<GameResultDto | null> {
    const doc = await Models.GameResult.findOne({ gameId }).lean<{ data: GameResultDto }>();
    return doc?.data ?? null;
  }

  async upsertCoinAccount(acc: CoinAccountDto): Promise<void> {
    await Models.CoinAccount.findOneAndUpdate(
      { roomCode: acc.roomCode, playerId: acc.playerId },
      { $set: acc },
      { upsert: true },
    );
  }
  async getCoinAccount(roomCode: string, playerId: string): Promise<CoinAccountDto | null> {
    return Models.CoinAccount.findOne({ roomCode, playerId }).lean<CoinAccountDto>();
  }
  async listCoinAccounts(roomCode: string): Promise<CoinAccountDto[]> {
    return Models.CoinAccount.find({ roomCode }).lean<CoinAccountDto[]>();
  }
  async listAllCoinRooms(): Promise<string[]> {
    return Models.CoinAccount.distinct('roomCode');
  }
  async addCoinTransaction(tx: CoinTransactionDto): Promise<boolean> {
    try {
      await Models.CoinTransaction.create(tx);
      return true;
    } catch (err: unknown) {
      if (typeof err === 'object' && err !== null && 'code' in err && (err as { code?: number }).code === 11000) {
        return false;
      }
      throw err;
    }
  }
  async listCoinTransactions(roomCode: string): Promise<CoinTransactionDto[]> {
    const docs = await Models.CoinTransaction.find({ roomCode }).sort({ createdAt: 1 }).lean<Array<Record<string, unknown>>>();
    return docs.map((d) => ({
      txId: String(d.txId),
      roomCode: String(d.roomCode),
      gameId: (d.gameId as string | null) ?? null,
      playerId: String(d.playerId),
      type: d.type as CoinTransactionType,
      amount: Number(d.amount),
      balanceAfter: Number(d.balanceAfter),
      idempotencyKey: String(d.idempotencyKey),
      meta: (d.meta as Record<string, unknown>) ?? {},
      createdAt: String(d.createdAt),
    }));
  }

  async saveFairness(f: FairnessCommitmentPublicDto): Promise<void> {
    await Models.FairnessCommitment.create(f);
  }
  async getFairness(gameId: string): Promise<FairnessCommitmentPublicDto | null> {
    return Models.FairnessCommitment.findOne({ gameId }).lean<FairnessCommitmentPublicDto>();
  }
  async markFairnessRevealed(gameId: string, revealedAt: string): Promise<void> {
    await Models.FairnessCommitment.updateOne({ gameId }, { $set: { revealed: true, revealedAt } });
  }

  async setGameAvailability(gameId: GameId, enabled: boolean, updatedBy: string): Promise<void> {
    await Models.GameAvailability.findOneAndUpdate(
      { gameId },
      { $set: { gameId, enabled, updatedBy, updatedAt: new Date().toISOString() } },
      { upsert: true },
    );
  }
  async getGameAvailabilityMap(): Promise<Record<string, boolean>> {
    const docs = await Models.GameAvailability.find().lean<Array<{ gameId: string; enabled: boolean }>>();
    const out: Record<string, boolean> = {};
    for (const d of docs) out[d.gameId] = d.enabled;
    return out;
  }

  async createFeedback(rec: FeedbackRecord): Promise<void> {
    await Models.FeedbackReport.create(rec);
  }
  async listFeedback(): Promise<FeedbackRecord[]> {
    return Models.FeedbackReport.find().sort({ createdAt: -1 }).lean<FeedbackRecord[]>();
  }
  async updateFeedbackStatus(reportId: string, status: FeedbackRecord['status']): Promise<FeedbackRecord | null> {
    return Models.FeedbackReport.findOneAndUpdate({ reportId }, { $set: { status } }, { new: true }).lean<FeedbackRecord>();
  }

  async appendAuditLog(rec: AuditLogRecord): Promise<void> {
    await Models.AdminAuditLog.create(rec);
  }
  async listAuditLogs(limit = 100): Promise<AuditLogRecord[]> {
    return Models.AdminAuditLog.find().sort({ createdAt: -1 }).limit(limit).lean<AuditLogRecord[]>();
  }
}
