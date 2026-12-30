import { z } from 'zod';
import type { RandomSource } from '@vinodam/fairness';
import type { GameModule } from '@vinodam/game-engine';

export const reversiConfigSchema = z.object({ size: z.union([z.literal(6), z.literal(8), z.literal(10)]).default(8) });
export type ReversiConfig = z.infer<typeof reversiConfigSchema>;

/** 0 is dark, who opens. 1 is light. */
export type ReversiCell = 0 | 1 | null;
export type ReversiAction = { type: 'place'; at: number } | { type: 'resign' };

export interface ReversiState {
  playerOrder: [string, string];
  size: number;
  cells: ReversiCell[];
  currentTurnPlayerId: string;
  last: { by: string; at: number; flipped: number[] } | null;
  /** Set when the player whose turn it would have been had nowhere to go */
  passed: string | null;
  moves: number;
  winnerPlayerId: string | null;
  isDraw: boolean;
  resigned: boolean;
}

const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]] as const;

/** The discs a move turns over, or none if it is not a move */
export function reversiFlips(cells: ReadonlyArray<ReversiCell>, size: number, at: number, side: 0 | 1): number[] {
  if (cells[at] !== null) return [];
  const out: number[] = [];
  const r0 = Math.floor(at / size);
  const c0 = at % size;
  for (const [dr, dc] of DIRS) {
    const line: number[] = [];
    for (let r = r0 + dr, c = c0 + dc; r >= 0 && r < size && c >= 0 && c < size; r += dr, c += dc) {
      const v = cells[r * size + c];
      if (v === null) break;
      if (v === side) { out.push(...line); break; }
      line.push(r * size + c);
    }
  }
  return out;
}
export const reversiMoves = (cells: ReadonlyArray<ReversiCell>, size: number, side: 0 | 1): number[] =>
  cells.flatMap((v, i) => (v === null && reversiFlips(cells, size, i, side).length > 0 ? [i] : []));
export const countDiscs = (cells: ReadonlyArray<ReversiCell>, side: 0 | 1): number => cells.filter((c) => c === side).length;
export const reversiSide = (s: Pick<ReversiState, 'playerOrder'>, id: string): 0 | 1 => (s.playerOrder[0] === id ? 0 : 1);

const over = (s: ReversiState) => s.winnerPlayerId !== null || s.isDraw;

export const reversiModule: GameModule<ReversiConfig, ReversiState, ReversiAction> = {
  id: 'reversi',
  name: 'Reversi',
  description: 'Trap a line of rival discs between two of yours and turn them all over.',
  version: '1.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 2,
  maxPlayers: 2,
  offlineCapable: true,
  instructions: [
    'Place a disc so that a line of rival discs lies between it and another of yours.',
    'Every disc trapped that way turns to your colour.',
    'If you have no such move, your turn passes. Most discs at the end wins.',
  ],
  defaultConfig: { size: 8 },
  configSchema: reversiConfigSchema,
  createInitialState(config, ctx) {
    const p0 = ctx.playerIds[0] ?? 'player-1';
    const p1 = ctx.playerIds[1] ?? 'Bot';
    const size = config.size ?? 8;
    const cells = Array<ReversiCell>(size * size).fill(null);
    const m = size / 2;
    cells[(m - 1) * size + m - 1] = 1;
    cells[m * size + m] = 1;
    cells[(m - 1) * size + m] = 0;
    cells[m * size + m - 1] = 0;
    return {
      state: { playerOrder: [p0, p1], size, cells, currentTurnPlayerId: p0, last: null, passed: null, moves: 0, winnerPlayerId: null, isDraw: false, resigned: false },
      currentTurnPlayerId: p0,
    };
  },
  validateAction(state, playerId, action) {
    if (over(state)) return { valid: false, reason: 'The game is over.' };
    if (!state.playerOrder.includes(playerId)) return { valid: false, reason: 'You are watching this one.' };
    if (action.type === 'resign') return { valid: true };
    if (state.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Wait for your turn.' };
    return reversiFlips(state.cells, state.size, action.at, reversiSide(state, playerId)).length > 0 ? { valid: true } : { valid: false, reason: 'A move must turn over at least one disc.' };
  },
  applyAction(state, playerId, action) {
    const side = reversiSide(state, playerId);
    const foe = (1 - side) as 0 | 1;
    const rival = state.playerOrder[foe]!;
    if (action.type === 'resign') {
      return { state: { ...state, winnerPlayerId: rival, resigned: true }, winnerPlayerIds: [rival], isDraw: false, completed: true, currentTurnPlayerId: null };
    }
    const flipped = reversiFlips(state.cells, state.size, action.at, side);
    const cells = state.cells.slice();
    for (const i of [action.at, ...flipped]) cells[i] = side;
    const next: ReversiState = { ...state, cells, moves: state.moves + 1, last: { by: playerId, at: action.at, flipped }, passed: null };
    const theirs = reversiMoves(cells, state.size, foe).length > 0;
    if (theirs || reversiMoves(cells, state.size, side).length > 0) {
      const turn = theirs ? rival : playerId;
      return { state: { ...next, currentTurnPlayerId: turn, passed: theirs ? null : rival }, winnerPlayerIds: [], isDraw: false, completed: false, currentTurnPlayerId: turn };
    }
    const lead = countDiscs(cells, side) - countDiscs(cells, foe);
    const winner = lead > 0 ? playerId : lead < 0 ? rival : null;
    return { state: { ...next, winnerPlayerId: winner, isDraw: winner === null }, winnerPlayerIds: winner ? [winner] : [], isDraw: winner === null, completed: true, currentTurnPlayerId: null };
  },
  getBotAction(state, botId, difficulty, _config, rng) {
    if (over(state) || state.currentTurnPlayerId !== botId) return null;
    const at = searchReversi(state, reversiSide(state, botId), difficulty, rng);
    return at === null ? null : { type: 'place', at };
  },
};

const LEVELS = {
  easy: { depth: 1, nodes: 500, ends: 0, slip: 40 },
  medium: { depth: 2, nodes: 6_000, ends: 4, slip: 6 },
  hard: { depth: 4, nodes: 40_000, ends: 8, slip: 0 },
  difficult: { depth: 7, nodes: 60_000, ends: 10, slip: 0 },
} as const;

/** A corner can never be turned back, and the squares beside an empty corner give it away */
function squareValues(size: number): number[] {
  const near = (v: number) => Math.min(v, size - 1 - v);
  return Array.from({ length: size * size }, (_, i) => {
    const [a, b] = [near(Math.floor(i / size)), near(i % size)].sort((x, y) => x - y) as [number, number];
    if (a === 0) return b === 0 ? 120 : b === 1 ? -22 : b === 2 ? 18 : 6;
    if (a === 1) return b === 1 ? -48 : -5;
    return a === 2 && b === 2 ? 5 : 1;
  });
}

function searchReversi(state: ReversiState, side: 0 | 1, level: keyof typeof LEVELS, rng: RandomSource): number | null {
  const { size } = state;
  const L = LEVELS[level];
  const cells = state.cells.slice();
  const value = squareValues(size);
  const corners = [0, size - 1, size * (size - 1), size * size - 1];
  const first = reversiMoves(cells, size, side);
  if (first.length === 0) return null;
  if (rng.int(0, 100) < L.slip) return first[rng.int(0, first.length)]!;
  const empties = cells.filter((c) => c === null).length;
  const toTheEnd = empties <= L.ends;
  let nodes = 0;
  const limit = toTheEnd ? L.nodes * 2 : L.nodes;
  const score = (who: 0 | 1): number => {
    let s = 0;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      if (c === null) continue;
      let v = value[i]!;
      if (v < -10) {
        // Once the corner is taken, the square beside it is no longer a mistake
        const r = Math.floor(i / size) < size / 2 ? 0 : size - 1;
        const k = i % size < size / 2 ? 0 : size - 1;
        if (cells[r * size + k] !== null) v = 8;
      }
      s += c === who ? v : -v;
    }
    const mine = reversiMoves(cells, size, who).length;
    const his = reversiMoves(cells, size, (1 - who) as 0 | 1).length;
    return s + (mine - his) * 9;
  };
  const final = (who: 0 | 1) => (countDiscs(cells, who) - countDiscs(cells, (1 - who) as 0 | 1)) * 1000;
  const walk = (who: 0 | 1, depth: number, alpha: number, beta: number, passed: boolean): number => {
    if (++nodes > limit) return 0;
    const moves = reversiMoves(cells, size, who);
    if (moves.length === 0) return passed ? final(who) : -walk((1 - who) as 0 | 1, depth, -beta, -alpha, true);
    if (depth <= 0) return score(who);
    moves.sort((a, b) => value[b]! - value[a]!);
    let best = -Infinity;
    for (const at of moves) {
      const flips = reversiFlips(cells, size, at, who);
      cells[at] = who;
      for (const f of flips) cells[f] = who;
      const s = -walk((1 - who) as 0 | 1, depth - 1, -beta, -alpha, false);
      cells[at] = null;
      for (const f of flips) cells[f] = (1 - who) as 0 | 1;
      if (nodes > limit) return best === -Infinity ? 0 : best;
      best = Math.max(best, s);
      alpha = Math.max(alpha, s);
      if (alpha >= beta) break;
    }
    return best;
  };
  let order = first.map((at) => ({ at, s: value[at]! + (corners.includes(at) ? 500 : 0) + rng.int(0, 4) })).sort((a, b) => b.s - a.s);
  for (let depth = 1; depth <= (toTheEnd ? empties + 1 : L.depth); depth++) {
    const round: typeof order = [];
    let alpha = -Infinity;
    for (const { at } of order) {
      const flips = reversiFlips(cells, size, at, side);
      cells[at] = side;
      for (const f of flips) cells[f] = side;
      const s = -walk((1 - side) as 0 | 1, depth - 1, -Infinity, -alpha, false);
      cells[at] = null;
      for (const f of flips) cells[f] = (1 - side) as 0 | 1;
      if (nodes > limit) break;
      round.push({ at, s });
      alpha = Math.max(alpha, s);
    }
    if (round.length < order.length) break;
    order = round.sort((a, b) => b.s - a.s);
  }
  return order[0]!.at;
}
