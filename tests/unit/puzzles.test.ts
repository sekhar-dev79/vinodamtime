import { describe, expect, it } from 'vitest';
import { applyBrainvitaMove, BRAINVITA_VARIANTS, brainvitaSolution, createBrainvitaState, redoBrainvitaMove, solveBrainvita, undoBrainvitaMove, type BrainvitaCell } from '../../packages/games/brainvita/src/index.js';
import {
  chordMinesweeperCell, createMinesweeperState, hintMinesweeper, minesweeper3BV, minesweeperNeighbors, revealMinesweeperCell, toggleMinesweeperFlag,
} from '../../packages/games/minesweeper/src/index.js';
import { createSlidingPuzzleState, hintSlidingTile, slideTile } from '../../packages/games/sliding-puzzle/src/index.js';
import { seededRng } from './helpers/rng.js';

describe('brainvita', () => {
  it.each(BRAINVITA_VARIANTS.map((v) => v.id))('finds a way home for a hint on %s', (variant) => {
    let s = createBrainvitaState(variant);
    // The largest boards are too much to solve cold, so hints follow the written solution there until few marbles are left
    const written = brainvitaSolution(variant);
    const cold = s.size <= 7 && !['square6'].includes(variant);
    for (const m of cold ? [] : written.slice(0, written.length - 14)) s = applyBrainvitaMove(s, m);
    const moves = solveBrainvita(s.board, s.size, 4_000_000, s.tri);
    expect(Array.isArray(moves)).toBe(true);
    for (const m of moves as Exclude<typeof moves, string>) s = applyBrainvitaMove(s, m);
    expect(s).toMatchObject({ marblesLeft: 1, won: true, completed: true });
  });
  it('knows when one marble is out of reach', () => {
    // Two marbles that can never meet
    const board = createBrainvitaState('english').board.map((c, i): BrainvitaCell => (c === -1 ? -1 : i === 2 || i === 46 ? 1 : 0));
    expect(solveBrainvita(board, 7)).toBe('none');
  });
  it('takes jumps back and plays them again', () => {
    const start = createBrainvitaState('plus');
    const moves = solveBrainvita(start.board, start.size) as { from: number; to: number }[];
    const one = applyBrainvitaMove(start, moves[0]!);
    expect(undoBrainvitaMove(one).board).toEqual(start.board);
    expect(redoBrainvitaMove(undoBrainvitaMove(one)).board).toEqual(one.board);
    expect(applyBrainvitaMove(start, { from: 0, to: 1 })).toBe(start);
  });
});

describe('minesweeper', () => {
  it.each([['easy', 25], ['pocket', 20], ['medium', 12], ['hard', 5]] as const)('%s never needs a guess', (level, games) => {
    let proven = 0;
    
    for (let seed = 1; seed <= games; seed++) {
      const rng = seededRng(seed);
      const t = performance.now();
      let s = revealMinesweeperCell(createMinesweeperState(level, seed % 2 === 0), 25, rng);
      expect(performance.now() - t).toBeLessThan(1000);
      expect(s.mines.filter(Boolean)).toHaveLength(s.minesCount);
      expect(s.adjacent[25]).toBe(0);
      if (!s.noGuess) continue;
      proven++;
      // Follow nothing but the hints, all the way to the end
      for (let i = 0; i < 1000 && s.status === 'playing'; i++) {
        const h = hintMinesweeper(s);
        if (h.kind === 'guess') throw new Error('the hint gave up on a board that needs no guess');
        s = h.kind === 'safe' ? revealMinesweeperCell(s, h.cell, rng) : toggleMinesweeperFlag(s, h.cell);
      }
      expect(s.status).toBe('won');
      expect(minesweeper3BV(s)).toBeGreaterThan(1);
    }
    expect(proven).toBeGreaterThanOrEqual(games * 0.9);
  }, 60_000);
  it('opens around a number once its mines are flagged, and pays for a wrong flag', () => {
    const rng = seededRng(3);
    const s = revealMinesweeperCell(createMinesweeperState('easy'), 40, rng);
    const num = s.adjacent.findIndex((a, i) => s.revealed[i] && a === 1 && minesweeperNeighbors(9, 9, i).filter((n) => !s.revealed[n]).length > 1);
    const around = minesweeperNeighbors(9, 9, num).filter((n) => !s.revealed[n]);
    expect(chordMinesweeperCell(s, num)).toBe(s);
    const right = chordMinesweeperCell(toggleMinesweeperFlag(s, around.find((n) => s.mines[n])!), num);
    expect(around.every((n) => s.mines[n] || right.revealed[n])).toBe(true);
    const flagged = toggleMinesweeperFlag(s, around.find((n) => !s.mines[n])!);
    expect(hintMinesweeper(flagged)).toMatchObject({ kind: 'wrong-flag' });
    expect(chordMinesweeperCell(flagged, num).status).toBe('lost');
  });
});

describe('15-puzzle', () => {
  it.each([[3, 90], [4, 260], [5, 520]] as const)('hints lead all the way to the finish at %i', (size, most) => {
    for (let seed = 1; seed <= 25; seed++) {
      let s = createSlidingPuzzleState(size, seededRng(seed));
      while (!s.solved && s.moves < most) s = slideTile(s, hintSlidingTile(s)!);
      expect(s.solved).toBe(true);
    }
  });
});
