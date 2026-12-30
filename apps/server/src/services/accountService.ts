import crypto from 'node:crypto';
import { applyPlay, DEFAULT_USER_PREFERENCES, emptyStats, localDay, MIND_GAMES, titlesFor, weekKey } from '@vinodam/config';
import { generateOpaqueToken, generateSecureCode, hashOpaqueToken, hashPassword, verifyPassword } from '@vinodam/fairness/node';
import type {
  AccountDto,
  GameId,
  LeaderboardDto,
  PlayDto,
  PlayKind,
  PlayerSessionDto,
  ProfileDto,
  PublicPlayerDto,
  PublicProfileDto,
  RankMetric,
  RankPeriod,
  RankRowDto,
  UserPreferences,
} from '@vinodam/shared-types';
import type { DataStore, RankQuery, SessionRecord, UserRecord } from '../db/store.js';
import { AppError } from '../utils/errors.js';
import type { RoomService } from './roomService.js';

const ACCOUNT_SESSION_DAYS = 30;
const RECOVERY_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const RANK_ROWS = 50;
const MAX_FAILED_TRIES = 8;
const TRY_WINDOW_MS = 15 * 60_000;
const DAY = 86_400_000;
/** Games played before signing up, or offline, may arrive this much later */
const LATE_DAYS = 30;
const MAX_GAME_MS = 4 * 3_600_000;

const accountSessionEnd = () => new Date(Date.now() + ACCOUNT_SESSION_DAYS * DAY).toISOString();
/** Typed by hand from a note, so spaces, dashes and small letters do not matter */
const plainCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

export interface OnlineResult {
  gameId: string;
  gameType: GameId;
  startedAt: string;
  completedAt: string;
  variant?: string;
  /** Everyone at the table, bots included */
  players: ReadonlyArray<{ playerId: string; kind: PlayKind; isBot?: boolean }>;
}

export class AccountService {
  private readonly locks = new Map<string, Promise<unknown>>();
  private readonly failedTries = new Map<string, { count: number; resetAt: number }>();
  /** Checked when a username does not exist, so a wrong name takes as long as a wrong password */
  private readonly decoyHash = hashPassword(generateOpaqueToken(16));

  constructor(
    private readonly store: DataStore,
    private readonly roomService: RoomService,
    private readonly admins: ReadonlySet<string> = new Set(),
    /** In production a name on the admin list cannot be signed up for, so its account has to be there first */
    private readonly reserveAdmins = true,
  ) {}

  isAdmin(user: Pick<UserRecord, 'username'>): boolean {
    return this.admins.has(user.username);
  }

  /** For the admin page: the person at this session, once they have typed their password again */
  async confirmAdmin(session: SessionRecord, password: string): Promise<UserRecord> {
    const user = await this.userOf(session);
    if (!this.isAdmin(user)) throw new AppError('NOT_ADMIN', 'This page is only for the people who run the site.', 403);
    return this.confirmed(session, password);
  }

  /* Signing up and in */

  async register(
    guest: SessionRecord | null,
    input: { username: string; password: string; displayName: string; avatarId: string; showOnRanks: boolean; preferences?: Partial<UserPreferences> },
  ): Promise<{ session: PlayerSessionDto; token: string; profile: ProfileDto; recoveryCode: string }> {
    // Otherwise the first to take a name from the admin list would be an admin
    if (this.reserveAdmins && this.admins.has(input.username)) throw new AppError('USERNAME_TAKEN', 'That username is taken. Try another one.', 409);
    const { code, hash } = await this.newRecoveryCode();
    const user: UserRecord = {
      userId: `usr_${crypto.randomBytes(10).toString('hex')}`,
      username: input.username,
      displayName: input.displayName,
      avatarId: input.avatarId,
      banner: 'sky',
      title: null,
      favoriteGameId: null,
      showOnRanks: input.showOnRanks,
      passwordHash: await hashPassword(input.password),
      recoveryHash: hash,
      preferences: { ...DEFAULT_USER_PREFERENCES, ...input.preferences },
      tzOffset: 0,
      stats: emptyStats(),
      createdAt: new Date().toISOString(),
    };
    if (!(await this.store.createUser(user))) {
      throw new AppError('USERNAME_TAKEN', 'That username is taken. Try another one.', 409);
    }
    return { ...(await this.openSession(guest, user)), recoveryCode: code };
  }

  async login(guest: SessionRecord | null, username: string, password: string) {
    const user = await this.checked(username, 'Wrong username or password.', (u) => verifyPassword(password, u.passwordHash));
    return this.openSession(guest, user);
  }

  /** A new password in exchange for the recovery code. The code works once and is replaced. */
  async recover(guest: SessionRecord | null, username: string, code: string, newPassword: string) {
    const user = await this.checked(username, 'That username and recovery code do not match.', (u) => verifyPassword(plainCode(code), u.recoveryHash));
    const next = await this.newRecoveryCode();
    const updated = (await this.store.updateUser(user.userId, { passwordHash: await hashPassword(newPassword), recoveryHash: next.hash }))!;
    await this.store.revokeUserSessions(user.userId);
    return { ...(await this.openSession(guest?.linkedUserId ? null : guest, updated)), recoveryCode: next.code };
  }

  async changePassword(session: SessionRecord, current: string, next: string): Promise<void> {
    const user = await this.confirmed(session, current);
    await this.store.updateUser(user.userId, { passwordHash: await hashPassword(next) });
    await this.store.revokeUserSessions(user.userId, session.playerId);
  }

  async replaceRecoveryCode(session: SessionRecord, password: string): Promise<string> {
    const user = await this.confirmed(session, password);
    const { code, hash } = await this.newRecoveryCode();
    await this.store.updateUser(user.userId, { recoveryHash: hash });
    return code;
  }

  async signOutElsewhere(session: SessionRecord): Promise<void> {
    await this.store.revokeUserSessions((await this.userOf(session)).userId, session.playerId);
  }

  async deleteAccount(session: SessionRecord, password: string): Promise<void> {
    await this.removeUser((await this.confirmed(session, password)).userId);
  }

  async removeUser(userId: string): Promise<void> {
    // In line behind any game still being saved, so nothing is written back after it
    await this.locked(userId, async () => {
      await this.store.revokeUserSessions(userId);
      await this.store.deleteUser(userId);
    });
  }

  /** Keeps people who come back signed in, without a session ever being endless */
  async keepAlive(session: SessionRecord): Promise<SessionRecord> {
    if (!session.linkedUserId || Date.parse(session.expiresAt) - Date.now() > (ACCOUNT_SESSION_DAYS - 3) * DAY) return session;
    return (await this.store.updateSession(session.playerId, { expiresAt: accountSessionEnd() })) ?? session;
  }

  /**
   * Signing in keeps the player's seat: a guest session becomes the account's session, so a room
   * they already joined still knows them. It gets a new token, so nobody who saw the old one gets in.
   * A session that belongs to an account is never handed over.
   */
  private async openSession(guest: SessionRecord | null, user: UserRecord) {
    const link = { linkedUserId: user.userId, role: 'user' as const, nickname: user.displayName, avatarId: user.avatarId, preferences: user.preferences, expiresAt: accountSessionEnd() };
    const token = generateOpaqueToken(32);
    const tokenHash = hashOpaqueToken(token);
    let session = guest && !guest.linkedUserId ? await this.store.updateSession(guest.playerId, { ...link, tokenHash }) : null;
    if (!session) {
      session = { playerId: `ply_${crypto.randomBytes(10).toString('hex')}`, tokenHash, revokedAt: null, ...link };
      await this.store.createSession(session);
    }
    return { session: this.roomService.toSessionDto(session), token, profile: this.toProfile(user) };
  }

  private async newRecoveryCode(): Promise<{ code: string; hash: string }> {
    const raw = generateSecureCode(RECOVERY_ALPHABET, 16);
    return { code: raw.match(/.{4}/g)!.join('-'), hash: await hashPassword(raw) };
  }

  /** Guessing is limited per username, wherever the guesses come from */
  private async checked(username: string, refusal: string, matches: (u: UserRecord) => Promise<boolean>): Promise<UserRecord> {
    const now = Date.now();
    let tries = this.failedTries.get(username);
    if (tries && tries.resetAt <= now) tries = undefined;
    if (tries && tries.count >= MAX_FAILED_TRIES) {
      throw new AppError('TOO_MANY_TRIES', 'Too many wrong tries. Please wait 15 minutes and try again.', 429);
    }
    // Counted before the slow check, so guesses sent all at once are limited too
    const entry = { count: (tries?.count ?? 0) + 1, resetAt: tries?.resetAt ?? now + TRY_WINDOW_MS };
    if (this.failedTries.size > 5000) for (const [k, v] of this.failedTries) if (v.resetAt <= now) this.failedTries.delete(k);
    this.failedTries.set(username, entry);
    const user = await this.store.getUserByUsername(username);
    if (!user) await verifyPassword('none', await this.decoyHash);
    if (!user || !(await matches(user))) throw new AppError('INVALID_CREDENTIALS', refusal, 401);
    this.failedTries.delete(username);
    return user;
  }

  private async confirmed(session: SessionRecord, password: string): Promise<UserRecord> {
    const user = await this.userOf(session);
    return this.checked(user.username, 'That is not your password.', (u) => verifyPassword(password, u.passwordHash));
  }

  /* Profile */

  async userOf(session: SessionRecord): Promise<UserRecord> {
    const user = session.linkedUserId ? await this.store.getUser(session.linkedUserId) : null;
    if (!user) throw new AppError('ACCOUNT_REQUIRED', 'Sign in to your account first.', 403);
    return user;
  }

  async getProfile(session: SessionRecord): Promise<ProfileDto> {
    return this.toProfile(await this.userOf(session));
  }

  async updateAccount(session: SessionRecord, patch: Partial<Pick<UserRecord, 'displayName' | 'avatarId' | 'banner' | 'title' | 'favoriteGameId' | 'favoriteGames' | 'showOnRanks'>>): Promise<ProfileDto> {
    const user = await this.userOf(session);
    if (patch.title && !titlesFor(user.stats).includes(patch.title)) {
      throw new AppError('TITLE_LOCKED', 'You have not earned that title yet.', 400);
    }
    const updated = (await this.store.updateUser(user.userId, patch))!;
    if (patch.displayName || patch.avatarId) {
      await this.store.updateUserSessions(user.userId, { nickname: updated.displayName, avatarId: updated.avatarId });
    }
    return this.toProfile(updated);
  }

  async savePreferences(session: SessionRecord, preferences: UserPreferences | undefined): Promise<void> {
    if (session.linkedUserId && preferences) await this.store.updateUser(session.linkedUserId, { preferences });
  }

  /** Someone who keeps off the ranks also has no public page */
  async getPublicProfile(username: string, viewer: SessionRecord | null): Promise<PublicProfileDto> {
    const user = await this.store.getUserByUsername(username.toLowerCase());
    if (!user || (!user.showOnRanks && viewer?.linkedUserId !== user.userId)) throw new AppError('NOT_FOUND', 'There is no player with that name.', 404);
    return { player: this.toPublic(user), stats: user.stats };
  }

  /* Games */

  /**
   * Games played on the player's own device. Nobody else saw them, so they are only held to what is
   * possible: one game at a time, none in the future, none twice.
   */
  async recordOwnPlays(session: SessionRecord, plays: ReadonlyArray<PlayDto>, tzOffset: number): Promise<{ profile: ProfileDto; counted: string[] }> {
    const { userId } = await this.userOf(session);
    return this.locked(userId, async () => {
      let user = await this.userOf(session);
      const now = Date.now();
      const sorted = [...plays].sort((a, b) => a.playedAt.localeCompare(b.playedAt));
      const from = new Date(Date.parse(sorted[0]!.playedAt) - MAX_GAME_MS).toISOString();
      const spans = (await this.store.listPlays(userId, { limit: 1000, since: from })).map(spanOf);
      const counted: string[] = [];
      for (const p of sorted) {
        const [start, end] = spanOf(p);
        const possible = p.durationMs >= 1000 && end <= now + 2 * 60_000 && end >= now - LATE_DAYS * DAY && !spans.some(([a, b]) => start < b - 2000 && end > a + 2000);
        if (!possible || !(await this.store.addPlay({ ...p, userId }))) continue;
        spans.push([start, end]);
        counted.push(p.id);
        user = { ...user, stats: applyPlay(user.stats, p, localDay(p.playedAt, tzOffset)).stats };
      }
      if (counted.length > 0 || user.tzOffset !== tzOffset) user = (await this.store.updateUser(userId, { stats: user.stats, tzOffset }))!;
      return { profile: this.toProfile(user), counted };
    });
  }

  /** A game the server ran itself. Only a table with two different people counts as playing friends. */
  async recordOnline(result: OnlineResult): Promise<void> {
    const seats = await Promise.all(
      result.players.map(async (p) => ({ ...p, userId: p.isBot ? undefined : (await this.store.getSessionByPlayer(p.playerId))?.linkedUserId })),
    );
    const people = new Set(seats.filter((s) => !s.isBot).map((s) => s.userId ?? s.playerId));
    const durationMs = Math.min(MAX_GAME_MS, Math.max(0, Date.parse(result.completedAt) - Date.parse(result.startedAt)));
    const seen = new Set<string>();
    for (const { userId, kind } of seats) {
      if (!userId || seen.has(userId)) continue;
      seen.add(userId);
      await this.locked(userId, async () => {
        const user = await this.store.getUser(userId);
        if (!user) return;
        const play: PlayDto = {
          id: result.gameId,
          gameId: result.gameType,
          kind,
          mode: people.size > 1 ? 'online' : 'solo',
          variant: result.variant ?? 'Online',
          durationMs,
          playedAt: result.completedAt,
        };
        if (!(await this.store.addPlay({ ...play, userId }))) return;
        await this.store.updateUser(userId, { stats: applyPlay(user.stats, play, localDay(play.playedAt, user.tzOffset)).stats });
      });
    }
  }

  async listPlays(session: SessionRecord, before?: string): Promise<PlayDto[]> {
    const { userId } = await this.userOf(session);
    return (await this.store.listPlays(userId, { limit: 30, before })).map(({ userId: _, ...play }) => play);
  }

  /* Ranks */

  async leaderboard(q: { metric: RankMetric; period: RankPeriod; game?: GameId; variant?: string; day?: string }, viewer: SessionRecord | null): Promise<LeaderboardDto> {
    const { metric, game } = q;
    if (metric === 'daily' || metric === 'rating' || metric === 'dailystreak') return this.puzzles(metric, game, q.day, viewer);
    if (metric === 'fast') return this.fastest(game ?? 'brainvita', q.variant, viewer);
    const inGame = game && ['plays', 'wins', 'time', 'streak'].includes(metric) ? game : null;
    const period: RankPeriod = !inGame && ['xp', 'plays', 'wins', 'time'].includes(metric) ? q.period : 'all';
    const field = { xp: 'xp', plays: 'plays', wins: 'wins', time: 'timeMs', streak: 'bestStreak', online: 'onlineWins' }[metric];
    const query: RankQuery =
      period === 'week'
        ? { path: `week.${field}`, week: weekKey(new Date().toISOString().slice(0, 10)) }
        : { path: inGame ? `games.${inGame}.${field}` : field };
    const read = (u: UserRecord): number =>
      query.week && u.stats.week.key !== query.week
        ? 0
        : Number(query.path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], u.stats) ?? 0);

    return { metric, period, gameId: inGame, ...(await this.rows(query, read, viewer)) };
  }

  /** The puzzles of the day: today's times in one of them or over all ten, the puzzle rank, and the longest runs */
  private async puzzles(metric: 'daily' | 'rating' | 'dailystreak', game: GameId | undefined, asked: string | undefined, viewer: SessionRecord | null): Promise<LeaderboardDto> {
    const one = metric === 'daily' && game && MIND_GAMES.includes(game) ? game : null;
    const day = metric === 'daily' ? asked ?? new Date().toISOString().slice(0, 10) : undefined;
    const query: RankQuery = metric === 'rating' ? { path: 'daily.rating' } : metric === 'dailystreak' ? { path: 'daily.best' } : one ? { path: `daily.today.times.${one}`, day, low: true } : { path: 'daily.today.score', day };
    const read = (u: UserRecord): number => {
      const d = u.stats.daily;
      if (!d) return 0;
      if (metric !== 'daily') return metric === 'rating' ? d.rating : d.best;
      return d.today.day !== day ? 0 : one ? d.today.times[one] ?? 0 : d.today.score;
    };
    const [found, total] = await Promise.all([this.rows(query, read, viewer), this.store.countUsersAbove({ ...query, low: false }, 0)]);
    return { metric, period: 'all', gameId: one, day, total, ...found };
  }

  /** Best times in one game. Only the same setup can be compared, and help does not count. */
  private async fastest(game: GameId, wanted: string | undefined, viewer: SessionRecord | null): Promise<LeaderboardDto> {
    const variants = (await this.store.listBestVariants(game)).filter((v) => !/with (help|hints?)|, again$/.test(v) && (game !== 'brainvita' || v.endsWith('marbles')));
    const variant = wanted && variants.includes(wanted) ? wanted : variants[0] ?? null;
    if (!variant) return { metric: 'fast', period: 'all', gameId: game, variant: null, variants: [], rows: [], me: null };
    const query: RankQuery = { path: `games.${game}.best.${variant}.value`, low: true };
    return { metric: 'fast', period: 'all', gameId: game, variant, variants, ...(await this.rows(query, (u) => u.stats.games[game]?.best[variant]?.value ?? 0, viewer)) };
  }

  private async rows(query: RankQuery, read: (u: UserRecord) => number, viewer: SessionRecord | null): Promise<Pick<LeaderboardDto, 'rows' | 'me'>> {
    const top = await this.store.topUsers(query, RANK_ROWS);
    let rank = 0;
    const rows = top.map((u, i): RankRowDto => {
      // Equal numbers share a place
      if (i === 0 || read(u) !== read(top[i - 1]!)) rank = i + 1;
      return { rank, player: this.toPublic(u), xp: u.stats.xp, value: read(u) };
    });
    const user = viewer?.linkedUserId ? await this.store.getUser(viewer.linkedUserId) : null;
    const mine = user ? read(user) : 0;
    const me = user && user.showOnRanks && mine > 0
      ? { rank: (await this.store.countUsersAbove(query, mine)) + 1, player: this.toPublic(user), xp: user.stats.xp, value: mine }
      : null;
    return { rows, me };
  }

  /* Shapes */

  private toPublic(u: UserRecord): PublicPlayerDto {
    return { username: u.username, displayName: u.displayName, avatarId: u.avatarId, banner: u.banner, title: u.title, favoriteGameId: u.favoriteGameId, joinedAt: u.createdAt };
  }

  private toProfile(u: UserRecord): ProfileDto {
    const account: AccountDto = { ...this.toPublic(u), showOnRanks: u.showOnRanks, favoriteGames: u.favoriteGames ?? [] };
    return { ...(this.isAdmin(u) ? { isAdmin: true as const } : {}), account, stats: u.stats };
  }

  private async locked<T>(userId: string, fn: () => Promise<T>): Promise<T> {
    const run = (this.locks.get(userId) ?? Promise.resolve()).catch(() => {}).then(fn);
    this.locks.set(userId, run);
    try {
      return await run;
    } finally {
      if (this.locks.get(userId) === run) this.locks.delete(userId);
    }
  }
}

const spanOf = (p: PlayDto): [number, number] => [Date.parse(p.playedAt) - p.durationMs, Date.parse(p.playedAt)];
