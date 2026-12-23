import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';
import type { TambolaCell, TambolaGrid } from '@vinodam/shared-types';

export const COLUMN_RANGES: ReadonlyArray<readonly [number, number]> = [
  [1, 9],
  [10, 19],
  [20, 29],
  [30, 39],
  [40, 49],
  [50, 59],
  [60, 69],
  [70, 79],
  [80, 90],
] as const;

export const JALDI_GAME_VERSION = '1.0.0';
const MAX_GENERATION_RETRIES = 64;

/**
 * Exact DP table counting valid ways to assign `extra` (0..6) additional numbers
 * across columns [col..8] where each column accepts 0..2 extra numbers (total 1..3).
 */
const COL_COUNT_WAYS: number[][] = Array.from({ length: 10 }, () => Array(7).fill(0));
COL_COUNT_WAYS[9]![0] = 1;
for (let col = 8; col >= 0; col--) {
  for (let rem = 0; rem <= 6; rem++) {
    let sum = 0;
    for (let add = 0; add <= 2; add++) {
      if (add <= rem) sum += COL_COUNT_WAYS[col + 1]![rem - add]!;
    }
    COL_COUNT_WAYS[col]![rem] = sum;
  }
}

/**
 * Uniformly samples a valid 9-element column-count vector where:
 * - each entry is in [1, 3]
 * - sum of entries is exactly 15
 */
export function sampleColumnCounts(rng: RandomSource): number[] {
  const counts: number[] = [];
  let rem = 6;
  for (let col = 0; col < 9; col++) {
    const totalWays = COL_COUNT_WAYS[col]![rem]!;
    let pick = rng.int(0, totalWays);
    let chosenAdd = 0;
    for (let add = 0; add <= 2; add++) {
      if (add > rem) break;
      const w = COL_COUNT_WAYS[col + 1]![rem - add]!;
      if (pick < w) {
        chosenAdd = add;
        break;
      }
      pick -= w;
    }
    counts.push(1 + chosenAdd);
    rem -= chosenAdd;
  }
  return counts;
}

const ROW_COMBOS: ReadonlyArray<ReadonlyArray<number>> = [
  [0],
  [1],
  [2],
  [0, 1],
  [0, 2],
  [1, 2],
  [0, 1, 2],
];

function rowCombosOfSize(size: number): ReadonlyArray<ReadonlyArray<number>> {
  return ROW_COMBOS.filter((c) => c.length === size);
}

/**
 * Exact memoized DP sampling over ALL valid 3x9 row occupancy layouts matching `colCounts`,
 * guaranteeing every valid binary layout matching `colCounts` has identical probability.
 */
function sampleRowLayout(colCounts: ReadonlyArray<number>, rng: RandomSource): boolean[][] {
  const memo = new Map<string, number>();

  const countWays = (col: number, r0: number, r1: number, r2: number): number => {
    if (r0 < 0 || r1 < 0 || r2 < 0 || r0 > 5 || r1 > 5 || r2 > 5) return 0;
    if (col === 9) return r0 === 0 && r1 === 0 && r2 === 0 ? 1 : 0;
    const remCols = 9 - col;
    if (r0 > remCols || r1 > remCols || r2 > remCols) return 0;
    const key = `${col}:${r0}:${r1}:${r2}`;
    const cached = memo.get(key);
    if (cached !== undefined) return cached;

    let total = 0;
    const combos = rowCombosOfSize(colCounts[col]!);
    for (const rows of combos) {
      const n0 = r0 - (rows.includes(0) ? 1 : 0);
      const n1 = r1 - (rows.includes(1) ? 1 : 0);
      const n2 = r2 - (rows.includes(2) ? 1 : 0);
      total += countWays(col + 1, n0, n1, n2);
    }
    memo.set(key, total);
    return total;
  };

  const totalLayouts = countWays(0, 5, 5, 5);
  if (totalLayouts <= 0) {
    throw new Error('No valid row layout exists for sampled column counts');
  }

  const occupied: boolean[][] = [
    Array(9).fill(false),
    Array(9).fill(false),
    Array(9).fill(false),
  ];

  let r0 = 5;
  let r1 = 5;
  let r2 = 5;
  for (let col = 0; col < 9; col++) {
    const combos = rowCombosOfSize(colCounts[col]!);
    const total = countWays(col, r0, r1, r2);
    let pick = rng.int(0, total);
    for (const rows of combos) {
      const n0 = r0 - (rows.includes(0) ? 1 : 0);
      const n1 = r1 - (rows.includes(1) ? 1 : 0);
      const n2 = r2 - (rows.includes(2) ? 1 : 0);
      const w = countWays(col + 1, n0, n1, n2);
      if (pick < w) {
        for (const r of rows) occupied[r]![col] = true;
        r0 = n0;
        r1 = n1;
        r2 = n2;
        break;
      }
      pick -= w;
    }
  }
  return occupied;
}

export function getColumnValues(col: number): number[] {
  const [min, max] = COLUMN_RANGES[col]!;
  const vals: number[] = [];
  for (let n = min; n <= max; n++) vals.push(n);
  return vals;
}

/**
 * Generates a single mathematically valid 90-ball Tambola ticket.
 * Completely independent of player identity, host status, balance, or draw sequence.
 */
export function generateTambolaTicket(rng: RandomSource): TambolaGrid {
  const colCounts = sampleColumnCounts(rng);
  const occupied = sampleRowLayout(colCounts, rng);

  const grid: TambolaCell[][] = [
    Array<TambolaCell>(9).fill(null),
    Array<TambolaCell>(9).fill(null),
    Array<TambolaCell>(9).fill(null),
  ];

  for (let col = 0; col < 9; col++) {
    const count = colCounts[col]!;
    const pool = fisherYatesShuffle(getColumnValues(col), rng);
    const selected = pool.slice(0, count).sort((a, b) => a - b);
    let idx = 0;
    for (let row = 0; row < 3; row++) {
      if (occupied[row]![col]) {
        grid[row]![col] = selected[idx++]!;
      }
    }
  }

  return grid as TambolaGrid;
}

export function extractTicketNumbers(grid: TambolaGrid): number[] {
  const nums: number[] = [];
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 9; c++) {
      const cell = grid[r]![c]!;
      if (cell !== null) nums.push(cell);
    }
  }
  return nums;
}

export function ticketSignature(grid: TambolaGrid): string {
  return extractTicketNumbers(grid)
    .sort((a, b) => a - b)
    .join(',');
}

export interface TicketValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateTambolaTicket(grid: TambolaGrid): TicketValidationResult {
  const errors: string[] = [];
  if (!Array.isArray(grid) || grid.length !== 3) {
    return { valid: false, errors: ['Ticket must have exactly 3 rows.'] };
  }
  const seen = new Set<number>();

  for (let r = 0; r < 3; r++) {
    const row = grid[r];
    if (!Array.isArray(row) || row.length !== 9) {
      errors.push(`Row ${r} must have exactly 9 columns.`);
      continue;
    }
    const rowCount = row.filter((v) => v !== null).length;
    if (rowCount !== 5) {
      errors.push(`Row ${r} must have exactly 5 numbers (found ${rowCount}).`);
    }
  }

  for (let c = 0; c < 9; c++) {
    const [min, max] = COLUMN_RANGES[c]!;
    const colNums: number[] = [];
    for (let r = 0; r < 3; r++) {
      const val = grid[r]?.[c] ?? null;
      if (val === null) continue;
      if (!Number.isInteger(val) || val < min || val > max) {
        errors.push(`Cell (${r},${c}) value ${val} is outside column range ${min}-${max}.`);
      }
      if (seen.has(val)) {
        errors.push(`Duplicate number ${val} in ticket.`);
      }
      seen.add(val);
      colNums.push(val);
    }
    if (colNums.length < 1 || colNums.length > 3) {
      errors.push(`Column ${c} must have 1-3 numbers (found ${colNums.length}).`);
    }
    for (let i = 1; i < colNums.length; i++) {
      if (colNums[i]! <= colNums[i - 1]!) {
        errors.push(`Column ${c} numbers are not strictly ascending.`);
      }
    }
  }

  if (seen.size !== 15) {
    errors.push(`Ticket must contain exactly 15 unique numbers (found ${seen.size}).`);
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Generates `count` unique valid tickets with bounded retries to prevent duplicates within one game.
 */
export function generateUniqueTickets(
  count: number,
  rng: RandomSource,
  existingSignatures: ReadonlySet<string> = new Set(),
): TambolaGrid[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new Error('Ticket count must be a non-negative integer');
  }
  const used = new Set(existingSignatures);
  const tickets: TambolaGrid[] = [];
  for (let i = 0; i < count; i++) {
    let generated: TambolaGrid | null = null;
    for (let attempt = 0; attempt < MAX_GENERATION_RETRIES; attempt++) {
      const candidate = generateTambolaTicket(rng);
      const check = validateTambolaTicket(candidate);
      if (!check.valid) continue;
      const sig = ticketSignature(candidate);
      if (!used.has(sig)) {
        used.add(sig);
        generated = candidate;
        break;
      }
    }
    if (!generated) {
      throw new Error(`Failed to generate unique Tambola ticket after ${MAX_GENERATION_RETRIES} retries`);
    }
    tickets.push(generated);
  }
  return tickets;
}

/**
 * Optional traditional 6-ticket strip generator:
 * Produces 6 valid Tambola tickets that together contain ALL numbers 1..90 exactly once.
 */
export function generateSixTicketStrip(rng: RandomSource): TambolaGrid[] {
  // Exact column capacities: [9, 10, 10, 10, 10, 10, 10, 10, 11] summing to 90 across 6 tickets (15 each)
  const colSizes = COLUMN_RANGES.map(([min, max]) => max - min + 1);
  const mat: number[][] = Array.from({ length: 6 }, () => Array(9).fill(1));
  const remCol = colSizes.map((s) => s - 6); // [3, 4, 4, 4, 4, 4, 4, 4, 5] -> sum 36
  const remTicket = Array(6).fill(6); // each ticket needs 6 more (15 - 9) -> sum 36

  let assigned = false;
  for (let attempt = 0; attempt < MAX_GENERATION_RETRIES; attempt++) {
    const counts = mat.map((r) => r.slice());
    const rc = remCol.slice();
    const rt = remTicket.slice();
    let ok = true;

    const colOrder = fisherYatesShuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], rng);
    for (const c of colOrder) {
      while (rc[c]! > 0) {
        // Choose uniformly among eligible tickets prioritizing those with highest remaining need when tight
        const eligible = [0, 1, 2, 3, 4, 5].filter((t) => counts[t]![c]! < 3 && rt[t]! > 0);
        if (eligible.length === 0) {
          ok = false;
          break;
        }
        const t = eligible[rng.int(0, eligible.length)]!;
        counts[t]![c]! += 1;
        rc[c]! -= 1;
        rt[t]! -= 1;
      }
      if (!ok) break;
    }

    if (ok && rt.every((v) => v === 0) && rc.every((v) => v === 0)) {
      for (let t = 0; t < 6; t++) {
        for (let c = 0; c < 9; c++) mat[t]![c] = counts[t]![c]!;
      }
      assigned = true;
      break;
    }
  }

  if (!assigned) {
    throw new Error('Failed to partition 6-ticket strip column counts within retry limit');
  }

  const colPools = COLUMN_RANGES.map((_, c) => fisherYatesShuffle(getColumnValues(c), rng));
  const colCursor = Array(9).fill(0);

  return mat.map((colCounts) => {
    const occupied = sampleRowLayout(colCounts, rng);
    const grid: TambolaCell[][] = [
      Array<TambolaCell>(9).fill(null),
      Array<TambolaCell>(9).fill(null),
      Array<TambolaCell>(9).fill(null),
    ];
    for (let c = 0; c < 9; c++) {
      const k = colCounts[c]!;
      const start = colCursor[c]!;
      const selected = colPools[c]!.slice(start, start + k).sort((a, b) => a - b);
      colCursor[c] = start + k;
      let idx = 0;
      for (let r = 0; r < 3; r++) {
        if (occupied[r]![c]) grid[r]![c] = selected[idx++]!;
      }
    }
    return grid as TambolaGrid;
  });
}
