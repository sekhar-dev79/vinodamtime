import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';

export type SudokuDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export interface SudokuPuzzle {
  difficulty: SudokuDifficulty;
  givens: number[]; // length 81 (0 = empty, 1..9 = fixed clue)
  solution: number[]; // length 81 (1..9 solved grid)
}

const REMOVE_TARGETS: Record<SudokuDifficulty, number> = {
  easy: 36,
  medium: 46,
  hard: 52,
  expert: 56,
};

function isValidPlacement(grid: ReadonlyArray<number>, idx: number, num: number): boolean {
  const r = Math.floor(idx / 9);
  const c = idx % 9;
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;
  for (let i = 0; i < 9; i++) {
    if (grid[r * 9 + i] === num) return false;
    if (grid[i * 9 + c] === num) return false;
    const boxIdx = (br + Math.floor(i / 3)) * 9 + (bc + (i % 3));
    if (grid[boxIdx] === num) return false;
  }
  return true;
}

/** Fast backtracking solver counting up to `limit` solutions (limit=2 checks uniqueness!). */
export function countSudokuSolutions(gridInput: ReadonlyArray<number>, limit = 2): number {
  const grid = gridInput.slice();
  let count = 0;

  const solve = (): boolean => {
    let bestIdx = -1;
    let bestOptions: number[] = [];
    for (let i = 0; i < 81; i++) {
      if (grid[i] !== 0) continue;
      const opts: number[] = [];
      for (let n = 1; n <= 9; n++) {
        if (isValidPlacement(grid, i, n)) opts.push(n);
      }
      if (opts.length === 0) return false;
      if (bestIdx === -1 || opts.length < bestOptions.length) {
        bestIdx = i;
        bestOptions = opts;
        if (opts.length === 1) break;
      }
    }
    if (bestIdx === -1) {
      count++;
      return count >= limit;
    }
    for (const n of bestOptions) {
      grid[bestIdx] = n;
      if (solve()) return true;
      grid[bestIdx] = 0;
    }
    return false;
  };

  solve();
  return count;
}

function generateCompleteGrid(rng: RandomSource): number[] {
  const grid = Array<number>(81).fill(0);
  const fill = (pos: number): boolean => {
    if (pos === 81) return true;
    const digits = fisherYatesShuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);
    for (const d of digits) {
      if (isValidPlacement(grid, pos, d)) {
        grid[pos] = d;
        if (fill(pos + 1)) return true;
        grid[pos] = 0;
      }
    }
    return false;
  };
  fill(0);
  return grid;
}

export function generateSudokuPuzzle(difficulty: SudokuDifficulty, rng: RandomSource): SudokuPuzzle {
  const solution = generateCompleteGrid(rng);
  const givens = solution.slice();
  const indices = fisherYatesShuffle(Array.from({ length: 81 }, (_, i) => i), rng);
  const target = REMOVE_TARGETS[difficulty];
  let removed = 0;

  for (const idx of indices) {
    if (removed >= target) break;
    const backup = givens[idx]!;
    givens[idx] = 0;
    // Keep strictly unique solutions on Easy/Medium/Hard (and fast check on Expert)
    if (countSudokuSolutions(givens, 2) !== 1) {
      givens[idx] = backup;
    } else {
      removed++;
    }
  }

  return { difficulty, givens, solution };
}

export function findSudokuConflicts(board: ReadonlyArray<number>): Set<number> {
  const conflicts = new Set<number>();
  for (let i = 0; i < 81; i++) {
    const val = board[i]!;
    if (val === 0) continue;
    const r = Math.floor(i / 9);
    const c = i % 9;
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let k = 0; k < 9; k++) {
      const rIdx = r * 9 + k;
      const cIdx = k * 9 + c;
      const bIdx = (br + Math.floor(k / 3)) * 9 + (bc + (k % 3));
      if (rIdx !== i && board[rIdx] === val) { conflicts.add(i); conflicts.add(rIdx); }
      if (cIdx !== i && board[cIdx] === val) { conflicts.add(i); conflicts.add(cIdx); }
      if (bIdx !== i && board[bIdx] === val) { conflicts.add(i); conflicts.add(bIdx); }
    }
  }
  return conflicts;
}

export function isSudokuSolved(board: ReadonlyArray<number>): boolean {
  if (board.length !== 81) return false;
  if (board.some((v) => v < 1 || v > 9)) return false;
  return findSudokuConflicts(board).size === 0;
}
