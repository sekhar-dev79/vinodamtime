import { z } from 'zod';
import { newRoundMatch, nextRound, settleRound, type GameModule, type RoundMatch } from '@vinodam/game-engine';
import { searchConnectFour } from './bot.js';

export type { ConnectFourChoice } from './bot.js';

export const connectFourConfigSchema = z.object({
  /** Pop Out: instead of dropping, you may push one of your own discs out of the bottom row */
  variant: z.enum(['classic', 'popout']).default('classic'),
  rows: z.number().int().min(5).max(8).default(6),
  cols: z.number().int().min(6).max(9).default(7),
  connectLength: z.number().int().min(3).max(5).default(4),
  rounds: z.number().int().min(1).max(7).default(1),
});
export type ConnectFourConfig = z.infer<typeof connectFourConfigSchema>;

export interface ConnectFourState extends RoundMatch {
  variant: ConnectFourConfig['variant'];
  rows: number;
  cols: number;
  connectLength: number;
  grid: Array<Array<string | null>>;
  playerOrder: [string, string];
  currentTurnPlayerId: string;
  winningCells: Array<[number, number]> | null;
  winnerPlayerId: string | null;
  isDraw: boolean;
  lastMove: { row: number; col: number; pop: boolean } | null;
  moves: number;
}

export type ConnectFourAction = { col: number; pop?: true } | { next: true };

export function findConnectFourWin(
  grid: ReadonlyArray<ReadonlyArray<string | null>>, rows: number, cols: number, len: number, only?: string,
): Array<[number, number]> | null {
  // Every disc that belongs to a line of this player, so two lines at once both light up
  const won = new Map<string, Map<number, [number, number]>>();
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const p = grid[r]![c];
    if (!p || (only && p !== only)) continue;
    for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]] as const) {
      const cells = Array.from({ length: len }, (_, k): [number, number] => [r + dr * k, c + dc * k]);
      if (!cells.every(([y, x]) => grid[y]?.[x] === p)) continue;
      const mine = won.get(p) ?? new Map<number, [number, number]>();
      for (const cell of cells) mine.set(cell[0] * cols + cell[1], cell);
      won.set(p, mine);
    }
  }
  const first = [...won.values()][0];
  return first ? [...first.values()] : null;
}

/** The row a disc would land in, or -1 if the column is full */
export function dropRow(grid: ReadonlyArray<ReadonlyArray<string | null>>, col: number): number {
  for (let r = grid.length - 1; r >= 0; r--) if (grid[r]![col] === null) return r;
  return -1;
}

const emptyGrid = (rows: number, cols: number) => ({
  grid: Array.from({ length: rows }, () => Array<string | null>(cols).fill(null)), winningCells: null, lastMove: null, moves: 0,
});

export const connectFourModule: GameModule<ConnectFourConfig, ConnectFourState, ConnectFourAction> = {
  id: 'connect-four',
  name: 'Connect Four',
  description: 'Drop discs to line up four, with Pop Out rules, bigger boards and matches over several rounds.',
  version: '2.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 2,
  maxPlayers: 2,
  offlineCapable: true,
  instructions: [
    'Drop a disc into any column. It falls to the lowest free slot.',
    'Line up four of your discs across, down or diagonally to win.',
  ],
  defaultConfig: { variant: 'classic', rows: 6, cols: 7, connectLength: 4, rounds: 1 },
  configSchema: connectFourConfigSchema,
  createInitialState(config, ctx) {
    const p0 = ctx.playerIds[0] ?? 'player-1';
    const p1 = ctx.playerIds[1] ?? 'Bot';
    // Five in a row needs the wider board, or neither side can ever get there
    const cols = config.connectLength === 5 ? Math.max(9, config.cols) : config.cols;
    return {
      state: {
        ...newRoundMatch(config.rounds ?? 1, [p0, p1]), ...emptyGrid(config.rows, cols),
        variant: config.variant ?? 'classic', rows: config.rows, cols, connectLength: config.connectLength,
        playerOrder: [p0, p1], currentTurnPlayerId: p0, winnerPlayerId: null, isDraw: false,
      },
      currentTurnPlayerId: p0,
    };
  },
  validateAction(state, playerId, action) {
    if (state.winnerPlayerId || state.isDraw) return { valid: false, reason: 'The game is over.' };
    if (state.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Wait for your turn.' };
    if ('next' in action) return state.roundResult ? { valid: true } : { valid: false, reason: 'This round is still going.' };
    if (state.roundResult) return { valid: false, reason: 'The next round is about to start.' };
    if (!Number.isInteger(action.col) || action.col < 0 || action.col >= state.cols) return { valid: false, reason: 'Invalid column.' };
    if (action.pop) {
      if (state.variant !== 'popout') return { valid: false, reason: 'Discs stay put in this game.' };
      return state.grid[state.rows - 1]![action.col] === playerId ? { valid: true } : { valid: false, reason: 'You can only pop your own disc.' };
    }
    return dropRow(state.grid, action.col) < 0 ? { valid: false, reason: 'That column is full.' } : { valid: true };
  },
  applyAction(state, playerId, action) {
    const rival = state.playerOrder.find((id) => id !== playerId)!;
    const going = { winnerPlayerIds: [], isDraw: false, completed: false };
    if ('next' in action) {
      return {
        ...going, currentTurnPlayerId: playerId,
        state: { ...state, ...nextRound(state, playerId), ...emptyGrid(state.rows, state.cols), currentTurnPlayerId: playerId },
      };
    }
    const { col } = action;
    const grid = state.grid.map((row) => row.slice());
    const row = action.pop ? state.rows - 1 : dropRow(grid, col);
    if (action.pop) {
      for (let r = state.rows - 1; r > 0; r--) grid[r]![col] = grid[r - 1]![col]!;
      grid[0]![col] = null;
    } else grid[row]![col] = playerId;

    // A pop can finish a line for either side. If it makes one for both, it counts for whoever popped.
    const find = (id: string) => findConnectFourWin(grid, state.rows, state.cols, state.connectLength, id);
    const mine = find(playerId);
    const winningCells = mine ?? (action.pop ? find(rival) : null);
    const roundWinner = mine ? playerId : winningCells ? rival : null;
    const moves = state.moves + 1;
    const full = grid[0]!.every((cell) => cell !== null);
    // In Pop Out a full board only ends the round if the next player has nothing of their own to pop
    const stuck = full && (state.variant === 'classic' || !grid[state.rows - 1]!.includes(rival));
    const base = { ...state, grid, winningCells, lastMove: { row, col, pop: Boolean(action.pop) }, moves };
    if (!roundWinner && !stuck && moves < state.rows * state.cols * 4) return { ...going, state: { ...base, currentTurnPlayerId: rival }, currentTurnPlayerId: rival };

    const { match, over, championId, nextStarter } = settleRound(state, state.playerOrder, roundWinner);
    if (!over) return { ...going, state: { ...base, ...match, currentTurnPlayerId: nextStarter }, currentTurnPlayerId: nextStarter };
    return {
      state: { ...base, ...match, winnerPlayerId: championId, isDraw: championId === null },
      winnerPlayerIds: championId ? [championId] : [], isDraw: championId === null, completed: true, currentTurnPlayerId: null,
    };
  },
  getBotAction(state, botId, difficulty, _config, rng) {
    if (state.winnerPlayerId || state.isDraw || state.currentTurnPlayerId !== botId) return null;
    if (state.roundResult) return { next: true };
    return searchConnectFour(state, botId, difficulty, rng);
  },
};
