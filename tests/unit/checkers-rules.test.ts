import { describe, expect, it } from 'vitest';
import { checkersModule, getLegalCheckersMoves, type CheckersConfig, type CheckersState } from '../../packages/games/checkers/src/index.js';
import { nowIso, seededRng } from './helpers/rng.js';

const cfg = (variant: CheckersConfig['variant'] = 'american', mandatoryCapture = true): CheckersConfig => ({ variant, mandatoryCapture });
const fresh = (c = cfg()) => checkersModule.createInitialState(c, { playerIds: ['R', 'B'], rng: seededRng(1), nowIso }).state;
/** Red men r, kings R; Black men b, kings B; any other mark is empty */
const setup = (rows: string[], turn: 'r' | 'b' = 'r', c = cfg(), over: Partial<CheckersState> = {}): CheckersState => ({
  ...fresh(c), turn, currentTurnPlayerId: turn === 'r' ? 'R' : 'B', ...over,
  board: rows.join('').split('').map((ch) => (/[rb]/i.test(ch) ? { color: ch.toLowerCase() as 'r', king: ch < 'a' } : null)),
});
const at = (r: number, c: number) => r * 8 + c;
const move = (s: CheckersState, from: number, to: number) => {
  expect(checkersModule.validateAction(s, s.currentTurnPlayerId, { type: 'move', from, to }, cfg())).toEqual({ valid: true });
  return checkersModule.applyAction(s, s.currentTurnPlayerId, { type: 'move', from, to }, cfg(), seededRng(1)).state;
};
/** Positions after whole turns, the published way to check a draughts move generator */
const perft = (s: CheckersState, depth: number): number => {
  if (depth === 0) return 1;
  return getLegalCheckersMoves(s).reduce((n, m) => {
    const next = checkersModule.applyAction(s, s.currentTurnPlayerId, { type: 'move', ...m }, cfg(), seededRng(1)).state;
    return n + perft(next, next.turn === s.turn ? depth : depth - 1);
  }, 0);
};
const E8 = '........';

describe('checkers rules', () => {
  it('matches the published move counts', () => {
    expect([1, 2, 3, 4, 5, 6].map((d) => perft(fresh(), d))).toEqual([7, 49, 302, 1469, 7361, 36768]);
    expect([1, 2, 3, 4, 5].map((d) => perft(fresh(cfg('russian')), d))).toEqual([7, 49, 302, 1469, 7482]);
  });

  it('makes a piece finish its whole chain, then clears what it jumped', () => {
    const s = setup([E8, E8, '...b....', E8, '.b......', 'r.......', E8, E8].with(0, '.......b'));
    const mid = move(s, at(5, 0), at(3, 2));
    expect(mid).toMatchObject({ currentTurnPlayerId: 'R', forcedPieceSq: at(3, 2), jumped: [at(4, 1)] });
    const end = move(mid, at(3, 2), at(1, 4));
    expect(end).toMatchObject({ currentTurnPlayerId: 'B', forcedPieceSq: null, jumped: [] });
    expect(end.board.filter((p) => p?.color === 'b')).toHaveLength(1);
  });

  it('ends the turn when a man is crowned, but not in Russian rules', () => {
    const rows = ['........', '..b.b...', '.r......', E8, E8, E8, E8, '.b......'];
    const us = move(setup(rows), at(2, 1), at(0, 3));
    expect(us).toMatchObject({ crowned: true, currentTurnPlayerId: 'B' });
    expect(us.board[at(0, 3)]).toEqual({ color: 'r', king: true });
    expect(move(setup(rows, 'r', cfg('russian')), at(2, 1), at(0, 3))).toMatchObject({ currentTurnPlayerId: 'R', forcedPieceSq: at(0, 3) });
  });

  it('lets kings fly and men take backwards only in Russian rules', () => {
    const king = [E8, E8, E8, '....b...', E8, E8, '.R......', E8];
    expect(getLegalCheckersMoves(setup(king)).every((m) => m.capturedSq === null)).toBe(true);
    expect(getLegalCheckersMoves(setup(king, 'r', cfg('russian'))).map((m) => m.to)).toEqual([at(2, 5), at(1, 6), at(0, 7)]);
    const back = [E8, E8, '...r....', '....b...', E8, E8, E8, E8];
    expect(getLegalCheckersMoves(setup(back)).some((m) => m.capturedSq !== null)).toBe(false);
    expect(getLegalCheckersMoves(setup(back, 'r', cfg('russian')))).toEqual([{ from: at(2, 3), to: at(4, 5), capturedSq: at(3, 4) }]);
  });

  it('explains a missed jump, unless captures are optional', () => {
    const rows = [E8, E8, E8, E8, '.b......', 'r.....r.', E8, E8];
    const quiet = { type: 'move' as const, from: at(5, 6), to: at(4, 7) };
    expect(checkersModule.validateAction(setup(rows), 'R', quiet, cfg()).reason).toMatch(/jump/);
    expect(checkersModule.validateAction(setup(rows, 'r', cfg('american', false)), 'R', quiet, cfg()).valid).toBe(true);
  });

  it('wins when the rival is blocked, and draws on repetition or forty quiet moves', () => {
    const blocked = move(setup([E8, E8, E8, 'b.......', E8, 'r.r.....', E8, E8]), at(5, 0), at(4, 1));
    expect(blocked).toMatchObject({ winnerPlayerId: 'R', statusText: 'Black has no move left' });
    let s = setup(['.B......', E8, E8, E8, E8, E8, E8, '......R.']);
    for (let i = 0; i < 12 && !s.isDraw; i++) s = move(s, ...([[at(7, 6), at(6, 7)], [at(0, 1), at(1, 0)], [at(6, 7), at(7, 6)], [at(1, 0), at(0, 1)]] as const)[i % 4]!);
    expect(s.statusText).toMatch(/three times/);
    expect(move(setup(['.B......', E8, E8, E8, E8, E8, E8, '......R.'], 'r', cfg(), { quietTurns: 79 }), at(7, 6), at(6, 7)).statusText).toMatch(/40 moves/);
  });
});
