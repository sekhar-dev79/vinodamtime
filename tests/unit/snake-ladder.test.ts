import { describe, expect, it } from 'vitest';
import { makeSurpriseBoard, snakeLadderModule, type SnakeLadderConfig, type SnakeLadderState } from '../../packages/games/snake-and-ladder/src/index.js';
import { nowIso, seededRng } from './helpers/rng.js';

const game = (over: Partial<SnakeLadderConfig> = {}, positions: Record<string, number> = {}) => {
  const cfg = { ...snakeLadderModule.defaultConfig, ...over };
  let s: SnakeLadderState = snakeLadderModule.createInitialState(cfg, { playerIds: ['A', 'B'], rng: seededRng(3), nowIso }).state;
  s = { ...s, positions: { ...s.positions, ...positions } };
  return {
    roll: (dice: number) => (s = snakeLadderModule.applyAction(s, s.currentTurnPlayerId, { type: 'roll' }, cfg, { int: () => dice }).state),
  };
};

describe('snakes and ladders', () => {
  it('describes each move so every screen can replay it', () => {
    expect(game().roll(4)).toMatchObject({ positions: { A: 14 }, climbs: { A: 1 }, event: { from: 0, path: [1, 2, 3, 4], jump: { kind: 'ladder', to: 14 }, again: false } });
    expect(game({}, { A: 15 }).roll(2)).toMatchObject({ positions: { A: 7 }, slides: { A: 1 }, event: { path: [16, 17], jump: { kind: 'snake', to: 7 } } });
  });

  it('handles a roll that is too big for 100 in all three ways', () => {
    expect(game({}, { A: 97 }).roll(5)).toMatchObject({ positions: { A: 97 }, currentTurnPlayerId: 'B', event: { outcome: 'too-many', path: [] } });
    expect(game({ overshoot: 'bounce' }, { A: 97 }).roll(5)).toMatchObject({ positions: { A: 98 }, event: { path: [98, 99, 100, 99, 98] } });
    expect(game({ overshoot: 'finish' }, { A: 97 }).roll(5)).toMatchObject({ winnerPlayerId: 'A', event: { path: [98, 99, 100] } });
    // Counting back can still end on a snake
    expect(game({ overshoot: 'bounce' }, { A: 96 }).roll(5)).toMatchObject({ positions: { A: 78 } });
    expect(game({}, { A: 96 }).roll(4)).toMatchObject({ winnerPlayerId: 'A' });
  });

  it('gives another roll for a six, but not after the third', () => {
    const g = game({ board: 'towers' });
    expect(g.roll(6)).toMatchObject({ currentTurnPlayerId: 'A', event: { again: true } });
    expect(g.roll(6).positions.A).toBe(12);
    expect(g.roll(6)).toMatchObject({ currentTurnPlayerId: 'B', positions: { A: 12 }, event: { outcome: 'three-sixes' } });
    expect(game({ bonusOnSix: false }).roll(6).currentTurnPlayerId).toBe('B');
  });

  it('can ask for a six to start', () => {
    expect(game({ startOn: 'six' }).roll(5)).toMatchObject({ positions: { A: 0 }, event: { outcome: 'needs-six' } });
    expect(game({ startOn: 'six' }).roll(6)).toMatchObject({ positions: { A: 1 }, currentTurnPlayerId: 'A' });
  });

  it('makes sound boards, and every board and rule set can be finished', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const { ladders, snakes } = makeSurpriseBoard(seededRng(seed));
      const up = Object.entries(ladders).map(([a, b]) => [Number(a), b] as const);
      const down = Object.entries(snakes).map(([a, b]) => [Number(a), b] as const);
      expect(up).toHaveLength(7);
      expect(down).toHaveLength(7);
      expect(up.every(([a, b]) => b > a && a > 1 && b < 99)).toBe(true);
      expect(down.every(([a, b]) => b < a && b > 1 && a < 99)).toBe(true);
      expect(new Set([...up, ...down].flat()).size).toBe(28);
    }
    const lengths: number[] = [];
    for (const board of ['classic', 'towers', 'surprise'] as const) for (const overshoot of ['stay', 'bounce', 'finish'] as const) for (const startOn of ['any', 'six'] as const) for (let seed = 1; seed <= 20; seed++) {
      const cfg = { ...snakeLadderModule.defaultConfig, board, overshoot, startOn };
      const rng = seededRng(seed);
      let s = snakeLadderModule.createInitialState(cfg, { playerIds: ['A', 'B', 'C', 'D'], rng, nowIso }).state;
      while (!s.winnerPlayerId && s.movesCount < 3000) s = snakeLadderModule.applyAction(s, s.currentTurnPlayerId, { type: 'roll' }, cfg, rng).state;
      expect(s.positions[s.winnerPlayerId!]).toBe(100);
      lengths.push(s.movesCount);
    }
    expect(lengths.reduce((a, b) => a + b, 0) / lengths.length).toBeLessThan(160);
  });
});
