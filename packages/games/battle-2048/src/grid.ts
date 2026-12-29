export type Dir2048 = 'U' | 'D' | 'L' | 'R';

const lineCache = new Map<string, number[][]>();
/** The cells of each row or column, in the order tiles pile up when they slide that way */
function linesOf(size: number, dir: Dir2048): number[][] {
  const key = `${size}${dir}`;
  let lines = lineCache.get(key);
  if (!lines) {
    lines = Array.from({ length: size }, (_, k) => {
      const line = Array.from({ length: size }, (_, i) => (dir === 'L' || dir === 'R' ? k * size + i : i * size + k));
      return dir === 'R' || dir === 'D' ? line.reverse() : line;
    });
    lineCache.set(key, lines);
  }
  return lines;
}

export function slide2048Grid(input: ReadonlyArray<number>, dir: Dir2048): { grid: number[]; gained: number; changed: boolean } {
  const grid = Array<number>(input.length).fill(0);
  let gained = 0;
  let changed = false;
  for (const line of linesOf(Math.sqrt(input.length), dir)) {
    let at = 0;
    let open = 0; // the tile just placed, while it can still merge
    line.forEach((cell, i) => {
      const v = input[cell]!;
      if (v === 0) return;
      if (v === open) {
        grid[line[at - 1]!] = v * 2;
        gained += v * 2;
        open = 0;
        changed = true;
        return;
      }
      if (at !== i) changed = true;
      grid[line[at++]!] = v;
      open = v;
    });
  }
  return { grid, gained, changed };
}

export function hasAny2048Move(grid: ReadonlyArray<number>): boolean {
  const size = Math.sqrt(grid.length);
  return grid.some((v, i) => v === 0 || ((i + 1) % size !== 0 && grid[i + 1] === v) || grid[i + size] === v);
}
