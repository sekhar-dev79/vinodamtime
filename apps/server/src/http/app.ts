import crypto from 'node:crypto';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { GAME_CATALOG } from '@vinodam/config';
import {
  createRoomSchema,
  feedbackSchema,
  gameIdSchema,
  guestSessionCreateSchema,
  joinRoomSchema,
  profileUpdateSchema,
  roomCodeSchema,
  spectatorCodeSchema,
} from '@vinodam/validation';
import { hashOpaqueToken } from '@vinodam/fairness/node';
import type { AppEnv } from '../config/env.js';
import type { DataStore, SessionRecord } from '../db/store.js';
import type { AccountService } from '../services/accountService.js';
import type { JaldiService } from '../services/jaldiService.js';
import { SiteStatsService } from '../services/siteStatsService.js';
import type { RoomService } from '../services/roomService.js';
import { AppError, toErrorResponse } from '../utils/errors.js';
import type { AppLogger } from '../utils/logger.js';
import { createAccountRoutes } from './accountRoutes.js';
import { createAdminRoutes } from './adminRoutes.js';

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
  /** How many browsers have a live connection */
  connections?: () => number;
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

  const siteStats = new SiteStatsService(store, env.NODE_ENV !== 'production');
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

  api.use(createAccountRoutes({ env, store, roomService, accountService, siteStats, requireAuth, clientIp, sessionCookie }));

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

  api.use('/admin', createAdminRoutes({ env, store, accountService, siteStats, requireAuth: requireAuth as express.RequestHandler, clientIp, connections: deps.connections ?? (() => 0), onRoomUpdated: deps.onRoomUpdated }));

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
