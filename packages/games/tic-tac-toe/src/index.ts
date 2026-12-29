import { z } from 'zod';
import { newRoundMatch, nextRound, settleRound, type GameModule, type RoundMatch } from '@vinodam/game-engine';
import { searchTicTacToe } from './bot.js';

export type TicTacToeVariant = 'classic' | 'vanishing' | 'ultimate';

export const ticTacToeConfigSchema = z.object({
  /**
   * classic: fill the board. vanishing: you keep only as many marks as the board is wide, and the oldest fades.
   * ultimate: nine small boards make one big one, and your square decides where your rival plays.
   */
  variant: z.enum(['classic', 'vanishing', 'ultimate']).default('classic'),
  boardSize: z.union([z.literal(3), z.literal(4), z.literal(5)]).default(3),
  /** 0 picks the usual length: three on 3x3, four on the bigger boards */
  winLength: z.number().int().min(0).max(5).default(0),
  rounds: z.number().int().min(1).max(7).default(1),
});
export type TicTacToeConfig = z.infer<typeof ticTacToeConfigSchema>;

export interface TicTacToeState extends RoundMatch {
  variant: TicTacToeVariant;
  /** In Ultimate: 81 cells, one small board after another */
  board: Array<string | null>;
  boardSize: number;
  winLength: number;
  playerOrder: [string, string];
  symbols: Record<string, 'X' | 'O'>;
  currentTurnPlayerId: string;
  /** Cells of the winning line, or the three small boards in Ultimate */
  winningLine: number[] | null;
  winnerPlayerId: string | null;
  isDraw: boolean;
  moves: number;
  lastCell: number | null;
  /** Vanishing: filled cells, oldest first */
  order: number[];
  /** Ultimate: who won each small board, and the one that must be played in (null for any) */
  localWinners: Array<string | null> | null;
  nextBoard: number | null;
}

export type TicTacToeAction = { cellIndex: number } | { next: true };

/** Which small board a cell of Ultimate belongs to, and its place inside that board */
export const localBoard = (cell: number) => Math.floor(cell / 9);
export const ultimateLocal = (cell: number) => cell % 9;

const cache = new Map<string, number[][]>();
export function linesFor(size: number, len: number): number[][] {
  const key = `${size}/${len}`;
  const known = cache.get(key);
  if (known) return known;
  const lines: number[][] = [];
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]] as const) {
    const er = r + dr * (len - 1);
    const ec = c + dc * (len - 1);
    if (er < size && ec >= 0 && ec < size) lines.push(Array.from({ length: len }, (_, k) => (r + dr * k) * size + c + dc * k));
  }
  cache.set(key, lines);
  return lines;
}
export const LINES3 = linesFor(3, 3);

export function findWinningLine(board: ReadonlyArray<string | null>, size: number, winLength: number): number[] | null {
  return linesFor(size, winLength).find((l) => board[l[0]!] && board[l[0]!] !== 'draw' && l.every((c) => board[c] === board[l[0]!])) ?? null;
}

/** The mark that fades when this player moves next */
export function fadingCell(state: TicTacToeState): number | null {
  if (state.variant !== 'vanishing' || state.order.length < state.boardSize * 2) return null;
  return state.order[0]!;
}

const emptyBoard = (variant: TicTacToeVariant, size: number) => ({
  board: Array<string | null>(variant === 'ultimate' ? 81 : size * size).fill(null),
  winningLine: null, moves: 0, lastCell: null, order: [],
  localWinners: variant === 'ultimate' ? Array<string | null>(9).fill(null) : null, nextBoard: null,
});

export const ticTacToeModule: GameModule<TicTacToeConfig, TicTacToeState, TicTacToeAction> = {
  id: 'tic-tac-toe',
  name: 'Tic-Tac-Toe',
  description: 'The classic, bigger boards, vanishing marks and Ultimate, over one round or a match.',
  version: '2.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 2,
  maxPlayers: 2,
  offlineCapable: true,
  instructions: [
    'Take turns placing X and O on empty squares.',
    'Get your marks in a row across, down or diagonally to win the round.',
    'If the board fills with no line, the round is a draw.',
  ],
  defaultConfig: { variant: 'classic', boardSize: 3, winLength: 0, rounds: 1 },
  configSchema: ticTacToeConfigSchema,
  createInitialState(config, ctx) {
    const p0 = ctx.playerIds[0] ?? 'player-1';
    const p1 = ctx.playerIds[1] ?? 'Bot';
    const variant = config.variant ?? 'classic';
    const boardSize = variant === 'classic' ? config.boardSize : 3;
    return {
      state: {
        ...newRoundMatch(config.rounds, [p0, p1]), ...emptyBoard(variant, boardSize),
        variant, boardSize, winLength: boardSize === 3 ? 3 : Math.min(config.winLength || 4, boardSize),
        playerOrder: [p0, p1], symbols: { [p0]: 'X', [p1]: 'O' }, currentTurnPlayerId: p0, winnerPlayerId: null, isDraw: false,
      },
      currentTurnPlayerId: p0,
    };
  },
  validateAction(state, playerId, action) {
    if (state.winnerPlayerId || state.isDraw) return { valid: false, reason: 'The game is over.' };
    if (state.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Wait for your turn.' };
    if ('next' in action) return state.roundResult ? { valid: true } : { valid: false, reason: 'This round is still going.' };
    if (state.roundResult) return { valid: false, reason: 'The next round is about to start.' };
    const cell = action.cellIndex;
    if (!Number.isInteger(cell) || cell < 0 || cell >= state.board.length) return { valid: false, reason: 'Invalid cell.' };
    if (state.board[cell] !== null) return { valid: false, reason: 'That square is taken.' };
    if (state.localWinners) {
      if (state.localWinners[localBoard(cell)]) return { valid: false, reason: 'That small board is finished.' };
      if (state.nextBoard !== null && localBoard(cell) !== state.nextBoard) return { valid: false, reason: 'Play in the lit board.' };
    }
    return { valid: true };
  },
  applyAction(state, playerId, action) {
    const rival = state.playerOrder.find((id) => id !== playerId)!;
    const going = { winnerPlayerIds: [], isDraw: false, completed: false };
    if ('next' in action) {
      const state2 = { ...state, ...nextRound(state, playerId), ...emptyBoard(state.variant, state.boardSize), currentTurnPlayerId: playerId };
      return { ...going, state: state2, currentTurnPlayerId: playerId };
    }

    const cell = action.cellIndex;
    const board = state.board.slice();
    board[cell] = playerId;
    let { localWinners, nextBoard } = state;
    let order = state.order;
    let winningLine: number[] | null;
    let full: boolean;
    if (state.localWinners) {
      const b = localBoard(cell);
      const small = board.slice(b * 9, b * 9 + 9);
      localWinners = state.localWinners.slice();
      if (findWinningLine(small, 3, 3)) localWinners[b] = playerId;
      else if (small.every(Boolean)) localWinners[b] = 'draw';
      nextBoard = localWinners[ultimateLocal(cell)] ? null : ultimateLocal(cell);
      winningLine = findWinningLine(localWinners, 3, 3);
      full = localWinners.every(Boolean);
    } else {
      if (state.variant === 'vanishing') {
        order = [...state.order, cell];
        // Your oldest mark goes before the line is checked, so it can never be part of one
        if (order.length > state.boardSize * 2) board[order[0]!] = null;
        order = order.slice(-state.boardSize * 2);
      }
      winningLine = findWinningLine(board, state.boardSize, state.winLength);
      full = state.variant === 'classic' && board.every(Boolean);
    }
    // Two careful players can circle for ever once marks vanish
    const moves = state.moves + 1;
    const roundOver = winningLine !== null || full || (state.variant === 'vanishing' && moves >= 60);
    const base = { ...state, board, localWinners, nextBoard: roundOver ? null : nextBoard, order, winningLine, moves, lastCell: cell };
    if (!roundOver) return { ...going, state: { ...base, currentTurnPlayerId: rival }, currentTurnPlayerId: rival };

    const { match, over, championId, nextStarter } = settleRound(state, state.playerOrder, winningLine ? playerId : null);
    if (!over) return { ...going, state: { ...base, ...match, currentTurnPlayerId: nextStarter }, currentTurnPlayerId: nextStarter };
    return {
      state: { ...base, ...match, winnerPlayerId: championId, isDraw: championId === null },
      winnerPlayerIds: championId ? [championId] : [], isDraw: championId === null, completed: true, currentTurnPlayerId: null,
    };
  },
  getBotAction(state, botId, difficulty, _config, rng) {
    if (state.winnerPlayerId || state.isDraw || state.currentTurnPlayerId !== botId) return null;
    if (state.roundResult) return { next: true };
    const cell = searchTicTacToe(state, botId, difficulty, rng);
    return cell === null ? null : { cellIndex: cell };
  },
};
