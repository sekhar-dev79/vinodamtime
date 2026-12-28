import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServerBundle } from '../../apps/server/src/index.js';
import { loadEnv } from '../../apps/server/src/config/env.js';
import { verifyFairnessReveal } from '../../packages/fairness/src/index.js';
import { verifyLedgerConsistency } from '../../packages/coin-engine/src/index.js';
import { createDefaultJaldiFiveConfig, evaluatePattern } from '../../packages/games/jaldi-five/src/index.js';
import { createVinodamSocket, type VinodamSocket } from '../../packages/multiplayer/src/index.js';
import type {
  ApiResponse,
  FairnessRevealDto,
  JaldiGameStateDto,
  JaldiPendingClaimDto,
  RoomDto,
} from '../../packages/shared-types/src/index.js';

type ClientSock = VinodamSocket;

function connectPlayer(url: string, token: string): Promise<ClientSock> {
  return new Promise((resolve, reject) => {
    const sock = createVinodamSocket(url, token);
    sock.on('connect', () => resolve(sock));
    sock.on('connect_error', reject);
  });
}

function ack<T>(executor: (cb: (res: ApiResponse<T>) => void) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    executor((res) => {
      if (res.ok) resolve(res.data);
      else reject(new Error(`${res.error.code}: ${res.error.message}`));
    });
  });
}

describe('Full Multiplayer Jaldi Five Integration & Concurrency', () => {
  let bundle: Awaited<ReturnType<typeof createServerBundle>>;
  let baseUrl = '';

  beforeAll(async () => {
    const env = loadEnv({
      NODE_ENV: 'test',
      STORAGE_MODE: 'memory',
      PORT: '0',
      LOG_LEVEL: 'silent',
    });
    bundle = await createServerBundle({ env });
    await new Promise<void>((resolve) => bundle.httpServer.listen(0, '127.0.0.1', () => resolve()));
    const addr = bundle.httpServer.address() as { port: number };
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    await bundle?.shutdown();
  });

  async function createGuest(nickname: string, avatarId = 'sakura-idol') {
    const res = await fetch(`${baseUrl}/api/v1/auth/guest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname, avatarId }),
    });
    const json = (await res.json()) as ApiResponse<{ session: { playerId: string }; token: string }>;
    if (!json.ok) throw new Error(json.error.message);
    return json.data;
  }

  it('runs complete 3-player Jaldi Five flow: join, configure, lock, draw, pause, claim, settle, fairness verify & ledger audit', async () => {
    const host = await createGuest('HostAmma', 'sakura-idol');
    const p2 = await createGuest('Ravi', 'cyber-pilot');
    const p3 = await createGuest('Chitti', 'solar-ace');

    // Host creates room via REST
    const createRes = await fetch(`${baseUrl}/api/v1/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${host.token}` },
      body: JSON.stringify({
        name: 'Festival Night',
        mode: 'party',
        maxPlayers: 10,
        selectedGameId: 'jaldi-five',
        coinConfig: { enabled: true, startingCoins: 100, resetBetweenRounds: false, persistAcrossGames: true },
      }),
    });
    const roomJson = (await createRes.json()) as ApiResponse<RoomDto>;
    expect(roomJson.ok).toBe(true);
    if (!roomJson.ok) throw new Error('room failed');
    const roomCode = roomJson.data.roomCode;
    const spectatorCode = roomJson.data.spectatorCode;

    // Connect 3 independent sockets
    const sHost = await connectPlayer(baseUrl, host.token);
    const s2 = await connectPlayer(baseUrl, p2.token);
    const s3 = await connectPlayer(baseUrl, p3.token);

    try {
      await ack((cb) => sHost.emit('room:join', { roomCode }, cb));
      await ack((cb) => s2.emit('room:join', { roomCode }, cb));
      await ack((cb) => s3.emit('room:join', { roomCode }, cb));

      // Total pool: 3 players * 1 ticket * 10 coins = 30 coins
      const cfg = createDefaultJaldiFiveConfig();
      cfg.coinsPerTicket = 10;
      cfg.ticketsPerPlayer = 1;
      cfg.distributionConfirmed = true;
      cfg.patterns = cfg.patterns.map((p) => {
        if (p.id === 'early_five') return { ...p, enabled: true, rewardCoins: 10 };
        if (p.id === 'full_house') return { ...p, enabled: true, rewardCoins: 20 };
        return { ...p, enabled: false, rewardCoins: 0 };
      });

      await ack((cb) =>
        sHost.emit('game:configure', { roomCode, gameId: 'jaldi-five', config: cfg as unknown as Record<string, unknown> }, cb),
      );

      const started = await ack<JaldiGameStateDto>((cb) =>
        sHost.emit('game:start', { roomCode, idempotencyKey: 'start-1' }, cb),
      );
      expect(started.totalPool).toBe(30);
      expect(started.totalTickets).toBe(3);

      // Verify sequence is NOT leaked during active game!
      const activeFairRes = await fetch(`${baseUrl}/api/v1/fairness/${started.gameId}`);
      const activeFair = (await activeFairRes.json()) as ApiResponse<FairnessRevealDto>;
      expect(activeFair.ok).toBe(true);
      if (activeFair.ok) {
        expect(activeFair.data.revealed).toBe(false);
        expect(activeFair.data.sequence).toBeUndefined();
        expect(activeFair.data.nonce).toBeUndefined();
      }

      // Verify spectator endpoint exposes ZERO tokens and ZERO uncalled numbers
      const specRes = await fetch(`${baseUrl}/api/v1/spectate/${spectatorCode}`);
      const specText = await specRes.text();
      expect(specText).not.toContain('token');
      expect(specText).not.toContain('nonce');

      // Double-click / duplicate idempotencyKey draw MUST NOT advance drawIndex twice!
      const [d1, d2] = await Promise.all([
        ack<{ number: number; drawIndex: number }>((cb) =>
          sHost.emit('jaldi:draw', { roomCode, gameId: started.gameId, idempotencyKey: 'dup-draw-1' }, cb),
        ),
        ack<{ number: number; drawIndex: number }>((cb) =>
          sHost.emit('jaldi:draw', { roomCode, gameId: started.gameId, idempotencyKey: 'dup-draw-1' }, cb),
        ),
      ]);
      expect(d1.number).toBe(d2.number);
      expect(d1.drawIndex).toBe(1);
      expect(d2.drawIndex).toBe(1);

      // Pause & verify drawing is blocked while paused
      await ack((cb) => sHost.emit('game:pause', { roomCode, gameId: started.gameId }, cb));
      await expect(
        ack((cb) => sHost.emit('jaldi:draw', { roomCode, gameId: started.gameId }, cb)),
      ).rejects.toThrow(/GAME_PAUSED/);

      // Resume & draw numbers until game completes (or Early Five + Full House won)
      await ack((cb) => sHost.emit('game:resume', { roomCode, gameId: started.gameId }, cb));

      let earlyClaimed = false;
      let completed = false;
      for (let step = 0; step < 90 && !completed; step++) {
        try {
          await ack((cb) => sHost.emit('jaldi:draw', { roomCode, gameId: started.gameId }, cb));
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (msg.includes('ALL_NUMBERS_CALLED') || msg.includes('GAME_NOT_ACTIVE')) {
            completed = true;
            break;
          }
          throw err;
        }
        const hostState = await bundle.jaldiService.getProjectedState(started.gameId, host.session.playerId);
        const called = new Set(hostState.drawnNumbers);

        // Submit an invalid Early Five claim early to verify rejection
        if (step === 0 && hostState.myTickets[0]) {
          const invalid = await ack<JaldiPendingClaimDto>((cb) =>
            sHost.emit(
              'jaldi:claim',
              { roomCode, gameId: started.gameId, ticketId: hostState.myTickets[0]!.ticketId, patternId: 'early_five' },
              cb,
            ),
          );
          expect(invalid.status).toBe('rejected');
        }

        // Check all players for valid claims
        for (const [sock, pid] of [
          [sHost, host.session.playerId],
          [s2, p2.session.playerId],
          [s3, p3.session.playerId],
        ] as const) {
          const st = await bundle.jaldiService.getProjectedState(started.gameId, pid);
          if (st.status === 'COMPLETED') {
            completed = true;
            break;
          }
          const tkt = st.myTickets[0]!;
          if (!earlyClaimed) {
            const ef = cfg.patterns.find((p) => p.id === 'early_five')!;
            if (evaluatePattern(tkt.grid, ef, called).satisfied) {
              const res = await ack<JaldiPendingClaimDto>((cb) =>
                sock.emit('jaldi:claim', { roomCode, gameId: started.gameId, ticketId: tkt.ticketId, patternId: 'early_five' }, cb),
              );
              expect(res.status).toBe('accepted');
              earlyClaimed = true;
            }
          }
          const fh = cfg.patterns.find((p) => p.id === 'full_house')!;
          if (evaluatePattern(tkt.grid, fh, called).satisfied) {
            await ack<JaldiPendingClaimDto>((cb) =>
              sock.emit('jaldi:claim', { roomCode, gameId: started.gameId, ticketId: tkt.ticketId, patternId: 'full_house' }, cb),
            );
            completed = true;
            break;
          }
        }
      }

      // Now fairness proof MUST be revealed & verify cleanly!
      const finalFairRes = await fetch(`${baseUrl}/api/v1/fairness/${started.gameId}`);
      const finalFair = (await finalFairRes.json()) as ApiResponse<FairnessRevealDto>;
      expect(finalFair.ok).toBe(true);
      if (finalFair.ok) {
        const report = await verifyFairnessReveal(finalFair.data, 'jaldi-five');
        expect(report.verified, report.errors.join('; ')).toBe(true);
      }

      // Total room coins MUST strictly conserve: 3 * 100 = 300!
      const accounts = await bundle.store.listCoinAccounts(roomCode);
      const txs = await bundle.store.listCoinTransactions(roomCode);
      expect(verifyLedgerConsistency(accounts, txs).consistent).toBe(true);
      const totalCoins = accounts.reduce((s, a) => s + a.balance, 0);
      expect(totalCoins).toBe(300);
    } finally {
      sHost.disconnect();
      s2.disconnect();
      s3.disconnect();
    }
  });

  it('plays an authoritative online Tic-Tac-Toe match and blocks out-of-turn moves', async () => {
    const p1 = await createGuest('PlayerOne', 'cyber-pilot');
    const p2 = await createGuest('PlayerTwo', 'sakura-idol');
    const createRes = await fetch(`${baseUrl}/api/v1/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p1.token}` },
      body: JSON.stringify({
        name: 'TTT Match',
        mode: 'private',
        maxPlayers: 2,
        selectedGameId: 'tic-tac-toe',
      }),
    });
    const rJson = (await createRes.json()) as ApiResponse<RoomDto>;
    expect(rJson.ok).toBe(true);
    if (!rJson.ok) throw new Error('room failed');
    const roomCode = rJson.data.roomCode;

    const s1 = await connectPlayer(baseUrl, p1.token);
    const s2 = await connectPlayer(baseUrl, p2.token);
    try {
      await ack((cb) => s1.emit('room:join', { roomCode }, cb));
      await ack((cb) => s2.emit('room:join', { roomCode }, cb));
      const started = await ack<{ gameId: string }>((cb) => s1.emit('game:start', { roomCode }, cb));

      // Out-of-turn move by p2 must be rejected
      await expect(
        ack((cb) => s2.emit('game:action', { roomCode, gameId: started.gameId, action: { cellIndex: 0 } }, cb)),
      ).rejects.toThrow(/INVALID_MOVE/);

      await ack((cb) => s1.emit('game:action', { roomCode, gameId: started.gameId, action: { cellIndex: 0 } }, cb));
      await ack((cb) => s2.emit('game:action', { roomCode, gameId: started.gameId, action: { cellIndex: 3 } }, cb));
      await ack((cb) => s1.emit('game:action', { roomCode, gameId: started.gameId, action: { cellIndex: 1 } }, cb));
      await ack((cb) => s2.emit('game:action', { roomCode, gameId: started.gameId, action: { cellIndex: 4 } }, cb));
      const finalState = await ack<{ status: string; winnerPlayerIds: string[] }>((cb) =>
        s1.emit('game:action', { roomCode, gameId: started.gameId, action: { cellIndex: 2 } }, cb),
      );
      expect(finalState.status).toBe('COMPLETED');
      expect(finalState.winnerPlayerIds).toEqual([p1.session.playerId]);
    } finally {
      s1.disconnect();
      s2.disconnect();
    }
  });

  it('supports per-player ticket requests (1-5) and host modes (play_and_call, only_play auto-call, only_call)', async () => {
    const host = await createGuest('HostDad', 'grandpa-sensei');
    const ravi = await createGuest('Ravi', 'spark-skater');
    const createRes = await fetch(`${baseUrl}/api/v1/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${host.token}` },
      body: JSON.stringify({
        name: 'Hyd Family Night',
        mode: 'party',
        maxPlayers: 10,
        selectedGameId: 'jaldi-five',
      }),
    });
    const rJson = (await createRes.json()) as ApiResponse<RoomDto>;
    expect(rJson.ok).toBe(true);
    if (!rJson.ok) throw new Error('room failed');
    const roomCode = rJson.data.roomCode;

    const sHost = await connectPlayer(baseUrl, host.token);
    const sRavi = await connectPlayer(baseUrl, ravi.token);
    try {
      await ack((cb) => sHost.emit('room:join', { roomCode }, cb));
      await ack((cb) => sRavi.emit('room:join', { roomCode }, cb));

      // Ravi requests 3 tickets, Host requests 2 tickets -> total 5 tickets x 10 = 50 pool!
      await ack((cb) => sRavi.emit('room:set-ticket-request', { roomCode, ticketCount: 3 }, cb));
      const updatedRoom = await ack<RoomDto>((cb) =>
        sHost.emit('room:set-ticket-request', { roomCode, ticketCount: 2 }, cb),
      );
      expect(updatedRoom.players.find((p) => p.playerId === ravi.session.playerId)?.requestedTickets).toBe(3);
      expect(updatedRoom.players.find((p) => p.playerId === host.session.playerId)?.requestedTickets).toBe(2);

      // Start in ONLY_PLAY mode: Host gets 2 tickets AND callingMode is forced to automatic!
      const cfg = createDefaultJaldiFiveConfig();
      cfg.hostMode = 'only_play';
      cfg.coinsPerTicket = 10;
      cfg.callingMode = 'manual';
      cfg.autoIntervalSeconds = 10;
      cfg.distributionConfirmed = true;
      cfg.patterns = cfg.patterns.map((p) =>
        p.id === 'full_house' ? { ...p, enabled: true, rewardCoins: 50 } : { ...p, enabled: false, rewardCoins: 0 },
      );

      await ack((cb) =>
        sHost.emit('game:configure', { roomCode, gameId: 'jaldi-five', config: cfg as unknown as Record<string, unknown> }, cb),
      );
      const started = await ack<JaldiGameStateDto>((cb) => sHost.emit('game:start', { roomCode }, cb));
      expect(started.totalTickets).toBe(5);
      expect(started.totalPool).toBe(50);
      expect(started.myTickets).toHaveLength(2);
      expect(started.callingMode).toBe('automatic');

      // Cancel cleanly to clear auto timer
      await ack((cb) => sHost.emit('game:cancel', { roomCode, gameId: started.gameId, reason: 'done' }, cb));
    } finally {
      sHost.disconnect();
      sRavi.disconnect();
    }
  });
});
