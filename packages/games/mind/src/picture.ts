import type { RandomSource } from '@vinodam/fairness';
import { chance, nameOf, pick, range, shuffle, type MindHint, type MindLevel } from './common.js';
import { PICTURES } from './pictures.js';

export interface PicturePuzzle {
  w: number;
  h: number;
  rows: number[][];
  cols: number[][];
  /** The colour of each filled square once the picture is done, or null for paper */
  paint: Array<string | null>;
  name: string;
}
/** 0 is open, 1 filled, 2 a cross */
export type PictureState = Array<0 | 1 | 2>;

export const INKS: Record<string, string> = {
  R: '#E5484D', O: '#F58A1F', Y: '#FFCF33', G: '#3FB45F', D: '#1E7A44', B: '#2F7CE8', C: '#8FD8F5', P: '#F78FC0', V: '#8B5CF6', N: '#8A5530', K: '#2A2F3A', W: '#FFF6E3', S: '#A9B4C2', T: '#E0B070',
};

const runs = (line: boolean[]): number[] => {
  const out: number[] = [];
  line.forEach((f, i) => { if (f) { if (i > 0 && line[i - 1]) out[out.length - 1]!++; else out.push(1); } });
  return out;
};

/** What is certain in a line: 1 filled, 2 empty, 0 unknown. Null when the line cannot be finished. */
function certain(clue: number[], line: ReadonlyArray<0 | 1 | 2>): Array<0 | 1 | 2> | null {
  const n = line.length;
  const k = clue.length;
  // from[i][j]: squares i onwards can hold blocks j onwards
  const from = range(n + 2).map(() => new Uint8Array(k + 1));
  const fits = (i: number, len: number) => i + len <= n && !range(len).some((d) => line[i + d] === 2) && line[i + len] !== 1;
  from[n]![k] = 1;
  from[n + 1]![k] = 1;
  for (let i = n - 1; i >= 0; i--) for (let j = 0; j <= k; j++) from[i]![j] = (line[i] !== 1 && from[i + 1]![j]) || (j < k && fits(i, clue[j]!) && from[i + clue[j]! + 1]![j + 1]) ? 1 : 0;
  if (!from[0]![0]) return null;
  const canFill = new Uint8Array(n);
  const canSkip = new Uint8Array(n);
  const seen = range(n + 2).map(() => new Uint8Array(k + 1));
  const walk = (i: number, j: number) => {
    if (i >= n || seen[i]![j]) return;
    seen[i]![j] = 1;
    if (line[i] !== 1 && from[i + 1]![j]) { canSkip[i] = 1; walk(i + 1, j); }
    if (j < k && fits(i, clue[j]!) && from[i + clue[j]! + 1]![j + 1]) {
      for (let d = 0; d < clue[j]!; d++) canFill[i + d] = 1;
      if (i + clue[j]! < n) canSkip[i + clue[j]!] = 1;
      walk(i + clue[j]! + 1, j + 1);
    }
  };
  walk(0, 0);
  return range(n).map((i) => (canFill[i] && !canSkip[i] ? 1 : !canFill[i] ? 2 : 0));
}

const lineAt = (p: Pick<PicturePuzzle, 'w' | 'h'>, k: number): number[] => (k < p.h ? range(p.w).map((x) => k * p.w + x) : range(p.h).map((y) => y * p.w + k - p.h));
const clueAt = (p: PicturePuzzle, k: number): number[] => (k < p.h ? p.rows[k]! : p.cols[k - p.h]!);

function solvable(p: PicturePuzzle): boolean {
  const s: PictureState = Array<0 | 1 | 2>(p.w * p.h).fill(0);
  for (let moved = true; moved;) {
    moved = false;
    for (let k = 0; k < p.w + p.h; k++) {
      const cells = lineAt(p, k);
      certain(clueAt(p, k), cells.map((c) => s[c]!))?.forEach((v, i) => { if (v && !s[cells[i]!]) { s[cells[i]!] = v; moved = true; } });
    }
  }
  return s.every(Boolean);
}

function fromPaint(name: string, w: number, h: number, paint: Array<string | null>): PicturePuzzle {
  const line = (cells: number[]) => runs(cells.map((c) => paint[c] !== null));
  return { name, w, h, paint, rows: range(h).map((y) => line(range(w).map((x) => y * w + x))), cols: range(w).map((x) => line(range(h).map((y) => y * w + x))) };
}
const drawn = (name: string, rows: readonly string[]): PicturePuzzle => fromPaint(name, rows[0]!.length, rows.length, [...rows.join('')].map((c) => (c === '.' ? null : INKS[c]!)));
export const pictureNames = (size: 'small' | 'large'): string[] => PICTURES[size].map((p) => p.name);
export const pictureOk = (): string[] => [...PICTURES.small, ...PICTURES.large].filter((p) => !solvable(drawn(p.name, p.rows))).map((p) => p.name);

const POWDERS = [['#FF4F81', '#FFC93C', '#FFFFFF', '#23C4A8'], ['#FF7A2F', '#FFE066', '#E5383B', '#FFFFFF'], ['#7C5CFF', '#FF6FB5', '#FFFFFF', '#38BDF8'], ['#2EC4B6', '#FFFFFF', '#FF9F1C', '#E71D36']];

/** A pattern of coloured powder, the same in all four quarters */
function rangoli(n: number, rng: RandomSource): PicturePuzzle {
  const mid = (n - 1) / 2;
  for (;;) {
    const quarter = range((mid + 1) ** 2).map(() => chance(rng, 0.56));
    const at = (x: number, y: number) => {
      const [a, b] = [Math.abs(x - mid), Math.abs(y - mid)];
      return quarter[Math.max(a, b) * (mid + 1) + Math.min(a, b)]!;
    };
    const powders = pick(POWDERS, rng);
    const tilt = rng.int(0, 2);
    const paint = range(n * n).map((i) => {
      const [x, y] = [i % n, Math.floor(i / n)];
      const ring = tilt ? Math.max(Math.abs(x - mid), Math.abs(y - mid)) : Math.round((Math.abs(x - mid) + Math.abs(y - mid)) / 1.5);
      return at(x, y) ? powders[ring % powders.length]! : null;
    });
    const share = paint.filter(Boolean).length / paint.length;
    const p = fromPaint('A rangoli', n, n, paint);
    if (share > 0.45 && share < 0.72 && [...p.rows, ...p.cols].every((r) => r.length > 0) && solvable(p)) return p;
  }
}

/** `seen` leaves out pictures that were solved already, for as long as there are others */
export function makePicture(level: MindLevel, rng: RandomSource, seen: readonly string[] = []): PicturePuzzle {
  if (level === 'hard') return rangoli(11, rng);
  if (level === 'expert') return rangoli(15, rng);
  const list = PICTURES[level === 'easy' ? 'small' : 'large'];
  const fresh = list.filter((p) => !seen.includes(p.name));
  const p = shuffle(fresh.length ? fresh : list, rng)[0]!;
  return drawn(p.name, p.rows);
}

export const startPicture = (p: PicturePuzzle): PictureState => Array<0 | 1 | 2>(p.w * p.h).fill(0);
export const pictureDone = (p: PicturePuzzle, s: PictureState): boolean => p.paint.every((c, i) => (c !== null) === (s[i] === 1));
/** Lines whose blocks all stand, rows first */
export const linesDone = (p: PicturePuzzle, s: PictureState): boolean[] => range(p.w + p.h).map((k) => runs(lineAt(p, k).map((c) => s[c] === 1)).join() === clueAt(p, k).join());

export function hintPicture(p: PicturePuzzle, s: PictureState): MindHint<PictureState> | null {
  if (pictureDone(p, s)) return null;
  const wrong = s.findIndex((v, i) => (v === 1 && !p.paint[i]) || (v === 2 && p.paint[i]));
  if (wrong >= 0) return { state: s.map((v, i) => (i === wrong ? 0 : v)), look: [wrong], back: true, text: s[wrong] === 1 ? 'This square stays empty. Clear it first.' : 'This cross is in the way of a block. Clear it first.' };
  let best: { k: number; cells: number[]; to: Array<0 | 1 | 2>; gain: number } | null = null;
  for (let k = 0; k < p.w + p.h; k++) {
    const cells = lineAt(p, k);
    const to = certain(clueAt(p, k), cells.map((c) => s[c]!));
    if (!to) continue;
    // Filled squares help more than crosses
    const gain = to.reduce<number>((g, v, i) => g + (v && !s[cells[i]!] ? (v === 1 ? 3 : 1) : 0), 0);
    if (gain > 0 && (!best || gain > best.gain)) best = { k, cells, to, gain };
  }
  if (!best) return null;
  const { k, cells, to } = best;
  const clue = clueAt(p, k);
  const line = k < p.h ? 'row' : 'column';
  const need = clue.reduce((a, b) => a + b, 0) + clue.length - 1;
  const fresh = to.map((v, i) => (v && !s[cells[i]!] ? v : 0));
  const text = clue.length === 0 ? `Nothing is filled in this ${line}, so cross it out.`
    : need === cells.length ? `${clue.join(', ')}${clue.length > 1 ? ' with one gap between' : ''} takes up the whole ${line}, so all of it is known.`
    : !fresh.includes(1) && to.filter((v) => v === 1).length === clue.reduce((a, b) => a + b, 0) ? `Every block of this ${line} is in place. The rest is empty.`
    : !fresh.includes(1) ? `No block of this ${line} can reach these squares, so they are empty.`
    : clue.length === 1 ? `Slide the block of ${clue[0]} from one end of its room to the other. These squares are filled either way.`
    : `Push ${clue.join(', ')} as far as they go to one end, then to the other. ${nameOf(fresh.filter((v) => v === 1).length, 'square')} stay${fresh.filter((v) => v === 1).length === 1 ? 's' : ''} filled both times.`;
  const state = s.slice();
  cells.forEach((c, i) => { if (to[i] && !state[c]) state[c] = to[i]!; });
  return { state, look: cells, text };
}
