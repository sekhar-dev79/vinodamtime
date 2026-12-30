import type { RandomSource } from '@vinodam/fairness';
import { chance, pick, range, shuffle, type MindHint, type MindLevel } from './common.js';

export type PatchShape = 'square' | 'wide' | 'tall';
export interface PatchClue { cell: number; /** How many squares, when it is told */ area: number | null; shape: PatchShape | null }
export interface Patch { x: number; y: number; w: number; h: number }
export interface QuiltPuzzle { size: number; clues: PatchClue[]; /** The patch of each clue */ solution: Patch[] }
export type QuiltState = Patch[];

export const patchCells = (n: number, r: Patch): number[] => range(r.h).flatMap((dy) => range(r.w).map((dx) => (r.y + dy) * n + r.x + dx));
const shapeOf = (r: Patch): PatchShape => (r.w === r.h ? 'square' : r.w > r.h ? 'wide' : 'tall');
const same = (a: Patch, b: Patch) => a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
export const patchFits = (c: PatchClue, r: Patch): boolean => (c.area === null || c.area === r.w * r.h) && (c.shape === null || c.shape === shapeOf(r));

type Rules = Pick<QuiltPuzzle, 'size' | 'clues'>;
/** The one clue inside a patch, or -1 when it holds none or several */
export function clueIn(p: Rules, r: Patch): number {
  const cells = new Set(patchCells(p.size, r));
  const inside = p.clues.flatMap((c, i) => (cells.has(c.cell) ? [i] : []));
  return inside.length === 1 ? inside[0]! : -1;
}

interface Option { r: Patch; cells: number[] }
function options(p: Rules, i: number): Option[] {
  const n = p.size;
  const c = p.clues[i]!;
  const [cx, cy] = [c.cell % n, Math.floor(c.cell / n)];
  const out: Option[] = [];
  for (let x = 0; x <= cx; x++) for (let y = 0; y <= cy; y++) for (let w = cx - x + 1; x + w <= n; w++) for (let h = cy - y + 1; y + h <= n; h++) {
    const r = { x, y, w, h };
    if (w * h > 1 && patchFits(c, r) && clueIn(p, r) === i) out.push({ r, cells: patchCells(n, r) });
  }
  return out;
}

interface Find { clue: number; r: Patch; text: string; look: number[] }
/** Narrows every clue down until one of the patches not laid yet has a single place left */
function deduce(p: Rules, all: Option[][], placed: ReadonlySet<number>): Find | null {
  const n = p.size;
  const why: Array<{ text: string; look: number[] } | undefined> = [];
  const single = () => all.findIndex((o, i) => o.length === 1 && !placed.has(i));
  const say = (i: number): Find => {
    const c = p.clues[i]!;
    const kind = `${c.area ? `${c.area}-square ` : ''}${c.shape && c.shape !== 'square' ? `${c.shape} ` : ''}patch${c.shape === 'square' ? ' with equal sides' : ''}`;
    return { clue: i, r: all[i]![0]!.r, text: why[i]?.text ?? `There is only one place where ${/^(8|11|18)/.test(kind) ? 'an' : 'a'} ${kind} fits round this clue.`, look: why[i]?.look ?? [c.cell] };
  };
  for (;;) {
    const now = single();
    if (now >= 0) return say(now);
    let moved = false;
    // A square that only one clue can reach has to be in that clue's patch
    for (let cell = 0; cell < n * n; cell++) {
      const can = all.flatMap((o, i) => (o.some((x) => x.cells.includes(cell)) ? [i] : []));
      if (can.length !== 1) continue;
      const i = can[0]!;
      const less = all[i]!.filter((x) => x.cells.includes(cell));
      if (less.length === all[i]!.length) continue;
      all[i] = less;
      why[i] = { text: 'No other patch can reach this square, so this one has to cover it.', look: [cell, p.clues[i]!.cell] };
      moved = true;
      if (less.length === 1 && !placed.has(i)) return say(i);
    }
    // Squares a patch covers wherever it goes are closed to the others
    for (let i = 0; i < all.length; i++) {
      const sure = all[i]![0]?.cells.filter((c) => all[i]!.every((x) => x.cells.includes(c))) ?? [];
      for (let j = 0; j < all.length; j++) {
        if (i === j) continue;
        const less = all[j]!.filter((x) => !sure.some((c) => x.cells.includes(c)));
        if (less.length === all[j]!.length) continue;
        all[j] = less;
        why[j] = { text: 'The patch next to it needs these squares whichever way it lies. That leaves one place for this one.', look: [...sure, p.clues[j]!.cell] };
        moved = true;
        if (less.length === 1 && !placed.has(j)) return say(j);
      }
    }
    if (!moved) return null;
  }
}

function solvable(p: Rules, base: Option[][]): boolean {
  const all = base.slice();
  const placed = new Set<number>();
  while (placed.size < p.clues.length) {
    const f = deduce(p, all, placed);
    if (!f) return false;
    placed.add(f.clue);
    const cells = new Set(patchCells(p.size, f.r));
    all.forEach((o, i) => { if (i !== f.clue) all[i] = o.filter((x) => !x.cells.some((c) => cells.has(c))); });
  }
  return true;
}

const LEVELS: Record<MindLevel, { size: number; most: number; plain: number }> = { easy: { size: 5, most: 6, plain: 0.2 }, medium: { size: 6, most: 8, plain: 1 }, hard: { size: 7, most: 9, plain: 1 }, expert: { size: 9, most: 12, plain: 1 } };

export function makeQuilt(level: MindLevel, rng: RandomSource): QuiltPuzzle {
  const { size: n, most, plain } = LEVELS[level];
  for (;;) {
    const taken = Array<boolean>(n * n).fill(false);
    const solution: Patch[] = [];
    let ok = true;
    for (let c = 0; c < n * n && ok; c++) {
      if (taken[c]) continue;
      const [x, y] = [c % n, Math.floor(c / n)];
      const fit: Patch[] = [];
      for (let w = 1; x + w <= n; w++) for (let h = 1; y + h <= n; h++) {
        const r = { x, y, w, h };
        if (w * h > 1 && w * h <= most && patchCells(n, r).every((k) => !taken[k])) fit.push(r);
      }
      if (fit.length === 0) { ok = false; break; }
      // Two-square patches are dull, so they are the last choice
      const good = fit.filter((r) => r.w * r.h > 2);
      const r = pick(good.length && chance(rng, 0.85) ? good : fit, rng);
      patchCells(n, r).forEach((k) => { taken[k] = true; });
      solution.push(r);
    }
    if (!ok) continue;
    let clues = solution.map((r): PatchClue => ({ cell: pick(patchCells(n, r), rng), area: r.w * r.h, shape: shapeOf(r) }));
    const start = { size: n, clues };
    const base = range(clues.length).map((i) => options(start, i));
    if (!solvable(start, base)) continue;
    for (const i of shuffle(range(clues.length), rng)) {
      if (!chance(rng, plain)) continue;
      const c = clues[i]!;
      for (const less of shuffle([{ ...c, area: null }, { ...c, shape: null }], rng)) {
        const next = clues.map((x, k) => (k === i ? less : x));
        const p = { size: n, clues: next };
        const opts = options(p, i);
        const all = base.map((o, k) => (k === i ? opts : o));
        if (!solvable(p, all)) continue;
        clues = next;
        base[i] = opts;
        break;
      }
    }
    return { size: n, clues, solution };
  }
}

export const startQuilt = (): QuiltState => [];
/** Lays a patch between two corners. Whatever it overlaps is lifted off. */
export function layPatch(p: Rules, s: QuiltState, a: number, b: number): QuiltState {
  const n = p.size;
  const [ax, ay, bx, by] = [a % n, Math.floor(a / n), b % n, Math.floor(b / n)];
  const r = { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(ax - bx) + 1, h: Math.abs(ay - by) + 1 };
  const cells = new Set(patchCells(n, r));
  return [...s.filter((o) => !patchCells(n, o).some((c) => cells.has(c))), r];
}
export const patchOk = (p: Rules, r: Patch): boolean => { const i = clueIn(p, r); return i >= 0 && r.w * r.h > 1 && patchFits(p.clues[i]!, r); };
export const quiltDone = (p: QuiltPuzzle, s: QuiltState): boolean => s.reduce((n, r) => n + r.w * r.h, 0) === p.size ** 2 && s.every((r) => patchOk(p, r));

export function hintQuilt(p: QuiltPuzzle, s: QuiltState): MindHint<QuiltState> | null {
  const wrong = s.find((r) => !p.solution.some((x) => same(x, r)));
  if (wrong) return { state: s.filter((r) => r !== wrong), back: true, look: patchCells(p.size, wrong), text: patchOk(p, wrong) ? 'This patch suits its own clue, but another one needs some of these squares. Lift it off.' : 'This patch does not match what its clue asks for. Lift it off.' };
  const placed = new Set(s.map((r) => clueIn(p, r)));
  const used = new Set(s.flatMap((r) => patchCells(p.size, r)));
  const all = p.clues.map((_, i) => (placed.has(i) ? [{ r: p.solution[i]!, cells: patchCells(p.size, p.solution[i]!) }] : options(p, i).filter((o) => !o.cells.some((c) => used.has(c)))));
  const f = deduce(p, all, placed);
  return f && { state: [...s, f.r], look: f.look, text: f.text };
}
