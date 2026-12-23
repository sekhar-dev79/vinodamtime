import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';

export interface NumberRushBoard {
  gridSize: number;
  numbers: number[];
  direction: 'asc' | 'desc';
  startValue: number;
  endValue: number;
}

export function createNumberRushBoard(
  gridSize: 3 | 4 | 5,
  direction: 'asc' | 'desc',
  rng: RandomSource,
  startValue = 1,
): NumberRushBoard {
  const count = gridSize * gridSize;
  const seq: number[] = [];
  for (let i = 0; i < count; i++) seq.push(startValue + i);
  return {
    gridSize,
    numbers: fisherYatesShuffle(seq, rng),
    direction,
    startValue,
    endValue: startValue + count - 1,
  };
}

export function getNextExpectedNumber(board: NumberRushBoard, completedCount: number): number | null {
  const total = board.gridSize * board.gridSize;
  if (completedCount >= total) return null;
  return board.direction === 'asc'
    ? board.startValue + completedCount
    : board.endValue - completedCount;
}
