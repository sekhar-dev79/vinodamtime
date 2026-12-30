import 'dotenv/config';
import http from 'node:http';
import { loadEnv } from './config/env.js';
import { MemoryDataStore, MongoDataStore, type DataStore } from './db/store.js';
import { createExpressApp } from './http/app.js';
import { AccountService, type OnlineResult } from './services/accountService.js';
import { JaldiService } from './services/jaldiService.js';
import { RoomService } from './services/roomService.js';
import { TurnGameService } from './services/turnGameService.js';
import { attachSocketServer } from './socket/index.js';
import { createLogger } from './utils/logger.js';

export async function createServerBundle(overrides?: { env?: ReturnType<typeof loadEnv>; store?: DataStore }) {
  const env = overrides?.env ?? loadEnv();
  const logger = createLogger(env.LOG_LEVEL);
  const store: DataStore =
    overrides?.store ??
    (env.STORAGE_MODE === 'mongo'
      ? await MongoDataStore.connect(env.MONGODB_URI)
      : new MemoryDataStore());

  if (store.mode === 'memory') {
    logger.warn(
      'Running with STORAGE_MODE=memory (development/test only). Data will not persist across restarts. Use STORAGE_MODE=mongo with MongoDB replica set in production.',
    );
  }

  const roomService = new RoomService(store, env);
  const jaldiService = new JaldiService(store, roomService);
  const turnGameService = new TurnGameService(store, roomService);
  const accountService = new AccountService(store, roomService, env.adminUsernames, env.NODE_ENV === 'production');
  // A game is over for the table whether or not its record could be saved
  const record = (result: OnlineResult) =>
    void accountService.recordOnline(result).catch((err: unknown) => logger.error({ err, gameId: result.gameId }, 'Could not record an online game'));
  turnGameService.onFinished = record;
  jaldiService.onFinished = record;

  let liveSockets = () => 0;
  let broadcastRoomFn: ((roomCode: string) => Promise<void>) | null = null;
  const app = createExpressApp({
    env,
    logger,
    store,
    roomService,
    jaldiService,
    accountService,
    connections: () => liveSockets(),
    onRoomUpdated: (rc) => {
      if (broadcastRoomFn) void broadcastRoomFn(rc).catch(() => {});
    },
  });

  const httpServer = http.createServer(app);
  const { io, broadcastRoom } = attachSocketServer({
    httpServer,
    env,
    logger,
    store,
    roomService,
    jaldiService,
    turnGameService,
  });
  broadcastRoomFn = broadcastRoom;
  liveSockets = () => io.engine.clientsCount;

  const shutdown = async () => {
    jaldiService.stopAllTimers();
    turnGameService.dispose();
    io.close();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    await store.close();
  };

  return { env, logger, store, app, httpServer, io, roomService, jaldiService, turnGameService, accountService, shutdown };
}

const isDirectEntry =
  process.argv[1] &&
  import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop() ?? 'index.js');

if (isDirectEntry) {
  createServerBundle()
    .then(({ env, logger, httpServer, shutdown }) => {
      httpServer.listen(env.PORT, env.HOST, () => {
        logger.info({ port: env.PORT, host: env.HOST, storageMode: env.STORAGE_MODE }, 'VinodamTime server listening');
      });
      const onSignal = (sig: string) => {
        logger.info({ sig }, 'Shutting down gracefully...');
        void shutdown().then(() => process.exit(0));
      };
      process.on('SIGTERM', () => onSignal('SIGTERM'));
      process.on('SIGINT', () => onSignal('SIGINT'));
    })
    .catch((err) => {
      console.error('Failed to start VinodamTime server:', err);
      process.exit(1);
    });
}
