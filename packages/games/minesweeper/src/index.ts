import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';

export type MinesweeperDifficulty = 'easy' | 'medium' | 'hard';

export const MINESWEEPER_PRESETS: Record<MinesweeperDifficulty, { rows: number; cols: number; mines: number; label: string }> = {
  easy: { rows: 8, cols: 8, mines: 10, label: 'Easy 8×8' },
  medium: { rows: 10, cols: 10, mines: 16, label: 'Medium 10×10' },
  hard: { rows: 12, cols: 12, mines: 26, label: 'Hard 12×12' },
};

export interface MinesweeperState {
  difficulty: MinesweeperDifficulty;
  rows: number;
  cols: number;
  minesCount: number;
  initialized: boolean;
  mines: boolean[];
  adjacent: number[];
  revealed: boolean[];
  flagged: boolean[];
  status: 'playing' | 'won' | 'lost';
  explodedIdx: number | null;
  flagsUsed: number;
  safeRemaining: number;
}

export function createMinesweeperState(difficulty: MinesweeperDifficulty = 'easy'): MinesweeperState {
  const { rows, cols, mines } = MINESWEEPER_PRESETS[difficulty];
  const n = rows * cols;
  return {
    difficulty,
    rows,
    cols,
    minesCount: mines,
    initialized: false,
    mines: Array<boolean>(n).fill(false),
    adjacent: Array<number>(n).fill(0),
    revealed: Array<boolean>(n).fill(false),
    flagged: Array<boolean>(n).fill(false),
    status: 'playing',
    explodedIdx: null,
    flagsUsed: 0,
    safeRemaining: n - mines,
  };
}

function neighbors(rows: number, cols: number, idx: number): number[] {
  const r = Math.floor(idx / cols);
  const c = idx % cols;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.push(nr * cols + nc);
    }
  }
  return out;
}

function placeMinesSafely(state: MinesweeperState, safeIdx: number, rng: RandomSource): { mines: boolean[]; adjacent: number[] } {
  const n = state.rows * state.cols;
  const safeZone = new Set([safeIdx, ...neighbors(state.rows, state.cols, safeIdx)]);
  const pool: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!safeZone.has(i)) pool.push(i);
  }
  const chosen = fisherYatesShuffle(pool, rng).slice(0, state.minesCount);
  const mines = Array<boolean>(n).fill(false);
  for (const idx of chosen) mines[idx] = true;

  const adjacent = Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    if (mines[i]) continue;
    adjacent[i] = neighbors(state.rows, state.cols, i).filter((nb) => mines[nb]).length;
  }
  return { mines, adjacent };
}

export function revealMinesweeperCell(state: MinesweeperState, idx: number, rng: RandomSource): MinesweeperState {
  if (state.status !== 'playing' || state.flagged[idx] || state.revealed[idx]) return state;

  let mines = state.mines;
  let adjacent = state.adjacent;
  let initialized = state.initialized;
  if (!initialized) {
    const gen = placeMinesSafely(state, idx, rng);
    mines = gen.mines;
    adjacent = gen.adjacent;
    initialized = true;
  }

  const revealed = state.revealed.slice();
  if (mines[idx]) {
    mines.forEach((m, i) => { if (m) revealed[i] = true; });
    return { ...state, mines, adjacent, initialized, revealed, status: 'lost', explodedIdx: idx };
  }

  // Iterative BFS flood fill for zero-adjacent cells
  const queue: number[] = [idx];
  revealed[idx] = true;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (adjacent[cur] === 0) {
      for (const nb of neighbors(state.rows, state.cols, cur)) {
        if (!revealed[nb] && !state.flagged[nb] && !mines[nb]) {
          revealed[nb] = true;
          queue.push(nb);
        }
      }
    }
  }

  const totalSafe = state.rows * state.cols - state.minesCount;
  const revealedSafe = revealed.filter((r, i) => r && !mines[i]).length;
  const safeRemaining = totalSafe - revealedSafe;
  const status = safeRemaining === 0 ? 'won' : 'playing';

  return { ...state, mines, adjacent, initialized, revealed, safeRemaining, status };
}

export function toggleMinesweeperFlag(state: MinesweeperState, idx: number): MinesweeperState {
  if (state.status !== 'playing' || state.revealed[idx]) return state;
  const flagged = state.flagged.slice();
  flagged[idx] = !flagged[idx];
  return { ...state, flagged, flagsUsed: flagged.filter(Boolean).length };
}
