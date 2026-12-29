import { describe, expect, it } from 'vitest';
import {
  candidatesOf, countSudokuSolutions, findSudokuConflicts, generateSudokuPuzzle, getSudokuHint, isSudokuSolved, solveByLogic, TECHNIQUE_LEVEL,
  type SudokuDifficulty, type SudokuVariant,
} from '../../packages/games/sudoku/src/index.js';
import { seededRng } from './helpers/rng.js';

const variants: SudokuVariant[] = ['classic', 'mini', 'diagonal', 'windoku', 'jigsaw', 'killer'];
const levels: SudokuDifficulty[] = ['easy', 'medium', 'hard', 'expert'];

describe('Sudoku', () => {
  it.each(variants.flatMap((v) => levels.map((d) => [v, d] as const)))('%s %s: one solution, reachable by hints alone', (variant, difficulty) => {
    const t = performance.now();
    const puzzle = generateSudokuPuzzle(difficulty, seededRng(variant.length * 31 + difficulty.length), variant);
    const took = performance.now() - t;
    const { layout, givens, solution } = puzzle;
    expect(isSudokuSolved(solution, layout)).toBe(true);
    if (variant !== 'killer') expect(countSudokuSolutions(givens, 2, layout)).toBe(1);
    const technique = { easy: 1, medium: 2, hard: 3, expert: 4 }[difficulty];
    expect(solveByLogic(layout, givens, technique).board).toEqual(solution);

    const board = givens.slice();
    const notes = board.map(() => 0);
    for (let guard = 0; guard < 600 && !isSudokuSolved(board, layout); guard++) {
      const hint = getSudokuHint(puzzle, board, notes)!;
      if (hint.kind !== 'step') throw new Error('no mistakes were made');
      expect(TECHNIQUE_LEVEL[hint.technique]).toBeLessThanOrEqual(technique);
      if (hint.place) {
        expect(hint.place.digit).toBe(solution[hint.place.cell]);
        board[hint.place.cell] = hint.place.digit;
      }
      const cands = candidatesOf(layout, board);
      for (const { cell, mask } of hint.remove ?? []) {
        expect(mask & (1 << (solution[cell]! - 1))).toBe(0);
        notes[cell] = (notes[cell] || cands[cell]!) & cands[cell]! & ~mask;
      }
    }
    expect(board).toEqual(solution);
    console.log(variant, difficulty, `${Math.round(took)}ms`, 'clues', givens.filter(Boolean).length, 'level', solveByLogic(layout, givens, 4).level);
  });

  it('flags mistakes before giving a hint, and wrong cage sums', () => {
    const puzzle = generateSudokuPuzzle('easy', seededRng(5), 'killer');
    const cell = puzzle.givens.indexOf(0);
    const board = puzzle.givens.slice();
    board[cell] = (puzzle.solution[cell]! % 9) + 1;
    expect(getSudokuHint(puzzle, board, board.map(() => 0))).toMatchObject({ kind: 'mistake', cells: [cell] });
    const swapped = puzzle.solution.slice();
    swapped[0] = (swapped[0]! % 9) + 1;
    expect(findSudokuConflicts(swapped, puzzle.layout).size).toBeGreaterThan(0);
  });
});
