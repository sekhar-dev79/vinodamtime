import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';

export type SudokuVariant = 'classic' | 'mini' | 'diagonal' | 'windoku' | 'jigsaw' | 'killer';

export interface SudokuUnit {
  kind: 'row' | 'column' | 'box' | 'diagonal' | 'window';
  /** How to say it, e.g. "row 4" */
  name: string;
  cells: number[];
}
export interface SudokuCage {
  cells: number[];
  sum: number;
}

/** Everything that defines a board: its size and which cells may not repeat a digit */
export interface SudokuLayout {
  variant: SudokuVariant;
  size: number;
  units: SudokuUnit[];
  /** Region number of every cell, for drawing the thick lines */
  region: number[];
  cages: SudokuCage[];
  /** Cells that share a unit or cage with each cell */
  peers: number[][];
  sees: Uint8Array;
}

export function buildLayout(variant: SudokuVariant, region: number[], cages: SudokuCage[] = []): SudokuLayout {
  const size = Math.sqrt(region.length);
  const range = Array.from({ length: size }, (_, i) => i);
  const units: SudokuUnit[] = [
    ...range.map((r): SudokuUnit => ({ kind: 'row', name: `row ${r + 1}`, cells: range.map((c) => r * size + c) })),
    ...range.map((c): SudokuUnit => ({ kind: 'column', name: `column ${c + 1}`, cells: range.map((r) => r * size + c) })),
    ...range.map((b): SudokuUnit => ({
      kind: 'box',
      name: variant === 'jigsaw' ? 'this region' : 'this box',
      cells: region.flatMap((x, i) => (x === b ? [i] : [])),
    })),
  ];
  if (variant === 'diagonal') {
    units.push({ kind: 'diagonal', name: 'the diagonal', cells: range.map((i) => i * size + i) });
    units.push({ kind: 'diagonal', name: 'the diagonal', cells: range.map((i) => i * size + (size - 1 - i)) });
  }
  if (variant === 'windoku') {
    for (const r0 of [1, 5]) for (const c0 of [1, 5]) {
      units.push({ kind: 'window', name: 'the shaded window', cells: [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => (r0 + r) * 9 + c0 + c)) });
    }
  }
  const n = region.length;
  const sees = new Uint8Array(n * n);
  for (const { cells } of [...units, ...cages]) for (const a of cells) for (const b of cells) if (a !== b) sees[a * n + b] = 1;
  const peers = region.map((_, i) => region.flatMap((__, j) => (sees[i * n + j] ? [j] : [])));
  return { variant, size, units, region, cages, peers, sees };
}

const boxes = (size: number, h: number, w: number) =>
  Array.from({ length: size * size }, (_, i) => {
    const r = Math.floor(i / size);
    const c = i % size;
    return Math.floor(r / h) * (size / w) + Math.floor(c / w);
  });

/** Nine connected, irregular regions: starts from boxes and trades border cells between neighbours */
function jigsawRegions(rng: RandomSource): number[] {
  const region = boxes(9, 3, 3);
  const near = (i: number) => {
    const r = Math.floor(i / 9);
    const c = i % 9;
    return [r > 0 ? i - 9 : -1, r < 8 ? i + 9 : -1, c > 0 ? i - 1 : -1, c < 8 ? i + 1 : -1].filter((x) => x >= 0);
  };
  const connected = (id: number) => {
    const cells = region.flatMap((x, i) => (x === id ? [i] : []));
    const seen = new Set([cells[0]!]);
    const todo = [cells[0]!];
    while (todo.length > 0) for (const j of near(todo.pop()!)) if (region[j] === id && !seen.has(j)) { seen.add(j); todo.push(j); }
    return seen.size === cells.length;
  };
  let trades = 0;
  for (let tries = 0; tries < 4000 && trades < 22; tries++) {
    const a = rng.int(0, 81);
    const ra = region[a]!;
    const rb = region[near(a)[rng.int(0, near(a).length)]!]!;
    if (ra === rb) continue;
    // a joins rb, and some rb cell on their border joins ra
    const swaps = region.flatMap((x, i) => (x === rb && i !== a && near(i).some((j) => region[j] === ra && j !== a) ? [i] : []));
    if (swaps.length === 0) continue;
    const b = swaps[rng.int(0, swaps.length)]!;
    region[a] = rb;
    region[b] = ra;
    if (connected(ra) && connected(rb)) trades++;
    else {
      region[a] = ra;
      region[b] = rb;
    }
  }
  return region;
}

export function createLayout(variant: SudokuVariant, rng: RandomSource): SudokuLayout {
  if (variant === 'mini') return buildLayout('mini', boxes(6, 2, 3));
  return buildLayout(variant, variant === 'jigsaw' ? jigsawRegions(rng) : boxes(9, 3, 3));
}

/** Cages of two to four cells that never repeat a digit */
export function createCages(solution: ReadonlyArray<number>, rng: RandomSource): SudokuCage[] {
  const cage = Array<number>(81).fill(-1);
  const cages: number[][] = [];
  for (const start of fisherYatesShuffle(Array.from({ length: 81 }, (_, i) => i), rng)) {
    if (cage[start] !== -1) continue;
    const cells = [start];
    cage[start] = cages.length;
    const target = [2, 2, 3, 3, 3, 4][rng.int(0, 6)]!;
    while (cells.length < target) {
      const next = cells.flatMap((i) => [i % 9 > 0 ? i - 1 : -1, i % 9 < 8 ? i + 1 : -1, i - 9, i + 9])
        .filter((j) => j >= 0 && j < 81 && cage[j] === -1 && cells.every((k) => solution[k] !== solution[j]));
      if (next.length === 0) break;
      const j = next[rng.int(0, next.length)]!;
      cage[j] = cages.length;
      cells.push(j);
    }
    cages.push(cells);
  }
  return cages.map((cells) => ({ cells: cells.sort((a, b) => a - b), sum: cells.reduce((s, i) => s + solution[i]!, 0) }));
}
