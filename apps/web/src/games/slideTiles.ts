export interface SlidingTile {
  id: number;
  val: number;
  /** 0-15, row by row */
  idx: number;
  /** The tile that was absorbed by a merge. It glides under the winner and is dropped next move. */
  ghost?: boolean;
}

let nextId = 1;

export const rebuildTiles = (grid: ReadonlyArray<number>): SlidingTile[] =>
  grid.flatMap((val, idx) => (val > 0 ? [{ id: nextId++, val, idx }] : []));

// Each line of four cells, listed from the wall the tiles slide towards
const DIRECTIONS: ReadonlyArray<(line: number, step: number) => number> = [
  (line, step) => line * 4 + step, // left
  (line, step) => line * 4 + 3 - step, // right
  (line, step) => step * 4 + line, // up
  (line, step) => (3 - step) * 4 + line, // down
];

/**
 * The engine only reports the grid after each move, so work out which swipe produced it and keep
 * each tile's identity. That is what lets tiles glide and merge on screen instead of teleporting.
 */
export function slideTiles(prev: ReadonlyArray<SlidingTile>, next: ReadonlyArray<number>): SlidingTile[] {
  const live = new Map(prev.filter((t) => !t.ghost).map((t) => [t.idx, t]));
  for (const cellAt of DIRECTIONS) {
    const out: SlidingTile[] = [];
    const result = Array<number>(16).fill(0);
    for (let line = 0; line < 4; line++) {
      let dest = 0;
      let last: SlidingTile | null = null;
      for (let step = 0; step < 4; step++) {
        const tile = live.get(cellAt(line, step));
        if (!tile) continue;
        if (last && last.val === tile.val) {
          last.val *= 2;
          result[last.idx] = last.val;
          out.push({ id: tile.id, val: tile.val, idx: last.idx, ghost: true });
          last = null;
        } else {
          last = { id: tile.id, val: tile.val, idx: cellAt(line, dest++) };
          result[last.idx] = last.val;
          out.push(last);
        }
      }
    }
    const changed = next.flatMap((val, idx) => (val === result[idx] ? [] : [idx]));
    const spawn = changed[0];
    if (changed.length === 1 && spawn !== undefined && result[spawn] === 0) {
      return [...out, { id: nextId++, val: next[spawn]!, idx: spawn }];
    }
  }
  return rebuildTiles(next);
}
