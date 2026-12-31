import { describe, expect, it } from 'vitest';
import {
  ashtaChammaModule, ashtaChammaConfigSchema, cellKey, cellOf, goalOf, outerLength, pathOf, safeCells, valueOf, walk, WAITING,
  type AshtaChammaConfig, type AshtaChammaState,
} from '../../packages/games/ashta-chamma/src/index.js';
import { nowIso, seededRng } from './helpers/rng.js';

const start = (n: number, over: Partial<AshtaChammaConfig> = {}) => {
  const config = ashtaChammaConfigSchema.parse(over);
  return { config, state: ashtaChammaModule.createInitialState(config, { playerIds: ['a', 'b', 'c', 'd'].slice(0, n), rng: seededRng(1), nowIso } as never).state };
};
/** Shells that come down as told */
const shells = (...up: number[]) => { const bits = up.flatMap((v) => Array.from({ length: 4 }, (_, i) => (v === 8 ? 0 : i < v ? 1 : 0))); return { int: () => bits.shift()! }; };
const act = (s: AshtaChammaState, c: AshtaChammaConfig, a: Parameters<typeof ashtaChammaModule.applyAction>[2], rng?: unknown) => {
  expect(ashtaChammaModule.validateAction(s, s.currentTurnPlayerId, a, c)).toEqual({ valid: true });
  return ashtaChammaModule.applyAction(s, s.currentTurnPlayerId, a, c, rng as never).state;
};
const throws = (s: AshtaChammaState, c: AshtaChammaConfig, v: number) => act(s, c, { type: 'throw' }, shells(v));

describe('the board of Ashta Chamma', () => {
  it('leads round the outside, back round the inside, and into the middle, one step at a time', () => {
    expect(pathOf(5).slice(0, 3)).toEqual([[4, 2], [4, 3], [4, 4]]);
    expect(pathOf(5).slice(15, 19)).toEqual([[4, 1], [3, 1], [2, 1], [1, 1]]);
    expect(pathOf(5).slice(-3)).toEqual([[3, 3], [3, 2], [2, 2]]);
    for (const size of [5, 7] as const) {
      const path = pathOf(size);
      expect(new Set(path.map((c) => cellKey(size, c))).size).toBe(size * size);
      path.slice(1).forEach(([r, c], i) => expect(Math.max(Math.abs(r - path[i]![0]), Math.abs(c - path[i]![1]))).toBe(1));
      expect(path.at(-1)).toEqual([(size - 1) / 2, (size - 1) / 2]);
      // A quarter of the way round stands the next home
      expect(cellKey(size, cellOf(size, 0, outerLength(size) / 4))).toBe(cellKey(size, cellOf(size, 1, 0)));
    }
    expect(safeCells(5).size).toBe(5);
    expect(safeCells(7).size).toBe(9);
  });
  it('counts mouths, and eight for none', () => {
    expect([[1, 0, 0, 0], [1, 1, 1, 0], [1, 1, 1, 1], [0, 0, 0, 0]].map((m) => valueOf(m.map(Boolean)))).toEqual([1, 3, 4, 8]);
  });
});

describe('the rules of Ashta Chamma', () => {
  it('lets chamma and ashta throw again, and takes the turn after three in a row', () => {
    const { config, state } = start(2);
    let s = throws(state, config, 4);
    expect(s.phase).toBe('move');
    s = act(s, config, { type: 'move', pawn: 0 });
    expect(s.currentTurnPlayerId).toBe('a');
    s = act(throws(s, config, 8), config, { type: 'move', pawn: 1 });
    s = throws(s, config, 4);
    expect(s.event).toMatchObject({ kind: 'throw', outcome: 'three-graces' });
    expect(s.currentTurnPlayerId).toBe('b');
    const plain = act(throws(state, config, 3), config, { type: 'move', pawn: 0 });
    expect(plain.currentTurnPlayerId).toBe('b');
  });
  it('sends a rival back to the start, gives another throw, and opens the way in', () => {
    const { config, state } = start(2);
    // Square 9 of a is square 1 of b
    const set: AshtaChammaState = { ...state, pawns: { a: [7, 0, 0, 0], b: [1, 0, 0, 0] } };
    const s = act(throws(set, config, 2), config, { type: 'move', pawn: 0 });
    expect(s.pawns.b).toEqual([0, 0, 0, 0]);
    expect(s.hits.a).toBe(1);
    expect(s.currentTurnPlayerId).toBe('a');
    expect(s.event).toMatchObject({ captured: [{ playerId: 'b', pawn: 0, from: 1, to: 0 }] });
  });
  it('hits nobody on a crossed square', () => {
    const { config, state } = start(2);
    const set: AshtaChammaState = { ...state, pawns: { a: [5, 0, 0, 0], b: [0, 0, 0, 0] } };
    const s = act(throws(set, config, 3), config, { type: 'move', pawn: 0 });
    expect(s.pawns.a[0]).toBe(8);
    expect(s.hits.a).toBe(0);
  });
  it('goes round again until somebody has been hit, unless the way in is open', () => {
    const { state } = start(2);
    const set: AshtaChammaState = { ...state, pawns: { ...state.pawns, a: [14, 0, 0, 0] } };
    expect(walk(set, 'a', 0, 3)).toEqual([15, 0, 1]);
    expect(walk({ ...set, hits: { a: 1, b: 0 } }, 'a', 0, 3)).toEqual([15, 16, 17]);
    expect(walk({ ...set, inner: 'open' }, 'a', 0, 3)).toEqual([15, 16, 17]);
  });
  it('wants an exact throw for the middle, and wins with the last pawn', () => {
    const { config, state } = start(2);
    const set: AshtaChammaState = { ...state, hits: { a: 1, b: 0 }, pawns: { a: [22, 24, 24, 24], b: [0, 0, 0, 0] } };
    const missed = throws(set, config, 3);
    expect(missed.event).toMatchObject({ outcome: 'no-move' });
    expect(missed.currentTurnPlayerId).toBe('b');
    const won = act(throws(set, config, 2), config, { type: 'move', pawn: 0 });
    expect(won.winnerPlayerId).toBe('a');
  });
  it('calls waiting pawns in with a chamma, two with an ashta', () => {
    const { config, state } = start(2, { start: 'called' });
    expect(state.pawns.a).toEqual([0, WAITING, WAITING, WAITING]);
    expect(throws(state, config, 3).movable).toEqual([0]);
    const four = throws(state, config, 4);
    expect(four.movable).toEqual([0, 1, 2, 3]);
    expect(act(four, config, { type: 'move', pawn: 2 }).pawns.a).toEqual([0, WAITING, 0, WAITING]);
    expect(act(throws(state, config, 8), config, { type: 'move', pawn: 2 }).pawns.a.filter((x) => x === 0)).toHaveLength(3);
    const hit = act(throws({ ...state, pawns: { a: [7, WAITING, WAITING, WAITING], b: [1, WAITING, WAITING, WAITING] } }, config, 2), config, { type: 'move', pawn: 0 });
    expect(hit.pawns.b[0]).toBe(WAITING);
  });
  it('protects pairs when asked to', () => {
    const { state } = start(2, { pairs: true });
    const set = { ...state, pawns: { a: [7, 0, 0, 0], b: [1, 1, 0, 0] } };
    expect(walk(set, 'a', 0, 2)).toBeNull();
    expect(walk({ ...set, pairs: false }, 'a', 0, 2)).toEqual([8, 9]);
  });
});

describe('the computer at Ashta Chamma', () => {
  const play = (n: number, over: Partial<AshtaChammaConfig>, seed: number, levels: string[] = []) => {
    const { config, state } = start(n, over);
    const rng = seededRng(seed);
    let s = state;
    let k = 0;
    while (!s.winnerPlayerId && k++ < 6000) {
      const p = s.currentTurnPlayerId;
      s = act(s, config, ashtaChammaModule.getBotAction!(s, p, (levels[s.playerOrder.indexOf(p)] ?? 'medium') as never, config, rng)!, rng);
      for (const q of s.playerOrder) for (const at of s.pawns[q]!) expect(at >= WAITING && at <= goalOf(s.size)).toBe(true);
    }
    return { winner: s.winnerPlayerId, k };
  };
  it.each([[2, {}], [3, {}], [4, {}], [2, { start: 'called' as const }], [4, { size: 7 as const, pawns: 6 }], [4, { inner: 'open' as const, pairs: true }], [3, { pawns: 2 }]])('always finishes with %i players and %o', (n, over) => {
    for (let seed = 1; seed < 9; seed++) expect(play(n, over, seed).winner).toBeTruthy();
  });
  it('plays better the higher the level', () => {
    let wins = 0;
    for (let g = 0; g < 120; g++) if (play(2, {}, g * 7 + 3, g % 2 ? ['easy', 'difficult'] : ['difficult', 'easy']).winner === (g % 2 ? 'b' : 'a')) wins++;
    expect(wins).toBeGreaterThan(72);
  });
});
