import type {
  AdminPlayerSort,
  CoinAccountDto,
  CoinTransactionDto,
  CoinTransactionType,
  FairnessCommitmentPublicDto,
  GameId,
  GameResultDto,
  JaldiPendingClaimDto,
  JaldiTicketDto,
  Locale,
  PlayDto,
  PlayerStatsDto,
  RoomCoinConfig,
  RoomMode,
  RoomStatus,
  TambolaGrid,
  UserPreferences,
  UserRole,
} from '@vinodam/shared-types';
import { emptyStats } from '@vinodam/config';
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

export interface UserRecord {
  userId: string;
  /** Lower case, and never changes: it is what people sign in with */
  username: string;
  displayName: string;
  avatarId: string;
  banner: string;
  title: string | null;
  favoriteGameId: GameId | null;
  favoriteGames?: GameId[];
  showOnRanks: boolean;
  passwordHash: string;
  recoveryHash: string;
  preferences?: UserPreferences;
  /** Minutes behind UTC, from the player's own clock. Decides when their day starts. */
  tzOffset: number;
  stats: PlayerStatsDto;
  createdAt: string;
}

export interface PlayRecord extends PlayDto {
  userId: string;
}

/** Which number inside `stats` to rank by, e.g. "wins" or "games.chess.wins" */
export interface RankQuery {
  path: string;
  /** Only players who have played in this week */
  week?: string;
  /** Only players whose latest puzzles are from this day */
  day?: string;
  /** Smaller is better, for times */
  low?: boolean;
}

export interface SiteDayRecord {
  day: string;
  views: number;
  visitors: number;
  plays: number;
  pages: Record<string, number>;
  games: Record<string, number>;
  devices: Record<string, number>;
  since?: string;
}
export interface SiteCount { views?: number; visitors?: number; plays?: number; page?: string; game?: string; device?: string }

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

/** What signed-in players finished on one day, by India's calendar */
export interface PlayDayRecord { day: string; gameId: GameId; mode: string; plays: number; timeMs: number }
export interface PlayerNumbers {
  total: number;
  hidden: number;
  signups: Record<string, number>;
  plays: PlayDayRecord[];
  /** Different players on each day, and since each of the times asked for */
  activeByDay: Record<string, number>;
  activeSince: number[];
}
export interface PlayerListQuery { q: string; sort: AdminPlayerSort; skip: number; limit: number }
const SORT_PATH: Record<AdminPlayerSort, string> = { joined: 'createdAt', seen: 'lastPlayedAt', xp: 'stats.xp', plays: 'stats.plays', time: 'stats.timeMs', streak: 'stats.daily.current', rating: 'stats.daily.rating', name: 'username' };
export type ListedUser = UserRecord & { lastPlayedAt: string | null };
/** The latest day with a game stands in for the latest game when lists are sorted */
const lastPlayedOf = (u: UserRecord): string | null => Object.values(u.stats.games).reduce<string | null>((m, g) => (g && (!m || g.lastPlayedAt > m) ? g.lastPlayedAt : m), null);
const indiaDay = (iso: string): string => new Date(Date.parse(iso) + 5.5 * 3_600_000).toISOString().slice(0, 10);

export interface DataStore {
  readonly mode: 'memory' | 'mongo';
  close(): Promise<void>;

  // Sessions
  createSession(rec: SessionRecord): Promise<void>;
  getSessionByTokenHash(hash: string): Promise<SessionRecord | null>;
  updateSession(playerId: string, patch: Partial<SessionRecord>): Promise<SessionRecord | null>;
  revokeSession(tokenHash: string): Promise<void>;
  countActiveSessions(): Promise<number>;
  getSessionByPlayer(playerId: string): Promise<SessionRecord | null>;
  /** Everywhere this person is signed in */
  updateUserSessions(userId: string, patch: Pick<Partial<SessionRecord>, 'nickname' | 'avatarId'>): Promise<void>;
  revokeUserSessions(userId: string, exceptPlayerId?: string): Promise<void>;

  // Accounts
  /** False when the username is already taken */
  createUser(rec: UserRecord): Promise<boolean>;
  getUser(userId: string): Promise<UserRecord | null>;
  getUserByUsername(username: string): Promise<UserRecord | null>;
  updateUser(userId: string, patch: Partial<Omit<UserRecord, 'userId' | 'username'>>): Promise<UserRecord | null>;
  /** Removes the account and every game kept under it */
  deleteUser(userId: string): Promise<void>;
  /** False when this game was already recorded */
  addPlay(rec: PlayRecord): Promise<boolean>;
  listPlays(userId: string, opts: { limit: number; before?: string; since?: string }): Promise<PlayRecord[]>;
  topUsers(q: RankQuery, limit: number): Promise<UserRecord[]>;
  /** How many ranked players have a higher number than this */
  countUsersAbove(q: RankQuery, value: number): Promise<number>;

  countUsers(): Promise<number>;

  // The admin page
  listUsers(q: PlayerListQuery): Promise<{ total: number; rows: ListedUser[] }>;
  /** `since` is the first moment counted day by day, `marks` are the starts of the longer spans */
  playerNumbers(since: string, marks: readonly string[]): Promise<PlayerNumbers>;
  countSessions(): Promise<{ guests: number; signedIn: number }>;
  listUserSessions(userId: string): Promise<Array<{ expiresAt: string }>>;
  listRecentGames(limit: number): Promise<GameRecord[]>;
  health(): Promise<{ bytes: number | null; collections: Array<{ name: string; count: number }> }>;
  /** The setups of a game that somebody has a best time for */
  listBestVariants(gameId: GameId): Promise<string[]>;

  // Site numbers
  addSiteCount(day: string, n: SiteCount): Promise<void>;
  /** True the first time a key is seen */
  markVisitor(key: string): Promise<boolean>;
  /** A random value that lives for one day, so yesterday's keys can never be matched with today's */
  daySalt(day: string, fresh: string): Promise<string>;
  /** `day` may be 'total' */
  listSiteDays(days: readonly string[]): Promise<SiteDayRecord[]>;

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
  private users = new Map<string, UserRecord>();
  private plays = new Map<string, PlayRecord>();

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
    if (next.tokenHash !== cur.tokenHash) this.sessionsByHash.delete(cur.tokenHash);
    this.sessionsByHash.set(next.tokenHash, this.clone(next));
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
  async getSessionByPlayer(playerId: string): Promise<SessionRecord | null> {
    const s = this.sessionsByPlayer.get(playerId);
    return s ? this.clone(s) : null;
  }
  async updateUserSessions(userId: string, patch: Pick<Partial<SessionRecord>, 'nickname' | 'avatarId'>): Promise<void> {
    for (const s of [...this.sessionsByPlayer.values()]) if (s.linkedUserId === userId) await this.updateSession(s.playerId, patch);
  }
  async revokeUserSessions(userId: string, exceptPlayerId?: string): Promise<void> {
    for (const s of [...this.sessionsByPlayer.values()]) {
      if (s.linkedUserId === userId && s.playerId !== exceptPlayerId) await this.revokeSession(s.tokenHash);
    }
  }

  async createUser(rec: UserRecord): Promise<boolean> {
    if (await this.getUserByUsername(rec.username)) return false;
    this.users.set(rec.userId, this.clone(rec));
    return true;
  }
  async getUser(userId: string): Promise<UserRecord | null> {
    const u = this.users.get(userId);
    return u ? this.clone(u) : null;
  }
  async getUserByUsername(username: string): Promise<UserRecord | null> {
    for (const u of this.users.values()) if (u.username === username) return this.clone(u);
    return null;
  }
  async updateUser(userId: string, patch: Partial<UserRecord>): Promise<UserRecord | null> {
    const cur = this.users.get(userId);
    if (!cur) return null;
    this.users.set(userId, this.clone({ ...cur, ...patch }));
    return this.getUser(userId);
  }
  async deleteUser(userId: string): Promise<void> {
    this.users.delete(userId);
    for (const [k, p] of [...this.plays]) if (p.userId === userId) this.plays.delete(k);
  }
  async addPlay(rec: PlayRecord): Promise<boolean> {
    const k = `${rec.userId}:${rec.id}`;
    if (this.plays.has(k)) return false;
    this.plays.set(k, this.clone(rec));
    return true;
  }
  async listPlays(userId: string, opts: { limit: number; before?: string; since?: string }): Promise<PlayRecord[]> {
    return [...this.plays.values()]
      .filter((p) => p.userId === userId && (!opts.before || p.playedAt < opts.before) && (!opts.since || p.playedAt >= opts.since))
      .sort((a, b) => b.playedAt.localeCompare(a.playedAt))
      .slice(0, opts.limit)
      .map((p) => this.clone(p));
  }
  private ranked({ path, week, day, low }: RankQuery): Array<{ user: UserRecord; value: number }> {
    const read = (u: UserRecord) => Number(path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], u.stats) ?? 0);
    return [...this.users.values()]
      .filter((u) => u.showOnRanks && (!week || u.stats.week.key === week) && (!day || u.stats.daily?.today.day === day))
      .map((user) => ({ user, value: read(user) }))
      .filter((r) => r.value > 0)
      .sort((a, b) => (low ? a.value - b.value : b.value - a.value) || b.user.stats.xp - a.user.stats.xp || a.user.createdAt.localeCompare(b.user.createdAt));
  }
  async topUsers(q: RankQuery, limit: number): Promise<UserRecord[]> {
    return this.ranked(q).slice(0, limit).map((r) => this.clone(r.user));
  }
  async countUsersAbove(q: RankQuery, value: number): Promise<number> {
    return this.ranked(q).filter((r) => (q.low ? r.value < value : r.value > value)).length;
  }
  async countUsers(): Promise<number> {
    return this.users.size;
  }
  async listUsers({ q, sort, skip, limit }: PlayerListQuery) {
    const want = q.toLowerCase();
    const read = (u: ListedUser): string | number => (SORT_PATH[sort].split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], u) as string | number | null | undefined) ?? (['joined', 'seen', 'name'].includes(sort) ? '' : 0);
    const found = [...this.users.values()].filter((u) => !want || u.username.includes(want) || u.displayName.toLowerCase().includes(want)).map((u) => ({ ...this.clone(u), lastPlayedAt: lastPlayedOf(u) }));
    const way = sort === 'name' ? 1 : -1;
    found.sort((a, b) => { const [x, y] = [read(a), read(b)]; return (x === y ? 0 : x > y ? 1 : -1) * way || a.username.localeCompare(b.username); });
    return { total: found.length, rows: found.slice(skip, skip + limit) };
  }
  async playerNumbers(since: string, marks: readonly string[]): Promise<PlayerNumbers> {
    const users = [...this.users.values()];
    const plays = [...this.plays.values()];
    const signups: Record<string, number> = {};
    for (const u of users) if (u.createdAt >= since) signups[indiaDay(u.createdAt)] = (signups[indiaDay(u.createdAt)] ?? 0) + 1;
    const days = new Map<string, PlayDayRecord>();
    const who = new Map<string, Set<string>>();
    for (const p of plays) {
      if (p.playedAt < since) continue;
      const day = indiaDay(p.playedAt);
      const k = `${day}|${p.gameId}|${p.mode}`;
      const rec = days.get(k) ?? { day, gameId: p.gameId, mode: p.mode, plays: 0, timeMs: 0 };
      days.set(k, { ...rec, plays: rec.plays + 1, timeMs: rec.timeMs + p.durationMs });
      who.set(day, (who.get(day) ?? new Set()).add(p.userId));
    }
    return {
      total: users.length, hidden: users.filter((u) => !u.showOnRanks).length, signups, plays: [...days.values()],
      activeByDay: Object.fromEntries([...who].map(([d, s]) => [d, s.size])),
      activeSince: marks.map((m) => new Set(plays.filter((p) => p.playedAt >= m).map((p) => p.userId)).size),
    };
  }
  private openSessions(): SessionRecord[] {
    return [...this.sessionsByPlayer.values()].filter((s) => !s.revokedAt && Date.parse(s.expiresAt) > Date.now());
  }
  async countSessions() {
    const open = this.openSessions();
    return { guests: open.filter((s) => !s.linkedUserId).length, signedIn: open.filter((s) => s.linkedUserId).length };
  }
  async listUserSessions(userId: string) {
    return this.openSessions().filter((s) => s.linkedUserId === userId).map(({ expiresAt }) => ({ expiresAt }));
  }
  async listRecentGames(limit: number): Promise<GameRecord[]> {
    return [...this.games.values()].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, limit).map((g) => this.clone(g));
  }
  async health() {
    return { bytes: null, collections: [{ name: 'Players', count: this.users.size }, { name: 'Finished games', count: this.plays.size }, { name: 'Sessions', count: this.sessionsByPlayer.size }, { name: 'Rooms', count: this.rooms.size }, { name: 'Matches', count: this.games.size }, { name: 'Messages', count: this.feedback.size }] };
  }
  async listBestVariants(gameId: GameId): Promise<string[]> {
    return [...new Set([...this.users.values()].filter((u) => u.showOnRanks).flatMap((u) => Object.keys(u.stats.games[gameId]?.best ?? {})))];
  }

  private siteDays = new Map<string, SiteDayRecord>();
  private visitors = new Set<string>();
  private salts = new Map<string, string>();
  async addSiteCount(day: string, n: SiteCount): Promise<void> {
    for (const d of [day, 'total']) {
      const rec = this.siteDays.get(d) ?? { day: d, views: 0, visitors: 0, plays: 0, pages: {}, games: {}, devices: {}, since: day };
      rec.views += n.views ?? 0;
      rec.visitors += n.visitors ?? 0;
      rec.plays += n.plays ?? 0;
      if (n.page) rec.pages[n.page] = (rec.pages[n.page] ?? 0) + 1;
      if (n.game) rec.games[n.game] = (rec.games[n.game] ?? 0) + 1;
      if (n.device) rec.devices[n.device] = (rec.devices[n.device] ?? 0) + 1;
      this.siteDays.set(d, rec);
    }
  }
  async markVisitor(key: string): Promise<boolean> {
    if (this.visitors.has(key)) return false;
    this.visitors.add(key);
    return true;
  }
  async daySalt(day: string, fresh: string): Promise<string> {
    if (!this.salts.has(day)) this.salts.clear();
    if (!this.salts.has(day)) this.salts.set(day, fresh);
    return this.salts.get(day)!;
  }
  async listSiteDays(days: readonly string[]): Promise<SiteDayRecord[]> {
    return days.flatMap((d) => (this.siteDays.has(d) ? [this.clone(this.siteDays.get(d)!)] : []));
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
    // One username, one player: that promise is kept by an index, so nobody signs up before it stands.
    // A failed build is left as it is, because a server that runs is worth more than one that refuses to.
    await Promise.allSettled([Models.User.init(), Models.Play.init(), Models.GuestSession.init()]);
    return new MongoDataStore();
  }

  async close(): Promise<void> {
    await mongoose.disconnect();
  }

  private mapSession(doc: Record<string, unknown>): SessionRecord {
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
    return this.mapSession(doc);
  }
  async updateSession(playerId: string, patch: Partial<SessionRecord>): Promise<SessionRecord | null> {
    const doc = await Models.GuestSession.findOneAndUpdate(
      { playerId },
      { $set: { ...patch, ...(patch.expiresAt ? { expiresAt: new Date(patch.expiresAt) } : {}) } },
      { new: true },
    ).lean<Record<string, unknown>>();
    if (!doc) return null;
    return this.mapSession(doc);
  }
  async revokeSession(tokenHash: string): Promise<void> {
    await Models.GuestSession.updateOne({ tokenHash }, { $set: { revokedAt: new Date() } });
  }
  async countActiveSessions(): Promise<number> {
    return Models.GuestSession.countDocuments({ revokedAt: null, expiresAt: { $gt: new Date() } });
  }
  async getSessionByPlayer(playerId: string): Promise<SessionRecord | null> {
    const doc = await Models.GuestSession.findOne({ playerId }).lean<Record<string, unknown>>();
    return doc ? this.mapSession(doc) : null;
  }
  async updateUserSessions(userId: string, patch: Pick<Partial<SessionRecord>, 'nickname' | 'avatarId'>): Promise<void> {
    await Models.GuestSession.updateMany({ linkedUserId: userId }, { $set: patch });
  }
  async revokeUserSessions(userId: string, exceptPlayerId?: string): Promise<void> {
    await Models.GuestSession.updateMany(
      { linkedUserId: userId, revokedAt: null, ...(exceptPlayerId ? { playerId: { $ne: exceptPlayerId } } : {}) },
      { $set: { revokedAt: new Date() } },
    );
  }

  private mapUser(doc: Record<string, unknown>): UserRecord {
    const { _id, __v, ...rest } = doc;
    const user = rest as unknown as UserRecord;
    return { ...user, stats: { ...emptyStats(), ...user.stats } };
  }
  async createUser(rec: UserRecord): Promise<boolean> {
    try {
      await Models.User.create(rec);
      return true;
    } catch (err: unknown) {
      if (typeof err === 'object' && err !== null && 'code' in err && (err as { code?: number }).code === 11000) return false;
      throw err;
    }
  }
  async getUser(userId: string): Promise<UserRecord | null> {
    const doc = await Models.User.findOne({ userId }).lean<Record<string, unknown>>();
    return doc ? this.mapUser(doc) : null;
  }
  async getUserByUsername(username: string): Promise<UserRecord | null> {
    const doc = await Models.User.findOne({ username }).lean<Record<string, unknown>>();
    return doc ? this.mapUser(doc) : null;
  }
  async updateUser(userId: string, patch: Partial<UserRecord>): Promise<UserRecord | null> {
    const doc = await Models.User.findOneAndUpdate({ userId }, { $set: patch }, { new: true }).lean<Record<string, unknown>>();
    return doc ? this.mapUser(doc) : null;
  }
  async deleteUser(userId: string): Promise<void> {
    await Models.Play.deleteMany({ userId });
    await Models.User.deleteOne({ userId });
  }
  async addPlay(rec: PlayRecord): Promise<boolean> {
    try {
      await Models.Play.create({ ...rec, playedAt: new Date(rec.playedAt) });
      return true;
    } catch (err: unknown) {
      if (typeof err === 'object' && err !== null && 'code' in err && (err as { code?: number }).code === 11000) return false;
      throw err;
    }
  }
  async listPlays(userId: string, opts: { limit: number; before?: string; since?: string }): Promise<PlayRecord[]> {
    const at = { ...(opts.before ? { $lt: new Date(opts.before) } : {}), ...(opts.since ? { $gte: new Date(opts.since) } : {}) };
    const docs = await Models.Play.find({ userId, ...(Object.keys(at).length ? { playedAt: at } : {}) })
      .sort({ playedAt: -1 })
      .limit(opts.limit)
      .lean<Array<Record<string, unknown>>>();
    return docs.map(({ _id, __v, ...d }) => ({ ...(d as unknown as PlayRecord), playedAt: (d.playedAt as Date).toISOString() }));
  }
  private rankFilter({ path, week, day, low }: RankQuery, bar: number): Record<string, unknown> {
    return { showOnRanks: true, [`stats.${path}`]: low && bar > 0 ? { $lt: bar, $gt: 0 } : { $gt: bar }, ...(week ? { 'stats.week.key': week } : {}), ...(day ? { 'stats.daily.today.day': day } : {}) };
  }
  async topUsers(q: RankQuery, limit: number): Promise<UserRecord[]> {
    const docs = await Models.User.find(this.rankFilter(q, 0))
      .sort({ [`stats.${q.path}`]: q.low ? 1 : -1, 'stats.xp': -1, createdAt: 1 })
      .limit(limit)
      .lean<Array<Record<string, unknown>>>();
    return docs.map((d) => this.mapUser(d));
  }
  async countUsersAbove(q: RankQuery, value: number): Promise<number> {
    return Models.User.countDocuments(this.rankFilter(q, value));
  }
  async countUsers(): Promise<number> {
    return Models.User.estimatedDocumentCount();
  }
  async listUsers({ q, sort, skip, limit }: PlayerListQuery) {
    // What is typed is looked for as it is, never read as a pattern
    const plain = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const filter = plain ? { $or: [{ username: { $regex: plain, $options: 'i' } }, { displayName: { $regex: plain, $options: 'i' } }] } : {};
    const [total, docs] = await Promise.all([
      Models.User.countDocuments(filter),
      Models.User.aggregate<Record<string, unknown>>([
        { $match: filter },
        { $addFields: { lastPlayedAt: { $max: { $map: { input: { $objectToArray: { $ifNull: ['$stats.games', {}] } }, as: 'g', in: '$$g.v.lastPlayedAt' } } } } },
        { $sort: { [SORT_PATH[sort]]: sort === 'name' ? 1 : -1, username: 1 } },
        { $skip: skip },
        { $limit: limit },
      ]),
    ]);
    return { total, rows: docs.map(({ lastPlayedAt, ...d }) => ({ ...this.mapUser(d), lastPlayedAt: (lastPlayedAt as string | null) || null })) };
  }
  async playerNumbers(since: string, marks: readonly string[]): Promise<PlayerNumbers> {
    const from = new Date(since);
    const day = { $dateToString: { format: '%Y-%m-%d', date: '$playedAt', timezone: '+05:30' } };
    const [total, hidden, joined, plays, daily, ...active] = await Promise.all([
      Models.User.countDocuments({}),
      Models.User.countDocuments({ showOnRanks: false }),
      Models.User.find({ createdAt: { $gte: since } }, { createdAt: 1 }).lean<Array<{ createdAt: string }>>(),
      Models.Play.aggregate<{ _id: { day: string; gameId: GameId; mode: string }; plays: number; timeMs: number }>([
        { $match: { playedAt: { $gte: from } } },
        { $group: { _id: { day, gameId: '$gameId', mode: '$mode' }, plays: { $sum: 1 }, timeMs: { $sum: '$durationMs' } } },
      ]),
      Models.Play.aggregate<{ _id: string; n: number }>([
        { $match: { playedAt: { $gte: from } } },
        { $group: { _id: { day, u: '$userId' } } },
        { $group: { _id: '$_id.day', n: { $sum: 1 } } },
      ]),
      ...marks.map((m) => Models.Play.distinct('userId', { playedAt: { $gte: new Date(m) } }).then((ids) => ids.length)),
    ]);
    const signups: Record<string, number> = {};
    for (const { createdAt } of joined) signups[indiaDay(createdAt)] = (signups[indiaDay(createdAt)] ?? 0) + 1;
    return { total, hidden, signups, plays: plays.map((p) => ({ ...p._id, plays: p.plays, timeMs: p.timeMs })), activeByDay: Object.fromEntries(daily.map((d) => [d._id, d.n])), activeSince: active };
  }
  async countSessions() {
    const open = { revokedAt: null, expiresAt: { $gt: new Date() } };
    const [all, signedIn] = await Promise.all([Models.GuestSession.countDocuments(open), Models.GuestSession.countDocuments({ ...open, linkedUserId: { $exists: true, $ne: null } })]);
    return { guests: all - signedIn, signedIn };
  }
  async listUserSessions(userId: string) {
    const docs = await Models.GuestSession.find({ linkedUserId: userId, revokedAt: null, expiresAt: { $gt: new Date() } }, { expiresAt: 1 }).lean<Array<{ expiresAt: Date }>>();
    return docs.map((d) => ({ expiresAt: d.expiresAt.toISOString() }));
  }
  async listRecentGames(limit: number): Promise<GameRecord[]> {
    // Boards and coming numbers stay where they are
    return Models.GameSession.find({}, { genericState: 0, sequence: 0, nonce: 0, drawnNumbers: 0 }).sort({ startedAt: -1 }).limit(limit).lean<GameRecord[]>();
  }
  async health() {
    const named: Array<[string, { estimatedDocumentCount(): PromiseLike<number> }]> = [['Players', Models.User], ['Finished games', Models.Play], ['Sessions', Models.GuestSession], ['Rooms', Models.Room], ['Matches', Models.GameSession], ['Messages', Models.FeedbackReport], ['Days counted', Models.SiteDay]];
    const [collections, size] = await Promise.all([
      Promise.all(named.map(async ([name, m]) => ({ name, count: await m.estimatedDocumentCount() }))),
      // Some hosts do not let an app ask for this
      Promise.resolve(mongoose.connection.db?.stats()).then((s) => (s ? Number(s.dataSize) + Number(s.indexSize) : null), () => null),
    ]);
    return { bytes: size, collections };
  }
  async listBestVariants(gameId: GameId): Promise<string[]> {
    const rows = await Models.User.aggregate<{ _id: string }>([
      { $match: { showOnRanks: true, [`stats.games.${gameId}.best`]: { $exists: true } } },
      { $project: { best: { $objectToArray: `$stats.games.${gameId}.best` } } },
      { $unwind: '$best' },
      { $group: { _id: '$best.k', n: { $sum: 1 } } },
      { $sort: { n: -1 } },
      { $limit: 60 },
    ]);
    return rows.map((r) => r._id);
  }

  async addSiteCount(day: string, n: SiteCount): Promise<void> {
    const inc: Record<string, number> = {};
    for (const k of ['views', 'visitors', 'plays'] as const) if (n[k]) inc[k] = n[k]!;
    if (n.page) inc[`pages.${n.page}`] = 1;
    if (n.game) inc[`games.${n.game}`] = 1;
    if (n.device) inc[`devices.${n.device}`] = 1;
    await Models.SiteDay.bulkWrite([day, 'total'].map((d) => ({ updateOne: { filter: { day: d }, update: { $inc: inc, $setOnInsert: { since: day } }, upsert: true } })), { ordered: false });
  }
  async markVisitor(key: string): Promise<boolean> {
    const res = await Models.SiteVisitor.updateOne({ key }, { $setOnInsert: { key, at: new Date() } }, { upsert: true });
    return res.upsertedCount > 0;
  }
  async daySalt(day: string, fresh: string): Promise<string> {
    const doc = await Models.SiteSalt.findOneAndUpdate({ day }, { $setOnInsert: { day, salt: fresh, at: new Date() } }, { upsert: true, new: true }).lean<{ salt: string }>();
    return doc!.salt;
  }
  async listSiteDays(days: readonly string[]): Promise<SiteDayRecord[]> {
    const docs = await Models.SiteDay.find({ day: { $in: [...days] } }).lean<Array<Record<string, unknown>>>();
    return docs.map((d) => ({
      day: String(d.day), views: Number(d.views ?? 0), visitors: Number(d.visitors ?? 0), plays: Number(d.plays ?? 0), since: d.since as string | undefined,
      pages: (d.pages as Record<string, number>) ?? {}, games: (d.games as Record<string, number>) ?? {}, devices: (d.devices as Record<string, number>) ?? {},
    }));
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
