import { describe, expect, it } from 'vitest';
import type { GameModule } from '../../packages/game-engine/src/index.js';
import { connectFourModule, type ConnectFourConfig, type ConnectFourState } from '../../packages/games/connect-four/src/index.js';
import { ticTacToeModule, type TicTacToeConfig, type TicTacToeState } from '../../packages/games/tic-tac-toe/src/index.js';
import { nowIso, seededRng } from './helpers/rng.js';

const ttt = (over: Partial<TicTacToeConfig> = {}) => ({ ...ticTacToeModule.defaultConfig, ...over });
const c4 = (over: Partial<ConnectFourConfig> = {}) => ({ ...connectFourModule.defaultConfig, ...over });
const start = <S,>(m: GameModule<any, S, any>, cfg: unknown): S => m.createInitialState(cfg, { playerIds: ['A', 'B'], rng: seededRng(1), nowIso }).state;
function moves<S extends { currentTurnPlayerId: string }>(m: GameModule<any, S, any>, cfg: unknown, s: S, ...list: object[]): S {
  return list.reduce<S>((cur, action) => {
    expect(m.validateAction(cur, cur.currentTurnPlayerId, action, cfg)).toEqual({ valid: true });
    return m.applyAction(cur, cur.currentTurnPlayerId, action, cfg, seededRng(1)).state;
  }, s);
}
const cells = (...n: number[]) => n.map((cellIndex) => ({ cellIndex }));
const cols = (...n: number[]) => n.map((col) => ({ col }));

describe('tic-tac-toe', () => {
  it('plays a match of rounds, swaps who starts, and stops when it is decided', () => {
    const cfg = ttt({ rounds: 3 });
    let s: TicTacToeState = moves(ticTacToeModule, cfg, start(ticTacToeModule, cfg), ...cells(0, 3, 1, 4, 2));
    expect(s).toMatchObject({ wins: { A: 1, B: 0 }, roundResult: { winnerId: 'A' }, currentTurnPlayerId: 'B', winnerPlayerId: null });
    expect(ticTacToeModule.validateAction(s, 'B', { cellIndex: 5 }, cfg).valid).toBe(false);
    s = moves(ticTacToeModule, cfg, s, { next: true }, ...cells(8, 0, 7, 1, 5, 2));
    expect(s).toMatchObject({ round: 2, wins: { A: 2, B: 0 }, winnerPlayerId: 'A', roundResult: null });
  });

  it('fades the oldest mark, before checking for a line', () => {
    const cfg = ttt({ variant: 'vanishing' });
    // A: 0, 1, 8 then 2. The line 0-1-2 needs mark 0, which has just gone.
    const s: TicTacToeState = moves(ticTacToeModule, cfg, start(ticTacToeModule, cfg), ...cells(0, 3, 1, 4, 8, 7, 2));
    expect(s.board[0]).toBeNull();
    expect(s.winningLine).toBeNull();
    expect(s.board.filter((c) => c === 'A')).toHaveLength(3);
  });

  it('sends the rival to the matching small board in Ultimate', () => {
    const cfg = ttt({ variant: 'ultimate' });
    let s: TicTacToeState = moves(ticTacToeModule, cfg, start(ticTacToeModule, cfg), ...cells(4 * 9 + 2));
    expect(s.nextBoard).toBe(2);
    expect(ticTacToeModule.validateAction(s, 'B', { cellIndex: 0 }, cfg).reason).toMatch(/lit board/);
    // A wins small board 0 (cells 0, 1, 2); sending someone to it then means a free choice
    s = moves(ticTacToeModule, cfg, s, { cellIndex: 2 * 9 }, { cellIndex: 0 }, { cellIndex: 3 }, { cellIndex: 3 * 9 }, { cellIndex: 4 });
    s = moves(ticTacToeModule, cfg, s, { cellIndex: 4 * 9 }, { cellIndex: 6 }, { cellIndex: 6 * 9 }, { cellIndex: 7 }, { cellIndex: 7 * 9 }, { cellIndex: 5 });
    expect(s.localWinners![0]).toBe('B');
    expect(ticTacToeModule.validateAction(s, s.currentTurnPlayerId, { cellIndex: 8 }, cfg).valid).toBe(false);
  });
});

describe('connect four', () => {
  it('lights up every winning line at once', () => {
    const s: ConnectFourState = moves(connectFourModule, c4(), start(connectFourModule, c4()), ...cols(0, 0, 1, 1, 2, 2, 4, 4, 5, 5, 6, 6, 3));
    expect(s.winnerPlayerId).toBe('A');
    expect(s.winningCells).toHaveLength(7);
  });

  it('lets you pop only your own disc, and the column above it falls', () => {
    const cfg = c4({ variant: 'popout' });
    const s: ConnectFourState = moves(connectFourModule, cfg, start(connectFourModule, cfg), ...cols(3, 3));
    expect(connectFourModule.validateAction(s, 'A', { col: 3, pop: true }, c4()).valid).toBe(true);
    const after = moves(connectFourModule, cfg, s, { col: 3, pop: true });
    expect(after.grid[5]![3]).toBe('B');
    expect(after.grid[4]![3]).toBeNull();
    expect(connectFourModule.validateAction(after, 'B', { col: 0, pop: true }, cfg).valid).toBe(false);
    expect(connectFourModule.validateAction(start(connectFourModule, c4()), 'A', { col: 3, pop: true }, c4()).valid).toBe(false);
  });

  it('gives the round to the rival when a pop makes their line', () => {
    const cfg = c4({ variant: 'popout' });
    const s = start<ConnectFourState>(connectFourModule, cfg);
    s.grid[5] = ['B', 'B', 'B', 'A', null, null, null];
    s.grid[4] = [null, null, null, 'B', null, null, null];
    expect(moves(connectFourModule, cfg, s, { col: 3, pop: true })).toMatchObject({ winnerPlayerId: 'B' });
  });
});

type Level = 'easy' | 'medium' | 'hard' | 'difficult';
function duel<S extends { currentTurnPlayerId: string; winnerPlayerId: string | null; isDraw: boolean }>(m: GameModule<any, S, any>, cfg: unknown, a: Level, b: Level, seed: number): number {
  const rng = seededRng(seed);
  const levels: Record<string, Level> = seed % 2 ? { A: a, B: b } : { A: b, B: a };
  let s = start<S>(m, cfg);
  while (!s.winnerPlayerId && !s.isDraw) {
    const id = s.currentTurnPlayerId;
    const t = performance.now();
    const action = m.getBotAction!(s, id, levels[id]!, cfg, rng);
    expect(performance.now() - t).toBeLessThan(2500);
    expect(m.validateAction(s, id, action, cfg)).toEqual({ valid: true });
    s = m.applyAction(s, id, action, cfg, rng).state;
  }
  return s.isDraw ? 0.5 : levels[s.winnerPlayerId!] === b ? 1 : 0;
}
const total = (n: number, f: (seed: number) => number) => Array.from({ length: n }, (_, i) => f(i + 1)).reduce((x, y) => x + y, 0);

describe('line game bots', () => {
  it('Master never loses at 3x3, and Easy can be beaten', () => {
    for (const level of ['easy', 'medium', 'hard'] as const) for (let seed = 1; seed <= 8; seed++) expect(duel(ticTacToeModule, ttt(), level, 'difficult', seed)).toBeGreaterThan(0);
    expect(total(20, (seed) => duel(ticTacToeModule, ttt(), 'easy', 'medium', seed))).toBeGreaterThan(12);
  });
  it.each([
    ['5x5', ttt({ boardSize: 5, winLength: 4 })],
    ['vanishing', ttt({ variant: 'vanishing' })],
    ['ultimate', ttt({ variant: 'ultimate' })],
  ])('gets stronger with each level: %s', (_name, cfg) => {
    expect(total(8, (seed) => duel(ticTacToeModule, cfg, 'easy', 'hard', seed))).toBeGreaterThanOrEqual(6);
  }, 40_000);
  it.each([['classic', c4()], ['popout', c4({ variant: 'popout' })], ['five in a row', c4({ cols: 9, connectLength: 5 })]])('gets stronger with each level: connect four %s', (_name, cfg) => {
    expect(total(6, (seed) => duel(connectFourModule, cfg, 'easy', 'medium', seed))).toBeGreaterThanOrEqual(4);
    expect(total(6, (seed) => duel(connectFourModule, cfg, 'medium', 'hard', seed))).toBeGreaterThanOrEqual(3.5);
  }, 60_000);
  it('Master beats Medium at connect four', () => {
    expect(total(6, (seed) => duel(connectFourModule, c4(), 'medium', 'difficult', seed))).toBeGreaterThanOrEqual(5);
  }, 60_000);
});
