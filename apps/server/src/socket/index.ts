import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { readInk } from '@vinodam/game-draw-guess';
import type {
  AckCallback,
  ClientToServerEvents,
  ServerToClientEvents,
} from '@vinodam/shared-types';
import {
  roomCodeSchema,
  socketGameActionSchema,
  socketGameConfigureSchema,
  socketGameSelectSchema,
  socketJaldiCallingModeSchema,
  socketJaldiClaimSchema,
  socketJaldiDrawSchema,
  socketJaldiMarkSchema,
  socketReactionSchema,
  socketRoomJoinSchema,
  socketRoomLockSchema,
  socketRoomReadySchema,
  socketRoomTargetSchema,
  socketRoomTicketRequestSchema,
  spectatorCodeSchema,
} from '@vinodam/validation';
import type { AppEnv } from '../config/env.js';
import type { DataStore, GameRecord, SessionRecord } from '../db/store.js';
import type { JaldiService } from '../services/jaldiService.js';
import type { RoomService } from '../services/roomService.js';
import type { TurnGameService } from '../services/turnGameService.js';
import { toErrorResponse } from '../utils/errors.js';
import type { AppLogger } from '../utils/logger.js';

interface SocketData {
  session?: SessionRecord;
  isSpectator?: boolean;
  joinedRooms: Set<string>;
}

function parseCookieHeader(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) return decodeURIComponent(part.slice(idx + 1).trim());
  }
  return null;
}

export function attachSocketServer(deps: {
  httpServer: HttpServer;
  env: AppEnv;
  logger: AppLogger;
  store: DataStore;
  roomService: RoomService;
  jaldiService: JaldiService;
  turnGameService: TurnGameService;
}) {
  const { httpServer, env, logger, store, roomService, jaldiService, turnGameService } = deps;

  const io = new Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(
    httpServer,
    {
      cors: {
        origin: (origin, cb) => {
          if (
            !origin ||
            env.corsOriginList.includes(origin) ||
            env.NODE_ENV !== 'production' ||
            /^https:\/\/vinodamtime(-[a-z0-9-]+)?\.vercel\.app$/.test(origin)
          ) {
            cb(null, true);
          } else {
            cb(new Error('Origin not permitted'));
          }
        },
        credentials: true,
      },
      pingInterval: 15_000,
      pingTimeout: 20_000,
    },
  );

  // Simple sliding-window per-socket rate limiter (generous burst for legitimate rapid manual draws/marks)
  const rateBuckets = new Map<string, { count: number; resetAt: number }>();
  const allowEvent = (socketId: string, maxPer5s = 150): boolean => {
    const now = Date.now();
    const cur = rateBuckets.get(socketId);
    if (!cur || cur.resetAt <= now) {
      rateBuckets.set(socketId, { count: 1, resetAt: now + 5000 });
      return true;
    }
    if (cur.count >= maxPer5s) return false;
    cur.count += 1;
    return true;
  };

  /** A moving pen sends small pieces many times a second, so it is counted apart from everything else */
  const inkBuckets = new Map<string, { count: number; resetAt: number }>();
  const allowInk = (socketId: string): boolean => {
    const now = Date.now();
    const cur = inkBuckets.get(socketId);
    if (!cur || cur.resetAt <= now) { inkBuckets.set(socketId, { count: 1, resetAt: now + 5000 }); return true; }
    return ++cur.count <= 200;
  };

  const broadcastRoom = async (roomCode: string) => {
    const room = await roomService.buildRoomDto(roomCode);
    io.to(`room:${roomCode}`).emit('room:update', room);
    const snap = await roomService.buildSpectatorSnapshot(room.spectatorCode).catch(() => null);
    if (snap) io.to(`spectate:${room.spectatorCode}`).emit('spectate:update', snap);
  };

  const broadcastJaldiProjected = async (roomCode: string, gameId: string) => {
    const sockets = await io.in(`room:${roomCode}`).fetchSockets();
    for (const sock of sockets) {
      const pid = sock.data.session?.playerId;
      if (!pid) continue;
      const state = await jaldiService.getProjectedState(gameId, pid).catch(() => null);
      if (state) sock.emit('game:state', state);
    }
    const room = await store.getRoom(roomCode);
    if (room) {
      const snap = await roomService.buildSpectatorSnapshot(room.spectatorCode).catch(() => null);
      if (snap) io.to(`spectate:${room.spectatorCode}`).emit('spectate:update', snap);
    }
  };

  const broadcastTurnGame = async (game: GameRecord) => {
    if (turnGameService.needsPerPlayerSanitization(game.gameType)) {
      for (const s of await io.in(`room:${game.roomCode}`).fetchSockets()) {
        s.emit('game:state', turnGameService.toDto(game, s.data.session?.playerId));
      }
    } else {
      io.to(`room:${game.roomCode}`).emit('game:state', turnGameService.toDto(game));
    }
    if (game.status === 'COMPLETED') await broadcastRoom(game.roomCode);
  };
  turnGameService.onAutoMove = broadcastTurnGame;

  const presenceChanged = async (roomCode: string, playerId: string, isConnected: boolean) => {
    const game = await turnGameService.presenceChanged(roomCode, playerId, isConnected);
    if (game) await broadcastTurnGame(game);
  };

  // Wire Jaldi Five timer & settlement hooks back to Socket.IO broadcasts
  jaldiService.setHooks({
    onNumberCalled: (payload) => {
      io.to(`room:${payload.roomCode}`).emit('jaldi:number-called', {
        gameId: payload.gameId,
        number: payload.number,
        drawIndex: payload.drawIndex,
        remainingCount: payload.remainingCount,
        drawnAt: payload.drawnAt,
        stateVersion: payload.stateVersion,
      });
      void broadcastJaldiProjected(payload.roomCode, payload.gameId);
    },
    onGameStateChanged: (roomCode, _spectatorCode, gameId) => {
      void broadcastRoom(roomCode);
      void broadcastJaldiProjected(roomCode, gameId);
    },
    onWinnersAwarded: (payload) => {
      io.to(`room:${payload.roomCode}`).emit('jaldi:winner', {
        gameId: payload.gameId,
        patternId: payload.patternId,
        winners: payload.winners,
        stateVersion: payload.stateVersion,
      });
      void broadcastJaldiProjected(payload.roomCode, payload.gameId);
    },
    onGameCompleted: (roomCode, spectatorCode, result) => {
      io.to(`room:${roomCode}`).emit('game:complete', result);
      void broadcastRoom(roomCode);
      void roomService.buildSpectatorSnapshot(spectatorCode).then((snap) => {
        io.to(`spectate:${spectatorCode}`).emit('spectate:update', snap);
      }).catch(() => {});
    },
    onCoinsUpdated: (roomCode, accounts) => {
      io.to(`room:${roomCode}`).emit('coin:balance', { roomCode, accounts });
    },
  });

  // Handshake auth: allow verified player session OR read-only spectator handshake
  io.use(async (socket, next) => {
    try {
      socket.data.joinedRooms = new Set();
      if (socket.handshake.auth?.spectator === true) {
        socket.data.isSpectator = true;
        return next();
      }
      const token =
        (typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token : null) ??
        parseCookieHeader(socket.handshake.headers.cookie, env.SESSION_COOKIE_NAME);
      const session = await roomService.resolveSessionToken(token);
      if (!session) {
        return next(new Error('UNAUTHORIZED'));
      }
      socket.data.session = session;
      return next();
    } catch {
      next(new Error('AUTH_ERROR'));
    }
  });

  const handle = <T>(
    socketId: string,
    cb: AckCallback<T> | undefined,
    fn: () => Promise<T>,
  ) => {
    if (!allowEvent(socketId)) {
      cb?.({ ok: false, error: { code: 'RATE_LIMITED', message: 'Too many actions. Slow down briefly.' } });
      return;
    }
    fn()
      .then((data) => cb?.({ ok: true, data }))
      .catch((err: unknown) => {
        const mapped = toErrorResponse(err);
        if (mapped.statusCode >= 500) logger.error({ err }, 'Socket handler error');
        cb?.(mapped.body);
      });
  };

  io.on('connection', (socket) => {
    socket.on('spectate:join', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const parsed = spectatorCodeSchema.safeParse(payload?.spectatorCode);
        if (!parsed.success) throw new Error('Invalid spectator code.');
        const snap = await roomService.buildSpectatorSnapshot(parsed.data);
        await socket.join(`spectate:${parsed.data}`);
        return snap;
      });
    });

    const requirePlayer = (): SessionRecord => {
      if (!socket.data.session) throw new Error('Authentication required.');
      return socket.data.session;
    };

    socket.on('room:join', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const parsed = socketRoomJoinSchema.parse(payload);
        const room = await roomService.joinRoom(session, parsed.roomCode, parsed.password);
        await socket.join(`room:${room.roomCode}`);
        socket.data.joinedRooms.add(room.roomCode);
        const me = room.players.find((p) => p.playerId === session.playerId);
        if (me) {
          socket.to(`room:${room.roomCode}`).emit('room:player-joined', {
            roomCode: room.roomCode,
            player: me,
            stateVersion: room.stateVersion,
          });
        }
        await broadcastRoom(room.roomCode);
        return room;
      });
    });

    socket.on('room:reconnect', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const roomCode = roomCodeSchema.parse(payload?.roomCode);
        const roomRec = await roomService.assertMember(roomCode, session.playerId);
        await roomService.setConnected(roomCode, session.playerId, true);
        await socket.join(`room:${roomCode}`);
        socket.data.joinedRooms.add(roomCode);
        const room = await roomService.buildRoomDto(roomCode);
        await broadcastRoom(roomCode);

        await presenceChanged(roomCode, session.playerId, true);

        const activeGameId = roomRec.activeGameId ?? roomRec.lastGameId;
        if (!activeGameId) return { room, game: null };
        const game = await store.getGame(activeGameId);
        if (!game) return { room, game: null };
        if (game.gameType === 'jaldi-five') {
          return { room, game: await jaldiService.getProjectedState(game.gameId, session.playerId) };
        }
        return { room, game: turnGameService.toDto(game, session.playerId) };
      });
    });

    socket.on('room:leave', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const roomCode = roomCodeSchema.parse(payload?.roomCode);
        const { newHostPlayerId } = await roomService.leaveRoom(session, roomCode);
        await socket.leave(`room:${roomCode}`);
        socket.data.joinedRooms.delete(roomCode);
        io.to(`room:${roomCode}`).emit('room:player-left', {
          roomCode,
          playerId: session.playerId,
          stateVersion: Date.now(),
        });
        if (newHostPlayerId) {
          io.to(`room:${roomCode}`).emit('room:host-transferred', {
            roomCode,
            newHostPlayerId,
            stateVersion: Date.now(),
          });
        }
        await broadcastRoom(roomCode).catch(() => {});
        await presenceChanged(roomCode, session.playerId, false);
        return { left: true };
      });
    });

    socket.on('room:ready', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const parsed = socketRoomReadySchema.parse(payload);
        const room = await roomService.setReady(parsed.roomCode, session.playerId, parsed.isReady);
        await broadcastRoom(room.roomCode);
        return room;
      });
    });

    socket.on('room:set-ticket-request', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const parsed = socketRoomTicketRequestSchema.parse(payload);
        const room = await roomService.setTicketRequest(
          parsed.roomCode,
          session.playerId,
          parsed.ticketCount,
          parsed.targetPlayerId,
        );
        await broadcastRoom(room.roomCode);
        return room;
      });
    });

    socket.on('room:kick', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const parsed = socketRoomTargetSchema.parse(payload);
        const room = await roomService.kickPlayer(parsed.roomCode, session.playerId, parsed.targetPlayerId);
        await broadcastRoom(room.roomCode);
        return room;
      });
    });

    socket.on('room:transfer-host', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const parsed = socketRoomTargetSchema.parse(payload);
        const room = await roomService.transferHost(parsed.roomCode, session.playerId, parsed.targetPlayerId);
        io.to(`room:${room.roomCode}`).emit('room:host-transferred', {
          roomCode: room.roomCode,
          newHostPlayerId: parsed.targetPlayerId,
          stateVersion: room.stateVersion,
        });
        await broadcastRoom(room.roomCode);
        return room;
      });
    });

    socket.on('room:lock', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const parsed = socketRoomLockSchema.parse(payload);
        const room = await roomService.setRoomLocked(parsed.roomCode, session.playerId, parsed.locked);
        await broadcastRoom(room.roomCode);
        return room;
      });
    });

    socket.on('room:reaction', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const parsed = socketReactionSchema.parse(payload);
        await roomService.assertMember(parsed.roomCode, session.playerId);
        const r = roomService.getReaction(parsed.emojiId);
        io.to(`room:${parsed.roomCode}`).emit('room:reaction', {
          roomCode: parsed.roomCode,
          playerId: session.playerId,
          nickname: session.nickname,
          emojiId: r.emojiId,
          emoji: r.emoji,
          timestamp: new Date().toISOString(),
        });
        return { sent: true };
      });
    });

    socket.on('game:select', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const parsed = socketGameSelectSchema.parse(payload);
        const room = await roomService.selectGame(parsed.roomCode, session.playerId, parsed.gameId);
        await broadcastRoom(room.roomCode);
        return room;
      });
    });

    socket.on('game:configure', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const parsed = socketGameConfigureSchema.parse(payload);
        const room = await roomService.configureGame(
          parsed.roomCode,
          session.playerId,
          parsed.gameId,
          parsed.config,
        );
        await broadcastRoom(room.roomCode);
        return room;
      });
    });

    socket.on('game:start', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const roomCode = roomCodeSchema.parse(payload?.roomCode);
        const roomRec = await roomService.assertHost(roomCode, session.playerId);
        if (turnGameService.supports(roomRec.selectedGameId)) {
          const { raw, dto } = await turnGameService.startGame(roomCode, session.playerId);
          await broadcastRoom(roomCode);
          await broadcastTurnGame(raw);
          return dto;
        }
        const state = await jaldiService.startGame(roomCode, session.playerId, payload?.idempotencyKey);
        await broadcastRoom(roomCode);
        await broadcastJaldiProjected(roomCode, state.gameId);
        return state;
      });
    });

    socket.on('game:pause', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const roomCode = roomCodeSchema.parse(payload?.roomCode);
        const state = await jaldiService.pauseGame(roomCode, payload.gameId, session.playerId);
        await broadcastRoom(roomCode);
        await broadcastJaldiProjected(roomCode, payload.gameId);
        return state;
      });
    });

    socket.on('game:resume', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const roomCode = roomCodeSchema.parse(payload?.roomCode);
        const state = await jaldiService.resumeGame(roomCode, payload.gameId, session.playerId);
        await broadcastRoom(roomCode);
        await broadcastJaldiProjected(roomCode, payload.gameId);
        return state;
      });
    });

    socket.on('game:finish', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const roomCode = roomCodeSchema.parse(payload?.roomCode);
        await jaldiService.finishGame(
          roomCode,
          payload.gameId,
          session.playerId,
          payload.reason ?? 'Full House completed — game finished by host.',
        );
        return { finished: true };
      });
    });

    socket.on('game:cancel', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const roomCode = roomCodeSchema.parse(payload?.roomCode);
        const { refundedCoins } = await jaldiService.cancelGame(
          roomCode,
          payload.gameId,
          session.playerId,
          payload.reason,
        );
        io.to(`room:${roomCode}`).emit('game:cancel', {
          gameId: payload.gameId,
          roomCode,
          reason: payload.reason ?? 'Game cancelled by host.',
          refundedCoins,
        });
        await broadcastRoom(roomCode);
        return { cancelled: true };
      });
    });

    socket.on('game:rematch', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const roomCode = roomCodeSchema.parse(payload?.roomCode);
        const room = await roomService.prepareRematch(roomCode, session.playerId, Boolean(payload?.resetCoins));
        await broadcastRoom(roomCode);
        return room;
      });
    });

    socket.on('game:action', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const parsed = socketGameActionSchema.parse(payload);
        const { raw, dto } = await turnGameService.applyAction(
          parsed.roomCode,
          parsed.gameId,
          session.playerId,
          parsed.action,
        );
        await broadcastTurnGame(raw);
        return dto;
      });
    });

    socket.on('draw:ink', (payload, cb) => {
      const session = socket.data.session;
      const roomCode = roomCodeSchema.safeParse(payload?.roomCode);
      const ops = readInk(payload?.ops);
      const { gameId, turn } = payload ?? {};
      if (!session || !roomCode.success || !ops || typeof gameId !== 'string' || typeof turn !== 'number' || !socket.data.joinedRooms.has(roomCode.data) || !allowInk(socket.id)) {
        cb?.({ ok: true, data: { kept: false } });
        return;
      }
      turnGameService
        .addInk(roomCode.data, gameId, session.playerId, turn, ops)
        .then((kept) => {
          if (kept) socket.to(`room:${roomCode.data}`).emit('draw:ink', { gameId, turn, ops });
          cb?.({ ok: true, data: { kept } });
        })
        .catch(() => cb?.({ ok: true, data: { kept: false } }));
    });

    // Only for looking at: the shot that counts still comes through game:action
    socket.on('game:aim', (payload) => {
      const session = socket.data.session;
      const roomCode = roomCodeSchema.safeParse(payload?.roomCode);
      const { gameId, turn, x, angle, power } = payload ?? {};
      if (!session || !roomCode.success || typeof gameId !== 'string' || gameId.length > 80 || !socket.data.joinedRooms.has(roomCode.data)) return;
      if (![turn, x, power].every((v) => Number.isFinite(v)) || !(angle === null || Number.isFinite(angle)) || !allowInk(socket.id)) return;
      socket.to(`room:${roomCode.data}`).volatile.emit('game:aim', { gameId, turn, x, angle, power, playerId: session.playerId });
    });

    socket.on('draw:sheet', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        return turnGameService.readSheet(roomCodeSchema.parse(payload?.roomCode), String(payload?.gameId), session.playerId);
      });
    });

    socket.on('jaldi:draw', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const parsed = socketJaldiDrawSchema.parse(payload);
        return jaldiService.drawNext(
          parsed.roomCode,
          parsed.gameId,
          session.playerId,
          parsed.idempotencyKey,
        );
      });
    });

    socket.on('jaldi:calling-mode', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const parsed = socketJaldiCallingModeSchema.parse(payload);
        const state = await jaldiService.updateCallingMode(parsed.roomCode, parsed.gameId, session.playerId, {
          callingMode: parsed.callingMode,
          autoIntervalSeconds: parsed.autoIntervalSeconds,
          voiceEnabled: parsed.voiceEnabled,
          voiceLocale: parsed.voiceLocale,
        });
        await broadcastJaldiProjected(parsed.roomCode, parsed.gameId);
        return state;
      });
    });

    socket.on('jaldi:mark-number', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const parsed = socketJaldiMarkSchema.parse(payload);
        return jaldiService.toggleMark(
          parsed.roomCode,
          parsed.gameId,
          session.playerId,
          parsed.ticketId,
          parsed.number,
          parsed.marked,
        );
      });
    });

    socket.on('jaldi:claim', (payload, cb) => {
      handle(socket.id, cb, async () => {
        const session = requirePlayer();
        const parsed = socketJaldiClaimSchema.parse(payload);
        const result = await jaldiService.submitClaim(
          parsed.roomCode,
          parsed.gameId,
          session.playerId,
          parsed.ticketId,
          parsed.patternId,
          parsed.idempotencyKey,
        );
        socket.emit('jaldi:claim-result', result);
        return result;
      });
    });

    socket.on('disconnect', () => {
      rateBuckets.delete(socket.id);
      inkBuckets.delete(socket.id);
      const pid = socket.data.session?.playerId;
      if (!pid) return;
      // Preserve player membership & game state on temporary disconnects; only flip isConnected flag
      for (const roomCode of socket.data.joinedRooms) {
        void (async () => {
          // A second tab or a quick reload keeps the seat: only the last connection leaving counts
          const others = await io.in(`room:${roomCode}`).fetchSockets();
          if (others.some((s) => s.id !== socket.id && s.data.session?.playerId === pid)) return;
          await roomService.setConnected(roomCode, pid, false);
          await broadcastRoom(roomCode);
          await presenceChanged(roomCode, pid, false);
        })().catch(() => {});
      }
    });
  });

  return { io, broadcastRoom };
}
