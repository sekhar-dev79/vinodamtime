import type { RandomSource } from '@vinodam/fairness';

export interface SlidingPuzzleState {
  size: 3 | 4 | 5;
  tiles: number[]; // 1..(N-1) and 0 = empty blank
  moves: number;
  solved: boolean;
}

export function isSlidingSolved(tiles: ReadonlyArray<number>): boolean {
  for (let i = 0; i < tiles.length - 1; i++) {
    if (tiles[i] !== i + 1) return false;
  }
  return tiles[tiles.length - 1] === 0;
}

/** Always 100% solvable because we shuffle purely via valid legal blank moves! */
export function createSlidingPuzzleState(size: 3 | 4 | 5, rng: RandomSource): SlidingPuzzleState {
  const total = size * size;
  const tiles = Array.from({ length: total }, (_, i) => (i + 1) % total);
  let blank = total - 1;
  let lastBlank = -1;
  const steps = size === 3 ? 90 : size === 4 ? 180 : 280;

  for (let s = 0; s < steps; s++) {
    const r = Math.floor(blank / size);
    const c = blank % size;
    const candidates: number[] = [];
    if (r > 0) candidates.push((r - 1) * size + c);
    if (r < size - 1) candidates.push((r + 1) * size + c);
    if (c > 0) candidates.push(r * size + (c - 1));
    if (c < size - 1) candidates.push(r * size + (c + 1));
    const filtered = candidates.filter((idx) => idx !== lastBlank);
    const pick = filtered[rng.int(0, filtered.length)] ?? candidates[0]!;
    tiles[blank] = tiles[pick]!;
    tiles[pick] = 0;
    lastBlank = blank;
    blank = pick;
  }

  // Ensure it never accidentally lands on already-solved state
  if (isSlidingSolved(tiles)) {
    [tiles[total - 1], tiles[total - 2]] = [tiles[total - 2]!, tiles[total - 1]!];
  }
  return { size, tiles, moves: 0, solved: false };
}

/** Slides 1 tile OR an entire row/column segment smoothly toward the empty space in one tap! */
export function slideTile(state: SlidingPuzzleState, idx: number): SlidingPuzzleState {
  if (state.solved || state.tiles[idx] === 0) return state;
  const { size } = state;
  const blank = state.tiles.indexOf(0);
  const tr = Math.floor(idx / size);
  const tc = idx % size;
  const br = Math.floor(blank / size);
  const bc = blank % size;

  if (tr !== br && tc !== bc) return state;
  const tiles = state.tiles.slice();

  if (tr === br) {
    const step = tc < bc ? -1 : 1;
    for (let c = bc; c !== tc; c += step) {
      tiles[br * size + c] = tiles[br * size + c + step]!;
    }
  } else {
    const step = tr < br ? -1 : 1;
    for (let r = br; r !== tr; r += step) {
      tiles[r * size + bc] = tiles[(r + step) * size + bc]!;
    }
  }
  tiles[idx] = 0;

  return {
    ...state,
    tiles,
    moves: state.moves + 1,
    solved: isSlidingSolved(tiles),
  };
}

/**
 * The next tile to push on a sure way to the finish: top rows first, the last two of a row together,
 * then the bottom two rows column by column. Each step takes the shortest route that leaves finished tiles alone.
 */
export function hintSlidingTile(state: SlidingPuzzleState): number | null {
  if (state.solved) return null;
  const n = state.size;
  const at = (r: number, c: number) => r * n + c;
  const stages: number[][] = [];
  for (let r = 0; r < n - 2; r++) {
    for (let c = 0; c < n - 2; c++) stages.push([at(r, c)]);
    stages.push([at(r, n - 2), at(r, n - 1)]);
  }
  for (let c = 0; c < n - 2; c++) stages.push([at(n - 2, c), at(n - 1, c)]);
  stages.push([at(n - 2, n - 2), at(n - 2, n - 1), at(n - 1, n - 2)]);

  const locked = new Set<number>();
  for (const goals of stages) {
    if (goals.every((g) => state.tiles[g] === g + 1)) {
      goals.forEach((g) => locked.add(g));
      continue;
    }
    // Only the gap and the tiles of this stage matter, so there are few positions to look at
    const total = n * n;
    const pack = (gap: number, spots: number[]) => spots.reduce((k, s) => k * total + s, gap);
    const first = { gap: state.tiles.indexOf(0), spots: goals.map((g) => state.tiles.indexOf(g + 1)), step: -1 };
    const seen = new Set([pack(first.gap, first.spots)]);
    let queue = [first];
    while (queue.length > 0) {
      const next: typeof queue = [];
      for (const { gap, spots, step } of queue) {
        const r = Math.floor(gap / n);
        const c = gap % n;
        for (const to of [r > 0 ? gap - n : -1, r < n - 1 ? gap + n : -1, c > 0 ? gap - 1 : -1, c < n - 1 ? gap + 1 : -1]) {
          if (to < 0 || locked.has(to)) continue;
          const moved = spots.map((s) => (s === to ? gap : s));
          const key = pack(to, moved);
          if (seen.has(key)) continue;
          seen.add(key);
          const from = step < 0 ? to : step;
          const last = goals.length === 3;
          if (moved.every((s, i) => s === goals[i]) && (!last || to === total - 1)) return from;
          next.push({ gap: to, spots: moved, step: from });
        }
      }
      queue = next;
    }
    return null;
  }
  return null;
}
