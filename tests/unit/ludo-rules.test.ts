import { describe, expect, it } from 'vitest';
import { getLudoPath, ludoModule, type LudoState } from '../../packages/games/ludo/src/index.js';
import { nowIso, seededRng } from './helpers/rng.js';

const seeded = seededRng;
const players = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
const start = (n: number, over: Record<string, unknown> = {}) => {
  const config = { ...ludoModule.defaultConfig, ...over } as typeof ludoModule.defaultConfig;
  return { config, state: ludoModule.createInitialState(config, { playerIds: players(n), rng: seeded(1), nowIso } as never).state as LudoState };
};
const moving = (state: LudoState, pid: string, tokens: Record<string, number[]>, dice: number): LudoState => ({
  ...state,
  tokens: { ...state.tokens, ...tokens },
  phase: 'move',
  lastDice: dice,
  currentTurnPlayerId: pid,
  actingForPlayerId: pid,
  movableTokenIndices: [0, 1, 2, 3],
});

describe('Ludo rules', () => {
  const cases = (['classic', 'quick', 'master', 'team'] as const).flatMap((mode) =>
    (mode === 'team' ? [4, 6, 8] : [2, 3, 4, 5, 6, 8]).map((n) => ({ mode, n })),
  );
  it.each(cases)('$mode with $n players always reaches a winner', ({ mode, n }) => {
    for (const finish of ['first', 'places'] as const) {
      const rng = seeded(n * 97 + mode.length);
      let { config, state } = start(n, { mode, finish });
      let steps = 0;
      while (!state.winnerPlayerId && steps++ < 20000) {
        const pid = state.currentTurnPlayerId;
        const action = ludoModule.getBotAction!(state, pid, 'hard', config, rng)!;
        expect(ludoModule.validateAction(state, pid, action, config).valid).toBe(true);
        const before = state;
        state = ludoModule.applyAction(state, pid, action, config, rng).state as LudoState;
        // The replay event must end exactly where the token stands
        if (state.event?.kind === 'move') {
          expect(state.event.path.at(-1)).toBe(state.tokens[state.event.ownerId]![state.event.tokenIndex]);
          expect(before.tokens[state.event.ownerId]![state.event.tokenIndex]).toBe(state.event.from);
        }
      }
      expect(state.winnerPlayerId).toBeTruthy();
      if (finish === 'places' && (mode === 'classic' || mode === 'master')) expect(state.rankings).toHaveLength(n);
    }
  });

  it('Master blockades stop rivals from passing', () => {
    const { config, state } = start(2, { mode: 'master' });
    // p2 (yellow) starts 26 squares ahead: its relative 1 is p1's 27
    const blocked: LudoState = { ...moving(state, 'p1', { p1: [24, -1, -1, -1], p2: [1, 1, -1, -1] }, 5), phase: 'roll' };
    const roll = (value: number) =>
      ludoModule.applyAction(blocked, 'p1', { type: 'roll' }, config, { ...(seeded(1) as object), int: () => value } as never).state as LudoState;
    expect(roll(5).phase).toBe('roll'); // would pass over
    expect(roll(3).currentTurnPlayerId).toBe('p2'); // would land on
    expect(roll(2).movableTokenIndices).toEqual([0]); // stops short
  });

  it('Master keeps the home lane shut until a capture, then opens it', () => {
    const { state } = start(2, { mode: 'master' });
    expect(getLudoPath(state, 'p1', 49, 4).at(-1)).toBeLessThan(4);
    expect(getLudoPath({ ...state, captures: { p1: 1, p2: 0 } }, 'p1', 49, 4).at(-1)).toBe(53);
  });

  it('reports captures so screens can run the token back', () => {
    const { config, state } = start(2);
    const next = ludoModule.applyAction(moving(state, 'p1', { p1: [24, -1, -1, -1], p2: [1, -1, -1, -1] }, 3), 'p1', { type: 'move', tokenIndex: 0 }, config, seeded(3)).state as LudoState;
    expect(next.tokens.p2![0]).toBe(-1);
    expect(next.event).toMatchObject({ kind: 'move', path: [25, 26, 27], captured: [{ playerId: 'p2', tokenIndex: 0, from: 1 }], bonus: true });
    expect(next.currentTurnPlayerId).toBe('p1');
  });

  it('can let a 1 bring a token out', () => {
    const { config, state } = start(2, { exitOn: 'one-or-six' });
    const one = ludoModule.applyAction(state, 'p1', { type: 'roll' }, config, { ...(seeded(1) as object), int: () => 1 } as never).state as LudoState;
    expect(one.movableTokenIndices).toHaveLength(4);
  });
});
