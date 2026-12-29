import { describe, expect, it } from 'vitest';
import { checkersModule, type CheckersConfig } from '../../packages/games/checkers/src/index.js';
import { nowIso, seededRng } from './helpers/rng.js';

const cfg: CheckersConfig = { variant: 'american', mandatoryCapture: true };
const fresh = () => checkersModule.createInitialState(cfg, { playerIds: ['R', 'B'], rng: seededRng(1), nowIso }).state;

describe('checkers bot, american rules', () => {
  const play = (a: 'easy' | 'medium' | 'hard', b: 'medium' | 'hard' | 'difficult', seed: number) => {
    const rng = seededRng(seed);
    const levels: Record<string, 'easy' | 'medium' | 'hard' | 'difficult'> = seed % 2 ? { R: a, B: b } : { R: b, B: a };
    let s = fresh();
    let slowest = 0;
    while (!s.winnerPlayerId && !s.isDraw && s.turns < 160) {
      const id = s.currentTurnPlayerId;
      const t = performance.now();
      const action = checkersModule.getBotAction!(s, id, levels[id]!, cfg, rng)!;
      slowest = Math.max(slowest, performance.now() - t);
      expect(checkersModule.validateAction(s, id, action, cfg)).toEqual({ valid: true });
      s = checkersModule.applyAction(s, id, action, cfg, rng).state;
    }
    expect(slowest).toBeLessThan(2500);
    const lead = s.board.reduce((n, p) => n + (p ? (p.color === 'r' ? 1 : -1) * (p.king ? 1.5 : 1) : 0), 0) * (seed % 2 ? -1 : 1);
    return s.winnerPlayerId ? Number(levels[s.winnerPlayerId] === b) : lead > 1 ? 1 : lead < -1 ? 0 : 0.5;
  };
  it.each([['easy', 'medium', 3], ['medium', 'hard', 2]] as const)('%s loses to %s', (weak, strong, atLeast) => {
    expect([1, 2, 3, 4].reduce((n, seed) => n + play(weak, strong, seed), 0)).toBeGreaterThanOrEqual(atLeast);
  }, 60_000);
  it('medium loses to difficult', () => {
    expect(play('medium', 'difficult', 9) + play('medium', 'difficult', 10)).toBeGreaterThanOrEqual(1.5);
  }, 60_000);
});
