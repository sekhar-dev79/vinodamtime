import { z } from 'zod';
import type { RandomSource } from '@vinodam/fairness';
import type { GameModule } from '@vinodam/game-engine';

export const ticTacToeConfigSchema = z.object({
  boardSize: z.union([z.literal(3), z.literal(4), z.literal(5)]).default(3),
  winLength: z.number().int().min(3).max(5).default(3),
  rounds: z.number().int().min(1).max(7).default(1),
  turnTimerSeconds: z.number().int().min(0).max(120).default(0),
});

export type TicTacToeConfig = z.infer<typeof ticTacToeConfigSchema>;

export interface TicTacToeState {
  board: Array<string | null>;
  boardSize: number;
  winLength: number;
  playerOrder: [string, string];
  symbols: Record<string, 'X' | 'O'>;
  currentTurnPlayerId: string;
  winningLine: number[] | null;
  winnerPlayerId: string | null;
  isDraw: boolean;
  moves: number;
}

export interface TicTacToeAction {
  cellIndex: number;
}

export function findWinningLine(
  board: ReadonlyArray<string | null>,
  size: number,
  winLength: number,
): number[] | null {
  const dirs: ReadonlyArray<[number, number]> = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const start = board[r * size + c];
      if (!start) continue;
      for (const [dr, dc] of dirs) {
        const line: number[] = [];
        let ok = true;
        for (let k = 0; k < winLength; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= size || nc < 0 || nc >= size) {
            ok = false;
            break;
          }
          const idx = nr * size + nc;
          if (board[idx] !== start) {
            ok = false;
            break;
          }
          line.push(idx);
        }
        if (ok) return line;
      }
    }
  }
  return null;
}

function minimax3(
  board: Array<string | null>,
  botId: string,
  oppId: string,
  isMax: boolean,
  depth: number,
): number {
  const line = findWinningLine(board, 3, 3);
  if (line) {
    return board[line[0]!] === botId ? 10 - depth : depth - 10;
  }
  if (board.every((c) => c !== null)) return 0;

  let best = isMax ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (board[i] !== null) continue;
    board[i] = isMax ? botId : oppId;
    const score = minimax3(board, botId, oppId, !isMax, depth + 1);
    board[i] = null;
    best = isMax ? Math.max(best, score) : Math.min(best, score);
  }
  return best;
}

export function pickTicTacToeBotMove(
  state: TicTacToeState,
  botId: string,
  difficulty: 'easy' | 'medium' | 'hard' | 'difficult',
  rng: RandomSource,
): number | null {
  const empty = state.board
    .map((v, i) => (v === null ? i : -1))
    .filter((i) => i >= 0);
  if (empty.length === 0) return null;
  if (difficulty === 'easy') {
    return empty[rng.int(0, empty.length)]!;
  }
  const oppId = state.playerOrder.find((id) => id !== botId) ?? 'opp';

  // Immediate win or block check works for any board size
  for (const idx of empty) {
    const copy = state.board.slice();
    copy[idx] = botId;
    if (findWinningLine(copy, state.boardSize, state.winLength)) return idx;
  }
  for (const idx of empty) {
    const copy = state.board.slice();
    copy[idx] = oppId;
    if (findWinningLine(copy, state.boardSize, state.winLength)) return idx;
  }

  // Hard plays optimal 70% of the time on 3x3; Difficult (Expert) plays 100% unbeatable minimax!
  if ((difficulty === 'difficult' || (difficulty === 'hard' && rng.int(0, 10) < 7)) && state.boardSize === 3 && state.winLength === 3) {
    let bestScore = -Infinity;
    let bestMoves: number[] = [];
    const copy = state.board.slice();
    for (const idx of empty) {
      copy[idx] = botId;
      const score = minimax3(copy, botId, oppId, false, 0);
      copy[idx] = null;
      if (score > bestScore) {
        bestScore = score;
        bestMoves = [idx];
      } else if (score === bestScore) {
        bestMoves.push(idx);
      }
    }
    return bestMoves[rng.int(0, bestMoves.length)]!;
  }

  // For Difficult on 4x4/5x5 or fallback: prefer center & corners strategically
  if (difficulty === 'difficult' || difficulty === 'hard') {
    const center = Math.floor(state.board.length / 2);
    if (state.board[center] === null) return center;
    const corners = [0, state.boardSize - 1, state.board.length - state.boardSize, state.board.length - 1].filter(
      (i) => state.board[i] === null,
    );
    if (corners.length > 0) return corners[rng.int(0, corners.length)]!;
  }

  const center = Math.floor(state.board.length / 2);
  if (state.board[center] === null) return center;
  return empty[rng.int(0, empty.length)]!;
}

export const ticTacToeModule: GameModule<TicTacToeConfig, TicTacToeState, TicTacToeAction> = {
  id: 'tic-tac-toe',
  name: 'Tic-Tac-Toe',
  description: 'Classic 3×3 or custom 4×4/5×5 rounds with smart bots and pass-and-play.',
  version: '1.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 2,
  maxPlayers: 2,
  offlineCapable: true,
  instructions: [
    'Players take turns placing X and O on empty squares.',
    'Connect the configured winning line length horizontally, vertically, or diagonally.',
    'If all squares fill with no line, the round ends in a draw.',
  ],
  defaultConfig: { boardSize: 3, winLength: 3, rounds: 1, turnTimerSeconds: 0 },
  configSchema: ticTacToeConfigSchema,
  createInitialState(config, ctx) {
    const p0 = ctx.playerIds[0] ?? 'player-1';
    const p1 = ctx.playerIds[1] ?? 'bot';
    const winLength = Math.min(config.winLength, config.boardSize);
    return {
      state: {
        board: Array<string | null>(config.boardSize * config.boardSize).fill(null),
        boardSize: config.boardSize,
        winLength,
        playerOrder: [p0, p1],
        symbols: { [p0]: 'X', [p1]: 'O' },
        currentTurnPlayerId: p0,
        winningLine: null,
        winnerPlayerId: null,
        isDraw: false,
        moves: 0,
      },
      currentTurnPlayerId: p0,
    };
  },
  validateAction(state, playerId, action) {
    if (state.winnerPlayerId || state.isDraw) return { valid: false, reason: 'Game already ended.' };
    if (state.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Not your turn.' };
    if (
      !Number.isInteger(action.cellIndex) ||
      action.cellIndex < 0 ||
      action.cellIndex >= state.board.length
    ) {
      return { valid: false, reason: 'Invalid cell.' };
    }
    if (state.board[action.cellIndex] !== null) {
      return { valid: false, reason: 'Cell is already occupied.' };
    }
    return { valid: true };
  },
  applyAction(state, playerId, action) {
    const board = state.board.slice();
    board[action.cellIndex] = playerId;
    const winningLine = findWinningLine(board, state.boardSize, state.winLength);
    const moves = state.moves + 1;
    const isDraw = !winningLine && moves >= board.length;
    const winnerPlayerId = winningLine ? playerId : null;
    const nextTurn =
      winnerPlayerId || isDraw
        ? state.currentTurnPlayerId
        : state.playerOrder.find((id) => id !== playerId) ?? playerId;

    return {
      state: {
        ...state,
        board,
        moves,
        winningLine,
        winnerPlayerId,
        isDraw,
        currentTurnPlayerId: nextTurn,
      },
      winnerPlayerIds: winnerPlayerId ? [winnerPlayerId] : [],
      isDraw,
      completed: Boolean(winnerPlayerId || isDraw),
      currentTurnPlayerId: winnerPlayerId || isDraw ? null : nextTurn,
    };
  },
  getBotAction(state, botId, difficulty, _config, rng) {
    const cell = pickTicTacToeBotMove(state, botId, difficulty, rng);
    return cell === null ? null : { cellIndex: cell };
  },
};
