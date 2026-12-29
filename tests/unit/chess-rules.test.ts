import { describe, expect, it } from 'vitest';
import { chessModule, getLegalChessMoves, perft, type ChessAction, type ChessState } from '../../packages/games/chess/src/index.js';
import { nowIso, seededRng } from './helpers/rng.js';

const cfg = chessModule.defaultConfig;
const fresh = (): ChessState => chessModule.createInitialState(cfg, { playerIds: ['W', 'B'], rng: seededRng(1), nowIso }).state;
const sq = (name: string) => 'abcdefgh'.indexOf(name[0]!) + (8 - Number(name[1])) * 8;

/** Set up any position from the piece part of a FEN string */
function setup(fen: string, over: Partial<ChessState> = {}): ChessState {
  const [pieces, turn, rights = '-', ep = '-'] = fen.split(' ');
  const board: ChessState['board'] = [];
  for (const ch of pieces!.replaceAll('/', '')) {
    if (/\d/.test(ch)) board.push(...Array(Number(ch)).fill(null));
    else board.push({ color: ch === ch.toUpperCase() ? 'w' : 'b', kind: ch.toLowerCase() as 'p' });
  }
  return {
    ...fresh(), board, turn: turn as 'w', currentTurnPlayerId: turn === 'w' ? 'W' : 'B', enPassantTarget: ep === '-' ? null : sq(ep),
    castling: { wK: rights.includes('K'), wQ: rights.includes('Q'), bK: rights.includes('k'), bQ: rights.includes('q') }, ...over,
  };
}
const play = (s: ChessState, ...moves: string[]): ChessState =>
  moves.reduce((cur, m) => {
    const action: ChessAction = { type: 'move', from: sq(m.slice(0, 2)), to: sq(m.slice(2, 4)), ...(m[4] ? { promotion: m[4] as 'q' } : {}) };
    expect(chessModule.validateAction(cur, cur.currentTurnPlayerId, action, cfg)).toEqual({ valid: true });
    return chessModule.applyAction(cur, cur.currentTurnPlayerId, action, cfg, seededRng(1)).state;
  }, s);
const count = (s: ChessState, depth: number): number =>
  depth === 0 ? 1 : getLegalChessMoves(s).reduce((n, m) => n + count(chessModule.applyAction(s, s.currentTurnPlayerId, { type: 'move', ...m }, cfg, seededRng(1)).state, depth - 1), 0);

describe('chess rules', () => {
  it('generates exactly the known number of positions', () => {
    expect([1, 2, 3].map((d) => count(fresh(), d))).toEqual([20, 400, 8902]);
    expect(perft(fresh(), 4)).toBe(197281);
    const kiwi = setup('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq');
    expect(count(kiwi, 2)).toBe(2039);
    expect(perft(kiwi, 3)).toBe(97862);
    expect(perft(setup('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w -'), 5)).toBe(674624);
  });

  it('ends in a draw on the third repetition, not before', () => {
    const twice = play(fresh(), 'g1f3', 'g8f6', 'f3g1', 'f6g8');
    expect(twice.isDraw).toBe(false);
    const thrice = play(twice, 'g1f3', 'g8f6', 'f3g1', 'f6g8');
    expect(thrice).toMatchObject({ isDraw: true, winnerPlayerId: null });
    expect(thrice.statusText).toMatch(/three times/);
  });

  it('only calls a bishop ending drawn when the bishops share a colour', () => {
    // Black bishop takes the last pawn in both; only the square colours differ
    expect(play(setup('4k3/8/8/8/3b4/8/1P6/2B1K3 b'), 'd4b2').isDraw).toBe(true);
    expect(play(setup('4k3/8/8/8/4b3/8/2P5/2B1K3 b'), 'e4c2').isDraw).toBe(false);
    expect(play(setup('4k3/8/8/8/3n4/8/2P5/4K3 b'), 'd4c2').isDraw).toBe(true);
  });

  it('knows the fifty-move rule, stalemate and mate', () => {
    expect(play(setup('4k3/8/8/8/8/8/8/R3K3 w', { halfMoveClock: 99 }), 'a1a2').statusText).toMatch(/fifty/);
    expect(play(setup('7k/8/6K1/8/8/8/8/5Q2 w'), 'f1f7').statusText).toMatch(/Stalemate/);
    expect(play(fresh(), 'f2f3', 'e7e5', 'g2g4', 'd8h4')).toMatchObject({ winnerPlayerId: 'B' });
  });

  it('writes moves the way score sheets do', () => {
    expect(play(setup('4k3/8/8/8/8/8/8/R4RK1 w'), 'a1d1').history).toEqual(['Rad1']);
    expect(play(setup('4k3/8/8/R7/8/8/8/R5K1 w'), 'a1a3').history).toEqual(['R1a3']);
    expect(play(setup('4k3/P7/8/8/8/8/8/6K1 w'), 'a7a8n').history).toEqual(['a8=N']);
    expect(play(setup('4k3/8/8/3pP3/8/8/8/4K3 w - d6'), 'e5d6').history).toEqual(['exd6']);
    expect(play(fresh(), 'e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'e1g1').history.at(-1)).toBe('O-O');
  });

  it('handles draw offers and resigning from either side', () => {
    const offered = chessModule.applyAction(fresh(), 'B', { type: 'offer-draw' }, cfg, seededRng(1)).state;
    expect(chessModule.validateAction(offered, 'B', { type: 'answer-draw', accept: true }, cfg).valid).toBe(false);
    expect(chessModule.applyAction(offered, 'W', { type: 'answer-draw', accept: true }, cfg, seededRng(1))).toMatchObject({ completed: true, isDraw: true });
    expect(play(offered, 'e2e4').drawOfferBy).toBeNull();
    expect(chessModule.applyAction(fresh(), 'B', { type: 'resign' }, cfg, seededRng(1))).toMatchObject({ completed: true, winnerPlayerIds: ['W'] });
  });
});

describe('chess bot', () => {
  const pick = (s: ChessState, level: 'easy' | 'medium' | 'hard' | 'difficult', seed = 1) =>
    chessModule.getBotAction!(s, s.currentTurnPlayerId, level, cfg, seededRng(seed)) as Extract<ChessAction, { type: 'move' }>;

  it('finds mate in one and mate in two', () => {
    const one = setup('6k1/5ppp/8/8/8/8/8/R5K1 w');
    for (const level of ['medium', 'hard', 'difficult'] as const) expect(pick(one, level).to).toBe(sq('a8'));
    let s = setup('7k/8/8/8/8/8/R7/1R4K1 w');
    for (let i = 0; i < 12 && !s.winnerPlayerId; i++) {
      s = chessModule.applyAction(s, s.currentTurnPlayerId, pick(s, 'difficult'), cfg, seededRng(1)).state;
    }
    expect(s.winnerPlayerId).toBe('W');
  });

  it('takes a hanging queen and answers quickly', () => {
    const s = setup('rnb1kbnr/pppp1ppp/8/4p3/4P1q1/7P/PPPP1PP1/RNBQKBNR w KQkq');
    for (const level of ['medium', 'hard', 'difficult'] as const) {
      const t = performance.now();
      expect([sq('h3'), sq('d1')]).toContain(pick(s, level).from);
      expect(performance.now() - t).toBeLessThan(2500);
    }
  });

  it('gets stronger with each level', () => {
    const match = (a: 'easy' | 'medium' | 'hard', b: 'medium' | 'hard' | 'difficult', seed: number) => {
      const levels = seed % 2 ? { W: a, B: b } : { W: b, B: a };
      const rng = seededRng(seed);
      let s = fresh();
      for (let i = 0; i < 120 && !s.winnerPlayerId && !s.isDraw; i++) {
        const id = s.currentTurnPlayerId as 'W' | 'B';
        s = chessModule.applyAction(s, id, chessModule.getBotAction!(s, id, levels[id], cfg, rng)!, cfg, rng).state;
      }
      const worth = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
      const edge = s.board.reduce((n, p) => n + (p ? (p.color === 'w' ? 1 : -1) * worth[p.kind] : 0), 0);
      const strong = seed % 2 ? -1 : 1;
      return s.winnerPlayerId ? (levels[s.winnerPlayerId as 'W'] === b ? 1 : 0) : edge * strong > 2 ? 1 : 0;
    };
    expect([1, 2, 3, 4].reduce((n, seed) => n + match('easy', 'medium', seed), 0)).toBeGreaterThanOrEqual(3);
    expect([5, 6].reduce((n, seed) => n + match('medium', 'hard', seed), 0)).toBeGreaterThanOrEqual(1);
  }, 60_000);
});
