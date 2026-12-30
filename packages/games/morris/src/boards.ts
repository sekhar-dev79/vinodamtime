/** The four boards people play on. Points are numbered ring by ring, so a neighbour is easy to work out. */
export type MorrisBoardId = 'three' | 'six' | 'nine' | 'twelve';

export interface MorrisBoard {
  id: MorrisBoardId;
  name: string;
  /** Men each side starts with */
  men: number;
  /** Where each point stands on a 7 by 7 grid, from 0 to 6 */
  points: ReadonlyArray<readonly [x: number, y: number]>;
  neighbours: ReadonlyArray<ReadonlyArray<number>>;
  mills: ReadonlyArray<readonly [number, number, number]>;
  /** Mills that pass through each point */
  millsAt: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>>;
}

/** Eight points round a square ring, clockwise from the top left */
const ring = (half: number): Array<[number, number]> => [
  [3 - half, 3 - half], [3, 3 - half], [3 + half, 3 - half], [3 + half, 3],
  [3 + half, 3 + half], [3, 3 + half], [3 - half, 3 + half], [3 - half, 3],
];

function build(id: MorrisBoardId, name: string, men: number, points: Array<[number, number]>, mills: Array<[number, number, number]>, links: Array<[number, number]>): MorrisBoard {
  const near = points.map(() => new Set<number>());
  // Along a mill each man touches the next one
  for (const [a, b, c] of mills) for (const [p, q] of [[a, b], [b, c]] as const) { near[p]!.add(q); near[q]!.add(p); }
  for (const [p, q] of links) { near[p]!.add(q); near[q]!.add(p); }
  return {
    id, name, men, points, mills,
    neighbours: near.map((s) => [...s].sort((x, y) => x - y)),
    millsAt: points.map((_, i) => mills.filter((m) => m.includes(i))),
  };
}

const sides = (rings: number): Array<[number, number, number]> =>
  Array.from({ length: rings }, (_, r) => [[0, 1, 2], [2, 3, 4], [4, 5, 6], [6, 7, 0]].map((m) => m.map((i) => i + r * 8) as [number, number, number])).flat();
const spokes = (from: number[]): Array<[number, number, number]> => from.map((i) => [i, i + 8, i + 16]);

const threeRings = [...ring(3), ...ring(2), ...ring(1)];

export const MORRIS_BOARDS: Record<MorrisBoardId, MorrisBoard> = {
  nine: build('nine', "Nine men's", 9, threeRings, [...sides(3), ...spokes([1, 3, 5, 7])], []),
  twelve: build('twelve', "Twelve men's", 12, threeRings, [...sides(3), ...spokes([0, 1, 2, 3, 4, 5, 6, 7])], []),
  // Two rings joined in the middle of each side; only the sides themselves make a mill
  six: build('six', "Six men's", 6, [...ring(3), ...ring(1.5)], sides(2), [[1, 9], [3, 11], [5, 13], [7, 15]]),
  three: build('three', "Three men's", 3, [...ring(3), [3, 3]],
    [...sides(1), [0, 8, 4], [1, 8, 5], [2, 8, 6], [3, 8, 7]], []),
};
export const MORRIS_BOARD_IDS = Object.keys(MORRIS_BOARDS) as MorrisBoardId[];
