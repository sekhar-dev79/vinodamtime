import crypto from 'node:crypto';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { verifyLedgerConsistency } from '@vinodam/coin-engine';
import { ADMIN_COOKIE_NAME, GAME_CATALOG } from '@vinodam/config';
import { generateOpaqueToken, hashOpaqueToken, verifyPasswordScrypt } from '@vinodam/fairness/node';
import {
  adminFeedbackStatusSchema,
  adminGameAvailabilitySchema,
  adminLoginSchema,
  createRoomSchema,
  feedbackSchema,
  gameIdSchema,
  guestSessionCreateSchema,
  joinRoomSchema,
  profileUpdateSchema,
  roomCodeSchema,
  spectatorCodeSchema,
} from '@vinodam/validation';
import type { GameId } from '@vinodam/shared-types';
import type { AppEnv } from '../config/env.js';
import type { DataStore, SessionRecord } from '../db/store.js';
import type { AccountService } from '../services/accountService.js';
import type { JaldiService } from '../services/jaldiService.js';
import { SiteStatsService } from '../services/siteStatsService.js';
import type { RoomService } from '../services/roomService.js';
import { AppError, toErrorResponse } from '../utils/errors.js';
import type { AppLogger } from '../utils/logger.js';
import { createAccountRoutes } from './accountRoutes.js';

export interface AuthedRequest extends Request {
  session?: SessionRecord;
  sessionToken?: string;
}

export function extractBearerOrCookie(req: Request, cookieName: string): string | null {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    if (token.length >= 16) return token;
  }
  const cookies = req.cookies as Record<string, string | undefined> | undefined;
  return cookies?.[cookieName] ?? null;
}

export function createExpressApp(deps: {
  env: AppEnv;
  logger: AppLogger;
  store: DataStore;
  roomService: RoomService;
  jaldiService: JaldiService;
  accountService: AccountService;
  onRoomUpdated?: (roomCode: string) => void;
}) {
  const { env, logger, store, roomService, jaldiService, accountService } = deps;
  const app = express();
  const startedAt = Date.now();
  const sessionCookie = (days?: number) => ({
    httpOnly: true,
    sameSite: env.SESSION_COOKIE_SECURE ? ('none' as const) : ('lax' as const),
    secure: env.SESSION_COOKIE_SECURE,
    path: '/',
    ...(days ? { maxAge: days * 24 * 3600_000 } : {}),
  });
  // In production every request comes through the host's Cloudflare, which writes this header itself.
  // Without it all players would share one limit: the address of the proxy.
  const clientIp = (req: Request): string => {
    const cf = env.NODE_ENV === 'production' ? req.headers['cf-connecting-ip'] : undefined;
    return typeof cf === 'string' && cf ? cf : (req.ip ?? 'unknown');
  };
  const adminTokenHashes = new Map<string, { email: string; expiresAt: number }>();

  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true);
        if (env.corsOriginList.includes(origin) || env.NODE_ENV !== 'production') {
          return cb(null, true);
        }
        // Allow Vercel preview URLs specifically for this project when deployed on Vercel
        if (/^https:\/\/vinodamtime(-[a-z0-9-]+)?\.vercel\.app$/.test(origin)) {
          return cb(null, true);
        }
        return cb(new Error('Not allowed by CORS'));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '256kb' }));
  app.use(cookieParser());

  app.use(
    rateLimit({
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      max: env.RATE_LIMIT_MAX_REQUESTS,
      keyGenerator: clientIp,
      standardHeaders: true,
      legacyHeaders: false,
      message: { ok: false, error: { code: 'RATE_LIMITED', message: 'Too many requests. Please slow down.' } },
    }),
  );

  const joinLimiter = rateLimit({
    windowMs: 60_000,
    max: env.ROOM_JOIN_LIMIT_MAX,
    keyGenerator: clientIp,
    standardHeaders: true,
    legacyHeaders: false,
    message: { ok: false, error: { code: 'RATE_LIMITED', message: 'Too many room join attempts.' } },
  });

  const requireAuth = async (req: AuthedRequest, _res: Response, next: NextFunction) => {
    try {
      const token = extractBearerOrCookie(req, env.SESSION_COOKIE_NAME);
      const session = await roomService.resolveSessionToken(token);
      if (!session) throw new AppError('UNAUTHORIZED', 'Please pick a nickname to continue.', 401);
      req.session = await accountService.keepAlive(session);
      req.sessionToken = token ?? undefined;
      next();
    } catch (err) {
      next(err);
    }
  };

  const requireAdmin = (req: Request, _res: Response, next: NextFunction) => {
    const token = extractBearerOrCookie(req, ADMIN_COOKIE_NAME);
    if (!token) return next(new AppError('ADMIN_UNAUTHORIZED', 'Administrator login required.', 401));
    const hash = hashOpaqueToken(token);
    const entry = adminTokenHashes.get(hash);
    if (!entry || entry.expiresAt <= Date.now()) {
      return next(new AppError('ADMIN_UNAUTHORIZED', 'Administrator session expired.', 401));
    }
    (req as Request & { adminEmail?: string }).adminEmail = entry.email;
    next();
  };

  const api = express.Router();

  // Health & catalog
  api.get('/health', (_req, res) => {
    res.json({
      ok: true,
      data: {
        status: 'ok',
        storageMode: store.mode,
        uptimeSec: Math.round((Date.now() - startedAt) / 1000),
        gamesCount: GAME_CATALOG.length,
      },
    });
  });

  api.get('/games', async (_req, res, next) => {
    try {
      const availability = await store.getGameAvailabilityMap();
      const items = GAME_CATALOG.map((g) => ({
        ...g,
        status: availability[g.id] === false ? 'disabled' : g.status,
      }));
      res.json({ ok: true, data: items });
    } catch (err) {
      next(err);
    }
  });

  api.get('/games/:gameId', async (req, res, next) => {
    try {
      const gameId = gameIdSchema.parse(req.params.gameId);
      const item = GAME_CATALOG.find((g) => g.id === gameId);
      if (!item) throw new AppError('NOT_FOUND', 'Game not found.', 404);
      res.json({ ok: true, data: item });
    } catch (err) {
      next(err);
    }
  });

  // Guest session
  api.post('/auth/guest', async (req, res, next) => {
    try {
      const parsed = guestSessionCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError('VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Invalid profile.', 400, parsed.error.flatten());
      }
      const { session, token } = await roomService.createGuestSession(parsed.data);
      res.cookie(env.SESSION_COOKIE_NAME, token, sessionCookie(env.SESSION_TTL_HOURS / 24));
      res.status(201).json({ ok: true, data: { session, token } });
    } catch (err) {
      next(err);
    }
  });

  api.get('/auth/session', requireAuth, (req: AuthedRequest, res) => {
    res.json({ ok: true, data: roomService.toSessionDto(req.session!) });
  });

  api.patch('/auth/profile', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const parsed = profileUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError('VALIDATION_ERROR', 'Invalid profile update.', 400, parsed.error.flatten());
      }
      const { preferences, nickname, avatarId } = parsed.data;
      // An account keeps its own name and character, and the same settings on every device
      if (req.session!.linkedUserId && (nickname || avatarId)) {
        await accountService.updateAccount(req.session!, { ...(nickname ? { displayName: nickname } : {}), ...(avatarId ? { avatarId } : {}) });
      }
      const updated = await roomService.updateProfile(req.session!, parsed.data);
      if (preferences) await accountService.savePreferences(req.session!, updated.preferences);
      res.json({ ok: true, data: updated });
    } catch (err) {
      next(err);
    }
  });

  api.post('/auth/logout', async (req, res, next) => {
    try {
      const token = extractBearerOrCookie(req, env.SESSION_COOKIE_NAME);
      if (token) await store.revokeSession(hashOpaqueToken(token));
      res.clearCookie(env.SESSION_COOKIE_NAME, sessionCookie());
      res.json({ ok: true, data: { loggedOut: true } });
    } catch (err) {
      next(err);
    }
  });

  api.use(createAccountRoutes({ env, store, roomService, accountService, siteStats: new SiteStatsService(store, env.NODE_ENV !== 'production'), requireAuth, clientIp, sessionCookie }));

  // Rooms
  api.post('/rooms', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const parsed = createRoomSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError('VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Invalid room data.', 400, parsed.error.flatten());
      }
      const room = await roomService.createRoom(req.session!, parsed.data);
      res.status(201).json({ ok: true, data: room });
    } catch (err) {
      next(err);
    }
  });

  api.get('/rooms/:roomCode', async (req: AuthedRequest, res, next) => {
    try {
      const parsedCode = roomCodeSchema.safeParse(req.params.roomCode);
      if (!parsedCode.success) throw new AppError('INVALID_ROOM_CODE', 'Enter a valid 6-character room code.', 400);
      const token = extractBearerOrCookie(req, env.SESSION_COOKIE_NAME);
      const session = await roomService.resolveSessionToken(token);
      if (session) {
        const mem = await store.getMembership(parsedCode.data, session.playerId);
        if (mem && !mem.removedAt) {
          const room = await roomService.buildRoomDto(parsedCode.data);
          res.json({ ok: true, data: room });
          return;
        }
      }
      const preview = await roomService.getPublicRoomPreview(parsedCode.data);
      res.json({ ok: true, data: preview });
    } catch (err) {
      next(err);
    }
  });

  api.post('/rooms/:roomCode/join', joinLimiter, requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const parsedCode = roomCodeSchema.safeParse(req.params.roomCode);
      if (!parsedCode.success) throw new AppError('INVALID_ROOM_CODE', 'Enter a valid 6-character room code.', 400);
      const parsedBody = joinRoomSchema.safeParse(req.body ?? {});
      if (!parsedBody.success) throw new AppError('VALIDATION_ERROR', 'Invalid join request.', 400);
      const room = await roomService.joinRoom(req.session!, parsedCode.data, parsedBody.data.password);
      deps.onRoomUpdated?.(room.roomCode);
      res.json({ ok: true, data: room });
    } catch (err) {
      next(err);
    }
  });

  api.post('/rooms/:roomCode/leave', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const parsedCode = roomCodeSchema.safeParse(req.params.roomCode);
      if (!parsedCode.success) throw new AppError('INVALID_ROOM_CODE', 'Invalid room code.', 400);
      await roomService.leaveRoom(req.session!, parsedCode.data);
      deps.onRoomUpdated?.(parsedCode.data);
      res.json({ ok: true, data: { left: true } });
    } catch (err) {
      next(err);
    }
  });

  // Read-only spectator snapshot (ZERO tokens, ZERO future numbers)
  api.get('/spectate/:spectatorCode', async (req, res, next) => {
    try {
      const parsed = spectatorCodeSchema.safeParse(req.params.spectatorCode);
      if (!parsed.success) throw new AppError('INVALID_CODE', 'Invalid spectator code.', 400);
      const snap = await roomService.buildSpectatorSnapshot(parsed.data);
      res.json({ ok: true, data: snap });
    } catch (err) {
      next(err);
    }
  });

  // Results, Fairness & Ledger
  api.get('/results/:gameId', async (req, res, next) => {
    try {
      const result = await store.getResult(req.params.gameId);
      if (!result) throw new AppError('NOT_FOUND', 'Game results are not available yet.', 404);
      res.json({ ok: true, data: result });
    } catch (err) {
      next(err);
    }
  });

  api.get('/fairness/:gameId', async (req, res, next) => {
    try {
      const proof = await jaldiService.getFairnessProof(req.params.gameId);
      res.json({ ok: true, data: proof });
    } catch (err) {
      next(err);
    }
  });

  api.get('/ledger/:roomCode', requireAuth, async (req: AuthedRequest, res, next) => {
    try {
      const parsedCode = roomCodeSchema.safeParse(req.params.roomCode);
      if (!parsedCode.success) throw new AppError('INVALID_ROOM_CODE', 'Invalid room code.', 400);
      const ledger = await roomService.getRoomLedger(parsedCode.data, req.session!.playerId);
      res.json({ ok: true, data: ledger });
    } catch (err) {
      next(err);
    }
  });

  // Feedback
  api.post('/feedback', async (req, res, next) => {
    try {
      const parsed = feedbackSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError('VALIDATION_ERROR', parsed.error.issues[0]?.message ?? 'Invalid feedback.', 400);
      }
      const reportId = `fb_${crypto.randomBytes(6).toString('hex')}`;
      await store.createFeedback({
        reportId,
        category: parsed.data.category,
        message: parsed.data.message,
        contactEmail: parsed.data.contactEmail ?? '',
        status: 'new',
        createdAt: new Date().toISOString(),
      });
      res.status(201).json({ ok: true, data: { reportId } });
    } catch (err) {
      next(err);
    }
  });

  // Admin RBAC (ZERO outcome manipulation endpoints!)
  api.post('/admin/login', joinLimiter, (req, res, next) => {
    try {
      const parsed = adminLoginSchema.safeParse(req.body);
      if (!parsed.success) throw new AppError('VALIDATION_ERROR', 'Valid email and password required.', 400);
      const emailOk = parsed.data.email.toLowerCase() === env.ADMIN_EMAIL.toLowerCase();
      let passOk = false;
      if (env.ADMIN_PASSWORD_HASH) {
        passOk = verifyPasswordScrypt(parsed.data.password, env.ADMIN_PASSWORD_HASH);
      } else if (env.NODE_ENV !== 'production' && env.ADMIN_DEV_PASSWORD) {
        passOk = parsed.data.password === env.ADMIN_DEV_PASSWORD;
      } else {
        throw new AppError(
          'ADMIN_NOT_CONFIGURED',
          'Set ADMIN_PASSWORD_HASH (or ADMIN_DEV_PASSWORD in development) to enable admin sign-in.',
          503,
        );
      }
      if (!emailOk || !passOk) {
        throw new AppError('INVALID_CREDENTIALS', 'Invalid administrator credentials.', 401);
      }
      const token = generateOpaqueToken(32);
      adminTokenHashes.set(hashOpaqueToken(token), {
        email: env.ADMIN_EMAIL,
        expiresAt: Date.now() + 8 * 3600_000,
      });
      res.cookie(ADMIN_COOKIE_NAME, token, {
        httpOnly: true,
        sameSite: env.SESSION_COOKIE_SECURE ? 'none' : 'lax',
        secure: env.SESSION_COOKIE_SECURE,
        maxAge: 8 * 3600_000,
        path: '/',
      });
      res.json({ ok: true, data: { email: env.ADMIN_EMAIL, token } });
    } catch (err) {
      next(err);
    }
  });

  api.get('/admin/overview', requireAdmin, async (_req, res, next) => {
    try {
      const activeRooms = await store.listActiveRooms();
      const activeSessions = await store.countActiveSessions();
      const completedGames = await store.listCompletedGamesCount();
      const usageByGame = await store.listActiveGameCountByType();
      const feedback = await store.listFeedback();
      const coinRooms = await store.listAllCoinRooms();
      let ledgerIssues = 0;
      for (const rc of coinRooms) {
        const check = verifyLedgerConsistency(
          await store.listCoinAccounts(rc),
          await store.listCoinTransactions(rc),
        );
        if (!check.consistent) ledgerIssues += check.errors.length;
      }
      res.json({
        ok: true,
        data: {
          storageMode: store.mode,
          activeRooms: activeRooms.length,
          activeSessions,
          completedGames,
          usageByGame,
          openFeedback: feedback.filter((f) => f.status === 'new').length,
          ledgerIssues,
          uptimeSec: Math.round((Date.now() - startedAt) / 1000),
        },
      });
    } catch (err) {
      next(err);
    }
  });

  api.get('/admin/rooms', requireAdmin, async (_req, res, next) => {
    try {
      const rooms = await store.listActiveRooms();
      const out = await Promise.all(
        rooms.map(async (r) => ({
          roomCode: r.roomCode,
          name: r.name,
          status: r.status,
          selectedGameId: r.selectedGameId,
          playerCount: (await store.listMemberships(r.roomCode)).length,
          maxPlayers: r.maxPlayers,
          locked: r.locked,
          createdAt: r.createdAt,
        })),
      );
      res.json({ ok: true, data: out });
    } catch (err) {
      next(err);
    }
  });

  api.patch('/admin/games/:gameId/availability', requireAdmin, async (req, res, next) => {
    try {
      const gameId = gameIdSchema.parse(req.params.gameId) as GameId;
      const parsed = adminGameAvailabilitySchema.safeParse(req.body);
      if (!parsed.success) throw new AppError('VALIDATION_ERROR', 'enabled boolean required.', 400);
      const adminEmail = (req as Request & { adminEmail?: string }).adminEmail ?? 'admin';
      await store.setGameAvailability(gameId, parsed.data.enabled, adminEmail);
      await store.appendAuditLog({
        logId: `log_${crypto.randomBytes(6).toString('hex')}`,
        adminId: adminEmail,
        action: parsed.data.enabled ? 'ENABLE_GAME' : 'DISABLE_GAME',
        targetType: 'game',
        targetId: gameId,
        details: { enabled: parsed.data.enabled },
        createdAt: new Date().toISOString(),
      });
      res.json({ ok: true, data: { gameId, enabled: parsed.data.enabled } });
    } catch (err) {
      next(err);
    }
  });

  api.get('/admin/feedback', requireAdmin, async (_req, res, next) => {
    try {
      res.json({ ok: true, data: await store.listFeedback() });
    } catch (err) {
      next(err);
    }
  });

  api.patch('/admin/feedback/:id', requireAdmin, async (req, res, next) => {
    try {
      const id = req.params.id ?? '';
      const parsed = adminFeedbackStatusSchema.safeParse(req.body);
      if (!parsed.success) throw new AppError('VALIDATION_ERROR', 'Invalid status.', 400);
      const updated = await store.updateFeedbackStatus(id, parsed.data.status);
      if (!updated) throw new AppError('NOT_FOUND', 'Feedback item not found.', 404);
      const adminEmail = (req as Request & { adminEmail?: string }).adminEmail ?? 'admin';
      await store.appendAuditLog({
        logId: `log_${crypto.randomBytes(6).toString('hex')}`,
        adminId: adminEmail,
        action: 'UPDATE_FEEDBACK_STATUS',
        targetType: 'feedback',
        targetId: id,
        details: { status: parsed.data.status },
        createdAt: new Date().toISOString(),
      });
      res.json({ ok: true, data: updated });
    } catch (err) {
      next(err);
    }
  });

  api.get('/admin/audit-logs', requireAdmin, async (_req, res, next) => {
    try {
      res.json({ ok: true, data: await store.listAuditLogs(100) });
    } catch (err) {
      next(err);
    }
  });

  api.get('/admin/ledger-check', requireAdmin, async (_req, res, next) => {
    try {
      const coinRooms = await store.listAllCoinRooms();
      const results = [];
      for (const rc of coinRooms) {
        const check = verifyLedgerConsistency(
          await store.listCoinAccounts(rc),
          await store.listCoinTransactions(rc),
        );
        results.push({ roomCode: rc, ...check });
      }
      res.json({ ok: true, data: results });
    } catch (err) {
      next(err);
    }
  });

  app.use('/api/v1', api);

  app.use((_req, _res, next) => {
    next(new AppError('NOT_FOUND', 'Endpoint not found.', 404));
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const mapped = toErrorResponse(err);
    if (mapped.statusCode >= 500) {
      logger.error({ err }, 'Unhandled HTTP error');
    }
    res.status(mapped.statusCode).json(mapped.body);
  });

  return app;
}
