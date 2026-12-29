import type { RandomSource } from '@vinodam/fairness';
import { LINES3, linesFor, localBoard, ultimateLocal, type TicTacToeState } from './index.js';

type Level = 'easy' | 'medium' | 'hard' | 'difficult';
const LEVELS: Record<Level, { depth: number; nodes: number; slip: number; noise: number }> = {
  // `slip` is how often, in a hundred moves, the bot simply does not look
  easy: { depth: 1, nodes: 2_000, slip: 45, noise: 40 },
  medium: { depth: 2, nodes: 10_000, slip: 12, noise: 12 },
  hard: { depth: 4, nodes: 40_000, slip: 0, noise: 3 },
  difficult: { depth: 12, nodes: 160_000, slip: 0, noise: 0 },
};
const WIN = 100_000;

interface Pos {
  cells: Int8Array;
  side: 1 | -1;
  /** Vanishing marks: cells in the order they were filled, oldest first */
  queue: number[];
  next: number;
  local: Int8Array; // Ultimate: 1 / -1 won, 2 drawn, 0 open
}

/** The best square for this level by looking ahead, whatever the variant */
export function searchTicTacToe(s: TicTacToeState, botId: string, level: Level, rng: RandomSource): number | null {
  const { depth: maxDepth, nodes: limit, slip, noise } = LEVELS[level];
  const n = s.boardSize;
  const lines = s.variant === 'ultimate' ? LINES3 : linesFor(n, s.winLength);
  const through: number[][][] = Array.from({ length: s.board.length }, (_, c) => lines.filter((l) => l.includes(c)));
  const val = (id: string | null) => (id === null ? 0 : id === botId ? 1 : id === 'draw' ? 2 : -1);
  const start: Pos = {
    cells: Int8Array.from(s.board, val), side: 1, queue: [...s.order], next: s.nextBoard ?? -1,
    local: Int8Array.from(s.localWinners ?? [], val),
  };
  let nodes = 0;

  const moves = (p: Pos): number[] => {
    const out: number[] = [];
    for (let c = 0; c < p.cells.length; c++) {
      if (p.cells[c]) continue;
      if (s.variant === 'ultimate' && (p.local[localBoard(c)] || (p.next >= 0 && localBoard(c) !== p.next))) continue;
      out.push(c);
    }
    return out;
  };
  const has = (cells: Int8Array, set: number[][], who: number) => set.some((l) => l.every((c) => cells[c] === who));

  /** Plays a move on a copy; `won` says whether it wins the round */
  const play = (p: Pos, c: number): { next: Pos; won: boolean; full: boolean } => {
    const cells = p.cells.slice();
    cells[c] = p.side;
    const side = (p.side === 1 ? -1 : 1) as 1 | -1;
    if (s.variant === 'ultimate') {
      const b = localBoard(c);
      const small = cells.subarray(b * 9, b * 9 + 9);
      const local = p.local;
      let nextLocal = local;
      if (has(small, LINES3, p.side)) (nextLocal = local.slice())[b] = p.side;
      else if (small.every((v) => v !== 0)) (nextLocal = local.slice())[b] = 2;
      const to = ultimateLocal(c);
      return {
        next: { cells, side, queue: [], next: nextLocal[to] ? -1 : to, local: nextLocal },
        won: nextLocal !== local && has(nextLocal, LINES3, p.side), full: nextLocal.every((v) => v !== 0),
      };
    }
    let queue = p.queue;
    if (s.variant === 'vanishing') {
      queue = [...p.queue, c];
      if (queue.length > n * 2) cells[queue.shift()!] = 0;
    }
    return { next: { cells, side, queue, next: -1, local: p.local }, won: has(cells, through[c]!, p.side), full: s.variant !== 'vanishing' && cells.every((v) => v !== 0) };
  };

  const count = (cells: Int8Array, offset: number, set: number[][], len: number): number => {
    let score = 0;
    for (const l of set) {
      let a = 0;
      let b = 0;
      for (const c of l) {
        const v = cells[offset + c];
        if (v === 1) a++;
        else if (v) b++;
        if (v === 2) a = b = 1;
      }
      if (a && !b) score += 4 ** a / 2;
      else if (b && !a) score -= 4 ** b / 2;
    }
    return (score * 3) / len;
  };
  const evaluate = (p: Pos): number => {
    let score = 0;
    if (s.variant === 'ultimate') {
      score = count(p.local, 0, LINES3, 3) * 14;
      for (let b = 0; b < 9; b++) if (!p.local[b]) score += count(p.cells, b * 9, LINES3, 3) * (b === 4 ? 1.4 : b % 2 ? 0.9 : 1.1);
      if (p.next < 0) score += p.side * 6; // free choice of board
    } else score = count(p.cells, 0, lines, s.winLength);
    return score * p.side;
  };
  const search = (p: Pos, depth: number, alpha: number, beta: number, ply: number): number => {
    if (++nodes > limit) return 0;
    if (depth <= 0) return evaluate(p);
    let best = -Infinity;
    let a = alpha;
    for (const c of moves(p)) {
      const { next, won, full } = play(p, c);
      const v = won ? WIN - ply : full ? 0 : -search(next, depth - 1, -beta, -a, ply + 1);
      if (v > best) best = v;
      if (v > a) a = v;
      if (a >= beta) break;
    }
    return best === -Infinity ? 0 : best;
  };

  let list = moves(start).map((c) => ({ c, v: 0 }));
  if (list.length === 0) return null;
  if (rng.int(0, 100) < slip) return list[rng.int(0, list.length)]!.c;
  // Shuffled first, so equal moves are not always played in the same corner
  list = list.map((m) => ({ m, k: rng.int(0, 1_000_000) })).sort((a, b) => a.k - b.k).map((x) => x.m);
  for (let depth = 1; depth <= maxDepth; depth++) {
    const scored: typeof list = [];
    for (const { c } of list) {
      const { next, won, full } = play(start, c);
      scored.push({ c, v: won ? WIN : full ? 0 : -search(next, depth - 1, -Infinity, Infinity, 1) });
      if (nodes > limit && depth > 1) break;
    }
    if (scored.length < list.length || (nodes > limit && depth > 1)) break;
    list = scored.sort((a, b) => b.v - a.v);
    if (Math.abs(list[0]!.v) > WIN / 2) break;
  }
  return list
    .map(({ c, v }) => ({ c, v: Math.abs(v) > WIN / 2 || !noise ? v : v + rng.int(0, noise * 2 + 1) - noise }))
    .reduce((x, y) => (y.v > x.v ? y : x)).c;
}
