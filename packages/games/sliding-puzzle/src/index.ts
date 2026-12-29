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
