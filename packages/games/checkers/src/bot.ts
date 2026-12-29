import type { RandomSource } from '@vinodam/fairness';
import { legalSteps, playStep, type CheckersRules, type Position, type Step } from './rules.js';

export type CheckersLevel = 'easy' | 'medium' | 'hard' | 'difficult';
const LEVELS: Record<CheckersLevel, { depth: number; nodes: number; noise: number }> = {
  easy: { depth: 1, nodes: 2_000, noise: 90 },
  medium: { depth: 3, nodes: 8_000, noise: 22 },
  hard: { depth: 6, nodes: 30_000, noise: 4 },
  difficult: { depth: 14, nodes: 120_000, noise: 0 },
};

function evaluate({ b, side }: Position, flying: boolean): number {
  let score = 0;
  let red = 0;
  let black = 0;
  for (let sq = 0; sq < 64; sq++) {
    const v = b[sq]!;
    if (!v) continue;
    const c = v > 0 ? 1 : -1;
    const row = sq >> 3;
    const col = sq & 7;
    if (c > 0) red++;
    else black++;
    let s: number;
    if (v * c === 2) s = (flying ? 280 : 150) + (row > 1 && row < 6 && col > 1 && col < 6 ? 10 : 0);
    else {
      const ahead = c > 0 ? 7 - row : row;
      // Men left at home stop the other side from being crowned
      s = 100 + ahead * 3 + (ahead === 6 ? 12 : 0) + (ahead === 0 ? 9 : 0) + (col > 1 && col < 6 ? 3 : 0);
    }
    score += c * s;
  }
  // Ahead on pieces? Then every even swap helps
  if (red !== black) score += Math.round(((red - black) * 60) / (red + black));
  return score * side;
}

export function chooseCheckersStep(pos: Position, rules: CheckersRules, level: CheckersLevel, rng: RandomSource, repeats: (next: Position) => boolean): Step | null {
  const { depth: maxDepth, nodes: limit, noise } = LEVELS[level];
  let nodes = 0;
  const search = (p: Position, depth: number, alpha: number, beta: number, ply: number): number => {
    if (++nodes > limit) return 0;
    const steps = legalSteps(p, rules);
    if (steps.length === 0) return -50_000 + ply;
    // Never judge a position with a capture still to be made
    if (depth <= 0 && (steps[0]!.over < 0 || ply > 30)) return evaluate(p, rules.flying);
    if (depth > 0) steps.sort((x, y) => Number(y.over >= 0) - Number(x.over >= 0));
    let best = -Infinity;
    let a = alpha;
    for (const s of steps) {
      const { next } = playStep(p, s, rules);
      const v = next.side === p.side ? search(next, depth, a, beta, ply + 1) : -search(next, depth - 1, -beta, -a, ply + 1);
      if (v > best) best = v;
      if (v > a) a = v;
      if (a >= beta) break;
    }
    return best;
  };

  let list = legalSteps(pos, rules).map((step) => ({ step, v: 0 }));
  if (list.length <= 1) return list[0]?.step ?? null;
  for (let depth = 1; depth <= maxDepth; depth++) {
    const next: typeof list = [];
    let a = -Infinity;
    for (const { step } of list) {
      const { next: after } = playStep(pos, step, rules);
      const window = a - 120;
      const v = after.side === pos.side ? search(after, depth, window, Infinity, 1) : repeats(after) ? 0 : -search(after, depth - 1, -Infinity, -window, 1);
      if (nodes > limit && depth > 1) break;
      next.push({ step, v });
      a = Math.max(a, v);
    }
    if (next.length < list.length) break;
    list = next.sort((x, y) => y.v - x.v);
  }
  const jitter = noise + 1;
  return list.map(({ step, v }) => ({ step, v: Math.abs(v) > 40_000 ? v : v + rng.int(0, jitter * 2) - jitter })).reduce((x, y) => (y.v > x.v ? y : x)).step;
}

/** Positive when `side` is doing better, in hundredths of a man */
export const checkersBalance = (pos: Position, side: 1 | -1, flying: boolean) => evaluate(pos, flying) * (pos.side === side ? 1 : -1);
