import { z } from 'zod';
import type { RandomSource } from '@vinodam/fairness';
import type { GameModule } from '@vinodam/game-engine';
import { cellKey, cellOf, goalOf, outerLength, safeCells, type BoardSize, type SeatId } from './board.js';

export * from './board.js';

export const ashtaChammaConfigSchema = z.object({
  /** 5×5 with four shells, or 7×7 with six */
  size: z.union([z.literal(5), z.literal(7)]).default(5),
  pawns: z.number().int().min(2).max(6).default(4),
  /** Pawns stand ready on their home square, or wait for a chamma or an ashta */
  start: z.enum(['ready', 'called']).default('ready'),
  /** Who may walk into the inner squares: only players who have hit somebody, or everybody */
  inner: z.enum(['after-hit', 'open']).default('after-hit'),
  /** Two pawns of one colour on a square cannot be hit by a single one */
  pairs: z.boolean().default(false),
});
export type AshtaChammaConfig = z.infer<typeof ashtaChammaConfigSchema>;

/** Waiting beside the board */
export const WAITING = -1;

export type AshtaEvent =
  | { kind: 'throw'; playerId: string; value: number; /** Which shells show their mouth */ mouths: boolean[]; outcome: 'move' | 'no-move' | 'three-graces' }
  | { kind: 'move'; playerId: string; value: number; pawns: number[]; from: number; /** Squares stepped on, one by one */ path: number[]; captured: Array<{ playerId: string; pawn: number; from: number; to: number }>; home: boolean; again: boolean; /** Went past the way in, because nobody has been hit yet */ round: boolean };

export interface AshtaChammaState {
  size: BoardSize;
  start: AshtaChammaConfig['start'];
  inner: AshtaChammaConfig['inner'];
  pairs: boolean;
  playerOrder: string[];
  seats: Record<string, SeatId>;
  /** For each pawn how far it has come: -1 waits outside, 0 is home, the last number is the middle */
  pawns: Record<string, number[]>;
  hits: Record<string, number>;
  phase: 'throw' | 'move';
  value: number | null;
  mouths: boolean[];
  /** Pawns that can use this throw */
  movable: number[];
  /** Chammas and ashtas in a row in this turn */
  graces: number;
  currentTurnPlayerId: string;
  event: AshtaEvent | null;
  winnerPlayerId: string | null;
  movesCount: number;
}

export type AshtaChammaAction = { type: 'throw' } | { type: 'move'; pawn: number };

export const shellsOf = (size: BoardSize): number => (size === 5 ? 4 : 6);
/** All mouths up, or all down: throw again */
export const isGrace = (size: BoardSize, value: number): boolean => value === shellsOf(size) || value === shellsOf(size) * 2;
export const valueOf = (mouths: ReadonlyArray<boolean>): number => mouths.filter(Boolean).length || mouths.length * 2;
/** What a throw is called */
export const throwName = (size: BoardSize, value: number): string => (value === shellsOf(size) ? (size === 5 ? 'Chamma' : 'All six') : value === shellsOf(size) * 2 ? (size === 5 ? 'Ashta' : 'Twelve') : String(value));

type Rules = Pick<AshtaChammaState, 'size' | 'inner' | 'hits' | 'pawns' | 'pairs' | 'seats' | 'playerOrder' | 'start'>;
export const cellAt = (s: Pick<AshtaChammaState, 'size' | 'seats'>, playerId: string, at: number): number => cellKey(s.size, cellOf(s.size, s.seats[playerId]!, at));

/** The squares a pawn walks over, one by one. Null when it cannot use the throw. */
export function walk(s: Rules, playerId: string, pawn: number, value: number): number[] | null {
  const from = s.pawns[playerId]![pawn]!;
  const goal = goalOf(s.size);
  if (from === goal) return null;
  if (from === WAITING) return isGrace(s.size, value) ? [0] : null;
  const outer = outerLength(s.size);
  const shut = s.inner === 'after-hit' && !s.hits[playerId] && from < outer;
  const path: number[] = [];
  for (let i = 1; i <= value; i++) {
    const at = from + i;
    if (shut) path.push(at % outer);
    else if (at > goal) return null;
    else path.push(at);
  }
  const land = path[path.length - 1]!;
  const cell = cellAt(s, playerId, land);
  if (s.pairs && !safeCells(s.size).has(cell) && s.playerOrder.some((p) => p !== playerId && s.pawns[p]!.filter((x) => x >= 0 && cellAt(s, p, x) === cell).length > 1)) return null;
  return path;
}

const movable = (s: Rules, playerId: string, value: number): number[] => s.pawns[playerId]!.flatMap((_, i) => (walk(s, playerId, i, value) ? [i] : []));
const next = (s: AshtaChammaState, playerId: string): string => s.playerOrder[(s.playerOrder.indexOf(playerId) + 1) % s.playerOrder.length]!;

/** Everything a move does, without looking at whose turn it is. The computer thinks with it as well. */
export function moveResult(s: Rules, playerId: string, pawn: number, value: number): { pawns: AshtaChammaState['pawns']; path: number[]; moved: number[]; captured: Array<{ playerId: string; pawn: number; from: number; to: number }> } | null {
  const path = walk(s, playerId, pawn, value);
  if (!path) return null;
  const mine = s.pawns[playerId]!;
  // An ashta calls in two waiting pawns at once
  const moved = mine[pawn] === WAITING && value === shellsOf(s.size) * 2 ? [pawn, ...mine.flatMap((x, i) => (i !== pawn && x === WAITING ? [i] : [])).slice(0, 1)] : [pawn];
  const land = path[path.length - 1]!;
  const cell = cellAt(s, playerId, land);
  const pawns = { ...s.pawns, [playerId]: mine.map((x, i) => (moved.includes(i) ? land : x)) };
  const captured: Array<{ playerId: string; pawn: number; from: number; to: number }> = [];
  if (!safeCells(s.size).has(cell)) {
    for (const p of s.playerOrder) {
      if (p === playerId) continue;
      s.pawns[p]!.forEach((x, i) => { if (x >= 0 && cellAt(s, p, x) === cell) captured.push({ playerId: p, pawn: i, from: x, to: s.start === 'called' ? WAITING : 0 }); });
    }
    for (const c of captured) pawns[c.playerId] = pawns[c.playerId]!.map((x, i) => (i === c.pawn ? c.to : x));
  }
  return { pawns, path, moved, captured };
}

export const ashtaChammaModule: GameModule<AshtaChammaConfig, AshtaChammaState, AshtaChammaAction> = {
  id: 'ashta-chamma',
  name: 'Ashta Chamma',
  description: 'The cowrie game of Andhra and Telangana: round the outside, back round the inside, and home to the middle.',
  version: '1.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 1,
  maxPlayers: 4,
  offlineCapable: true,
  instructions: [
    'Throw the four cowries. The shells that show their mouth are the squares you walk. All four mouths is chamma, 4. No mouth is ashta, 8. Both let you throw again.',
    'Walk round the outer squares against the clock, then round the inner squares the other way, and into the middle.',
    'Land on a rival and it starts again, and you throw once more. Crossed squares are safe.',
    'You may only turn into the inner squares once you have hit somebody. Until then you go round again.',
    'The middle has to be reached with an exact throw. The first to bring every pawn home wins.',
  ],
  defaultConfig: { size: 5, pawns: 4, start: 'ready', inner: 'after-hit', pairs: false },
  configSchema: ashtaChammaConfigSchema,

  createInitialState(config, ctx) {
    const players = ctx.playerIds.slice(0, 4);
    if (players.length === 1) players.push('Bot');
    const plan: SeatId[] = players.length === 2 ? [0, 2] : [0, 1, 2, 3];
    const each = <T,>(f: (i: number) => T) => Object.fromEntries(players.map((p, i) => [p, f(i)]));
    const start = config.start ?? 'ready';
    return {
      state: {
        size: config.size ?? 5, start, inner: config.inner ?? 'after-hit', pairs: config.pairs ?? false,
        playerOrder: players,
        seats: each((i) => plan[i]!),
        // Even when pawns have to be called in, the first one stands ready, so nobody only watches
        pawns: each(() => Array.from({ length: config.pawns ?? 4 }, (_, k) => (start === 'ready' || k === 0 ? 0 : WAITING))),
        hits: each(() => 0),
        phase: 'throw', value: null, mouths: [], movable: [], graces: 0,
        currentTurnPlayerId: players[0]!, event: null, winnerPlayerId: null, movesCount: 0,
      },
      currentTurnPlayerId: players[0]!,
    };
  },

  validateAction(state, playerId, action) {
    if (state.winnerPlayerId) return { valid: false, reason: 'The game is over.' };
    if (state.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Wait for your turn.' };
    if (action.type === 'throw') return state.phase === 'throw' ? { valid: true } : { valid: false, reason: 'Move a pawn first.' };
    if (action.type !== 'move') return { valid: false, reason: 'Unknown move.' };
    if (state.phase !== 'move') return { valid: false, reason: 'Throw the shells first.' };
    return state.movable.includes(action.pawn) ? { valid: true } : { valid: false, reason: 'That pawn cannot use this throw.' };
  },

  applyAction(state, playerId, action, _config, rng) {
    const go = (s: AshtaChammaState) => ({ state: s, winnerPlayerIds: s.winnerPlayerId ? [s.winnerPlayerId] : [], isDraw: false, completed: Boolean(s.winnerPlayerId), currentTurnPlayerId: s.winnerPlayerId ? null : s.currentTurnPlayerId });
    const count = state.movesCount + 1;
    if (action.type === 'throw') {
      const mouths = Array.from({ length: shellsOf(state.size) }, () => rng!.int(0, 2) === 1);
      const value = valueOf(mouths);
      const graces = isGrace(state.size, value) ? state.graces + 1 : 0;
      const base = { ...state, mouths, value, movesCount: count };
      if (graces >= 3) return go({ ...base, phase: 'throw', movable: [], graces: 0, currentTurnPlayerId: next(state, playerId), event: { kind: 'throw', playerId, value, mouths, outcome: 'three-graces' } });
      const can = movable(state, playerId, value);
      const event: AshtaEvent = { kind: 'throw', playerId, value, mouths, outcome: can.length ? 'move' : 'no-move' };
      if (can.length) return go({ ...base, phase: 'move', movable: can, graces, event });
      // Nothing to do with it, but a grace still throws again
      return go({ ...base, phase: 'throw', movable: [], graces, currentTurnPlayerId: graces ? playerId : next(state, playerId), event });
    }
    const value = state.value!;
    const from = state.pawns[playerId]![action.pawn]!;
    const { pawns, path, moved, captured } = moveResult(state, playerId, action.pawn, value)!;
    const goal = goalOf(state.size);
    const land = path[path.length - 1]!;
    const won = pawns[playerId]!.every((x) => x === goal);
    const again = !won && (isGrace(state.size, value) || captured.length > 0);
    return go({
      ...state, pawns, hits: captured.length ? { ...state.hits, [playerId]: state.hits[playerId]! + captured.length } : state.hits,
      phase: 'throw', movable: [], graces: again ? state.graces : 0, movesCount: count,
      currentTurnPlayerId: again || won ? playerId : next(state, playerId),
      winnerPlayerId: won ? playerId : null,
      event: { kind: 'move', playerId, value, pawns: moved, from, path, captured, home: land === goal, again, round: from >= 0 && land < from },
    });
  },

  getBotAction(state, botId, difficulty, _config, rng) {
    if (state.winnerPlayerId || state.currentTurnPlayerId !== botId) return null;
    if (state.phase === 'throw') return { type: 'throw' };
    if (state.movable.length === 1) return { type: 'move', pawn: state.movable[0]! };
    // Beginners often just move something
    if (rng.int(0, 100) < { easy: 65, medium: 22, hard: 4, difficult: 0 }[difficulty]) return { type: 'move', pawn: state.movable[rng.int(0, state.movable.length)]! };
    const rated = state.movable.map((pawn) => ({ pawn, worth: worthOf(state, botId, pawn, difficulty === 'medium') }));
    rated.sort((a, b) => b.worth - a.worth);
    return { type: 'move', pawn: rated[0]!.pawn };
  },
};

/** How likely each throw is, out of 2 to the number of shells */
function chances(size: BoardSize): Map<number, number> {
  const n = shellsOf(size);
  const out = new Map<number, number>();
  for (let m = 0; m < 2 ** n; m++) { const up = [...Array(n).keys()].filter((i) => (m >> i) & 1).length; const v = up || n * 2; out.set(v, (out.get(v) ?? 0) + 1 / 2 ** n); }
  return out;
}
/** The chance that somebody hits this square before the player can move again */
function danger(s: Rules, playerId: string, at: number, odds: Map<number, number>): number {
  if (at < 0 || at === goalOf(s.size)) return 0;
  const cell = cellAt(s, playerId, at);
  if (safeCells(s.size).has(cell)) return 0;
  if (s.pairs && s.pawns[playerId]!.filter((x) => x === at).length > 1) return 0;
  let safe = 1;
  for (const p of s.playerOrder) {
    if (p === playerId) continue;
    let hit = 0;
    for (const [v, c] of odds) if (s.pawns[p]!.some((_, i) => { const w = walk(s, p, i, v); return w !== null && cellAt(s, p, w[w.length - 1]!) === cell; })) hit += c;
    safe *= 1 - hit;
  }
  return 1 - safe;
}
function worthOf(s: AshtaChammaState, me: string, pawn: number, simple: boolean): number {
  const r = moveResult(s, me, pawn, s.value!)!;
  const goal = goalOf(s.size);
  const from = s.pawns[me]![pawn]!;
  const land = r.path[r.path.length - 1]!;
  const after: Rules = { ...s, pawns: r.pawns, hits: r.captured.length ? { ...s.hits, [me]: s.hits[me]! + r.captured.length } : s.hits };
  const first = !s.hits[me] && s.inner === 'after-hit';
  let worth = land - Math.max(0, from);
  for (const c of r.captured) worth += 9 + c.from * 0.9 + (first ? 14 : 0);
  if (land === goal) worth += 11;
  if (from === WAITING) worth += 9 * r.moved.length;
  if (safeCells(s.size).has(cellAt(s, me, land)) && land !== goal) worth += 3;
  if (simple) return worth;
  const odds = chances(s.size);
  const risk = (rules: Rules) => rules.pawns[me]!.reduce((sum, at) => sum + danger(rules, me, at, odds) * (at + 5), 0);
  worth -= (risk(after) - risk(s)) * 1.5;
  // Standing a short way behind a rival is worth something, most of all while the way in is still shut
  let chase = 0;
  for (const [v, c] of odds) {
    const w = r.pawns[me]!.map((_, i) => walk(after, me, i, v));
    if (w.some((path) => path && !safeCells(s.size).has(cellAt(s, me, path[path.length - 1]!)) && s.playerOrder.some((p) => p !== me && r.pawns[p]!.some((x) => x >= 0 && cellAt(s, p, x) === cellAt(s, me, path[path.length - 1]!))))) chase += c;
  }
  return worth + chase * (first && !r.captured.length ? 14 : 6);
}
