import type { RandomSource } from '@vinodam/fairness';
import { chance, neighbours, range, shuffle, type MindHint, type MindLevel } from './common.js';

export interface DiyaPuzzle {
  size: number;
  /** -1 is floor, 5 a plain pillar, 0 to 4 a pillar that counts the diyas beside it */
  cells: number[];
  solution: number[];
}
/** 0 is empty, 1 a cross, 2 a diya */
export type DiyaState = Array<0 | 1 | 2>;
type Rules = Pick<DiyaPuzzle, 'size' | 'cells'>;

/** The floor each square sees along its row and column, up to the next pillar */
export function sightOf({ size: n, cells }: Rules): number[][] {
  return cells.map((v, i) => {
    if (v !== -1) return [];
    const out: number[] = [];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      for (let x = (i % n) + dx, y = Math.floor(i / n) + dy; x >= 0 && y >= 0 && x < n && y < n && cells[y * n + x] === -1; x += dx, y += dy) out.push(y * n + x);
    }
    return out;
  });
}
export const litBy = (p: Rules, s: DiyaState, sight = sightOf(p)): boolean[] => p.cells.map((v, i) => v === -1 && (s[i] === 2 || sight[i]!.some((c) => s[c] === 2)));

interface Find { diya?: number[]; cross?: number[]; text: string; look: number[] }
function deduce(p: Rules, s: DiyaState, sight: number[][], near: number[][]): Find | null {
  const lit = litBy(p, s, sight);
  const can = p.cells.map((v, i) => v === -1 && s[i] === 0 && !lit[i]);
  const pillars = p.cells.flatMap((v, i) => (v >= 0 && v < 5 ? [{ i, v, open: near[i]!.filter((c) => can[c]), has: near[i]!.filter((c) => s[c] === 2).length }] : []));
  for (const w of pillars) {
    if (w.open.length === 0 || w.has === w.v) continue;
    if (w.v - w.has === w.open.length) return { diya: w.open, look: [w.i], text: w.open.length === 1 ? `This ${w.v} needs one more diya and has one free side left.` : `This ${w.v} needs a diya on every side that is still free.` };
  }
  const dark = p.cells.flatMap((v, i) => (v === -1 && !lit[i] ? [{ i, by: [i, ...sight[i]!].filter((c) => can[c]) }] : []));
  for (const d of dark) if (d.by.length === 1) return { diya: d.by, look: [d.i], text: d.by[0] === d.i ? 'No other diya can light this square, so it needs its own.' : 'This square is still dark, and only one place can light it.' };
  for (const w of pillars) if (w.has === w.v && w.open.length) return { cross: w.open, look: [w.i], text: w.v === 0 ? 'A 0 has no diyas beside it.' : `This ${w.v} has all its diyas. Its other sides stay empty.` };
  for (let c = 0; c < can.length; c++) {
    if (!can[c]) continue;
    const gone = new Set([c, ...sight[c]!]);
    const short = pillars.find((w) => w.v - w.has - (near[w.i]!.includes(c) ? 1 : 0) > w.open.filter((o) => !gone.has(o)).length);
    if (short) return { cross: [c], look: [short.i], text: `A diya here would light up the free sides of this ${short.v}, and it could not get enough any more.` };
    const lost = dark.find((d) => !gone.has(d.i) && d.by.every((b) => gone.has(b)));
    if (lost) return { cross: [c], look: [lost.i], text: 'With a diya here, this square could never be lit.' };
    // Sides of a pillar that would be too many once this one is taken
  }
  // Two of a pillar's sides are open for one diya, and both light the same square
  for (const w of pillars) {
    const left = w.v - w.has;
    if (left !== w.open.length - 1 || w.open.length < 2) continue;
    const cross = range(can.length).filter((c) => can[c] && !w.open.includes(c) && w.open.filter((o) => sight[o]!.includes(c)).length >= 2);
    if (cross.length) return { cross, look: [w.i, ...w.open], text: `This ${w.v} leaves only one of its sides free, so one of these two gets a diya. Either way this square is lit and takes none.` };
  }
  return null;
}
function solve(p: Rules, sight: number[][], near: number[][]): DiyaState | null {
  const s: DiyaState = p.cells.map(() => 0);
  for (;;) {
    const f = deduce(p, s, sight, near);
    if (!f) return litBy(p, s, sight).every((l, i) => l || p.cells[i] !== -1) && p.cells.every((v, i) => v < 0 || v > 4 || near[i]!.filter((c) => s[c] === 2).length === v) ? s : null;
    f.diya?.forEach((c) => { s[c] = 2; });
    f.cross?.forEach((c) => { s[c] = 1; });
  }
}

const LEVELS: Record<MindLevel, { size: number; walls: number; strip: number }> = { easy: { size: 6, walls: 0.24, strip: 0.3 }, medium: { size: 7, walls: 0.22, strip: 0.7 }, hard: { size: 9, walls: 0.21, strip: 1 }, expert: { size: 11, walls: 0.2, strip: 1 } };

export function makeDiyas(level: MindLevel, rng: RandomSource): DiyaPuzzle {
  const { size: n, walls, strip } = LEVELS[level];
  const near = neighbours(n, n);
  for (;;) {
    const cells = Array<number>(n * n).fill(-1);
    // Pillars stand the same way when the floor is turned half round
    for (let i = 0; i < cells.length / 2; i++) if (chance(rng, walls)) { cells[i] = 5; cells[cells.length - 1 - i] = 5; }
    const sight = sightOf({ size: n, cells });
    if (sight.some((v, i) => cells[i] === -1 && v.length === 0)) continue;
    const s: DiyaState = cells.map(() => 0);
    for (const c of shuffle(range(cells.length), rng)) if (cells[c] === -1 && s[c] !== 2 && !sight[c]!.some((d) => s[d] === 2)) s[c] = 2;
    cells.forEach((v, i) => { if (v === 5) cells[i] = near[i]!.filter((c) => s[c] === 2).length; });
    if (!solve({ size: n, cells }, sight, near)) continue;
    let out = cells;
    for (const i of shuffle(range(cells.length).filter((c) => cells[c]! >= 0), rng)) {
      if (!chance(rng, strip)) continue;
      const less = out.map((v, k) => (k === i ? 5 : v));
      if (solve({ size: n, cells: less }, sight, near)) out = less;
    }
    return { size: n, cells: out, solution: s.flatMap((v, i) => (v === 2 ? [i] : [])) };
  }
}

export const startDiyas = (p: DiyaPuzzle): DiyaState => p.cells.map(() => 0);
export const diyasDone = (p: DiyaPuzzle, s: DiyaState): boolean => p.solution.every((c) => s[c] === 2) && s.filter((v) => v === 2).length === p.solution.length;
/** Diyas that see each other, and pillars with too many */
export function diyaClashes(p: Rules, s: DiyaState): number[] {
  const sight = sightOf(p);
  const near = neighbours(p.size, p.size);
  return p.cells.flatMap((v, i) => ((s[i] === 2 && sight[i]!.some((c) => s[c] === 2)) || (v >= 0 && v < 5 && near[i]!.filter((c) => s[c] === 2).length > v) ? [i] : []));
}
export function hintDiyas(p: DiyaPuzzle, s: DiyaState): MindHint<DiyaState> | null {
  const wrong = s.findIndex((v, i) => (v === 2 && !p.solution.includes(i)) || (v === 1 && p.solution.includes(i)));
  if (wrong >= 0) return { state: s.map((v, i) => (i === wrong ? 0 : v)), look: [wrong], back: true, text: s[wrong] === 2 ? 'This diya is in the wrong place. Take it away first.' : 'This cross was one too many. A diya is still possible here.' };
  const f = deduce(p, s, sightOf(p), neighbours(p.size, p.size));
  if (!f) return null;
  return { state: s.map((v, i) => (f.diya?.includes(i) ? 2 : f.cross?.includes(i) ? 1 : v)), look: [...f.look, ...(f.diya ?? [])], text: f.text };
}
