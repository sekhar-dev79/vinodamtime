import { z } from 'zod';
import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';
import type { GameModule } from '@vinodam/game-engine';

/** Bitmask walls per cell: 1=Top, 2=Right, 4=Bottom, 8=Left */
export const WALL_TOP = 1;
export const WALL_RIGHT = 2;
export const WALL_BOTTOM = 4;
export const WALL_LEFT = 8;

export type MazeDir = 'U' | 'R' | 'D' | 'L';

export const mazeRaceConfigSchema = z.object({
  size: z.union([z.literal(9), z.literal(11), z.literal(13)]).default(11),
});

export type MazeRaceConfig = z.infer<typeof mazeRaceConfigSchema>;

export interface MazeRaceState {
  size: number;
  /** Row-major array of size*size wall bitmasks */
  walls: number[];
  playerOrder: string[];
  /** Current cell index (0..size*size-1) for each player */
  positions: Record<string, number>;
  steps: Record<string, number>;
  goalIdx: number;
  rankings: string[];
  winnerPlayerId: string | null;
}

export interface MazeRaceAction {
  type: 'move';
  dir: MazeDir;
}

/** Generate a perfect maze (exactly one path between any two cells) using iterative DFS */
export function generatePerfectMaze(size: number, rng: RandomSource): number[] {
  const total = size * size;
  const walls = Array<number>(total).fill(WALL_TOP | WALL_RIGHT | WALL_BOTTOM | WALL_LEFT);
  const visited = Array<boolean>(total).fill(false);
  const stack: number[] = [0];
  visited[0] = true;

  const dirs: ReadonlyArray<{ dr: number; dc: number; bit: number; opp: number }> = [
    { dr: -1, dc: 0, bit: WALL_TOP, opp: WALL_BOTTOM },
    { dr: 0, dc: 1, bit: WALL_RIGHT, opp: WALL_LEFT },
    { dr: 1, dc: 0, bit: WALL_BOTTOM, opp: WALL_TOP },
    { dr: 0, dc: -1, bit: WALL_LEFT, opp: WALL_RIGHT },
  ];

  while (stack.length > 0) {
    const cur = stack[stack.length - 1]!;
    const r = Math.floor(cur / size);
    const c = cur % size;
    const neighbors: Array<{ idx: number; bit: number; opp: number }> = [];

    for (const d of fisherYatesShuffle([...dirs], rng)) {
      const nr = r + d.dr;
      const nc = c + d.dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      const nIdx = nr * size + nc;
      if (!visited[nIdx]) neighbors.push({ idx: nIdx, bit: d.bit, opp: d.opp });
    }

    if (neighbors.length === 0) {
      stack.pop();
      continue;
    }

    const next = neighbors[0]!;
    walls[cur] = walls[cur]! & ~next.bit;
    walls[next.idx] = walls[next.idx]! & ~next.opp;
    visited[next.idx] = true;
    stack.push(next.idx);
  }

  return walls;
}

export function canStepMaze(walls: ReadonlyArray<number>, size: number, cellIdx: number, dir: MazeDir): number | null {
  const mask = walls[cellIdx] ?? 15;
  const r = Math.floor(cellIdx / size);
  const c = cellIdx % size;
  if (dir === 'U' && !(mask & WALL_TOP) && r > 0) return (r - 1) * size + c;
  if (dir === 'R' && !(mask & WALL_RIGHT) && c < size - 1) return r * size + (c + 1);
  if (dir === 'D' && !(mask & WALL_BOTTOM) && r < size - 1) return (r + 1) * size + c;
  if (dir === 'L' && !(mask & WALL_LEFT) && c > 0) return r * size + (c - 1);
  return null;
}

export const mazeRaceModule: GameModule<MazeRaceConfig, MazeRaceState, MazeRaceAction> = {
  id: 'maze-race',
  name: 'Maze Race',
  description: 'Navigate identical seeded mazes and race friends to the finish.',
  version: '1.0.0',
  supportedModes: ['online_private', 'solo', 'offline'],
  minPlayers: 1,
  maxPlayers: 10,
  offlineCapable: true,
  instructions: [
    'Every player receives the exact same randomly generated maze.',
    'Use the D-pad, swipe, or arrow/WASD keys to move toward the flag.',
    'First player to reach the bottom-right finish square wins!',
  ],
  defaultConfig: { size: 11 },
  configSchema: mazeRaceConfigSchema,
  createInitialState(config, ctx) {
    const walls = generatePerfectMaze(config.size, ctx.rng);
    const positions: Record<string, number> = {};
    const steps: Record<string, number> = {};
    ctx.playerIds.forEach((p) => {
      positions[p] = 0;
      steps[p] = 0;
    });
    return {
      state: {
        size: config.size,
        walls,
        playerOrder: [...ctx.playerIds],
        positions,
        steps,
        goalIdx: config.size * config.size - 1,
        rankings: [],
        winnerPlayerId: null,
      },
      currentTurnPlayerId: null,
    };
  },
  validateAction(state, playerId, action) {
    if (state.winnerPlayerId) return { valid: false, reason: 'Race already finished!' };
    if (action.type !== 'move') return { valid: false, reason: 'Invalid action.' };
    const pos = state.positions[playerId] ?? 0;
    const next = canStepMaze(state.walls, state.size, pos, action.dir);
    if (next === null) return { valid: false, reason: 'Wall blocking that direction.' };
    return { valid: true };
  },
  applyAction(state, playerId, action) {
    const pos = state.positions[playerId] ?? 0;
    const next = canStepMaze(state.walls, state.size, pos, action.dir);
    if (next === null) {
      return { state, winnerPlayerIds: [], isDraw: false, completed: false, currentTurnPlayerId: null };
    }
    const positions = { ...state.positions, [playerId]: next };
    const steps = { ...state.steps, [playerId]: (state.steps[playerId] ?? 0) + 1 };
    const reachedGoal = next === state.goalIdx;
    const rankings = reachedGoal && !state.rankings.includes(playerId) ? [...state.rankings, playerId] : state.rankings;
    const winnerPlayerId = rankings[0] ?? null;

    return {
      state: {
        ...state,
        positions,
        steps,
        rankings,
        winnerPlayerId,
      },
      winnerPlayerIds: winnerPlayerId ? [winnerPlayerId] : [],
      isDraw: false,
      completed: Boolean(winnerPlayerId),
      currentTurnPlayerId: null,
    };
  },
};
