import type { RandomSource } from '@vinodam/fairness';
import { chance, neighbours, pick, type MindHint, type MindLevel } from './common.js';

export interface SumTile { id: number; n: number; /** A helper that adds to or multiplies the number it meets */ op?: '+' | '×' }
export type SumState = Array<SumTile | null>;
export interface SumMove { from: number; to: number }
export interface SumPuzzle { w: number; h: number; tiles: SumState; solution: SumMove[]; goal: number }

export function mergeOf(a: SumTile, b: SumTile): number | null {
  if (a.op && b.op) return null;
  const helper = a.op ? a : b.op ? b : null;
  if (!helper) return a.n === b.n ? a.n * 2 : null;
  const plain = helper === a ? b : a;
  return helper.op === '+' ? plain.n + helper.n : plain.n * helper.n;
}
export function sumMoves(p: Pick<SumPuzzle, 'w' | 'h'>, s: SumState): SumMove[] {
  const near = neighbours(p.w, p.h);
  return s.flatMap((t, from) => (t ? near[from]!.filter((to) => s[to] && mergeOf(t, s[to]!) !== null).map((to) => ({ from, to })) : []));
}
export function mergeTiles(s: SumState, { from, to }: SumMove): SumState {
  const n = s[from] && s[to] ? mergeOf(s[from]!, s[to]!) : null;
  if (n === null) return s;
  // The tile that was moved is the one that lives on, so it can be seen to travel
  return s.map((t, i) => (i === from ? null : i === to ? { id: s[from]!.id, n } : t));
}
export const tilesLeft = (s: SumState): number => s.filter(Boolean).length;
export const sumDone = (_p: SumPuzzle, s: SumState): boolean => tilesLeft(s) === 1;

const keyOf = (s: SumState) => s.map((t) => (t ? `${t.op ?? ''}${t.n}` : '')).join();

/** A way down to one tile, null when there is none, undefined when the search gave up */
export function solveSum(p: Pick<SumPuzzle, 'w' | 'h'>, start: SumState, budget = 60_000): SumMove[] | null | undefined {
  const dead = new Set<string>();
  const near = neighbours(p.w, p.h);
  let nodes = 0;
  const walk = (s: SumState, left: number): SumMove[] | null => {
    if (left === 1) return [];
    if (++nodes > budget) return null;
    const key = keyOf(s);
    if (dead.has(key)) return null;
    // A tile with no neighbour at all can never be joined again
    if (!s.some((t, i) => t && !near[i]!.some((c) => s[c]))) {
      for (const m of sumMoves(p, s)) {
        const rest = walk(mergeTiles(s, m), left - 1);
        if (rest) return [m, ...rest];
      }
    }
    dead.add(key);
    return null;
  };
  const found = walk(start, tilesLeft(start));
  return found ?? (nodes > budget ? undefined : null);
}

const LEVELS: Record<MindLevel, { w: number; h: number; helpers: number; luck: [number, number] }> = {
  easy: { w: 3, h: 3, helpers: 0, luck: [0.05, 0.6] },
  medium: { w: 4, h: 3, helpers: 1, luck: [0, 0.12] },
  hard: { w: 4, h: 4, helpers: 2, luck: [0, 0.03] },
  expert: { w: 5, h: 4, helpers: 3, luck: [0, 0.006] },
};

/** Starts from the last tile and takes the merges apart again, until the board is full */
function unfold(w: number, h: number, helpers: number, rng: RandomSource): SumPuzzle | null {
  const near = neighbours(w, h);
  const cells = w * h;
  let id = 1;
  const goal = pick([1, 1, 3, 5], rng) * 2 ** Math.max(5, Math.ceil(Math.log2(cells)) + 2);
  const s: SumState = Array<SumTile | null>(cells).fill(null);
  s[rng.int(0, cells)] = { id: id++, n: goal };
  const solution: SumMove[] = [];
  let used = 0;
  while (s.includes(null)) {
    const open = s.flatMap((t, to) => (t && !t.op && t.n > 1 ? near[to]!.filter((c) => !s[c]).map((from) => ({ from, to, n: t.n })) : []));
    if (open.length === 0) return null;
    // Big tiles go first, or there would be nothing left to split
    const m = open.sort((a, b) => b.n - a.n)[Math.min(open.length - 1, Math.floor((rng.int(0, 1000) / 1000) ** 1.6 * open.length))]!;
    const filled = tilesLeft(s);
    if (used < helpers && filled > 1 && chance(rng, 0.35 + (filled / cells) * 0.5)) {
      const by = pick([2, 3].filter((k) => m.n % k === 0 && m.n / k > 1), rng);
      const less = pick([1, 2, 3, 4, 5, 6].filter((k) => m.n - k > 1 && (m.n - k) % 2 === 0), rng);
      const times = by && chance(rng, 0.4);
      if (!times && !less) return null;
      const helper: SumTile = times ? { id: id++, n: by, op: '×' } : { id: id++, n: less, op: '+' };
      const rest = times ? m.n / by : m.n - less;
      const [a, b] = chance(rng, 0.5) ? [helper, { id: id++, n: rest }] : [{ id: id++, n: rest }, helper];
      s[m.from] = a;
      s[m.to] = b;
      used++;
    } else {
      if (m.n % 2) { if (open.every((o) => o.n % 2)) return null; continue; }
      s[m.from] = { id: id++, n: m.n / 2 };
      s[m.to] = { id: id++, n: m.n / 2 };
    }
    solution.unshift({ from: m.from, to: m.to });
  }
  return used < helpers ? null : { w, h, tiles: s, solution, goal };
}

/** How often somebody who merges without thinking gets there */
function luckOf(p: SumPuzzle, rng: RandomSource, tries: number): number {
  let won = 0;
  for (let k = 0; k < tries; k++) {
    let s = p.tiles;
    for (;;) {
      const moves = sumMoves(p, s);
      if (moves.length === 0) break;
      s = mergeTiles(s, pick(moves, rng));
    }
    if (tilesLeft(s) === 1) won++;
  }
  return won / tries;
}

export function makeSum(level: MindLevel, rng: RandomSource): SumPuzzle {
  const L = LEVELS[level];
  let best: { p: SumPuzzle; miss: number } | null = null;
  for (let k = 0; k < 120; k++) {
    const p = unfold(L.w, L.h, L.helpers, rng);
    if (!p) continue;
    const big = Math.max(...p.tiles.map((t) => t!.n));
    if (big > p.goal / 2.9) continue;
    const luck = luckOf(p, rng, level === 'easy' ? 60 : 150);
    const miss = Math.max(0, L.luck[0] - luck, luck - L.luck[1]);
    if (!best || miss < best.miss) best = { p, miss };
    if (miss === 0) break;
  }
  return best!.p;
}
export const startSum = (p: SumPuzzle): SumState => p.tiles.slice();

const label = (t: SumTile) => `${t.op ?? ''}${t.n}`;
export function hintSum(p: SumPuzzle, s: SumState, past: readonly SumState[] = []): MindHint<SumState> | null {
  if (tilesLeft(s) === 1) return null;
  // Follow the written answer for as long as the board is on it
  let t = p.tiles;
  let way: SumMove[] | null | undefined;
  for (let i = 0; i <= p.solution.length; i++) {
    if (keyOf(t) === keyOf(s)) { way = p.solution.slice(i); break; }
    if (p.solution[i]) t = mergeTiles(t, p.solution[i]!);
  }
  way ??= solveSum(p, s);
  if (!way) {
    for (let k = past.length - 1; k >= 0; k--) {
      if (k === 0 || solveSum(p, past[k]!, 25_000)) {
        const n = past.length - k;
        return { state: past[k]!, back: true, look: [], text: `One tile is out of reach from here. Take back ${n === 1 ? 'one merge' : `${n} merges`} and it opens up again.` };
      }
    }
    return { state: p.tiles.slice(), back: true, look: [], text: 'One tile is out of reach from here. Start this one again.' };
  }
  const m = way[0]!;
  const [a, b] = [s[m.from]!, s[m.to]!];
  const next = mergeTiles(s, m);
  const made = next[m.to]!;
  const near = neighbours(p.w, p.h);
  const mates = (i: number) => near[i]!.filter((c) => s[c] && mergeOf(s[i]!, s[c]!) !== null).length;
  const twin = near[m.to]!.find((c) => next[c] && !next[c]!.op && next[c]!.n === made.n);
  const text = tilesLeft(next) === 1 ? `The last two make ${made.n}. One tile is left.`
    : a.op || b.op ? `${label(a.op ? b : a)} ${a.op ? label(a) : label(b)} makes ${made.n}.${twin !== undefined ? ` Another ${made.n} is waiting beside it.` : ' Used at the right moment, a helper repairs an odd number out.'}`
    : near[m.from]!.filter((c) => s[c]).length === 1 ? `This ${a.n} has only one neighbour left. Bring it in now, before it is cut off.`
    : mates(m.from) === 1 && mates(m.to) === 1 ? `These two ${a.n}s have nobody else to pair with, so they belong together.`
    : twin !== undefined ? `Two ${a.n}s make ${made.n}, right beside another ${made.n}.`
    : `Merge into this side. The ${made.n} is needed here, not where the other ${a.n} stands.`;
  return { state: next, look: [m.from, m.to], text };
}
