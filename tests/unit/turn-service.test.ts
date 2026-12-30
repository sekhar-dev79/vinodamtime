import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryDataStore } from '../../apps/server/src/db/store.js';
import { TurnGameService } from '../../apps/server/src/services/turnGameService.js';
import type { RoomService } from '../../apps/server/src/services/roomService.js';

const setup = async (game: string, players: string[], config: Record<string, unknown> = {}) => {
  const store = new MemoryDataStore();
  const now = new Date().toISOString();
  await store.createRoom({
    roomCode: 'ABC123', spectatorCode: 's', name: 'r', selectedGameId: game, hostPlayerId: players[0], pendingConfig: config, status: 'READY',
    activeGameId: null, lastGameId: null, stateVersion: 1, createdAt: now,
  } as never);
  for (const p of players) await store.upsertMembership({ roomCode: 'ABC123', playerId: p, nickname: p, isConnected: true, partyWins: 0, removedAt: null, joinedAt: now } as never);
  const rooms = { assertHost: () => store.getRoom('ABC123'), assertMember: () => store.getRoom('ABC123') } as unknown as RoomService;
  const service = new TurnGameService(store, rooms);
  const seen: string[] = [];
  service.onAutoMove = async (g) => void seen.push(`${g.stateVersion}:${g.currentTurnPlayerId}`);
  const { raw } = await service.startGame('ABC123', players[0]!);
  const presence = async (p: string, on: boolean) => {
    await store.updateMembership('ABC123', p, { isConnected: on });
    return service.presenceChanged('ABC123', p, on);
  };
  return { store, service, seen, id: raw.gameId, raw, presence, game: async () => (await store.getGame(raw.gameId))! };
};

describe('online turns', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('plays bot turns one at a time, each shown to the room', async () => {
    const t = await setup('ludo', ['asha']);
    let steps = 0;
    while ((await t.game()).currentTurnPlayerId === 'asha' && steps++ < 200) {
      const g = await t.game();
      const s = g.genericState as { phase?: string; diceValue?: number | null };
      const moves = [{ type: 'roll' }, ...[0, 1, 2, 3].map((tokenIndex) => ({ type: 'move', tokenIndex }))];
      for (const a of moves) if (await t.service.applyAction('ABC123', t.id, 'asha', a).then(() => true, () => false)) break;
      void s;
    }
    const before = (await t.game()).stateVersion;
    expect(t.seen).toEqual([]);
    await vi.advanceTimersByTimeAsync(1600);
    expect((await t.game()).stateVersion).toBe(before + 1);
    expect(t.seen).toHaveLength(1);
  });

  it('waits 20 seconds for someone who drops out, then plays on until they return', async () => {
    const t = await setup('snake-and-ladder', ['asha', 'bala']);
    const first = t.raw.currentTurnPlayerId!;
    const other = first === 'asha' ? 'bala' : 'asha';
    expect(t.service.toDto(await t.game()).turnEndsAt).toBeNull();
    await t.presence(first, false);
    expect(t.service.toDto(await t.game()).turnEndsAt).toBeGreaterThan(Date.now());
    await vi.advanceTimersByTimeAsync(19_000);
    expect(t.seen).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(t.seen.length).toBeGreaterThan(0);
    expect(t.service.toDto(await t.game()).awayPlayerIds).toEqual([first]);
    await t.presence(first, true);
    expect(t.service.toDto(await t.game()).awayPlayerIds).toEqual([]);
    await t.presence(first, false);
    await t.presence(other, false);
    const version = (await t.game()).stateVersion;
    await vi.advanceTimersByTimeAsync(300_000);
    expect((await t.game()).stateVersion).toBe(version);
  });

  it('enforces a turn limit, and reloading does not reset it', async () => {
    const t = await setup('chess', ['asha', 'bala'], { turnSeconds: 20 });
    await vi.advanceTimersByTimeAsync(12_000);
    expect(await t.presence(t.raw.currentTurnPlayerId!, true)).toBeNull();
    await vi.advanceTimersByTimeAsync(7_000);
    expect(t.seen).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1_500);
    expect(t.seen).toHaveLength(1);
  });

  it('ends a game for everyone at its own time limit, even if nobody plays', async () => {
    const t = await setup('battle-2048', ['asha', 'bala'], { timeLimit: 180 });
    expect(t.service.toDto(await t.game()).turnEndsAt).toBeGreaterThan(Date.now() + 170_000);
    await vi.advanceTimersByTimeAsync(181_000);
    expect((await t.game()).status).toBe('COMPLETED');
  });

  it('takes ink only from the one drawing, on the sheet of this turn, and starts the next one clean', async () => {
    const t = await setup('draw-and-guess', ['asha', 'bala'], { rounds: 1, drawSeconds: 40 });
    const state = async () => (await t.game()).genericState as { drawerId: string; turn: number; phase: string };
    const { drawerId } = await state();
    const other = drawerId === 'asha' ? 'bala' : 'asha';
    const dot = [{ k: 'p' as const, i: 1, c: 0, w: 1, p: [5, 5] }];
    const add = (who: string, turn: number, room = 'ABC123') => t.service.addInk(room, t.id, who, turn, dot);
    expect(await add(drawerId, 1)).toBe(false);
    await t.service.applyAction('ABC123', t.id, drawerId, { type: 'choose', index: 0 });
    expect(await add(drawerId, 1)).toBe(true);
    expect(await add(other, 1)).toBe(false);
    expect(await add(drawerId, 2)).toBe(false);
    expect(await add(drawerId, 1, 'XYZ999')).toBe(false);
    expect(await t.service.readSheet('ABC123', t.id, other)).toEqual({ turn: 1, marks: dot });
    const version = (await t.game()).stateVersion;
    await add(drawerId, 1);
    expect((await t.game()).stateVersion).toBe(version);
    for (let i = 0; i < 60 && (await state()).turn === 1; i++) await vi.advanceTimersByTimeAsync(1000);
    expect(await state()).toMatchObject({ turn: 2, drawerId: other });
    expect(await t.service.readSheet('ABC123', t.id, drawerId)).toEqual({ turn: 2, marks: [] });
  });

  it('moves a quiz on by itself when nobody answers', async () => {
    const t = await setup('quiz-battle', ['asha', 'bala'], { questionCount: 3, answerSeconds: 10, revealSeconds: 5 });
    await vi.advanceTimersByTimeAsync(10_500);
    expect((await t.game()).genericState).toMatchObject({ phase: 'reveal', currentQuestionIndex: 0 });
    await vi.advanceTimersByTimeAsync(5_500);
    expect((await t.game()).genericState).toMatchObject({ phase: 'answering', currentQuestionIndex: 1 });
  });
});
