import { z } from 'zod';
import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';
import type { GameModule } from '@vinodam/game-engine';

/** Bitmask walls per cell */
export const WALL_TOP = 1;
export const WALL_RIGHT = 2;
export const WALL_BOTTOM = 4;
export const WALL_LEFT = 8;

export type MazeDir = 'U' | 'R' | 'D' | 'L';
const DIRS: ReadonlyArray<{ dir: MazeDir; dr: number; dc: number; bit: number; opp: number }> = [
  { dir: 'U', dr: -1, dc: 0, bit: WALL_TOP, opp: WALL_BOTTOM },
  { dir: 'R', dr: 0, dc: 1, bit: WALL_RIGHT, opp: WALL_LEFT },
  { dir: 'D', dr: 1, dc: 0, bit: WALL_BOTTOM, opp: WALL_TOP },
  { dir: 'L', dr: 0, dc: -1, bit: WALL_LEFT, opp: WALL_RIGHT },
];

export const mazeRaceConfigSchema = z.object({
  size: z.union([z.literal(9), z.literal(11), z.literal(13), z.literal(17), z.literal(21)]).default(11),
  /** Opens a few extra gaps, so there is more than one way to the flag */
  loops: z.boolean().default(false),
  /** Only the cells near you are lit */
  torch: z.boolean().default(false),
});

export type MazeRaceConfig = z.infer<typeof mazeRaceConfigSchema>;

export interface MazeRaceState {
  size: number;
  torch: boolean;
  /** Row-major array of size*size wall bitmasks */
  walls: number[];
  playerOrder: string[];
  /** Current cell index (0..size*size-1) for each player */
  positions: Record<string, number>;
  steps: Record<string, number>;
  /** Turns taken by each player, and the cells of their latest one */
  moves: Record<string, number>;
  last: Record<string, number[]>;
  goalIdx: number;
  shortest: number;
  winnerPlayerId: string | null;
}

export interface MazeRaceAction {
  type: 'move';
  dir: MazeDir;
}

const inside = (size: number, r: number, c: number) => r >= 0 && r < size && c >= 0 && c < size;

/** A maze with exactly one path between any two cells. `loops` then knocks out a few more walls. */
export function generatePerfectMaze(size: number, rng: RandomSource, loops = false): number[] {
  const walls = Array<number>(size * size).fill(15);
  const open = (a: number, d: (typeof DIRS)[number]) => {
    const b = a + d.dr * size + d.dc;
    walls[a] = walls[a]! & ~d.bit;
    walls[b] = walls[b]! & ~d.opp;
  };
  const visited = new Set([0]);
  const stack = [0];
  while (stack.length > 0) {
    const cur = stack[stack.length - 1]!;
    const next = fisherYatesShuffle([...DIRS], rng).find(
      ({ dr, dc }) => inside(size, Math.floor(cur / size) + dr, (cur % size) + dc) && !visited.has(cur + dr * size + dc),
    );
    if (!next) {
      stack.pop();
      continue;
    }
    open(cur, next);
    visited.add(cur + next.dr * size + next.dc);
    stack.push(cur + next.dr * size + next.dc);
  }
  for (let left = loops ? Math.round(size * 1.2) : 0; left > 0; ) {
    const cell = rng.int(0, size * size);
    const d = DIRS[rng.int(1, 3)]!;
    if (!inside(size, Math.floor(cell / size) + d.dr, (cell % size) + d.dc)) continue;
    if (walls[cell]! & d.bit) open(cell, d);
    left--;
  }
  return walls;
}

export function canStepMaze(walls: ReadonlyArray<number>, size: number, cellIdx: number, dir: MazeDir): number | null {
  const d = DIRS.find((x) => x.dir === dir)!;
  const r = Math.floor(cellIdx / size) + d.dr;
  const c = (cellIdx % size) + d.dc;
  return (walls[cellIdx] ?? 15) & d.bit || !inside(size, r, c) ? null : r * size + c;
}

/** Walks from a cell, round any bends, until there is a choice to make, a dead end or the flag */
export function mazeRun(walls: ReadonlyArray<number>, size: number, from: number, dir: MazeDir, goal: number): number[] {
  const cells: number[] = [];
  let prev = from;
  let cur = canStepMaze(walls, size, from, dir);
  while (cur !== null && cells.length < size * size) {
    cells.push(cur);
    if (cur === goal || cur === from) break;
    const ways = DIRS.map((d) => canStepMaze(walls, size, cur!, d.dir)).filter((n): n is number => n !== null && n !== prev);
    if (ways.length !== 1) break;
    prev = cur;
    cur = ways[0]!;
  }
  return cells;
}

/** Shortest way between two cells, not counting the first */
export function mazePath(walls: ReadonlyArray<number>, size: number, from: number, to: number): number[] {
  const back = new Map([[to, to]]);
  const queue = [to];
  for (const cur of queue) {
    if (cur === from) break;
    for (const d of DIRS) {
      const n = canStepMaze(walls, size, cur, d.dir);
      if (n !== null && !back.has(n)) {
        back.set(n, cur);
        queue.push(n);
      }
    }
  }
  const path: number[] = [];
  for (let at = from; at !== to && back.has(at); ) {
    at = back.get(at)!;
    path.push(at);
  }
  return path;
}

export const mazeRaceModule: GameModule<MazeRaceConfig, MazeRaceState, MazeRaceAction> = {
  id: 'maze-race',
  name: 'Maze Race',
  description: 'Navigate identical seeded mazes and race friends to the finish.',
  version: '2.0.0',
  supportedModes: ['online_private', 'solo', 'offline'],
  minPlayers: 1,
  maxPlayers: 10,
  offlineCapable: true,
  instructions: [
    'Everyone starts together in the same maze.',
    'Swipe, use the arrow pad or press the arrow keys. You run on until there is a choice to make.',
    'First to the flag wins.',
  ],
  defaultConfig: { size: 11, loops: false, torch: false },
  configSchema: mazeRaceConfigSchema,
  createInitialState(config, ctx) {
    const walls = generatePerfectMaze(config.size, ctx.rng, config.loops);
    const goalIdx = config.size * config.size - 1;
    const each = <T,>(make: () => T) => Object.fromEntries(ctx.playerIds.map((p) => [p, make()]));
    return {
      state: {
        size: config.size,
        torch: Boolean(config.torch),
        walls,
        playerOrder: [...ctx.playerIds],
        positions: each(() => 0),
        steps: each(() => 0),
        moves: each(() => 0),
        last: each((): number[] => []),
        goalIdx,
        shortest: mazePath(walls, config.size, 0, goalIdx).length,
        winnerPlayerId: null,
      },
      currentTurnPlayerId: null,
    };
  },
  validateAction(state, playerId, action) {
    if (state.winnerPlayerId) return { valid: false, reason: 'The race is over.' };
    const pos = state.positions[playerId];
    if (pos === undefined) return { valid: false, reason: 'You are watching this one.' };
    if (action.type !== 'move' || !DIRS.some((d) => d.dir === action.dir)) return { valid: false, reason: 'Invalid action.' };
    return canStepMaze(state.walls, state.size, pos, action.dir) === null ? { valid: false, reason: 'There is a wall that way.' } : { valid: true };
  },
  applyAction(state, playerId, action) {
    const cells = mazeRun(state.walls, state.size, state.positions[playerId]!, action.dir, state.goalIdx);
    const at = cells[cells.length - 1] ?? state.positions[playerId]!;
    const winnerPlayerId = at === state.goalIdx ? playerId : null;
    return {
      state: {
        ...state,
        positions: { ...state.positions, [playerId]: at },
        steps: { ...state.steps, [playerId]: state.steps[playerId]! + cells.length },
        moves: { ...state.moves, [playerId]: state.moves[playerId]! + 1 },
        last: { ...state.last, [playerId]: cells },
        winnerPlayerId,
      },
      winnerPlayerIds: winnerPlayerId ? [winnerPlayerId] : [],
      isDraw: false,
      completed: Boolean(winnerPlayerId),
      currentTurnPlayerId: null,
    };
  },
  getBotAction(state, botId, difficulty, _config, rng) {
    const pos = state.positions[botId]!;
    if (state.winnerPlayerId) return null;
    const right = mazePath(state.walls, state.size, pos, state.goalIdx)[0];
    const walked = state.last[botId]!;
    const cameFrom = walked.length > 1 ? walked[walked.length - 2] : undefined;
    const ways = DIRS.map((d) => ({ dir: d.dir, to: canStepMaze(state.walls, state.size, pos, d.dir) })).filter((w) => w.to !== null);
    // How often it picks the right way at a fork. Otherwise it explores, and only turns back at a dead end.
    const sense = { easy: 0.45, medium: 0.65, hard: 0.85, difficult: 1 }[difficulty];
    const best = ways.find((w) => w.to === right)!;
    if (rng.int(0, 1000) < sense * 1000) return { type: 'move', dir: best.dir };
    const onward = ways.filter((w) => w.to !== cameFrom);
    const pick = onward.length > 0 ? onward[rng.int(0, onward.length)]! : best;
    return { type: 'move', dir: pick.dir };
  },
};
