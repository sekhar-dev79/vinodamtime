import type { RandomSource } from '@vinodam/fairness';
import { chance, neighbours, pick, range, shuffle, type MindHint, type MindLevel } from './common.js';

export interface CrownPuzzle {
  size: number;
  /** Which area each square belongs to */
  areas: number[];
  /** The square of the crown in each row */
  solution: number[];
}
/** 0 is open, 1 a cross, 2 a crown */
export type CrownState = Array<0 | 1 | 2>;

type Rules = Pick<CrownPuzzle, 'size' | 'areas'>;

/** Up to two ways to place the crowns */
function answers({ size: n, areas }: Rules, limit = 2): number[][] {
  const found: number[][] = [];
  const cols: number[] = [];
  const walk = (row: number, colMask: number, areaMask: number) => {
    if (found.length >= limit) return;
    if (row === n) { found.push(cols.map((c, r) => r * n + c)); return; }
    for (let c = 0; c < n; c++) {
      const a = areas[row * n + c]!;
      if (colMask & (1 << c) || areaMask & (1 << a) || (row > 0 && Math.abs(cols[row - 1]! - c) <= 1)) continue;
      cols[row] = c;
      walk(row + 1, colMask | (1 << c), areaMask | (1 << a));
    }
  };
  walk(0, 0, 0);
  return found;
}

const joined = (near: number[][], areas: number[], a: number): boolean => {
  const cells = areas.flatMap((x, i) => (x === a ? [i] : []));
  if (cells.length === 0) return false;
  const seen = new Set([cells[0]!]);
  const todo = [cells[0]!];
  while (todo.length) for (const c of near[todo.pop()!]!) if (areas[c] === a && !seen.has(c)) { seen.add(c); todo.push(c); }
  return seen.size === cells.length;
};

/** Every square a crown here rules out */
export function crownSees({ size: n, areas }: Rules, at: number): number[] {
  const r = Math.floor(at / n);
  const c = at % n;
  return range(n * n).filter((i) => i !== at && (Math.floor(i / n) === r || i % n === c || areas[i] === areas[at] || (Math.abs(Math.floor(i / n) - r) <= 1 && Math.abs((i % n) - c) <= 1)));
}

interface Unit { kind: 'row' | 'column' | 'area'; id: number; cells: number[] }
const unitsOf = ({ size: n, areas }: Rules): Unit[] => [
  ...range(n).map((id): Unit => ({ kind: 'area', id, cells: areas.flatMap((a, i) => (a === id ? [i] : [])) })),
  ...range(n).map((id): Unit => ({ kind: 'row', id, cells: range(n).map((c) => id * n + c) })),
  ...range(n).map((id): Unit => ({ kind: 'column', id, cells: range(n).map((r) => r * n + id) })),
];
interface Find { crown?: number; cross?: number[]; text: string; look: number[] }

function* groups<T>(list: T[], k: number, from = 0): Generator<T[]> {
  if (k === 0) { yield []; return; }
  for (let i = from; i <= list.length - k; i++) for (const rest of groups(list, k - 1, i + 1)) yield [list[i]!, ...rest];
}

function deduce(p: Rules, open: boolean[], crowns: number[], units: Unit[], sees: number[][], depth: number): Find | null {
  const free = units.filter((u) => !u.cells.some((c) => crowns.includes(c))).map((u) => ({ ...u, open: u.cells.filter((c) => open[c]) }));
  const THIS = { row: 'row', column: 'column', area: 'coloured area' };
  for (const u of free) if (u.open.length === 1) return { crown: u.open[0], look: u.cells, text: `Only one square is left in this ${THIS[u.kind]}, so its crown goes there.` };
  // An area that keeps to one row owns that row, and the other way round
  for (const u of free) {
    for (const v of free) {
      if (u === v || u.kind === v.kind || (u.kind !== 'area' && v.kind !== 'area')) continue;
      if (!u.open.every((c) => v.cells.includes(c))) continue;
      const cross = v.open.filter((c) => !u.open.includes(c));
      if (cross.length) return { cross, look: u.open, text: `Everything still open in this ${THIS[u.kind]} lies in one ${THIS[v.kind]}. The crown there is taken, so the rest of that ${THIS[v.kind]} is out.` };
    }
  }
  for (let c = 0; c < open.length; c++) {
    if (!open[c]) continue;
    const hit = free.find((u) => !u.cells.includes(c) && u.open.every((x) => sees[c]!.includes(x)));
    if (hit) return { cross: [c], look: hit.open, text: `A crown here would leave this ${THIS[hit.kind]} with no square at all, so it cannot stand here.` };
  }
  for (let k = 2; k <= depth; k++) {
    for (const [inner, outer] of [['area', 'row'], ['area', 'column'], ['row', 'area'], ['column', 'area']] as const) {
      const out = free.filter((u) => u.kind === outer);
      const list = free.filter((u) => u.kind === inner);
      if (list.length <= k) continue;
      for (const set of groups(list, k)) {
        const own = set.flatMap((u) => u.open);
        const into = out.filter((v) => own.some((c) => v.cells.includes(c)));
        if (into.length !== k) continue;
        const cross = into.flatMap((v) => v.open).filter((c) => !own.includes(c));
        if (cross.length) return { cross, look: own, text: `These ${k} ${inner === 'area' ? 'coloured areas' : `${inner}s`} share the same ${k} ${outer === 'area' ? 'coloured areas' : `${outer}s`} between them. They use up all ${k}, so the other squares there are out.` };
      }
    }
  }
  return null;
}

function solvable(p: CrownPuzzle, depth: number): boolean {
  const units = unitsOf(p);
  const sees = range(p.size ** 2).map((c) => crownSees(p, c));
  const open = p.areas.map(() => true);
  const crowns: number[] = [];
  for (;;) {
    const f = deduce(p, open, crowns, units, sees, depth);
    if (!f) return crowns.length === p.size;
    if (f.crown !== undefined) {
      crowns.push(f.crown);
      open[f.crown] = false;
      for (const c of sees[f.crown]!) open[c] = false;
    }
    for (const c of f.cross ?? []) open[c] = false;
  }
}

const LEVELS: Record<MindLevel, { size: number; depth: number }> = { easy: { size: 6, depth: 1 }, medium: { size: 7, depth: 2 }, hard: { size: 8, depth: 3 }, expert: { size: 10, depth: 3 } };

export function makeCrowns(level: MindLevel, rng: RandomSource): CrownPuzzle {
  const { size: n, depth } = LEVELS[level];
  const near = neighbours(n, n);
  for (;;) {
    const cols: number[] = [];
    const place = (row: number): boolean => row === n || shuffle(range(n), rng).some((c) => {
      if (cols.slice(0, row).includes(c) || (row > 0 && Math.abs(cols[row - 1]! - c) <= 1)) return false;
      cols[row] = c;
      return place(row + 1);
    });
    if (!place(0)) continue;
    const solution = cols.map((c, r) => r * n + c);
    const areas = Array<number>(n * n).fill(-1);
    solution.forEach((c, a) => { areas[c] = a; });
    // Areas grow at their own pace, so some stay small and give a way in
    const pace = solution.map(() => 1 + rng.int(0, 5));
    while (areas.includes(-1)) {
      const a = pick(pace.flatMap((w, i) => Array<number>(w).fill(i)), rng);
      const edge = [...new Set(areas.flatMap((x, i) => (x === a ? near[i]!.filter((c) => areas[c] === -1) : [])))];
      if (edge.length) areas[pick(edge, rng)] = a;
      else pace[a] = 0;
      if (pace.every((w) => w === 0)) break;
    }
    if (areas.includes(-1)) continue;
    // Bend the borders until only one answer is left
    let ok = false;
    for (let k = 0; k < 90; k++) {
      const other = answers({ size: n, areas }).find((s) => s.some((c, i) => c !== solution[i]));
      if (!other) { ok = true; break; }
      const movable = shuffle(other.filter((c) => !solution.includes(c)), rng);
      let moved = false;
      for (const c of movable) {
        const was = areas[c]!;
        for (const to of shuffle([...new Set(near[c]!.map((d) => areas[d]!).filter((a) => a !== was))], rng)) {
          areas[c] = to;
          if (joined(near, areas, was)) { moved = true; break; }
          areas[c] = was;
        }
        if (moved) break;
      }
      if (!moved) break;
      if (chance(rng, 0.02)) break;
    }
    const p: CrownPuzzle = { size: n, areas, solution };
    if (ok && solvable(p, depth)) return p;
  }
}

export const startCrowns = (p: CrownPuzzle): CrownState => p.areas.map(() => 0);
export const crownsDone = (p: CrownPuzzle, s: CrownState): boolean => p.solution.every((c) => s[c] === 2) && s.filter((v) => v === 2).length === p.size;

/** Crowns that see each other */
export function crownClashes(p: Rules, s: CrownState): number[] {
  const crowns = s.flatMap((v, i) => (v === 2 ? [i] : []));
  return crowns.filter((c) => { const seen = crownSees(p, c); return crowns.some((d) => d !== c && seen.includes(d)); });
}

export function hintCrowns(p: CrownPuzzle, s: CrownState): MindHint<CrownState> | null {
  const wrong = s.findIndex((v, i) => v === 2 && !p.solution.includes(i));
  if (wrong >= 0) return { state: s.map((v, i) => (i === wrong ? 0 : v)), look: [wrong], back: true, text: 'With this crown here, one of the others has nowhere to go. Take it away first.' };
  const crossed = s.findIndex((v, i) => v === 1 && p.solution.includes(i));
  if (crossed >= 0) return { state: s.map((v, i) => (i === crossed ? 0 : v)), look: [crossed], back: true, text: 'This cross was one too many. A crown is still possible here.' };
  const sees = range(p.size ** 2).map((c) => crownSees(p, c));
  const crowns = s.flatMap((v, i) => (v === 2 ? [i] : []));
  const open = s.map((v, i) => v === 0 && !crowns.some((c) => sees[c]!.includes(i)));
  const f = deduce(p, open, crowns, unitsOf(p), sees, 3);
  if (!f) return null;
  return { state: s.map((v, i) => (i === f.crown ? 2 : f.cross?.includes(i) ? 1 : v)), look: [...f.look, ...(f.crown !== undefined ? [f.crown] : [])], text: f.text };
}
