import { z } from 'zod';
import type { GameModule } from '@vinodam/game-engine';
import { checkersBalance, chooseCheckersStep } from './bot.js';
import { legalSteps, playStep, type CheckersRules, type Position } from './rules.js';

export type CheckersColor = 'r' | 'b';
export interface CheckersPiece {
  color: CheckersColor;
  king: boolean;
}
export interface CheckersMove {
  from: number;
  to: number;
  capturedSq: number | null;
}

export const checkersConfigSchema = z.object({
  /** American checkers (English draughts), or Russian draughts with flying kings and men that take backwards */
  variant: z.enum(['american', 'russian']).default('american'),
  mandatoryCapture: z.boolean().default(true),
});
export type CheckersConfig = z.infer<typeof checkersConfigSchema>;

export interface CheckersState {
  variant: CheckersConfig['variant'];
  mandatoryCapture: boolean;
  playerOrder: string[];
  colors: Record<string, CheckersColor>;
  board: Array<CheckersPiece | null>; // 64 squares (dark squares: (r+c)%2 === 1)
  turn: CheckersColor;
  currentTurnPlayerId: string;
  /** The piece that has to go on capturing */
  forcedPieceSq: number | null;
  /** Pieces it has jumped so far; they come off together when it lands for good */
  jumped: number[];
  winnerPlayerId: string | null;
  isDraw: boolean;
  statusText: string;
  lastMove: { from: number; to: number } | null;
  crowned: boolean;
  /** Counts single steps, so every jump of a chain is animated */
  movesCount: number;
  /** Full turns played */
  turns: number;
  /** Turns since a man moved or anything was taken */
  quietTurns: number;
  positions: string[];
  drawOfferBy: string | null;
  lastOffer: Record<string, number>;
}

export type CheckersAction =
  | { type: 'move'; from: number; to: number }
  | { type: 'resign' }
  | { type: 'offer-draw' }
  | { type: 'answer-draw'; accept: boolean };

const colorName = (c: CheckersColor) => (c === 'r' ? 'Red' : 'Black');
const other = (c: CheckersColor): CheckersColor => (c === 'r' ? 'b' : 'r');
const rulesOf = (s: Pick<CheckersState, 'variant' | 'mandatoryCapture'>): CheckersRules => ({ flying: s.variant === 'russian', mandatory: s.mandatoryCapture });
const toPosition = (s: CheckersState): Position => ({
  b: Int8Array.from(s.board, (p) => (p ? (p.color === 'r' ? 1 : -1) * (p.king ? 2 : 1) : 0)),
  side: s.turn === 'r' ? 1 : -1, forced: s.forcedPieceSq ?? -1, jumped: s.jumped,
});
const toBoard = (b: Int8Array): CheckersState['board'] =>
  Array.from(b, (v) => (v ? { color: v > 0 ? 'r' as const : 'b' as const, king: Math.abs(v) === 2 } : null));
const keyOf = (p: Position) => `${p.b.join('')}${p.side}`;

export const getLegalCheckersMoves = (state: CheckersState): CheckersMove[] =>
  legalSteps(toPosition(state), rulesOf(state)).map((s) => ({ from: s.from, to: s.to, capturedSq: s.over < 0 ? null : s.over }));

/** How the game stands for one side, in hundredths of a man */
export const checkersStanding = (state: CheckersState, color: CheckersColor) =>
  checkersBalance(toPosition(state), color === 'r' ? 1 : -1, state.variant === 'russian');

export const checkersModule: GameModule<CheckersConfig, CheckersState, CheckersAction> = {
  id: 'checkers',
  name: 'Checkers',
  description: 'Draughts with compulsory jumps, long capture chains and kings, by American or Russian rules.',
  version: '2.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 1,
  maxPlayers: 2,
  offlineCapable: true,
  instructions: [
    'Move diagonally forward on the dark squares. Red goes first.',
    'Jump a rival piece to take it. If you can jump, you must, and the same piece keeps jumping while it can.',
    'Reach the far row to be crowned. Kings move both ways.',
    'Take every rival piece, or leave them without a move, to win.',
  ],
  defaultConfig: { variant: 'american', mandatoryCapture: true },
  configSchema: checkersConfigSchema,
  createInitialState(config, ctx) {
    const p1 = ctx.playerIds[0]!;
    const p2 = ctx.playerIds[1] ?? 'Bot';
    const board = Array.from({ length: 64 }, (_, sq): CheckersPiece | null => {
      const r = sq >> 3;
      if ((r + sq) % 2 === 0 || r === 3 || r === 4) return null;
      return { color: r < 3 ? 'b' : 'r', king: false };
    });
    return {
      state: {
        variant: config.variant ?? 'american', mandatoryCapture: config.mandatoryCapture,
        playerOrder: [p1, p2], colors: { [p1]: 'r', [p2]: 'b' }, board, turn: 'r', currentTurnPlayerId: p1,
        forcedPieceSq: null, jumped: [], winnerPlayerId: null, isDraw: false, statusText: 'Red to move',
        lastMove: null, crowned: false, movesCount: 0, turns: 0, quietTurns: 0, positions: [], drawOfferBy: null, lastOffer: {},
      },
      currentTurnPlayerId: p1,
    };
  },
  validateAction(state, playerId, action) {
    if (state.winnerPlayerId || state.isDraw) return { valid: false, reason: 'The game is over.' };
    if (!state.playerOrder.includes(playerId)) return { valid: false, reason: 'You are watching this game.' };
    if (action.type === 'resign') return { valid: true };
    if (action.type === 'offer-draw') {
      if (state.drawOfferBy) return { valid: false, reason: 'A draw offer is already waiting.' };
      return state.lastOffer[playerId] === Math.floor(state.turns / 2) ? { valid: false, reason: 'You can offer a draw again on your next move.' } : { valid: true };
    }
    if (action.type === 'answer-draw') {
      return state.drawOfferBy && state.drawOfferBy !== playerId ? { valid: true } : { valid: false, reason: 'There is no draw offer to answer.' };
    }
    if (state.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Wait for your turn.' };
    if (action.type !== 'move') return { valid: false, reason: 'Invalid action.' };
    const legal = getLegalCheckersMoves(state);
    if (legal.some((m) => m.from === action.from && m.to === action.to)) return { valid: true };
    return { valid: false, reason: legal[0]?.capturedSq != null ? 'You have a jump to make first.' : 'That piece cannot go there.' };
  },
  applyAction(state, playerId, action) {
    const rival = state.playerOrder.find((id) => id !== playerId)!;
    const same = { winnerPlayerIds: [], isDraw: false, completed: false, currentTurnPlayerId: state.currentTurnPlayerId };
    if (action.type === 'resign') {
      return {
        state: { ...state, winnerPlayerId: rival, drawOfferBy: null, statusText: `${colorName(state.colors[playerId]!)} resigned` },
        winnerPlayerIds: [rival], isDraw: false, completed: true, currentTurnPlayerId: null,
      };
    }
    if (action.type === 'offer-draw') {
      return { ...same, state: { ...state, drawOfferBy: playerId, lastOffer: { ...state.lastOffer, [playerId]: Math.floor(state.turns / 2) } } };
    }
    if (action.type === 'answer-draw') {
      if (!action.accept) return { ...same, state: { ...state, drawOfferBy: null } };
      return {
        state: { ...state, drawOfferBy: null, isDraw: true, statusText: 'Draw by agreement' },
        winnerPlayerIds: [], isDraw: true, completed: true, currentTurnPlayerId: null,
      };
    }

    const rules = rulesOf(state);
    const pos = toPosition(state);
    const step = legalSteps(pos, rules).find((s) => s.from === action.from && s.to === action.to)!;
    const wasMan = !state.board[step.from]!.king;
    const { next, crowned } = playStep(pos, step, rules);
    const base = {
      ...state, board: toBoard(next.b), lastMove: { from: step.from, to: step.to }, crowned, movesCount: state.movesCount + 1,
      drawOfferBy: state.drawOfferBy === rival ? null : state.drawOfferBy,
    };
    if (next.forced >= 0) {
      return { ...same, currentTurnPlayerId: playerId, state: { ...base, forcedPieceSq: next.forced, jumped: [...next.jumped], statusText: `${colorName(state.turn)} jumps again` } };
    }
    const turn = other(state.turn);
    const irreversible = wasMan || step.over >= 0;
    const quietTurns = irreversible ? 0 : state.quietTurns + 1;
    const key = keyOf(next);
    const positions = [...(irreversible ? [] : state.positions), key];
    const won = legalSteps(next, rules).length === 0;
    // Forty moves each in American checkers; fifteen king moves each in Russian draughts
    const limit = rules.flying ? 30 : 80;
    const drawBecause = won ? null
      : positions.filter((k) => k === key).length >= 3 ? 'Draw: the same position came up three times'
      : quietTurns >= limit ? `Draw: ${limit / 2} moves each with nothing taken`
      : null;
    const wiped = !next.b.some((v) => v * next.side > 0);
    const over = won || drawBecause !== null;
    return {
      state: {
        ...base, turn, currentTurnPlayerId: over ? playerId : rival, forcedPieceSq: null, jumped: [],
        winnerPlayerId: won ? playerId : null, isDraw: drawBecause !== null, turns: state.turns + 1, quietTurns, positions,
        statusText: won ? (wiped ? `${colorName(turn)} has no pieces left` : `${colorName(turn)} has no move left`) : (drawBecause ?? `${colorName(turn)} to move`),
      },
      winnerPlayerIds: won ? [playerId] : [], isDraw: drawBecause !== null, completed: over, currentTurnPlayerId: over ? null : rival,
    };
  },
  getBotAction(state, botId, difficulty, _config, rng) {
    if (state.winnerPlayerId || state.isDraw || state.currentTurnPlayerId !== botId) return null;
    const step = chooseCheckersStep(toPosition(state), rulesOf(state), difficulty, rng, (next) => state.positions.includes(keyOf(next)));
    return step && { type: 'move', from: step.from, to: step.to };
  },
};
