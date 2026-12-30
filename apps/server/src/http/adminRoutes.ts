import crypto from 'node:crypto';
import { Router, type NextFunction, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import type { Request, RequestHandler } from 'express';
import type { z } from 'zod';
import { verifyLedgerConsistency } from '@vinodam/coin-engine';
import { dailyOf, GAME_CATALOG, liveDailyStreak } from '@vinodam/config';
import { generateOpaqueToken, hashOpaqueToken } from '@vinodam/fairness/node';
import type { AdminGameDto, AdminHealthDto, AdminLogDto, AdminMatchDto, AdminMessageDto, AdminOverviewDto, AdminPlayerDetailDto, AdminPlayerDto, AdminRoomDto, GameId } from '@vinodam/shared-types';
import { adminDaysSchema, adminDeleteSchema, adminFeedbackStatusSchema, adminGameAvailabilitySchema, adminPlayerPatchSchema, adminPlayersSchema, gameIdSchema, passwordConfirmSchema, roomCodeSchema } from '@vinodam/validation';
import type { AppEnv } from '../config/env.js';
import type { DataStore, ListedUser, UserRecord } from '../db/store.js';
import type { AccountService } from '../services/accountService.js';
import { indiaDayOf, type SiteStatsService } from '../services/siteStatsService.js';
import { AppError } from '../utils/errors.js';
import type { AuthedRequest } from './app.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** The page asks for the password again after this long */
const OPEN_MS = 4 * HOUR;
/** Midnight in India at the start of a day */
const startOf = (day: string): string => new Date(Date.parse(`${day}T00:00:00Z`) - 5.5 * HOUR).toISOString();

const parse = <S extends z.ZodTypeAny>(schema: S, value: unknown): z.output<S> => {
  const res = schema.safeParse(value ?? {});
  if (res.success) return res.data as z.output<S>;
  throw new AppError('VALIDATION_ERROR', res.error.issues[0]?.message ?? 'Please check what you entered.', 400);
};

type AdminRequest = AuthedRequest & { admin?: UserRecord };

/**
 * Everything the people who run the site can see and do. It takes three things: being signed in, a username on the
 * server's own list, and the password typed again. Boards, coming numbers, passwords and session keys are never sent.
 */
export function createAdminRoutes(deps: {
  env: AppEnv;
  store: DataStore;
  accountService: AccountService;
  siteStats: SiteStatsService;
  requireAuth: RequestHandler;
  clientIp: (req: Request) => string;
  connections: () => number;
  onRoomUpdated?: (roomCode: string) => void;
}): Router {
  const { env, store, accountService, siteStats, requireAuth, clientIp } = deps;
  const api = Router();
  const startedAt = Date.now();
  const open = new Map<string, { userId: string; expiresAt: number }>();

  const handle = (fn: (req: AdminRequest, res: Response) => Promise<unknown>): RequestHandler =>
    (req, res, next: NextFunction) => { fn(req as AdminRequest, res).then((data) => res.set('Cache-Control', 'no-store').json({ ok: true, data })).catch(next); };

  const limiter = rateLimit({
    windowMs: 15 * 60_000,
    max: env.NODE_ENV === 'production' ? 20 : 1000,
    keyGenerator: clientIp,
    standardHeaders: true,
    legacyHeaders: false,
    message: { ok: false, error: { code: 'RATE_LIMITED', message: 'Too many tries. Please wait a few minutes.' } },
  });

  api.post('/enter', limiter, requireAuth, handle(async (req) => {
    const admin = await accountService.confirmAdmin(req.session!, parse(passwordConfirmSchema, req.body).password);
    for (const [k, v] of open) if (v.expiresAt <= Date.now()) open.delete(k);
    const key = generateOpaqueToken(32);
    const expiresAt = Date.now() + OPEN_MS;
    open.set(hashOpaqueToken(key), { userId: admin.userId, expiresAt });
    await log(admin, 'ENTER', 'site', 'admin', {});
    return { key, expiresAt: new Date(expiresAt).toISOString() };
  }));

  // From here on every request is checked anew, so a name taken off the list is out at once
  api.use(requireAuth, (req: AdminRequest, _res, next) => {
    const key = req.headers['x-admin-key'];
    const entry = typeof key === 'string' ? open.get(hashOpaqueToken(key)) : undefined;
    if (!entry || entry.expiresAt <= Date.now()) return next(new AppError('ADMIN_LOCKED', 'Enter your password to open this page.', 401));
    accountService.userOf(req.session!).then((user) => {
      if (user.userId !== entry.userId || !accountService.isAdmin(user)) throw new AppError('NOT_ADMIN', 'This page is only for the people who run the site.', 403);
      req.admin = user;
      next();
    }).catch(next);
  });

  const log = (admin: UserRecord, action: string, targetType: string, targetId: string, details: Record<string, unknown>) =>
    store.appendAuditLog({ logId: `log_${crypto.randomBytes(6).toString('hex')}`, adminId: admin.username, action, targetType, targetId, details, createdAt: new Date().toISOString() });

  /* Looking */

  const daysBack = (n: number): string[] => Array.from({ length: n }, (_, i) => indiaDayOf(Date.now() - (n - 1 - i) * DAY));
  const add = (into: Record<string, number>, from: Record<string, number>) => { for (const [k, v] of Object.entries(from)) into[k] = (into[k] ?? 0) + v; };
  const ranked = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]);

  api.get('/overview', handle(async (req): Promise<AdminOverviewDto> => {
    const { days: n } = parse(adminDaysSchema, req.query);
    const days = daysBack(n);
    const back = (k: number) => startOf(indiaDayOf(Date.now() - (k - 1) * DAY));
    const [site, live, people, week, sessions, rooms, messages] = await Promise.all([
      store.listSiteDays([...days, 'total']), siteStats.read(7), store.playerNumbers(startOf(days[0]!), [back(1), back(7), back(30)]),
      n < 7 ? store.playerNumbers(back(7), []) : null, store.countSessions(), store.listActiveRooms(), store.listFeedback(),
    ]);
    const byDay = new Map(site.map((d) => [d.day, d]));
    const total = byDay.get('total');
    const [pages, games, devices]: Array<Record<string, number>> = [{}, {}, {}];
    for (const d of days) { const rec = byDay.get(d); if (rec) { add(pages!, rec.pages); add(games!, rec.games); add(devices!, rec.devices); } }
    const byGame: Record<string, { plays: number; timeMs: number }> = {};
    const byMode: Record<string, number> = {};
    const playsOn: Record<string, number> = {};
    for (const p of people.plays) {
      const g = (byGame[p.gameId] ??= { plays: 0, timeMs: 0 });
      g.plays += p.plays;
      g.timeMs += p.timeMs;
      add(byMode, { [p.mode]: p.plays });
      add(playsOn, { [p.day]: p.plays });
    }
    const joined = (week ?? people).signups;
    return {
      days: days.map((day) => ({ day, views: byDay.get(day)?.views ?? 0, visitors: byDay.get(day)?.visitors ?? 0, starts: byDay.get(day)?.plays ?? 0, signups: people.signups[day] ?? 0, active: people.activeByDay[day] ?? 0, plays: playsOn[day] ?? 0 })),
      now: { visitors: live.now, connections: deps.connections(), rooms: rooms.length, gamesRunning: rooms.filter((r) => r.activeGameId).length, ...sessions },
      players: { total: people.total, hidden: people.hidden, newToday: joined[indiaDayOf(Date.now())] ?? 0, newWeek: daysBack(7).reduce((s, d) => s + (joined[d] ?? 0), 0), activeToday: people.activeSince[0]!, activeWeek: people.activeSince[1]!, activeMonth: people.activeSince[2]! },
      site: { since: total?.since ?? days[days.length - 1]!, views: total?.views ?? 0, visitors: total?.visitors ?? 0, starts: total?.plays ?? 0 },
      finished: { total: Object.values(playsOn).reduce((a, b) => a + b, 0), timeMs: Object.values(byGame).reduce((a, g) => a + g.timeMs, 0), byGame: Object.entries(byGame).map(([gameId, g]) => ({ gameId: gameId as GameId, ...g })).sort((a, b) => b.plays - a.plays), byMode },
      started: ranked(games!).map(([gameId, plays]) => ({ gameId: gameId as GameId, plays })),
      pages: ranked(pages!).map(([page, views]) => ({ page, views })),
      devices: { phone: devices!.phone ?? 0, tablet: devices!.tablet ?? 0, computer: devices!.computer ?? 0 },
      openMessages: messages.filter((m) => m.status === 'new').length,
    };
  }));

  api.get('/health', handle(async (): Promise<AdminHealthDto> => {
    const t = performance.now();
    await store.getUserByUsername('-');
    const databaseMs = Math.round(performance.now() - t);
    const { bytes, collections } = await store.health();
    let ledgerIssues = 0;
    for (const rc of await store.listAllCoinRooms()) {
      const check = verifyLedgerConsistency(await store.listCoinAccounts(rc), await store.listCoinTransactions(rc));
      if (!check.consistent) ledgerIssues += check.errors.length;
    }
    return { uptimeSec: Math.round((Date.now() - startedAt) / 1000), storage: store.mode, databaseMs, databaseBytes: bytes, collections, memoryMb: Math.round(process.memoryUsage().rss / 1_048_576), node: process.version, version: env.RENDER_GIT_COMMIT?.slice(0, 7) ?? null, ledgerIssues };
  }));

  const toPlayer = (u: ListedUser): AdminPlayerDto => {
    const daily = dailyOf(u.stats);
    // Their own midnight ends their day
    const today = new Date(Date.now() - u.tzOffset * 60_000).toISOString().slice(0, 10);
    return {
      username: u.username, displayName: u.displayName, avatarId: u.avatarId, joinedAt: u.createdAt, lastPlayedAt: u.lastPlayedAt, showOnRanks: u.showOnRanks, isAdmin: accountService.isAdmin(u),
      xp: u.stats.xp, plays: u.stats.plays, wins: u.stats.wins, timeMs: u.stats.timeMs, dailyStreak: liveDailyStreak(daily, today), puzzles: daily.solved, rating: daily.rating,
    };
  };
  api.get('/players', handle(async (req) => {
    const { total, rows } = await store.listUsers(parse(adminPlayersSchema, req.query));
    return { total, rows: rows.map(toPlayer) };
  }));

  const find = async (name: unknown): Promise<UserRecord> => {
    const user = await store.getUserByUsername(String(name).toLowerCase());
    if (!user) throw new AppError('NOT_FOUND', 'There is no player with that name.', 404);
    return user;
  };
  const detail = async (user: UserRecord): Promise<AdminPlayerDetailDto> => {
    const [plays, sessions] = await Promise.all([store.listPlays(user.userId, { limit: 60 }), store.listUserSessions(user.userId)]);
    return { player: toPlayer({ ...user, lastPlayedAt: plays[0]?.playedAt ?? null }), stats: user.stats, favoriteGames: user.favoriteGames ?? [], tzOffset: user.tzOffset, sessions, plays: plays.map(({ userId: _, ...p }) => p) };
  };
  api.get('/players/:username', handle(async (req) => detail(await find(req.params.username))));

  const nicknames = async (roomCode: string) => new Map((await store.listMemberships(roomCode, true)).map((m) => [m.playerId, m.nickname]));
  api.get('/rooms', handle(async (): Promise<{ rooms: AdminRoomDto[]; matches: AdminMatchDto[] }> => {
    const [rooms, games] = await Promise.all([store.listActiveRooms(), store.listRecentGames(40)]);
    const names = new Map(await Promise.all([...new Set(games.map((g) => g.roomCode))].map(async (rc) => [rc, await nicknames(rc)] as const)));
    const called = (g: { roomCode: string }, id: string) => names.get(g.roomCode)?.get(id) ?? (id.startsWith('Bot') ? 'Bot' : 'Player');
    return {
      rooms: await Promise.all(rooms.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(async (r) => ({
        roomCode: r.roomCode, name: r.name, status: r.status, gameId: r.selectedGameId, locked: r.locked, createdAt: r.createdAt, expiresAt: r.expiresAt,
        players: (await store.listMemberships(r.roomCode)).map((m) => ({ nickname: m.nickname, isHost: m.playerId === r.hostPlayerId, isConnected: m.isConnected })),
      }))),
      matches: games.map((g) => {
        const ids = g.playerOrder.length ? g.playerOrder : Object.keys(g.contributionsByPlayer ?? {});
        return { gameId: g.gameId, gameType: g.gameType, roomCode: g.roomCode, status: g.status, startedAt: g.startedAt, completedAt: g.completedAt, players: ids.map((id) => called(g, id)), winners: g.winnerPlayerIds.map((id) => called(g, id)) };
      }),
    };
  }));

  api.get('/games', handle(async (): Promise<AdminGameDto[]> => {
    const [on, days, people] = await Promise.all([store.getGameAvailabilityMap(), store.listSiteDays(['total']), store.playerNumbers(new Date(0).toISOString(), [])]);
    const done: Record<string, { n: number; ms: number }> = {};
    for (const p of people.plays) { const d = (done[p.gameId] ??= { n: 0, ms: 0 }); d.n += p.plays; d.ms += p.timeMs; }
    return GAME_CATALOG.map((g) => ({ gameId: g.id, online: g.supportedModes.includes('online_private'), enabled: on[g.id] !== false, started: days[0]?.games[g.id] ?? 0, finished: done[g.id]?.n ?? 0, timeMs: done[g.id]?.ms ?? 0 }));
  }));
  api.get('/messages', handle(async (): Promise<AdminMessageDto[]> =>
    (await store.listFeedback()).map(({ reportId, category, message, contactEmail, status, createdAt }) => ({ reportId, category, message, contactEmail, status, createdAt }))));
  api.get('/log', handle(async (): Promise<AdminLogDto[]> =>
    (await store.listAuditLogs(200)).map(({ logId, adminId, action, targetType, targetId, details, createdAt }) => ({ logId, adminId, action, targetType, targetId, details, createdAt }))));

  /* Doing. Each of these leaves a line in the log. Nothing here can touch a running game's outcome. */

  api.patch('/players/:username', handle(async (req) => {
    const patch = parse(adminPlayerPatchSchema, req.body);
    const user = await find(req.params.username);
    const updated = (await store.updateUser(user.userId, patch))!;
    if (patch.displayName) await store.updateUserSessions(user.userId, { nickname: updated.displayName, avatarId: updated.avatarId });
    await log(req.admin!, 'CHANGE_PLAYER', 'player', user.username, { ...patch, before: { ...(patch.displayName ? { displayName: user.displayName } : {}), ...(patch.showOnRanks === undefined ? {} : { showOnRanks: user.showOnRanks }) } });
    return detail(updated);
  }));
  api.post('/players/:username/sign-out', handle(async (req) => {
    const user = await find(req.params.username);
    // An admin who signs out their own devices stays here
    await store.revokeUserSessions(user.userId, req.session!.playerId);
    await log(req.admin!, 'SIGN_OUT_PLAYER', 'player', user.username, {});
    return detail(user);
  }));
  api.post('/players/:username/delete', handle(async (req) => {
    const user = await find(req.params.username);
    if (parse(adminDeleteSchema, req.body).confirm.trim().toLowerCase() !== user.username) throw new AppError('NOT_CONFIRMED', 'Type the username to delete the account.', 400);
    if (accountService.isAdmin(user)) throw new AppError('IS_ADMIN', 'An admin account cannot be deleted from here.', 400);
    await accountService.removeUser(user.userId);
    await log(req.admin!, 'DELETE_PLAYER', 'player', user.username, { plays: user.stats.plays, joinedAt: user.createdAt });
    return { deleted: true };
  }));

  api.post('/rooms/:roomCode/close', handle(async (req) => {
    const room = await store.getRoom(parse(roomCodeSchema, req.params.roomCode));
    if (!room || room.status === 'CLOSED') throw new AppError('NOT_FOUND', 'That room is closed already.', 404);
    if (room.activeGameId) await store.updateGame(room.activeGameId, { status: 'CANCELLED', completedAt: new Date().toISOString() });
    await store.updateRoom(room.roomCode, { status: 'CLOSED', activeGameId: null, stateVersion: room.stateVersion + 1 });
    deps.onRoomUpdated?.(room.roomCode);
    await log(req.admin!, 'CLOSE_ROOM', 'room', room.roomCode, { name: room.name });
    return { closed: true };
  }));
  api.patch('/games/:gameId', handle(async (req) => {
    const gameId = parse(gameIdSchema, req.params.gameId);
    const { enabled } = parse(adminGameAvailabilitySchema, req.body);
    await store.setGameAvailability(gameId, enabled, req.admin!.username);
    await log(req.admin!, enabled ? 'ENABLE_GAME' : 'DISABLE_GAME', 'game', gameId, {});
    return { gameId, enabled };
  }));
  api.patch('/messages/:id', handle(async (req) => {
    const { status } = parse(adminFeedbackStatusSchema, req.body);
    const updated = await store.updateFeedbackStatus(String(req.params.id), status);
    if (!updated) throw new AppError('NOT_FOUND', 'That message is gone.', 404);
    await log(req.admin!, 'MARK_MESSAGE', 'message', updated.reportId, { status });
    return { status: updated.status };
  }));

  return api;
}
