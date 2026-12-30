import { describe, expect, it } from 'vitest';
import { applyBrainvitaMove, BRAINVITA_VARIANTS, brainvitaSolution, createBrainvitaState } from '../../packages/games/brainvita/src/index.js';
import { buildDeck, canPlay, lastCardModule, type Card, type LastCardState } from '../../packages/games/last-card/src/index.js';
import { cubeShape, invertTurn, isCubeSolved, nameTurn, parseMove, scrambleCube, solveCubeByLayers } from '../../packages/games/magic-cube/src/index.js';
import { MORRIS_BOARDS, morrisModule, takeable, type MorrisState } from '../../packages/games/morris/src/index.js';
import { legalTargets, lookAlong, poolModule, simulatePool, TABLE_L, TABLE_W, type PoolBall, type PoolState } from '../../packages/games/pool/src/index.js';
import { reversiFlips, reversiModule, reversiMoves } from '../../packages/games/reversi/src/index.js';
import { vamanaModule, type VamanaState } from '../../packages/games/vamana/src/index.js';
import type { GameModule } from '../../packages/game-engine/src/index.js';

const seeded = (seed: number) => {
  let a = seed;
  return { int: (x: number, y: number) => { a = (Math.imul(a, 1103515245) + 12345) & 0x7fffffff; return x + (a % (y - x)); } };
};
/** Lets bots play a whole game and checks every move they make is legal */
function play<C, S extends { currentTurnPlayerId: string }, A>(m: GameModule<C, S, A>, cfg: Partial<C>, levels: ['easy' | 'medium' | 'hard' | 'difficult', 'easy' | 'medium' | 'hard' | 'difficult'], seed: number, players = ['A', 'B']) {
  const rng = seeded(seed);
  const config = m.configSchema.parse({ ...m.defaultConfig, ...cfg });
  let s = m.createInitialState(config, { playerIds: players, rng, nowIso: '' }).state;
  for (let i = 0; i < 1500; i++) {
    const id = s.currentTurnPlayerId;
    const a = m.getBotAction!(s, id, id === players[0] ? levels[0] : levels[1], config, rng)!;
    expect(m.validateAction(s, id, a, config)).toEqual({ valid: true });
    const r = m.applyAction(s, id, a, config, rng);
    s = r.state;
    if (r.completed) return { state: s, winner: r.winnerPlayerIds[0] ?? null };
  }
  throw new Error('This game never ended');
}

describe('Brainvita boards', () => {
  it('has a full solution written down for every board and figure', () => {
    expect(BRAINVITA_VARIANTS.length).toBeGreaterThanOrEqual(23);
    for (const v of BRAINVITA_VARIANTS) {
      const end = brainvitaSolution(v.id).reduce((s, m) => { const n = applyBrainvitaMove(s, m); expect(n, v.id).not.toBe(s); return n; }, createBrainvitaState(v.id));
      expect(end.marblesLeft, v.id).toBe(1);
    }
  });
  it('jumps along the slant only on the triangle', () => {
    const s = createBrainvitaState('tri15');
    expect(applyBrainvitaMove(s, { from: 12, to: 0 }).marblesLeft).toBe(13);
    const sq = createBrainvitaState('square6');
    expect(applyBrainvitaMove(sq, { from: 21 - 14, to: 21 })).toBe(sq);
  });
});

describe("Nine Men's Morris", () => {
  const cfg = { board: 'nine' as const, flying: true };
  const at = (cells: Record<number, 0 | 1>, over: Partial<MorrisState> = {}): MorrisState => ({
    ...morrisModule.createInitialState(cfg, { playerIds: ['A', 'B'], rng: seeded(1), nowIso: '' }).state, hand: [0, 0],
    cells: MORRIS_BOARDS.nine.points.map((_, i) => cells[i] ?? null), ...over,
  });
  it('has 24 points and 16 mills, or 20 with the diagonals', () => {
    expect([MORRIS_BOARDS.nine.points.length, MORRIS_BOARDS.nine.mills.length, MORRIS_BOARDS.twelve.mills.length, MORRIS_BOARDS.six.points.length, MORRIS_BOARDS.three.mills.length]).toEqual([24, 16, 20, 16, 8]);
  });
  it('lets a mill take one man, but not one that stands in a mill', () => {
    const s = at({ 0: 0, 1: 0, 3: 0, 20: 0, 4: 1, 5: 1, 6: 1, 16: 1 });
    const mill = morrisModule.applyAction(s, 'A', { type: 'move', from: 3, to: 2 }, cfg).state;
    expect(mill.taking).toBe(true);
    expect(takeable(MORRIS_BOARDS.nine, mill.cells, 1)).toEqual([16]);
    expect(morrisModule.validateAction(mill, 'A', { type: 'take', at: 4 }, cfg).valid).toBe(false);
    expect(morrisModule.applyAction(mill, 'A', { type: 'take', at: 16 }, cfg).state).toMatchObject({ taking: false, lost: [0, 1], currentTurnPlayerId: 'B' });
  });
  it('flies with three men, and ends at two or when nobody can move', () => {
    const s = at({ 0: 0, 1: 0, 9: 0, 20: 1, 21: 1, 12: 1 });
    expect(morrisModule.validateAction(s, 'A', { type: 'move', from: 9, to: 2 }, cfg).valid).toBe(true);
    const mill = morrisModule.applyAction(s, 'A', { type: 'move', from: 9, to: 2 }, cfg).state;
    expect(morrisModule.applyAction(mill, 'A', { type: 'take', at: 12 }, cfg)).toMatchObject({ completed: true, winnerPlayerIds: ['A'], state: { ending: 'men' } });
    const shut = at({ 0: 1, 1: 0, 7: 0, 2: 1, 3: 0, 9: 0, 4: 1, 5: 0, 6: 1, 15: 0, 11: 0, 13: 0 });
    expect(morrisModule.applyAction(shut, 'A', { type: 'move', from: 15, to: 14 }, cfg)).toMatchObject({ completed: true, winnerPlayerIds: ['A'], state: { ending: 'stuck' } });
  });
  it('plays every board to its end, and stronger bots win', () => {
    for (const board of ['three', 'six', 'nine', 'twelve'] as const) expect(play(morrisModule, { board }, ['hard', 'easy'], 5).winner, board).toBe('A');
  });
});

describe('Reversi', () => {
  it('opens with four moves and turns lines in every direction', () => {
    const s = reversiModule.createInitialState({ size: 8 }, { playerIds: ['A', 'B'], rng: seeded(1), nowIso: '' }).state;
    expect(reversiMoves(s.cells, 8, 0)).toHaveLength(4);
    const cells = Array(64).fill(null);
    cells[27] = 0; [28, 35, 36, 20, 19].forEach((i) => { cells[i] = 1; });
    expect(reversiFlips(cells, 8, 29, 0)).toEqual([28]);
    expect(reversiFlips(cells, 8, 45, 0)).toEqual([36]);
  });
  it('plays to the end on every size', () => {
    for (const size of [6, 8] as const) expect(play(reversiModule, { size }, ['hard', 'easy'], 3).winner).toBe('A');
  });
});

describe('Vamana Guntalu', () => {
  const seeds = (s: VamanaState) => s.pits.reduce((a, b) => a + b, 0) + s.store[0] + s.store[1];
  it('never loses or makes a seed', () => {
    for (const cfg of [{}, { rounds: 3 }, { rules: 'kalah' as const, seeds: 4 }]) {
      const rng = seeded(9);
      const config = vamanaModule.configSchema.parse(cfg);
      let s = vamanaModule.createInitialState(config, { playerIds: ['A', 'B'], rng, nowIso: '' }).state;
      const all = seeds(s);
      for (let i = 0; i < 400 && !s.winnerPlayerId && !s.isDraw; i++) {
        s = vamanaModule.applyAction(s, s.currentTurnPlayerId, vamanaModule.getBotAction!(s, s.currentTurnPlayerId, 'medium', config, rng)!, config).state;
        expect(seeds(s)).toBe(all);
      }
      expect(Boolean(s.winnerPlayerId) || s.isDraw).toBe(true);
    }
  });
  it('gives another turn in Kalah when the last seed falls in your store', () => {
    const config = vamanaModule.configSchema.parse({ rules: 'kalah', seeds: 4 });
    const s = vamanaModule.createInitialState(config, { playerIds: ['A', 'B'], rng: seeded(1), nowIso: '' }).state;
    expect(vamanaModule.applyAction(s, 'A', { type: 'sow', pit: 2 }, config).state).toMatchObject({ currentTurnPlayerId: 'A', store: [1, 0] });
  });
});

describe('Last Card', () => {
  const cfg = lastCardModule.defaultConfig;
  const card = (id: number, suit: Card['suit'], kind: Card['kind']): Card => ({ id, suit, kind });
  const table = (hands: Record<string, Card[]>, over: Partial<LastCardState> = {}): LastCardState => {
    const s = lastCardModule.createInitialState(cfg, { playerIds: Object.keys(hands), rng: seeded(4), nowIso: '' }).state;
    return { ...s, hands, counts: Object.fromEntries(Object.entries(hands).map(([k, v]) => [k, v.length])), pile: [card(900, 'flame', '5')], suit: 'flame', ...over };
  };
  it('has 108 cards and deals seven to each', () => {
    expect(buildDeck()).toHaveLength(108);
    const s = lastCardModule.createInitialState(cfg, { playerIds: ['A', 'B', 'C'], rng: seeded(2), nowIso: '' }).state;
    expect(Object.values(s.counts)).toEqual([7, 7, 7]);
    expect(s.drawCount).toBe(108 - 22);
  });
  it('follows suit or number, and costs two cards to forget the call', () => {
    const s = table({ A: [card(1, 'flame', '9'), card(2, 'leaf', '3')], B: [card(3, 'sun', '1')] });
    expect([canPlay(s, card(1, 'flame', '9')), canPlay(s, card(8, 'wave', '5')), canPlay(s, card(9, 'leaf', '3')), canPlay(s, card(10, null, 'wild'))]).toEqual([true, true, false, true]);
    expect(lastCardModule.applyAction(s, 'A', { type: 'play', card: 1 }, cfg, seeded(1)).state.counts.A).toBe(3);
    expect(lastCardModule.applyAction(s, 'A', { type: 'play', card: 1, call: true }, cfg, seeded(1)).state.counts.A).toBe(1);
  });
  it('punishes a bluff, and an honest Plus four that was doubted', () => {
    const bluff = table({ A: [card(1, null, 'plus4'), card(2, 'flame', '3'), card(4, 'sun', '3')], B: [card(3, 'sun', '1')] });
    const s = lastCardModule.applyAction(bluff, 'A', { type: 'play', card: 1, suit: 'leaf' }, cfg, seeded(1)).state;
    expect(lastCardModule.applyAction(s, 'B', { type: 'challenge' }, cfg, seeded(1)).state).toMatchObject({ counts: { A: 6, B: 1 }, currentTurnPlayerId: 'B' });
    const honest = table({ A: [card(1, null, 'plus4'), card(2, 'leaf', '3'), card(4, 'sun', '3')], B: [card(3, 'sun', '1')] });
    const h = lastCardModule.applyAction(honest, 'A', { type: 'play', card: 1, suit: 'leaf' }, cfg, seeded(1)).state;
    expect(lastCardModule.applyAction(h, 'B', { type: 'challenge' }, cfg, seeded(1)).state).toMatchObject({ counts: { A: 2, B: 7 }, currentTurnPlayerId: 'A' });
  });
  it('never shows a rival hand, the pile to come, or a bluff', () => {
    const s = lastCardModule.createInitialState(cfg, { playerIds: ['A', 'B'], rng: seeded(2), nowIso: '' }).state;
    const seen = lastCardModule.sanitizeStateForPlayer!({ ...s, pending: { n: 4, kind: 'plus4', by: 'B', bluff: true, solo: true } }, 'A') as LastCardState;
    expect(seen.hands.A).toHaveLength(7);
    expect([seen.hands.B, seen.drawPile, seen.pending!.bluff]).toEqual([[], [], false]);
    expect(seen.counts.B).toBe(7);
  });
  it('plays whole matches with every house rule', () => {
    for (let seed = 1; seed < 25; seed++) play(lastCardModule, { stacking: seed % 2 === 0, sevenZero: seed % 3 === 0 }, ['medium', 'hard'], seed, ['A', 'B', 'C', 'D']);
  });
});

describe('8 Ball Pool', () => {
  const ball = (n: number, x: number, y: number, potted = false): PoolBall => ({ n, x, y, potted });
  const table = (balls: PoolBall[], over: Partial<PoolState> = {}): PoolState => {
    const s = poolModule.createInitialState(poolModule.defaultConfig, { playerIds: ['A', 'B'], rng: seeded(3), nowIso: '' }).state;
    return { ...s, broken: true, inHand: null, balls: s.balls.map((b) => balls.find((o) => o.n === b.n) ?? ball(b.n, 0, 0, true)), ...over };
  };
  const up = -Math.PI / 2;
  const shot = (over = {}) => ({ angle: up, power: 0.35, side: 0, lift: 0, ...over });
  it('draws back, stops or follows with the spin it is given', () => {
    const y = (lift: number) => simulatePool([ball(0, 25, 72), ball(1, 25, 52)], shot({ lift })).balls[0]!.y;
    expect(y(-1)).toBeGreaterThan(y(0));
    expect(y(0)).toBeGreaterThan(y(1));
  });
  it('sends side spin off a cushion to the side it was struck', () => {
    const x = (side: number) => simulatePool([ball(0, 25, 60)], shot({ side, power: 0.4 })).balls[0]!.x;
    expect(x(1)).toBeGreaterThan(27);
    expect(x(-1)).toBeLessThan(23);
  });
  it('hits where the guide points', () => {
    const balls = [ball(0, 20, 80), ball(3, 30, 40)];
    const angle = Math.atan2(-40, 9);
    const look = lookAlong(balls, angle);
    const hit = simulatePool(balls, shot({ angle, power: 0.6 })).events.find((e) => e.kind === 'hit')!;
    expect(look.ball?.n).toBe(3);
    expect(Math.hypot((look.x + 30) / 2 - hit.x, (look.y + 40) / 2 - hit.y)).toBeLessThan(0.25);
  });
  it('keeps every ball on the table or in a pocket after a full break', () => {
    for (let seed = 1; seed < 8; seed++) {
      const s = poolModule.createInitialState(poolModule.defaultConfig, { playerIds: ['A', 'B'], rng: seeded(seed), nowIso: '' }).state;
      const r = simulatePool(s.balls, shot({ power: 1, angle: up + seed * 0.004 }));
      for (const b of r.balls) if (!b.potted) expect(b.x > 0 && b.x < TABLE_W && b.y > 0 && b.y < TABLE_L).toBe(true);
    }
  });
  it('gives groups, fouls and the win by the rules', () => {
    const legal = table([ball(0, 6.5, 30), ball(3, 6.5, 14.5), ball(8, 40, 60), ball(10, 40, 80)]);
    const corner = Math.atan2(1.3 - 14.5, 1.3 - 6.5);
    const aim = Math.atan2(14.5 - Math.sin(corner) * 2.84 - 30, 6.5 - Math.cos(corner) * 2.84 - 6.5);
    const pot = poolModule.applyAction(legal, 'A', { type: 'shoot', ...shot({ angle: aim, power: 0.3 }) }, poolModule.defaultConfig).state;
    expect(pot.last).toMatchObject({ potted: [3], foul: null });
    expect(pot).toMatchObject({ groups: { A: 'solids', B: 'stripes' }, currentTurnPlayerId: 'A' });
    expect(legalTargets(pot, 'A')).toEqual([8]);
    const early = table([ball(0, 6.5, 30), ball(8, 6.5, 14.5), ball(3, 40, 60), ball(10, 40, 80)], { groups: { A: 'solids', B: 'stripes' } });
    expect(poolModule.applyAction(early, 'A', { type: 'shoot', ...shot({ angle: aim, power: 0.3 }) }, poolModule.defaultConfig)).toMatchObject({ completed: true, winnerPlayerIds: ['B'] });
    const miss = poolModule.applyAction(legal, 'A', { type: 'shoot', ...shot({ angle: 0.3, power: 0.1 }) }, poolModule.defaultConfig).state;
    expect(miss).toMatchObject({ inHand: 'any', currentTurnPlayerId: 'B', last: { foul: 'no-hit' } });
  });
  it('is played to the end by bots in every game', () => {
    for (const rules of ['eight', 'nine'] as const) play(poolModule, { rules, callEight: rules === 'eight' }, ['hard', 'medium'], 11);
  });
});

describe('Magic Cube', () => {
  it('turns the right way and undoes itself', () => {
    for (const n of [2, 3, 4, 5]) {
      const shape = cubeShape(n);
      for (const m of ['R', "U'", 'F2', 'L', 'D', "B'"]) {
        const t = parseMove(m, n);
        expect(nameTurn(t, n)).toBe(m);
        expect(isCubeSolved(n, shape.turn(shape.turn(shape.solved(), t), invertTurn(t)))).toBe(true);
      }
      // Six times R U R' U' brings any cube home
      let c = shape.solved();
      for (let i = 0; i < 6; i++) for (const m of ['R', 'U', "R'", "U'"]) c = shape.turn(c, parseMove(m, n));
      expect(isCubeSolved(n, c)).toBe(true);
    }
    // R brings the front up
    const c = cubeShape(3).turn(cubeShape(3).solved(), parseMove('R'));
    expect(c[cubeShape(3).at([1, 1, 0], [0, 1, 0])]).toBe('F');
  });
  it('solves any mixed cube layer by layer', () => {
    const rng = seeded(77);
    for (const n of [2, 3] as const) {
      const shape = cubeShape(n);
      for (let k = 0; k < 25; k++) {
        let c = shape.solved();
        for (const t of scrambleCube(n, 25, rng.int)) c = shape.turn(c, t);
        const stages = solveCubeByLayers(n, c);
        for (const s of stages) for (const m of s.moves) c = shape.turn(c, m);
        expect(isCubeSolved(n, c)).toBe(true);
        expect(stages.reduce((a, s) => a + s.moves.length, 0)).toBeLessThan(230);
      }
    }
  });
});
