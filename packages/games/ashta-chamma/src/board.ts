/*
 * The board of Ashta Chamma: rings of squares round a middle square. A pawn walks the outer ring one way, the next ring
 * the other way, and so on into the middle. Everybody walks the same way, a quarter turn apart.
 */
export type BoardSize = 5 | 7;
export type Cell = readonly [row: number, col: number];
export type SeatId = 0 | 1 | 2 | 3;

function ring(lo: number, hi: number, startsRight: boolean): Cell[] {
  // Anticlockwise from the bottom left corner: along the bottom to the right, up, back, down
  const all: Cell[] = [];
  for (let c = lo; c < hi; c++) all.push([hi, c]);
  for (let r = hi; r > lo; r--) all.push([r, hi]);
  for (let c = hi; c > lo; c--) all.push([lo, c]);
  for (let r = lo; r < hi; r++) all.push([r, lo]);
  const mid = (lo + hi) / 2;
  const from = all.findIndex(([r, c]) => r === hi && c === (startsRight ? mid : mid - 1));
  const n = all.length;
  return all.map((_, i) => all[(from + (startsRight ? i : n - i)) % n]!);
}

const paths = new Map<BoardSize, Cell[]>();
/** The way of the player at the bottom: from the square in front of them to the middle */
export function pathOf(size: BoardSize): readonly Cell[] {
  let path = paths.get(size);
  if (!path) {
    path = [];
    const mid = (size - 1) / 2;
    for (let k = 0; k < mid; k++) path.push(...ring(k, size - 1 - k, k % 2 === 0));
    path.push([mid, mid]);
    paths.set(size, path);
  }
  return path;
}
/** The number of squares on the outer ring */
export const outerLength = (size: BoardSize): number => 4 * (size - 1);
export const goalOf = (size: BoardSize): number => size * size - 1;

/** A quarter turn against the clock for each seat: 0 bottom, 1 right, 2 top, 3 left */
export function turnCell([r, c]: Cell, seat: number, size: BoardSize): Cell {
  let cell: Cell = [r, c];
  for (let i = 0; i < ((seat % 4) + 4) % 4; i++) cell = [size - 1 - cell[1], cell[0]];
  return cell;
}
export const cellOf = (size: BoardSize, seat: SeatId, at: number): Cell => turnCell(pathOf(size)[at]!, seat, size);
export const cellKey = (size: BoardSize, [r, c]: Cell): number => r * size + c;

/** The crossed squares, where nobody can be hit: the four homes, on the large board the corners too, and the middle */
export function safeCells(size: BoardSize): ReadonlySet<number> {
  const homes = ([0, 1, 2, 3] as const).map((s) => cellKey(size, cellOf(size, s, 0)));
  const last = size - 1;
  const corners = size === 7 ? [[0, 0], [0, last], [last, 0], [last, last]].map((c) => cellKey(size, c as unknown as Cell)) : [];
  return new Set([...homes, ...corners, cellKey(size, [last / 2, last / 2])]);
}
