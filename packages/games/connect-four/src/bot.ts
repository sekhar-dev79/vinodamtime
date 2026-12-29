import type { RandomSource } from '@vinodam/fairness';
import type { ConnectFourState } from './index.js';

type Level = 'easy' | 'medium' | 'hard' | 'difficult';
const LEVELS: Record<Level, { depth: number; nodes: number; slip: number; noise: number }> = {
  easy: { depth: 1, nodes: 1_000, slip: 30, noise: 30 },
  medium: { depth: 3, nodes: 8_000, slip: 5, noise: 14 },
  hard: { depth: 6, nodes: 60_000, slip: 0, noise: 3 },
  difficult: { depth: 24, nodes: 400_000, slip: 0, noise: 0 },
};
const WIN = 100_000;

export interface ConnectFourChoice {
  col: number;
  pop?: true;
}

/**
 * Looks ahead with alpha-beta, centre columns first. Every possible line keeps a running count of
 * its discs, so scoring a position and spotting a win cost nothing at the end of a branch.
 */
export function searchConnectFour(s: ConnectFourState, botId: string, level: Level, rng: RandomSource): ConnectFourChoice | null {
  const { depth: maxDepth, nodes: limit, slip, noise } = LEVELS[level];
  const { rows, cols, connectLength: len } = s;
  const size = rows * cols;
  const at = (r: number, c: number) => r * cols + c;
  const through: number[][] = Array.from({ length: size }, () => []);
  let lineCount = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]] as const) {
    const ec = c + dc * (len - 1);
    if (r + dr * (len - 1) >= rows || ec < 0 || ec >= cols) continue;
    for (let k = 0; k < len; k++) through[at(r + dr * k, c + dc * k)]!.push(lineCount);
    lineCount++;
  }
  // side 1 is the bot, side -1 the rival; arrays are indexed by (side + 1) / 2
  const b = new Int8Array(size);
  const height = new Int8Array(cols);
  const count = [new Int8Array(lineCount), new Int8Array(lineCount)] as const;
  const complete = [0, 0];
  const worth = Array.from({ length: len + 1 }, (_, n) => (n === 0 || n === len ? 0 : n === len - 1 ? 24 : n === len - 2 ? 5 : 1));
  let score = 0;
  // Two 32-bit keys per position, for remembering what was already worked out
  let seed = 0x9e3779b9;
  const random32 = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed | 0;
  };
  const keyA = Int32Array.from({ length: size * 2 }, random32);
  const keyB = Int32Array.from({ length: size * 2 }, random32);
  let hashA = 0;
  let hashB = 0;
  const TABLE = 1 << 17;
  const seenKey = new Int32Array(TABLE);
  const seenDepth = new Int8Array(TABLE);
  const seenKind = new Int8Array(TABLE); // 0 empty, 1 exact, 2 at least, 3 at most
  const seenValue = new Int32Array(TABLE);

  const change = (i: number, side: number, by: 1 | -1) => {
    const me = (side + 1) >> 1;
    const mine = count[me]!;
    const theirs = count[me ^ 1]!;
    for (const l of through[i]!) {
      const m = mine[l]!;
      const t = theirs[l]!;
      if (t === 0) score += side * (worth[m + by]! - worth[m]!);
      else if (m === 0) score += side * worth[t]!; // their line is now blocked
      else if (m + by === 0) score -= side * worth[t]!; // and now open again
      mine[l] = m + by;
      if (by === 1 && m + 1 === len) complete[me]!++;
      else if (by === -1 && m === len) complete[me]!--;
    }
    b[i] = by === 1 ? side : 0;
    hashA ^= keyA[i * 2 + me]!;
    hashB ^= keyB[i * 2 + me]!;
  };
  const drop = (c: number, side: number) => change(at(rows - 1 - height[c]!++, c), side, 1);
  const undrop = (c: number, side: number) => change(at(rows - height[c]!--, c), side, -1);
  const pop = (c: number) => {
    change(at(rows - 1, c), b[at(rows - 1, c)]!, -1);
    for (let r = rows - 1; r > rows - height[c]!; r--) {
      const side = b[at(r - 1, c)]!;
      change(at(r - 1, c), side, -1);
      change(at(r, c), side, 1);
    }
    height[c]!--;
  };
  const unpop = (c: number, side: number) => {
    for (let r = rows - 1 - height[c]!; r < rows - 1; r++) {
      const who = b[at(r + 1, c)]!;
      change(at(r + 1, c), who, -1);
      change(at(r, c), who, 1);
    }
    change(at(rows - 1, c), side, 1);
    height[c]!++;
  };
  for (let r = rows - 1; r >= 0; r--) for (let c = 0; c < cols; c++) if (s.grid[r]![c] !== null) drop(c, s.grid[r]![c] === botId ? 1 : -1);

  const order = Array.from({ length: cols }, (_, c) => c).sort((x, y) => Math.abs(x - (cols - 1) / 2) - Math.abs(y - (cols - 1) / 2));
  const popping = s.variant === 'popout';
  let nodes = 0;
  /** Would a disc here complete a line for this side? */
  const wins = (c: number, side: number): boolean => {
    const mine = count[(side + 1) >> 1]!;
    for (const l of through[at(rows - 1 - height[c]!, c)]!) if (mine[l] === len - 1) return true;
    return false;
  };
  const choices = (side: number): ConnectFourChoice[] => {
    const out: ConnectFourChoice[] = [];
    for (const col of order) if (height[col]! < rows) out.push({ col });
    if (popping) for (const col of order) if (b[at(rows - 1, col)] === side) out.push({ col, pop: true });
    return out;
  };
  /** Plays a move, scores it, and takes it back */
  const value = (m: ConnectFourChoice, side: number, depth: number, alpha: number, beta: number, ply: number): number => {
    if (!m.pop && wins(m.col, side)) return WIN - ply;
    const me = (side + 1) >> 1;
    if (m.pop) pop(m.col);
    else drop(m.col, side);
    const v = m.pop && complete[me]! ? WIN - ply : m.pop && complete[me ^ 1]! ? ply - WIN : -search(-side, depth - 1, -beta, -alpha, ply + 1);
    if (m.pop) unpop(m.col, side);
    else undrop(m.col, side);
    return v;
  };
  const search = (side: number, depth: number, alpha: number, beta: number, ply: number): number => {
    if (++nodes > limit) return 0;
    let list = choices(side);
    if (list.length === 0) return 0;
    for (const m of list) if (!m.pop && wins(m.col, side)) return WIN - ply;
    if (depth <= 0) return score * side;
    if (!popping) {
      // Only a block helps against a line that is one disc from done
      const blocks = list.filter((m) => wins(m.col, -side));
      if (blocks.length > 0) list = blocks;
    }
    const slot = ((hashA ^ (side === 1 ? 0 : 0x5bd1e995)) >>> 0) % TABLE;
    if (seenKind[slot] && seenKey[slot] === hashB && seenDepth[slot]! >= depth && Math.abs(seenValue[slot]!) < WIN / 2) {
      const v = seenValue[slot]!;
      const kind = seenKind[slot]!;
      if (kind === 1 || (kind === 2 && v >= beta) || (kind === 3 && v <= alpha)) return v;
    }
    let best = -Infinity;
    let a = alpha;
    for (const m of list) {
      const v = value(m, side, depth, a, beta, ply);
      if (nodes > limit) return 0;
      if (v > best) best = v;
      if (v > a) a = v;
      if (a >= beta) break;
    }
    seenKey[slot] = hashB;
    seenDepth[slot] = depth;
    seenValue[slot] = best;
    seenKind[slot] = best <= alpha ? 3 : best >= beta ? 2 : 1;
    return best;
  };

  let list = choices(1).map((m) => ({ m, v: 0 }));
  if (list.length === 0) return null;
  if (rng.int(0, 100) < slip) return list[rng.int(0, list.length)]!.m;
  for (let depth = 1; depth <= maxDepth; depth++) {
    const scored: typeof list = [];
    let a = -Infinity;
    for (const { m } of list) {
      const v = value(m, 1, depth, noise ? -Infinity : a - 1, Infinity, 1);
      if (nodes > limit && depth > 1) break;
      scored.push({ m, v });
      a = Math.max(a, v);
    }
    if (scored.length < list.length) break;
    list = scored.sort((x, y) => y.v - x.v);
    if (Math.abs(list[0]!.v) > WIN / 2) break;
  }
  return list
    .map(({ m, v }) => ({ m, v: Math.abs(v) > WIN / 2 || !noise ? v : v + rng.int(0, noise * 2 + 1) - noise }))
    .reduce((x, y) => (y.v > x.v ? y : x)).m;
}
