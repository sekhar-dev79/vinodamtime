import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServerBundle } from '../../apps/server/src/index.js';
import { loadEnv } from '../../apps/server/src/config/env.js';
import { createVinodamSocket, type VinodamSocket } from '../../packages/multiplayer/src/index.js';
import type { ApiResponse, GenericGameStateDto, RoomDto } from '../../packages/shared-types/src/index.js';

const ack = <T>(send: (cb: (res: ApiResponse<T>) => void) => void): Promise<T> =>
  new Promise((resolve, reject) => send((res) => (res.ok ? resolve(res.data) : reject(new Error(`${res.error.code}: ${res.error.message}`)))));

describe('match rules in a room', () => {
  let bundle: Awaited<ReturnType<typeof createServerBundle>>;
  let baseUrl = '';
  const socks: VinodamSocket[] = [];

  beforeAll(async () => {
    bundle = await createServerBundle({ env: loadEnv({ NODE_ENV: 'test', STORAGE_MODE: 'memory', PORT: '0', LOG_LEVEL: 'silent' }) });
    await new Promise<void>((resolve) => bundle.httpServer.listen(0, '127.0.0.1', () => resolve()));
    baseUrl = `http://127.0.0.1:${(bundle.httpServer.address() as { port: number }).port}`;
  });
  afterAll(async () => {
    socks.forEach((s) => s.disconnect());
    await bundle?.shutdown();
  });

  const join = async (nickname: string) => {
    const res = await fetch(`${baseUrl}/api/v1/auth/guest`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nickname, avatarId: 'sakura-idol' }),
    });
    const { data } = (await res.json()) as { data: { token: string; session: { playerId: string } } };
    const sock = createVinodamSocket(baseUrl, data.token);
    await new Promise<void>((resolve, reject) => {
      sock.on('connect', () => resolve());
      sock.on('connect_error', reject);
    });
    socks.push(sock);
    return { sock, id: data.session.playerId, token: data.token };
  };

  it('takes several changes in a row, plays by them, and keeps them for a rematch', async () => {
    const host = await join('Asha');
    const guest = await join('Bala');
    const made = await fetch(`${baseUrl}/api/v1/rooms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${host.token}` },
      body: JSON.stringify({ name: 'Rules', mode: 'party', maxPlayers: 4, selectedGameId: 'tic-tac-toe' }),
    });
    const { data } = (await made.json()) as { data: RoomDto };
    const { roomCode } = data;
    await ack((cb) => host.sock.emit('room:join', { roomCode }, cb as never));
    await ack((cb) => guest.sock.emit('room:join', { roomCode }, cb as never));

    const configure = (config: Record<string, unknown>) => ack<RoomDto>((cb) => host.sock.emit('game:configure', { roomCode, gameId: 'tic-tac-toe', config }, cb as never));
    await configure({ variant: 'classic' });
    await configure({ variant: 'classic', boardSize: 4 });
    const set = await configure({ variant: 'classic', boardSize: 4, rounds: 1 });
    expect(set.pendingConfig).toMatchObject({ boardSize: 4, rounds: 1 });

    const start = () => ack<GenericGameStateDto>((cb) => host.sock.emit('game:start', { roomCode, idempotencyKey: `start-${Math.random()}` }, cb as never));
    const game = await start();
    expect(game.state.board).toHaveLength(16);
    await expect(configure({ boardSize: 3 })).rejects.toThrow(/GAME_ACTIVE/);

    const player = { [host.id]: host.sock, [guest.id]: guest.sock };
    let now = game;
    for (const cell of [0, 4, 1, 5, 2, 6, 3]) {
      now = await ack((cb) => player[now.currentTurnPlayerId!]!.emit('game:action', { roomCode, gameId: game.gameId, action: { type: 'place', cellIndex: cell } }, cb as never));
    }
    expect(now.status).toBe('COMPLETED');

    await ack((cb) => host.sock.emit('game:rematch', { roomCode }, cb as never));
    const again = await start();
    expect(again.gameId).not.toBe(game.gameId);
    expect(again.state.board).toHaveLength(16);
  });
});
