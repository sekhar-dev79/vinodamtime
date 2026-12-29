import type { RandomSource } from '@vinodam/fairness';
import { slide2048Grid, type Dir2048 } from './grid.js';

const DIRS: ReadonlyArray<Dir2048> = ['L', 'D', 'U', 'R'];

/** Room to move, big tiles kept in a corner, and neighbours that step evenly towards it */
function worth(grid: ReadonlyArray<number>): number {
  const n = Math.sqrt(grid.length);
  const log = grid.map((v) => (v ? Math.log2(v) : 0));
  let score = 0;
  let empty = 0;
  let top = 0;
  for (let i = 0; i < grid.length; i++) {
    if (!grid[i]) empty++;
    if (log[i]! > top) top = log[i]!;
    if ((i + 1) % n) score -= log[i] && log[i + 1] ? Math.abs(log[i]! - log[i + 1]!) * 1.2 : 0;
    if (i + n < grid.length) score -= log[i] && log[i + n] ? Math.abs(log[i]! - log[i + n]!) * 1.2 : 0;
  }
  for (let k = 0; k < n; k++) {
    for (const [start, step] of [[k * n, 1], [k, n]] as const) {
      let up = 0;
      let down = 0;
      for (let j = 0; j < n - 1; j++) {
        const d = log[start + j * step]! - log[start + (j + 1) * step]!;
        if (d > 0) down += d ** 2 / 3;
        else up += d ** 2 / 3;
      }
      score -= Math.min(up, down) * 1.3;
    }
  }
  if ([0, n - 1, n * n - n, n * n - 1].some((c) => log[c] === top)) score += top * 2.2;
  return score + Math.sqrt(empty) * 9;
}

/** The value of a board after your slide: the average over where the next tile may land */
function expected(grid: number[], depth: number): number {
  if (depth === 0) return worth(grid);
  const empties = grid.flatMap((v, i) => (v ? [] : [i]));
  const step = Math.max(1, Math.ceil(empties.length / 6));
  let sum = 0;
  let n = 0;
  for (let i = 0; i < empties.length; i += step) {
    grid[empties[i]!] = 2;
    sum += best(grid, depth - 1)?.value ?? -400;
    grid[empties[i]!] = 0;
    n++;
  }
  return n ? sum / n : worth(grid);
}

function best(grid: ReadonlyArray<number>, depth: number): { dir: Dir2048; value: number } | null {
  let top: { dir: Dir2048; value: number } | null = null;
  for (const dir of DIRS) {
    const s = slide2048Grid(grid, dir);
    if (!s.changed) continue;
    const value = expected(s.grid, depth) + Math.log2(s.gained + 1) * 0.6;
    if (!top || value > top.value) top = { dir, value };
  }
  return top;
}

export function choose2048Move(grid: ReadonlyArray<number>, difficulty: 'easy' | 'medium' | 'hard' | 'difficult', rng: RandomSource): Dir2048 | null {
  const legal = DIRS.filter((d) => slide2048Grid(grid, d).changed);
  if (legal.length < 2) return legal[0] ?? null;
  if (rng.int(0, 100) < { easy: 45, medium: 10, hard: 0, difficult: 0 }[difficulty]) return legal[rng.int(0, legal.length)]!;
  return best(grid, { easy: 0, medium: 0, hard: 1, difficult: 2 }[difficulty])!.dir;
}
