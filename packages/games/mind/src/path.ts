import type { RandomSource } from '@vinodam/fairness';
import { chance, neighbours, pick, randomPath, range, shuffle, type MindHint, type MindLevel } from './common.js';

/** One line through every square, meeting the numbers in order */
export interface PathPuzzle {
  size: number;
  /** 0 for a plain square */
  numbers: number[];
  last: number;
  /** Pairs of squares with a wall between them, as `wallKey` */
  walls: number[];
  solution: number[];
}
export type PathState = number[];

export const wallKey = (a: number, b: number): number => Math.min(a, b) * 1000 + Math.max(a, b);

type Board = Pick<PathPuzzle, 'size' | 'numbers' | 'last' | 'walls'>;
const linksOf = (p: Board): number[][] => {
  const walls = new Set(p.walls);
  return neighbours(p.size, p.size).map((list, a) => list.filter((b) => !walls.has(wallKey(a, b))));
};

/** Squares that can no longer be reached and left again, once the line stands at `head` */
function stranded(links: number[][], used: Uint8Array, head: number, goal: number, left: number): number {
  const seen = new Uint8Array(used.length);
  const stack = links[head]!.filter((c) => !used[c]);
  if (left > 0 && stack.length === 0) return used.indexOf(0);
  const first = stack[0];
  if (first === undefined) return -1;
  // Flood from one side; what it misses is cut off
  const todo = [first];
  seen[first] = 1;
  let n = 1;
  while (todo.length) for (const c of links[todo.pop()!]!) if (!used[c] && !seen[c]) { seen[c] = 1; n++; todo.push(c); }
  if (n < left) {
    for (let c = 0; c < used.length; c++) if (!used[c] && !seen[c]) return c;
  }
  let ends = 0;
  for (let c = 0; c < used.length; c++) {
    if (used[c]) continue;
    let ways = 0;
    for (const d of links[c]!) if (!used[d] || d === head) ways++;
    if (ways === 0 || (ways === 1 && c !== goal && left > 1 && ++ends > 0)) return c;
  }
  return -1;
}

/** Up to `limit` different answers. `sure` is false when the search gave up. */
function answers(p: Board, limit: number, budget: number): { found: number[][]; sure: boolean } {
  const links = linksOf(p);
  const n = p.numbers.length;
  const used = new Uint8Array(n);
  const start = p.numbers.indexOf(1);
  const goal = p.numbers.indexOf(p.last);
  const path = [start];
  used[start] = 1;
  const found: number[][] = [];
  let nodes = 0;
  const walk = (head: number, want: number): void => {
    if (found.length >= limit || nodes > budget) return;
    nodes++;
    if (path.length === n) { if (head === goal) found.push(path.slice()); return; }
    if (head === goal) return;
    if (stranded(links, used, head, goal, n - path.length) >= 0) return;
    for (const c of links[head]!) {
      const k = p.numbers[c]!;
      if (used[c] || (k && k !== want)) continue;
      used[c] = 1;
      path.push(c);
      walk(c, k ? want + 1 : want);
      path.pop();
      used[c] = 0;
    }
  };
  walk(start, 2);
  return { found, sure: nodes <= budget };
}

const LEVELS: Record<MindLevel, { size: number; numbers: number; walls: number; strip: number }> = {
  easy: { size: 5, numbers: 6, walls: 0.3, strip: 0 },
  medium: { size: 6, numbers: 7, walls: 0.5, strip: 3 },
  hard: { size: 7, numbers: 8, walls: 0.6, strip: 8 },
  expert: { size: 8, numbers: 9, walls: 0.65, strip: 14 },
};

const number = (solution: number[], stops: number[], n: number): { numbers: number[]; last: number } => {
  const numbers = Array<number>(n).fill(0);
  [...stops].sort((a, b) => a - b).forEach((s, i) => { numbers[solution[s]!] = i + 1; });
  return { numbers, last: stops.length };
};

export function makePath(level: MindLevel, rng: RandomSource): PathPuzzle {
  const L = LEVELS[level];
  const n = L.size * L.size;
  for (;;) {
    const solution = randomPath(L.size, L.size, rng);
    let stops = [0, n - 1, ...shuffle(range(n - 2).map((i) => i + 1), rng).slice(0, L.numbers - 2)];
    let walls: number[] = [];
    const board = (s = stops, w = walls): Board => ({ size: L.size, ...number(solution, s, n), walls: w });
    let done = false;
    for (let k = 0; k < 60 && !done; k++) {
      const { found, sure } = answers(board(), 2, 6000);
      const other = found.find((f) => f.some((c, i) => c !== solution[i]));
      if (!other) {
        done = sure;
        if (!sure) stops = [...stops, pick(range(n).filter((i) => !stops.includes(i)), rng)];
        continue;
      }
      const split = other.findIndex((c, i) => c !== solution[i]);
      if (chance(rng, L.walls)) walls = [...walls, wallKey(other[split - 1]!, other[split]!)];
      else {
        const far = range(n).filter((i) => other[i] !== solution[i] && !stops.includes(i));
        if (far.length) stops = [...stops, pick(far, rng)];
        else walls = [...walls, wallKey(other[split - 1]!, other[split]!)];
      }
    }
    if (!done) continue;
    // Take away what the puzzle can do without
    const spare = shuffle([...walls.map((w) => ({ w, s: -1 })), ...stops.filter((s) => s !== 0 && s !== n - 1).map((s) => ({ w: -1, s }))], rng).slice(0, L.strip);
    for (const { w, s } of spare) {
      const tryStops = s >= 0 ? stops.filter((x) => x !== s) : stops;
      const tryWalls = w >= 0 ? walls.filter((x) => x !== w) : walls;
      if (tryStops.length < 4) continue;
      const { found, sure } = answers(board(tryStops, tryWalls), 2, 9000);
      if (sure && found.length === 1) { stops = tryStops; walls = tryWalls; }
    }
    return { ...board(), solution };
  }
}

export const startPath = (p: PathPuzzle): PathState => [p.numbers.indexOf(1)];
export const pathDone = (p: PathPuzzle, s: PathState): boolean => s.length === p.numbers.length && p.numbers[s[s.length - 1]!] === p.last;

/** The line after it reaches for a square: one further, back to where it was before, or unchanged */
export function extendPath(p: PathPuzzle, s: PathState, to: number): PathState {
  const at = s.indexOf(to);
  if (at >= 0) return at === s.length - 1 ? s : s.slice(0, at + 1);
  const head = s[s.length - 1]!;
  if (p.numbers[head] === p.last && s.length > 1) return s;
  if (!neighbours(p.size, p.size)[head]!.includes(to) || p.walls.includes(wallKey(head, to))) return s;
  const k = p.numbers[to]!;
  const next = 1 + s.reduce((m, c) => Math.max(m, p.numbers[c]!), 0);
  return k && k !== next ? s : [...s, to];
}

export function hintPath(p: PathPuzzle, s: PathState): MindHint<PathState> | null {
  const off = s.findIndex((c, i) => c !== p.solution[i]);
  if (off >= 0) return { state: s.slice(0, off), back: true, look: [s[off]!], text: 'From here on the line can no longer reach every square. Go back to this turn and take the other way.' };
  if (s.length >= p.solution.length) return null;
  const links = linksOf(p);
  const head = s[s.length - 1]!;
  const go = p.solution[s.length]!;
  const used = new Uint8Array(p.numbers.length);
  s.forEach((c) => { used[c] = 1; });
  const want = 1 + s.reduce((m, c) => Math.max(m, p.numbers[c]!), 0);
  const others = links[head]!.filter((c) => c !== go && !used[c]);
  const goal = p.numbers.indexOf(p.last);
  let text = 'This is the only free square beside the end of the line.';
  let look = [go];
  if (others.length > 0) {
    const cut = others.map((o) => {
      const k = p.numbers[o]!;
      if (k && k !== want) return -2;
      used[o] = 1;
      const c = stranded(links, used, o, goal, p.numbers.length - s.length - 1);
      used[o] = 0;
      return c;
    });
    if (cut.every((c) => c === -2)) text = `The other way runs into a number too early. ${want} comes next.`;
    else if (cut.every((c) => c !== -1)) {
      look = [...new Set(cut.filter((c) => c >= 0))];
      text = 'Any other way would leave this square cut off, with no way in and out again.';
    } else text = 'The other way looks open, but further on it leaves squares behind.';
  }
  // Follow on for as long as there is no choice at all
  const state = [...s, go];
  used[go] = 1;
  while (state.length < p.solution.length && links[state[state.length - 1]!]!.filter((c) => !used[c]).length === 1) {
    const c = p.solution[state.length]!;
    state.push(c);
    used[c] = 1;
  }
  return { state, text, look };
}
