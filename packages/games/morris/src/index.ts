import { z } from 'zod';
import type { GameModule } from '@vinodam/game-engine';
import { MORRIS_BOARDS, type MorrisBoard, type MorrisBoardId } from './boards.js';
import { searchMorris } from './bot.js';

export * from './boards.js';
export { MORRIS_LINES_LOST } from './bot.js';

export const morrisConfigSchema = z.object({
  board: z.enum(['three', 'six', 'nine', 'twelve']).default('nine'),
  /** With three men left a player may move to any free point */
  flying: z.boolean().default(true),
});
export type MorrisConfig = z.infer<typeof morrisConfigSchema>;

/** 0 for the first player's men, 1 for the second's */
export type MorrisCell = 0 | 1 | null;

export type MorrisAction = { type: 'place'; to: number } | { type: 'move'; from: number; to: number } | { type: 'take'; at: number } | { type: 'resign' };

export interface MorrisEvent {
  by: string;
  kind: 'place' | 'move' | 'fly' | 'take';
  from: number | null;
  to: number;
  /** The mills this move closed */
  mills: number[][];
}

export interface MorrisState {
  playerOrder: [string, string];
  board: MorrisBoardId;
  flying: boolean;
  cells: MorrisCell[];
  /** Men still waiting beside the board */
  hand: [number, number];
  /** Men lost to the other side */
  lost: [number, number];
  currentTurnPlayerId: string;
  /** The player to move has closed a mill and must take a man */
  taking: boolean;
  last: MorrisEvent | null;
  moves: number;
  /** Moves since a man was taken or put down */
  quiet: number;
  /** How often each position came up, since the last man was taken */
  seen: Record<string, number>;
  winnerPlayerId: string | null;
  isDraw: boolean;
  /** Why it ended */
  ending: 'men' | 'stuck' | 'line' | 'resign' | 'repeat' | 'quiet' | 'full' | null;
}

export const morrisSide = (s: Pick<MorrisState, 'playerOrder'>, playerId: string): 0 | 1 => (s.playerOrder[0] === playerId ? 0 : 1);
export const menOnBoard = (cells: ReadonlyArray<MorrisCell>, side: 0 | 1): number => cells.reduce<number>((n, c) => (c === side ? n + 1 : n), 0);

export const closedMills = (b: MorrisBoard, cells: ReadonlyArray<MorrisCell>, at: number, side: 0 | 1): number[][] =>
  b.millsAt[at]!.filter((m) => m.every((p) => cells[p] === side)).map((m) => [...m]);

/** Men in a mill are safe, unless every man is in one */
export function takeable(b: MorrisBoard, cells: ReadonlyArray<MorrisCell>, side: 0 | 1): number[] {
  const all = cells.flatMap((c, i) => (c === side ? [i] : []));
  const loose = all.filter((i) => closedMills(b, cells, i, side).length === 0);
  return loose.length > 0 ? loose : all;
}

export const canFly = (s: Pick<MorrisState, 'cells' | 'hand' | 'flying' | 'board'>, side: 0 | 1): boolean =>
  s.flying && s.board !== 'three' && s.hand[side] === 0 && menOnBoard(s.cells, side) === 3;

export type MorrisStep = { from: number | null; to: number };

/** Every way to put down or move a man, leaving out what is taken afterwards */
export function morrisSteps(s: Pick<MorrisState, 'cells' | 'hand' | 'flying' | 'board'>, side: 0 | 1): MorrisStep[] {
  const b = MORRIS_BOARDS[s.board];
  const free = s.cells.flatMap((c, i) => (c === null ? [i] : []));
  if (s.hand[side] > 0) return free.map((to) => ({ from: null, to }));
  const fly = canFly(s, side);
  return s.cells.flatMap((c, from) => (c !== side ? [] : (fly ? free : b.neighbours[from]!.filter((n) => s.cells[n] === null)).map((to) => ({ from, to }))));
}

const over = (s: MorrisState) => s.winnerPlayerId !== null || s.isDraw;

export const morrisModule: GameModule<MorrisConfig, MorrisState, MorrisAction> = {
  id: 'nine-mens-morris',
  name: "Nine Men's Morris",
  description: 'Close a mill of three and take a man. Four boards, from three men a side to twelve.',
  version: '1.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 2,
  maxPlayers: 2,
  offlineCapable: true,
  instructions: [
    'Take turns to put your men on the points.',
    'Three in a line make a mill, and each new mill takes one rival man.',
    'When all are down, slide a man along a line to the next free point.',
    'Leave your rival with two men, or with no move, and you win.',
  ],
  defaultConfig: { board: 'nine', flying: true },
  configSchema: morrisConfigSchema,
  createInitialState(config, ctx) {
    const p0 = ctx.playerIds[0] ?? 'player-1';
    const p1 = ctx.playerIds[1] ?? 'Bot';
    const board = config.board ?? 'nine';
    const { men, points } = MORRIS_BOARDS[board];
    return {
      state: {
        playerOrder: [p0, p1], board, flying: config.flying ?? true, cells: points.map(() => null), hand: [men, men], lost: [0, 0],
        currentTurnPlayerId: p0, taking: false, last: null, moves: 0, quiet: 0, seen: {}, winnerPlayerId: null, isDraw: false, ending: null,
      },
      currentTurnPlayerId: p0,
    };
  },
  validateAction(state, playerId, action) {
    if (over(state)) return { valid: false, reason: 'The game is over.' };
    if (!state.playerOrder.includes(playerId)) return { valid: false, reason: 'You are watching this one.' };
    if (action.type === 'resign') return { valid: true };
    if (state.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Wait for your turn.' };
    const side = morrisSide(state, playerId);
    const b = MORRIS_BOARDS[state.board];
    if (state.taking) {
      if (action.type !== 'take') return { valid: false, reason: 'You closed a mill. Take a rival man.' };
      if (state.cells[action.at] !== 1 - side) return { valid: false, reason: 'Pick one of your rival’s men.' };
      return takeable(b, state.cells, (1 - side) as 0 | 1).includes(action.at) ? { valid: true } : { valid: false, reason: 'A man in a mill is safe while others stand alone.' };
    }
    if (action.type === 'take') return { valid: false, reason: 'Close a mill first.' };
    const from = action.type === 'move' ? action.from : null;
    return morrisSteps(state, side).some((m) => m.from === from && m.to === action.to) ? { valid: true } : { valid: false, reason: 'That man cannot go there.' };
  },
  applyAction(state, playerId, action) {
    const side = morrisSide(state, playerId);
    const rival = state.playerOrder[1 - side]!;
    const foe = (1 - side) as 0 | 1;
    const b = MORRIS_BOARDS[state.board];
    const end = (s: MorrisState, winner: string | null, ending: MorrisState['ending']) => ({
      state: { ...s, winnerPlayerId: winner, isDraw: winner === null, ending, taking: false },
      winnerPlayerIds: winner ? [winner] : [], isDraw: winner === null, completed: true, currentTurnPlayerId: null,
    });
    const go = (s: MorrisState) => ({ state: s, winnerPlayerIds: [], isDraw: false, completed: false, currentTurnPlayerId: s.currentTurnPlayerId });
    if (action.type === 'resign') return end(state, rival, 'resign');

    const cells = state.cells.slice();
    const pass = (s: MorrisState) => {
      const next: MorrisState = { ...s, currentTurnPlayerId: rival, taking: false };
      if (next.hand[foe] === 0 && menOnBoard(next.cells, foe) < 3) return end(next, playerId, 'men');
      if (morrisSteps(next, foe).length === 0) {
        // Twelve men a side can fill the board without a single mill
        return next.cells.every((c) => c !== null) && s.lost[0] + s.lost[1] === 0 ? end(next, null, 'full') : end(next, playerId, 'stuck');
      }
      if (next.hand[0] + next.hand[1] === 0) {
        const key = `${foe}${next.cells.map((c) => c ?? '-').join('')}`;
        next.seen = { ...next.seen, [key]: (next.seen[key] ?? 0) + 1 };
        if (next.seen[key]! >= 3) return end(next, null, 'repeat');
        if (next.quiet >= 100) return end(next, null, 'quiet');
      }
      return go(next);
    };

    if (action.type === 'take') {
      cells[action.at] = null;
      const lost: [number, number] = [...state.lost];
      lost[foe]++;
      return pass({ ...state, cells, lost, quiet: 0, seen: {}, last: { by: playerId, kind: 'take', from: null, to: action.at, mills: [] } });
    }

    const hand: [number, number] = [...state.hand];
    const from = action.type === 'move' ? action.from : null;
    if (from === null) hand[side]--;
    else cells[from] = null;
    cells[action.to] = side;
    const mills = closedMills(b, cells, action.to, side);
    const kind = from === null ? 'place' : b.neighbours[from]!.includes(action.to) ? 'move' : 'fly';
    const next: MorrisState = {
      ...state, cells, hand, moves: state.moves + 1, quiet: from === null ? 0 : state.quiet + 1,
      last: { by: playerId, kind, from, to: action.to, mills },
    };
    // On the smallest board a line of three is the whole game
    if (mills.length > 0 && state.board === 'three') return end(next, playerId, 'line');
    if (mills.length > 0 && cells.includes(foe)) return go({ ...next, taking: true });
    return pass(next);
  },
  getBotAction(state, botId, difficulty, _config, rng) {
    if (over(state) || state.currentTurnPlayerId !== botId) return null;
    return searchMorris(state, morrisSide(state, botId), difficulty, rng);
  },
};

export const morrisEndText = (s: MorrisState, name: (id: string) => string): string => {
  const w = s.winnerPlayerId ? name(s.winnerPlayerId) : '';
  const l = s.winnerPlayerId ? name(s.playerOrder.find((p) => p !== s.winnerPlayerId)!) : '';
  const has = (n: string, you: string, they: string) => (n === 'You' ? `You ${you}` : `${n} ${they}`);
  switch (s.ending) {
    case 'men': return `${has(l, 'have', 'has')} only two men left.`;
    case 'stuck': return `${has(l, 'have', 'has')} no move left.`;
    case 'line': return `${has(w, 'have', 'has')} three in a line.`;
    case 'resign': return `${has(l, 'gave', 'gave')} up.`;
    case 'repeat': return 'The same position came up three times.';
    case 'quiet': return 'Fifty moves each without a mill.';
    case 'full': return 'The board is full and nobody closed a mill.';
    default: return '';
  }
};
