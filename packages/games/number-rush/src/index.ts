import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';

/**
 * asc and desc count one way. duo is the red and black table: black counts up, red counts down,
 * and the two take turns.
 */
export type NumberRushOrder = 'asc' | 'desc' | 'duo';
export type NumberRushSize = 3 | 4 | 5 | 6;

export interface NumberTile {
  id: number;
  value: number;
  red: boolean;
}

export interface NumberRushBoard {
  gridSize: NumberRushSize;
  order: NumberRushOrder;
  /** Tiles as they lie on the board */
  tiles: NumberTile[];
  /** Tile ids in the order they have to be found */
  sequence: number[];
}

export function createNumberRushBoard(gridSize: NumberRushSize, order: NumberRushOrder, rng: RandomSource): NumberRushBoard {
  const count = gridSize * gridSize;
  const reds = order === 'duo' ? Math.floor(count / 2) : 0;
  const blacks = count - reds;
  const tiles: NumberTile[] = Array.from({ length: count }, (_, id) => (id < blacks ? { id, value: id + 1, red: false } : { id, value: id - blacks + 1, red: true }));
  const up = tiles.slice(0, blacks).map((t) => t.id);
  const down = tiles.slice(blacks).map((t) => t.id).reverse();
  const sequence = order === 'asc' ? up : order === 'desc' ? up.slice().reverse() : up.flatMap((id, i) => (i < down.length ? [id, down[i]!] : [id]));
  return { gridSize, order, tiles: fisherYatesShuffle(tiles, rng), sequence };
}

export const nextTarget = (board: NumberRushBoard, found: number): NumberTile | null =>
  board.tiles.find((t) => t.id === board.sequence[found]) ?? null;

/** Moving numbers: the tiles that are left swap places, the found ones stay put */
export function reshuffleRest(board: NumberRushBoard, found: number, rng: RandomSource): NumberRushBoard {
  const done = new Set(board.sequence.slice(0, found));
  const rest = fisherYatesShuffle(board.tiles.filter((t) => !done.has(t.id)), rng);
  return { ...board, tiles: board.tiles.map((t) => (done.has(t.id) ? t : rest.pop()!)) };
}

/** Each wrong tap costs a second, so guessing never pays */
export const MISS_PENALTY_MS = 1000;
