import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';
import { buildLayout, createCages, createLayout, type SudokuLayout, type SudokuVariant } from './layout.js';
import { bit, candidatesOf, findSudokuStep, maskDigits, solveByLogic, type SudokuStep } from './logic.js';

export * from './layout.js';
export { bit, candidatesOf, findSudokuStep, maskDigits, solveByLogic, TECHNIQUE_LEVEL } from './logic.js';
export type { SudokuStep, SudokuTechnique } from './logic.js';

export type SudokuDifficulty = 'easy' | 'medium' | 'hard' | 'expert';

export interface SudokuPuzzle {
  variant: SudokuVariant;
  difficulty: SudokuDifficulty;
  layout: SudokuLayout;
  /** 0 is an empty square */
  givens: number[];
  solution: number[];
}

/** Difficulty is what the solver needs to know, not just how many squares are blank */
const LEVELS: Record<SudokuDifficulty, { technique: number; blanks: number }> = {
  easy: { technique: 1, blanks: 0.46 },
  medium: { technique: 2, blanks: 0.6 },
  hard: { technique: 3, blanks: 1 },
  expert: { technique: 4, blanks: 1 },
};

/** Counts solutions by search, up to `limit`. `order` shuffles digits when building a new grid. */
function search(layout: SudokuLayout, start: ReadonlyArray<number>, limit: number, order?: RandomSource, maxNodes = Infinity): { count: number; board: number[] } {
  const board = start.slice();
  let cands = candidatesOf(layout, board);
  let found = 0;
  let nodes = 0;
  let first: number[] = [];
  const walk = (): boolean => {
    if (++nodes > maxNodes) return true;
    let best = -1;
    let fewest = 99;
    for (let i = 0; i < board.length; i++) {
      if (board[i]) continue;
      const k = maskDigits(cands[i]!).length;
      if (k < fewest) {
        fewest = k;
        best = i;
        if (k <= 1) break;
      }
    }
    if (best === -1) {
      if (layout.cages.some((c) => c.cells.reduce((s, i) => s + board[i]!, 0) !== c.sum)) return false;
      found++;
      if (found === 1) first = board.slice();
      return found >= limit;
    }
    const digits = maskDigits(cands[best]!);
    for (const d of order ? fisherYatesShuffle(digits, order) : digits) {
      const saved = cands;
      cands = cands.slice();
      board[best] = d;
      cands[best] = 0;
      for (const p of layout.peers[best]!) cands[p]! &= ~bit(d);
      const stop = walk();
      board[best] = 0;
      cands = saved;
      if (stop) return true;
    }
    return false;
  };
  walk();
  return { count: found, board: first };
}

const CLASSIC = createLayout('classic', { int: () => 0 });

export function countSudokuSolutions(grid: ReadonlyArray<number>, limit = 2, layout: SudokuLayout = CLASSIC): number {
  return search(layout, grid, limit).count;
}

function newBoard(variant: SudokuVariant, rng: RandomSource): { layout: SudokuLayout; solution: number[] } {
  for (;;) {
    const layout = createLayout(variant, rng);
    // Some irregular shapes have no solution, or only after a very long search: draw another
    const { count, board } = search(layout, Array<number>(layout.size ** 2).fill(0), 1, rng, 4000);
    if (count === 1) return { layout: variant === 'killer' ? buildLayout('killer', layout.region, createCages(board, rng)) : layout, solution: board };
  }
}

export function generateSudokuPuzzle(difficulty: SudokuDifficulty, rng: RandomSource, variant: SudokuVariant = 'classic'): SudokuPuzzle {
  const { technique, blanks } = LEVELS[difficulty];
  let best: { puzzle: SudokuPuzzle; level: number; empty: number } | null = null;
  // Take the first puzzle that really needs the techniques of its level
  for (let attempt = 0; attempt < (technique >= 3 ? 5 : 1); attempt++) {
    const { layout, solution } = newBoard(variant, rng);
    const givens = solution.slice();
    const limit = Math.round(givens.length * blanks);
    let empty = 0;
    for (const cell of fisherYatesShuffle(givens.map((_, i) => i), rng)) {
      if (empty >= limit) break;
      givens[cell] = 0;
      if (solveByLogic(layout, givens, technique).solved) empty++;
      else givens[cell] = solution[cell]!;
    }
    const { level } = solveByLogic(layout, givens, technique);
    if (!best || level > best.level || (level === best.level && empty > best.empty)) {
      best = { puzzle: { variant, difficulty, layout, givens, solution }, level, empty };
    }
    if (level >= technique) break;
  }
  return best!.puzzle;
}

export function findSudokuConflicts(board: ReadonlyArray<number>, layout: SudokuLayout = CLASSIC): Set<number> {
  const bad = new Set<number>();
  board.forEach((v, i) => {
    if (v && layout.peers[i]!.some((p) => board[p] === v)) bad.add(i);
  });
  for (const cage of layout.cages) {
    if (cage.cells.every((i) => board[i]) && cage.cells.reduce((s, i) => s + board[i]!, 0) !== cage.sum) cage.cells.forEach((i) => bad.add(i));
  }
  return bad;
}

export function isSudokuSolved(board: ReadonlyArray<number>, layout: SudokuLayout = CLASSIC): boolean {
  return board.length === layout.size ** 2 && board.every((v) => v >= 1 && v <= layout.size) && findSudokuConflicts(board, layout).size === 0;
}

export type SudokuHint = { kind: 'mistake'; cells: number[]; text: string } | ({ kind: 'step' } & SudokuStep);

/**
 * The next thing a careful player could work out. Notes the player has already narrowed down count,
 * as long as they have not crossed out the right answer.
 */
export function getSudokuHint(puzzle: SudokuPuzzle, board: ReadonlyArray<number>, notes: ReadonlyArray<number>): SudokuHint | null {
  const wrong = board.flatMap((v, i) => (v && v !== puzzle.solution[i] ? [i] : []));
  if (wrong.length > 0) return { kind: 'mistake', cells: wrong, text: wrong.length === 1 ? 'This number does not belong here. Clear it first.' : 'These numbers do not belong here. Clear them first.' };
  const cands = candidatesOf(puzzle.layout, board).map((m, i) => (notes[i]! & bit(puzzle.solution[i]!) ? m & notes[i]! : m));
  const step = findSudokuStep(puzzle.layout, board, cands);
  if (step) return { kind: 'step', ...step };
  const cell = board.findIndex((v) => !v);
  if (cell === -1) return null;
  return { kind: 'step', technique: 'naked-single', because: [], place: { cell, digit: puzzle.solution[cell]! }, text: 'Nothing simple is left, so here is one number to get you going.' };
}
