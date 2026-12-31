export interface SlidingTile {
  id: number;
  val: number;
  /** Counted row by row */
  idx: number;
  /** Used up by a merge. It walks to where the two meet, lies under the new tile and is dropped next move. */
  ghost?: boolean;
  /** How it came to be, which decides how it appears */
  born?: 'spawn' | 'merge';
}

let nextId = 1;

export const rebuildTiles = (grid: ReadonlyArray<number>): SlidingTile[] =>
  grid.flatMap((val, idx) => (val > 0 ? [{ id: nextId++, val, idx }] : []));

// Each line of cells, listed from the wall the tiles slide towards
const DIRECTIONS: ReadonlyArray<(line: number, step: number, n: number) => number> = [
  (line, step, n) => line * n + step, // left
  (line, step, n) => line * n + n - 1 - step, // right
  (line, step, n) => step * n + line, // up
  (line, step, n) => (n - 1 - step) * n + line, // down
];

/**
 * The engine only reports the grid after each move, so work out which swipe produced it and keep
 * each tile's identity. That is what lets tiles glide and merge on screen instead of teleporting.
 */
export function slideTiles(prev: ReadonlyArray<SlidingTile>, next: ReadonlyArray<number>): SlidingTile[] {
  const n = Math.sqrt(next.length);
  const live = new Map(prev.filter((t) => !t.ghost).map((t) => [t.idx, t]));
  for (const cellAt of DIRECTIONS) {
    const out: SlidingTile[] = [];
    const result = Array<number>(next.length).fill(0);
    for (let line = 0; line < n; line++) {
      let dest = 0;
      let last: SlidingTile | null = null;
      for (let step = 0; step < n; step++) {
        const tile = live.get(cellAt(line, step, n));
        if (!tile) continue;
        if (last && last.val === tile.val) {
          last.ghost = true;
          result[last.idx] = tile.val * 2;
          out.push({ id: tile.id, val: tile.val, idx: last.idx, ghost: true }, { id: nextId++, val: tile.val * 2, idx: last.idx, born: 'merge' });
          last = null;
        } else {
          last = { id: tile.id, val: tile.val, idx: cellAt(line, dest++, n) };
          result[last.idx] = last.val;
          out.push(last);
        }
      }
    }
    const changed = next.flatMap((val, idx) => (val === result[idx] ? [] : [idx]));
    const spawn = changed[0];
    if (changed.length === 1 && spawn !== undefined && result[spawn] === 0) {
      return [...out, { id: nextId++, val: next[spawn]!, idx: spawn, born: 'spawn' }];
    }
  }
  return rebuildTiles(next);
}
