import type { RandomSource } from '@vinodam/fairness';
import { range, shuffle, type MindHint, type MindLevel } from './common.js';

export const TUBE = 4;
/** Colours from the bottom up */
export type WaterState = number[][];
export interface WaterPuzzle { colours: number; tubes: WaterState; solution: Array<[number, number]> }

const tubeDone = (t: number[]) => t.length === 0 || (t.length === TUBE && t.every((c) => c === t[0]));
const topRun = (t: number[]) => { let n = 0; while (n < t.length && t[t.length - 1 - n] === t[t.length - 1]) n++; return n; };
export const canPour = (s: WaterState, a: number, b: number): boolean =>
  a !== b && s[a]!.length > 0 && s[b]!.length < TUBE && (s[b]!.length === 0 || s[b]![s[b]!.length - 1] === s[a]![s[a]!.length - 1]);
export function pour(s: WaterState, a: number, b: number): WaterState {
  if (!canPour(s, a, b)) return s;
  const n = Math.min(topRun(s[a]!), TUBE - s[b]!.length);
  const c = s[a]![s[a]!.length - 1]!;
  return s.map((t, i) => (i === a ? t.slice(0, t.length - n) : i === b ? [...t, ...Array<number>(n).fill(c)] : t));
}
export const waterDone = (_p: WaterPuzzle, s: WaterState): boolean => s.every(tubeDone);

/** A way to sort everything, null when there is none, undefined when the search gave up */
export function solveWater(start: WaterState, budget = 25_000): Array<[number, number]> | null | undefined {
  const seen = new Set<string>();
  const path: Array<[number, number]> = [];
  let nodes = 0;
  const walk = (s: WaterState): boolean => {
    if (s.every(tubeDone)) return true;
    if (++nodes > budget) return false;
    const key = s.map((t) => t.join('')).sort().join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    const moves: Array<{ m: [number, number]; v: number }> = [];
    let empty = false;
    s.forEach((to, b) => {
      if (to.length === 0) { if (empty) return; empty = true; }
      s.forEach((from, a) => {
        if (!canPour(s, a, b) || tubeDone(from)) return;
        const n = topRun(from);
        if (to.length === 0 && n === from.length) return;
        const room = TUBE - to.length;
        moves.push({ m: [a, b], v: (to.length ? 6 + topRun(to) : 0) + (n === from.length ? 5 : 0) + (n <= room ? 3 : -4) });
      });
    });
    moves.sort((x, y) => y.v - x.v);
    for (const { m } of moves) {
      path.push(m);
      if (walk(pour(s, m[0], m[1]))) return true;
      path.pop();
    }
    return false;
  };
  if (walk(start)) return path;
  return nodes > budget ? undefined : null;
}

const LEVELS: Record<MindLevel, number> = { easy: 4, medium: 6, hard: 9, expert: 12 };
export function makeWater(level: MindLevel, rng: RandomSource): WaterPuzzle {
  const colours = LEVELS[level];
  for (;;) {
    const drops = shuffle(range(colours * TUBE).map((i) => i % colours), rng);
    const tubes = [...range(colours).map((i) => drops.slice(i * TUBE, (i + 1) * TUBE)), [], []];
    if (tubes.some((t) => t.length === TUBE && tubeDone(t))) continue;
    const solution = solveWater(tubes);
    if (solution) return { colours, tubes, solution };
  }
}
export const startWater = (p: WaterPuzzle): WaterState => p.tubes.map((t) => t.slice());

const keyOf = (s: WaterState) => s.map((t) => t.join('.')).join('|');
export function hintWater(p: WaterPuzzle, s: WaterState, past: readonly WaterState[] = []): MindHint<WaterState> | null {
  if (waterDone(p, s)) return null;
  let t = p.tubes;
  let way: Array<[number, number]> | null | undefined;
  for (let i = 0; i <= p.solution.length; i++) {
    if (keyOf(t) === keyOf(s)) { way = p.solution.slice(i); break; }
    if (p.solution[i]) t = pour(t, ...p.solution[i]!);
  }
  way ??= solveWater(s);
  if (!way) {
    for (let k = past.length - 1; k >= 0; k--) {
      if (k === 0 || solveWater(past[k]!, 8000)) {
        const n = past.length - k;
        return { state: past[k]!, back: true, look: [], text: `The colours can't all be sorted from here. Take back ${n === 1 ? 'one pour' : `${n} pours`} and there is a way again.` };
      }
    }
    return { state: startWater(p), back: true, look: [], text: "The colours can't all be sorted from here. Start this one again." };
  }
  const [a, b] = way[0]!;
  const next = pour(s, a, b);
  const text = tubeDone(next[b]!) && next[b]!.length ? 'That completes a tube. It is out of the way for good.'
    : next[a]!.length === 0 ? 'This empties a tube, and an empty tube is the most useful thing on the shelf.'
    : s[b]!.length === 0 ? 'Use the empty tube to get at the colour underneath.'
    : `This puts ${topRun(next[b]!)} of a colour together and frees the one below.`;
  return { state: next, look: [a, b], text };
}
