import type { RandomSource } from '@vinodam/fairness';
import { pick, range, shuffle, type MindHint, type MindLevel } from './common.js';

/** 0 is empty, 1 a sun, 2 a moon */
export type SkyCell = 0 | 1 | 2;
export interface SkyPuzzle {
  size: number;
  given: SkyCell[];
  /** Two neighbours that are the same, or that differ */
  signs: Array<{ a: number; b: number; same: boolean }>;
  solution: SkyCell[];
}
export type SkyState = SkyCell[];

const linesCache = new Map<number, SkyCell[][]>();
/** Every way to fill a line: as many suns as moons, and never three alike together */
function fullLines(n: number): SkyCell[][] {
  let out = linesCache.get(n);
  if (!out) {
    out = range(2 ** n).map((bits) => range(n).map((i): SkyCell => ((bits >> i) & 1 ? 1 : 2)))
      .filter((l) => l.filter((c) => c === 1).length === n / 2 && l.every((c, i) => i < 2 || c !== l[i - 1] || c !== l[i - 2]));
    linesCache.set(n, out);
  }
  return out;
}
const linesOf = (n: number): number[][] => [...range(n).map((r) => range(n).map((c) => r * n + c)), ...range(n).map((c) => range(n).map((r) => r * n + c))];
const other = (c: SkyCell): SkyCell => (c === 1 ? 2 : 1);
const NAME = { 1: 'sun', 2: 'moon' } as const;

type Rules = Pick<SkyPuzzle, 'size' | 'signs'>;
const fits = (p: Rules, line: number[], s: SkyState): SkyCell[][] => {
  const at = new Map(line.map((c, i) => [c, i]));
  const signs = p.signs.filter((g) => at.has(g.a) && at.has(g.b)).map((g) => [at.get(g.a)!, at.get(g.b)!, g.same] as const);
  return fullLines(p.size).filter((l) => line.every((c, i) => !s[c] || s[c] === l[i]) && signs.every(([a, b, same]) => (l[a] === l[b]) === same));
};

interface Find { cell: number; value: SkyCell; text: string; look: number[] }

/** Simple steps first, then the ones that take a whole line in at once */
function deduce(p: Rules, s: SkyState, deep: boolean, all?: (f: Find) => void): Find | null {
  const say = (f: Find): Find | null => { if (all) { all(f); return null; } return f; };
  const n = p.size;
  for (const g of p.signs) {
    for (const [a, b] of [[g.a, g.b], [g.b, g.a]] as const) {
      if (s[a] && !s[b]) {
        const value = g.same ? s[a]! : other(s[a]!);
        const f = say({ cell: b, value, look: [a], text: g.same ? `The = sign says these two are the same, so this is a ${NAME[value as 1]} too.` : `The × sign says these two differ, so this is a ${NAME[value as 1]}.` });
        if (f) return f;
      }
    }
  }
  const lines = linesOf(n);
  for (const line of lines) {
    for (let i = 0; i < n; i++) {
      const c = line[i]!;
      if (s[c]) continue;
      for (const [x, y, gap] of [[i - 2, i - 1, false], [i + 1, i + 2, false], [i - 1, i + 1, true]] as const) {
        const a = line[x];
        const b = line[y];
        if (a === undefined || b === undefined || !s[a] || s[a] !== s[b]) continue;
        const value = other(s[a]!);
        const f = say({ cell: c, value, look: [a, b], text: gap ? `Between two ${NAME[s[a] as 1]}s. A third would make three together, so this is a ${NAME[value as 1]}.` : `Two ${NAME[s[a] as 1]}s stand together. There may never be three, so this is a ${NAME[value as 1]}.` });
        if (f) return f;
        break;
      }
    }
  }
  for (const [k, line] of lines.entries()) {
    for (const v of [1, 2] as const) {
      if (line.filter((c) => s[c] === v).length !== n / 2) continue;
      const cell = line.find((c) => !s[c]);
      if (cell === undefined) continue;
      const f = say({ cell, value: other(v), look: line.filter((c) => s[c] === v), text: `This ${k < n ? 'row' : 'column'} has all ${n / 2} of its ${NAME[v]}s. The rest are ${NAME[other(v) as 1]}s.` });
      if (f) return f;
    }
  }
  if (!deep) return null;
  for (const [k, line] of lines.entries()) {
    if (line.every((c) => s[c])) continue;
    const ways = fits(p, line, s);
    for (let i = 0; i < n; i++) {
      const cell = line[i]!;
      if (s[cell] || ways.length === 0 || ways.some((w) => w[i] !== ways[0]![i])) continue;
      const value = ways[0]![i]!;
      const f = say({ cell, value, look: line.filter((c) => c !== cell), text: `Try a ${NAME[other(value) as 1]} here and this ${k < n ? 'row' : 'column'} cannot be finished: it would need too many of one kind or three together. So it is a ${NAME[value as 1]}.` });
      if (f) return f;
    }
  }
  return null;
}

function solvable(p: Rules, given: SkyState, deep: boolean): boolean {
  const s = given.slice();
  for (;;) {
    let moved = false;
    deduce(p, s, false, (f) => { if (!s[f.cell]) { s[f.cell] = f.value; moved = true; } });
    if (!moved && deep) deduce(p, s, true, (f) => { if (!s[f.cell]) { s[f.cell] = f.value; moved = true; } });
    if (!moved) return s.every(Boolean);
  }
}

const LEVELS: Record<MindLevel, { size: number; signs: number; deep: boolean; keep: number }> = {
  easy: { size: 6, signs: 6, deep: false, keep: 4 },
  medium: { size: 6, signs: 9, deep: true, keep: 0 },
  hard: { size: 8, signs: 14, deep: true, keep: 0 },
  expert: { size: 10, signs: 20, deep: true, keep: 0 },
};

function fullSky(n: number, rng: RandomSource): SkyState {
  const lines = fullLines(n);
  for (;;) {
    const rows: SkyCell[][] = [];
    let tries = 0;
    while (rows.length < n && tries++ < 400) {
      const row = pick(lines, rng);
      const ok = row.every((c, i) => {
        const col = rows.map((r) => r[i]!);
        const m = col.length;
        return !(m >= 2 && col[m - 1] === c && col[m - 2] === c) && col.filter((x) => x === c).length < n / 2;
      });
      if (ok) { rows.push(row); tries = 0; }
    }
    if (rows.length === n) return rows.flat();
  }
}

export function makeSky(level: MindLevel, rng: RandomSource): SkyPuzzle {
  const L = LEVELS[level];
  const n = L.size;
  const solution = fullSky(n, rng);
  const pairs = range(n * n).flatMap((i) => [...(i % n < n - 1 ? [[i, i + 1]] : []), ...(i + n < n * n ? [[i, i + n]] : [])]) as Array<[number, number]>;
  let signs = shuffle(pairs, rng).slice(0, L.signs).map(([a, b]) => ({ a, b, same: solution[a] === solution[b] }));
  let given = solution.slice();
  const order = shuffle(range(n * n), rng);
  for (const c of order) {
    const less = given.slice();
    less[c] = 0;
    if (solvable({ size: n, signs }, less, L.deep)) given = less;
  }
  for (const g of shuffle(signs, rng)) {
    const less = signs.filter((x) => x !== g);
    if (less.length > L.signs / 2 && solvable({ size: n, signs: less }, given, L.deep)) signs = less;
  }
  const back = order.filter((c) => !given[c]).slice(0, L.keep);
  return { size: n, signs, solution, given: given.map((v, i) => (back.includes(i) ? solution[i]! : v)) };
}

export const startSky = (p: SkyPuzzle): SkyState => p.given.slice();
export const skyDone = (p: SkyPuzzle, s: SkyState): boolean => s.every(Boolean) && skyClashes(p, s).length === 0;

/** Squares that break a rule as they stand */
export function skyClashes(p: Rules, s: SkyState): number[] {
  const bad = new Set<number>();
  const n = p.size;
  for (const line of linesOf(n)) {
    for (let i = 2; i < n; i++) if (s[line[i]!] && s[line[i]!] === s[line[i - 1]!] && s[line[i]!] === s[line[i - 2]!]) [i, i - 1, i - 2].forEach((k) => bad.add(line[k]!));
    for (const v of [1, 2] as const) { const has = line.filter((c) => s[c] === v); if (has.length > n / 2) has.forEach((c) => bad.add(c)); }
  }
  for (const g of p.signs) if (s[g.a] && s[g.b] && (s[g.a] === s[g.b]) !== g.same) { bad.add(g.a); bad.add(g.b); }
  return [...bad];
}

export interface SkyFault {
  row: boolean;
  /** Which row or column, from 0 */
  at: number;
  text: string;
}

/** Full rows and columns that are wrong, with the reason. A line still being filled in is nobody's business yet. */
export function skyFaults(p: Rules, s: SkyState): SkyFault[] {
  const n = p.size;
  return linesOf(n).flatMap((line, k): SkyFault[] => {
    if (line.some((c) => !s[c])) return [];
    const row = k < n;
    const at = k % n;
    const name = `${row ? 'Row' : 'Column'} ${at + 1}`;
    const suns = line.filter((c) => s[c] === 1).length;
    if (suns !== n / 2) return [{ row, at, text: `${name} has ${suns} suns and ${n - suns} moons. It needs ${n / 2} of each.` }];
    const third = line.findIndex((c, i) => i > 1 && s[c] === s[line[i - 1]!] && s[c] === s[line[i - 2]!]);
    if (third > 0) return [{ row, at, text: `${name} has three ${NAME[s[line[third]!] as 1]}s side by side.` }];
    const sign = p.signs.find((g) => line.includes(g.a) && line.includes(g.b) && (s[g.a] === s[g.b]) !== g.same);
    return sign ? [{ row, at, text: sign.same ? `${name}: the two beside = must be the same.` : `${name}: the two beside × must differ.` }] : [];
  });
}

export function hintSky(p: SkyPuzzle, s: SkyState): MindHint<SkyState> | null {
  const wrong = s.findIndex((c, i) => c && c !== p.solution[i]);
  if (wrong >= 0) return { state: s.map((c, i) => (i === wrong ? 0 : c)), look: [wrong], back: true, text: `This ${NAME[s[wrong] as 1]} leads to a dead end. Take it away first.` };
  const f = deduce(p, s, true);
  if (!f) return null;
  return { state: s.map((c, i) => (i === f.cell ? f.value : c)), look: [...f.look, f.cell], text: f.text };
}
