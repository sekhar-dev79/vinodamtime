import { z } from 'zod';
import type { RandomSource } from '@vinodam/fairness';
import type { GameModule } from '@vinodam/game-engine';

export const connectFourConfigSchema = z.object({
  rows: z.number().int().min(5).max(8).default(6),
  cols: z.number().int().min(6).max(9).default(7),
  connectLength: z.number().int().min(3).max(5).default(4),
});

export type ConnectFourConfig = z.infer<typeof connectFourConfigSchema>;

export interface ConnectFourState {
  rows: number;
  cols: number;
  connectLength: number;
  grid: Array<Array<string | null>>;
  playerOrder: [string, string];
  currentTurnPlayerId: string;
  winningCells: Array<[number, number]> | null;
  winnerPlayerId: string | null;
  isDraw: boolean;
  lastMove: { row: number; col: number } | null;
}

export interface ConnectFourAction {
  col: number;
}

export function findConnectFourWin(
  grid: ReadonlyArray<ReadonlyArray<string | null>>,
  rows: number,
  cols: number,
  len: number,
): Array<[number, number]> | null {
  const dirs: ReadonlyArray<[number, number]> = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = grid[r]?.[c];
      if (!p) continue;
      for (const [dr, dc] of dirs) {
        const cells: Array<[number, number]> = [];
        let ok = true;
        for (let k = 0; k < len; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || grid[nr]?.[nc] !== p) {
            ok = false;
            break;
          }
          cells.push([nr, nc]);
        }
        if (ok) return cells;
      }
    }
  }
  return null;
}

function dropRow(grid: ReadonlyArray<ReadonlyArray<string | null>>, rows: number, col: number): number {
  for (let r = rows - 1; r >= 0; r--) {
    if (grid[r]?.[col] === null) return r;
  }
  return -1;
}

export function pickConnectFourBotCol(
  state: ConnectFourState,
  botId: string,
  difficulty: 'easy' | 'medium' | 'hard' | 'difficult',
  rng: RandomSource,
): number | null {
  const validCols: number[] = [];
  for (let c = 0; c < state.cols; c++) {
    if (dropRow(state.grid, state.rows, c) >= 0) validCols.push(c);
  }
  if (validCols.length === 0) return null;
  if (difficulty === 'easy') return validCols[rng.int(0, validCols.length)]!;

  const oppId = state.playerOrder.find((id) => id !== botId) ?? 'opp';
  // Win immediately
  for (const col of validCols) {
    const r = dropRow(state.grid, state.rows, col);
    const clone = state.grid.map((row) => row.slice());
    clone[r]![col] = botId;
    if (findConnectFourWin(clone, state.rows, state.cols, state.connectLength)) return col;
  }
  // Block opponent immediate win
  for (const col of validCols) {
    const r = dropRow(state.grid, state.rows, col);
    const clone = state.grid.map((row) => row.slice());
    clone[r]![col] = oppId;
    if (findConnectFourWin(clone, state.rows, state.cols, state.connectLength)) return col;
  }
  if (difficulty === 'hard' || difficulty === 'difficult') {
    const safeCols = validCols.filter((col) => {
      const r = dropRow(state.grid, state.rows, col);
      if (r <= 0) return true;
      const clone = state.grid.map((row) => row.slice());
      clone[r]![col] = botId;
      clone[r - 1]![col] = oppId;
      return !findConnectFourWin(clone, state.rows, state.cols, state.connectLength);
    });
    const pool = safeCols.length > 0 ? safeCols : validCols;
    const center = Math.floor(state.cols / 2);

    // Difficult: score every safe column by double-threat creation + neighbor clustering + center control!
    if (difficulty === 'difficult') {
      let bestCol = pool[0]!;
      let bestScore = -999;
      for (const col of pool) {
        const r = dropRow(state.grid, state.rows, col);
        const clone = state.grid.map((row) => row.slice());
        clone[r]![col] = botId;
        let threats = 0;
        for (let c2 = 0; c2 < state.cols; c2++) {
          const r2 = dropRow(clone, state.rows, c2);
          if (r2 < 0) continue;
          const test = clone.map((row) => row.slice());
          test[r2]![c2] = botId;
          if (findConnectFourWin(test, state.rows, state.cols, state.connectLength)) threats++;
        }
        const score = threats * 35 + (state.cols - Math.abs(col - center)) * 4 + (r > 0 && state.grid[r - 1]?.[col] === botId ? 6 : 0);
        if (score > bestScore) { bestScore = score; bestCol = col; }
      }
      return bestCol;
    }

    pool.sort((a, b) => Math.abs(a - center) - Math.abs(b - center));
    return pool[0]!;
  }
  return validCols[rng.int(0, validCols.length)]!;
}

export const connectFourModule: GameModule<ConnectFourConfig, ConnectFourState, ConnectFourAction> = {
  id: 'connect-four',
  name: 'Connect Four',
  description: 'Drop discs into columns to connect four horizontally, vertically, or diagonally.',
  version: '1.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 2,
  maxPlayers: 2,
  offlineCapable: true,
  instructions: [
    'Tap a column to drop your disc into the lowest empty row.',
    'Connect four discs of your color & symbol in a row to win.',
  ],
  defaultConfig: { rows: 6, cols: 7, connectLength: 4 },
  configSchema: connectFourConfigSchema,
  createInitialState(config, ctx) {
    const p0 = ctx.playerIds[0] ?? 'player-1';
    const p1 = ctx.playerIds[1] ?? 'bot';
    return {
      state: {
        rows: config.rows,
        cols: config.cols,
        connectLength: config.connectLength,
        grid: Array.from({ length: config.rows }, () => Array<string | null>(config.cols).fill(null)),
        playerOrder: [p0, p1],
        currentTurnPlayerId: p0,
        winningCells: null,
        winnerPlayerId: null,
        isDraw: false,
        lastMove: null,
      },
      currentTurnPlayerId: p0,
    };
  },
  validateAction(state, playerId, action) {
    if (state.winnerPlayerId || state.isDraw) return { valid: false, reason: 'Game already ended.' };
    if (state.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Not your turn.' };
    if (!Number.isInteger(action.col) || action.col < 0 || action.col >= state.cols) {
      return { valid: false, reason: 'Invalid column.' };
    }
    if (dropRow(state.grid, state.rows, action.col) < 0) {
      return { valid: false, reason: 'Column is full.' };
    }
    return { valid: true };
  },
  applyAction(state, playerId, action) {
    const r = dropRow(state.grid, state.rows, action.col);
    const grid = state.grid.map((row) => row.slice());
    grid[r]![action.col] = playerId;
    const winningCells = findConnectFourWin(grid, state.rows, state.cols, state.connectLength);
    const boardFull = grid[0]!.every((cell) => cell !== null);
    const isDraw = !winningCells && boardFull;
    const winnerPlayerId = winningCells ? playerId : null;
    const nextTurn =
      winnerPlayerId || isDraw
        ? state.currentTurnPlayerId
        : state.playerOrder.find((id) => id !== playerId) ?? playerId;
    return {
      state: {
        ...state,
        grid,
        winningCells,
        winnerPlayerId,
        isDraw,
        lastMove: { row: r, col: action.col },
        currentTurnPlayerId: nextTurn,
      },
      winnerPlayerIds: winnerPlayerId ? [winnerPlayerId] : [],
      isDraw,
      completed: Boolean(winnerPlayerId || isDraw),
      currentTurnPlayerId: winnerPlayerId || isDraw ? null : nextTurn,
    };
  },
  getBotAction(state, botId, difficulty, _config, rng) {
    const col = pickConnectFourBotCol(state, botId, difficulty, rng);
    return col === null ? null : { col };
  },
};
