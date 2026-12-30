import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import type { CookieOptions } from 'express';
import rateLimit from 'express-rate-limit';
import type { z } from 'zod';
import {
  accountUpdateSchema,
  leaderboardQuerySchema,
  loginSchema,
  passwordChangeSchema,
  passwordConfirmSchema,
  playsSchema,
  recoverSchema,
  registerSchema,
  siteStatsQuerySchema,
  visitSchema,
} from '@vinodam/validation';
import type { AppEnv } from '../config/env.js';
import type { DataStore, SessionRecord } from '../db/store.js';
import type { AccountService } from '../services/accountService.js';
import type { SiteStatsService } from '../services/siteStatsService.js';
import type { RoomService } from '../services/roomService.js';
import { AppError } from '../utils/errors.js';
import { extractBearerOrCookie, type AuthedRequest } from './app.js';

const parse = <S extends z.ZodTypeAny>(schema: S, value: unknown): z.output<S> => {
  const res = schema.safeParse(value ?? {});
  if (res.success) return res.data as z.output<S>;
  const issue = res.error.issues[0];
  throw new AppError('VALIDATION_ERROR', issue?.message ?? 'Please check what you entered.', 400, { field: issue?.path[0] });
};

export function createAccountRoutes(deps: {
  env: AppEnv;
  store: DataStore;
  roomService: RoomService;
  accountService: AccountService;
  siteStats: SiteStatsService;
  requireAuth: RequestHandler;
  clientIp: (req: Request) => string;
  sessionCookie: (days?: number) => CookieOptions;
}): Router {
  const { env, store, roomService, accountService, siteStats, requireAuth, clientIp, sessionCookie } = deps;
  const api = Router();

  const handle = (fn: (req: AuthedRequest, res: Response) => Promise<unknown>, status = 200): RequestHandler =>
    (req, res, next: NextFunction) => {
      fn(req, res).then((data) => res.status(status).json({ ok: true, data })).catch(next);
    };

  /** The session a request came with, if any. Signing in works with or without one. */
  const sessionOf = (req: Request): Promise<SessionRecord | null> =>
    roomService.resolveSessionToken(extractBearerOrCookie(req, env.SESSION_COOKIE_NAME));

  // Password checks are slow on purpose, so one address may not ask for many of them
  const passwordLimiter = rateLimit({
    windowMs: 15 * 60_000,
    max: env.NODE_ENV === 'production' ? 40 : 1000,
    keyGenerator: clientIp,
    standardHeaders: true,
    legacyHeaders: false,
    message: { ok: false, error: { code: 'RATE_LIMITED', message: 'Too many tries. Please wait a few minutes.' } },
  });

  /** Hands the browser its new session, and ends the other account's session if it had one */
  const signedIn = async <T extends { token: string }>(res: Response, before: SessionRecord | null, opened: T): Promise<T> => {
    if (before?.linkedUserId) await store.revokeSession(before.tokenHash);
    res.cookie(env.SESSION_COOKIE_NAME, opened.token, sessionCookie(30));
    return opened;
  };

  // Site numbers. Sent as a beacon, so nothing waits for the answer.
  const visitLimiter = rateLimit({ windowMs: 60_000, max: 90, keyGenerator: clientIp, standardHeaders: false, legacyHeaders: false, handler: (_req, res) => void res.status(204).end() });
  api.post('/visits', visitLimiter, (req, res, next) => {
    const visit = visitSchema.safeParse(req.body);
    if (!visit.success) return void res.status(204).end();
    siteStats.record(visit.data, clientIp(req), String(req.headers['user-agent'] ?? '')).then(() => res.status(204).end()).catch(next);
  });
  api.get('/stats/site', handle(async (req) => siteStats.read(parse(siteStatsQuerySchema, req.query).days)));

  api.post('/auth/register', passwordLimiter, handle(async (req, res) => {
    const input = parse(registerSchema, req.body);
    const before = await sessionOf(req);
    return signedIn(res, before, await accountService.register(before, input));
  }, 201));

  api.post('/auth/login', passwordLimiter, handle(async (req, res) => {
    const { username, password } = parse(loginSchema, req.body);
    const before = await sessionOf(req);
    return signedIn(res, before, await accountService.login(before, username, password));
  }));

  api.post('/auth/recover', passwordLimiter, handle(async (req, res) => {
    const { username, recoveryCode, newPassword } = parse(recoverSchema, req.body);
    const before = await sessionOf(req);
    return signedIn(res, before, await accountService.recover(before, username, recoveryCode, newPassword));
  }));

  api.get('/me', requireAuth, handle((req) => accountService.getProfile(req.session!)));

  api.patch('/me', requireAuth, handle((req) => accountService.updateAccount(req.session!, parse(accountUpdateSchema, req.body))));

  api.get('/me/plays', requireAuth, handle((req) => {
    const before = typeof req.query.before === 'string' && !Number.isNaN(Date.parse(req.query.before)) ? new Date(req.query.before).toISOString() : undefined;
    return accountService.listPlays(req.session!, before);
  }));

  api.post('/me/plays', requireAuth, handle((req) => {
    const { plays, tzOffset, sentAt } = parse(playsSchema, req.body);
    const behind = sentAt ? Date.now() - Date.parse(sentAt) : 0;
    const onTime = Math.abs(behind) < 60_000 ? plays : plays.map((p) => ({ ...p, playedAt: new Date(Date.parse(p.playedAt) + behind).toISOString() }));
    return accountService.recordOwnPlays(req.session!, onTime, tzOffset);
  }));

  api.post('/me/password', passwordLimiter, requireAuth, handle(async (req) => {
    const { current, next } = parse(passwordChangeSchema, req.body);
    await accountService.changePassword(req.session!, current, next);
    return { changed: true };
  }));

  api.post('/me/recovery-code', passwordLimiter, requireAuth, handle(async (req) => ({
    recoveryCode: await accountService.replaceRecoveryCode(req.session!, parse(passwordConfirmSchema, req.body).password),
  })));

  api.post('/me/sign-out-others', requireAuth, handle(async (req) => {
    await accountService.signOutElsewhere(req.session!);
    return { signedOut: true };
  }));

  api.post('/me/delete', passwordLimiter, requireAuth, handle(async (req, res) => {
    await accountService.deleteAccount(req.session!, parse(passwordConfirmSchema, req.body).password);
    res.clearCookie(env.SESSION_COOKIE_NAME, sessionCookie());
    return { deleted: true };
  }));

  api.get('/leaderboards', handle(async (req) => accountService.leaderboard(parse(leaderboardQuerySchema, req.query), await sessionOf(req))));

  api.get('/players/:username', handle(async (req) => accountService.getPublicProfile(String(req.params.username), await sessionOf(req))));

  return api;
}
