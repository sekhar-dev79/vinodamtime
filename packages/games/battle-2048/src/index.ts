import { z } from 'zod';
import type { RandomSource } from '@vinodam/fairness';
import type { GameActionResult, GameModule } from '@vinodam/game-engine';
import { choose2048Move } from './bot.js';
import { hasAny2048Move, slide2048Grid, type Dir2048 } from './grid.js';

export { hasAny2048Move, slide2048Grid, type Dir2048 } from './grid.js';
export { choose2048Move } from './bot.js';

export interface Board2048PlayerState {
  /** Row by row, 0 = empty */
  grid: number[];
  score: number;
  maxTile: number;
  moves: number;
  /** Nothing can move any more, or the goal is reached */
  done: boolean;
  reachedTarget: boolean;
}

export const battle2048ConfigSchema = z.object({
  /** 0 plays on until the board is full */
  targetTile: z.union([z.literal(0), z.literal(512), z.literal(1024), z.literal(2048)]).default(2048),
  size: z.union([z.literal(4), z.literal(5)]).default(4),
  timeLimit: z.number().int().min(0).max(900).default(0),
});

export type Battle2048Config = z.infer<typeof battle2048ConfigSchema>;

interface Spawn {
  pick: number;
  value: 2 | 4;
}

export interface Battle2048State {
  playerOrder: string[];
  targetTile: number;
  size: number;
  /** Everyone gets the same new tiles in the same order. Players only see the next few, enough to move without waiting. */
  seed: number | null;
  upcoming: { from: number; spawns: Spawn[] } | null;
  boards: Record<string, Board2048PlayerState>;
  endsAt: number | null;
  completed: boolean;
  winnerPlayerIds: string[];
}

export interface Battle2048Action {
  type: 'move';
  dir: Dir2048;
}

const AHEAD = 8;

/** The n-th new tile of a match */
function spawnAt(state: Pick<Battle2048State, 'seed' | 'upcoming'>, n: number): Spawn | undefined {
  if (state.seed === null) return state.upcoming?.spawns[n - state.upcoming.from];
  let x = (state.seed + Math.imul(n + 1, 0x9e3779b9)) | 0;
  x = Math.imul(x ^ (x >>> 16), 0x21f0aaad);
  x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
  x = (x ^ (x >>> 15)) >>> 0;
  return { pick: x >>> 8, value: x % 10 === 0 ? 4 : 2 };
}

function place(grid: number[], spawn: Spawn | undefined): void {
  const empties = grid.flatMap((v, i) => (v === 0 ? [i] : []));
  if (spawn && empties.length > 0) grid[empties[spawn.pick % empties.length]!] = spawn.value;
}

const settle = (state: Battle2048State): GameActionResult<Battle2048State> => {
  const boards = state.playerOrder.map((id) => ({ id, ...state.boards[id]! }));
  const reached = boards.filter((b) => b.reachedTarget);
  const pool = reached.length > 0 ? reached : boards;
  const best = Math.max(...pool.map((b) => b.score));
  const winnerPlayerIds = pool.filter((b) => b.score === best).map((b) => b.id);
  return { state: { ...state, completed: true, winnerPlayerIds }, winnerPlayerIds, isDraw: winnerPlayerIds.length > 1, completed: true, currentTurnPlayerId: null };
};

export const battle2048Module: GameModule<Battle2048Config, Battle2048State, Battle2048Action> = {
  id: 'battle-2048',
  name: '2048 Battle',
  description: 'Merge matching tiles from equivalent starts to outscore family members.',
  version: '2.0.0',
  supportedModes: ['online_private', 'solo', 'offline'],
  minPlayers: 1,
  maxPlayers: 10,
  offlineCapable: true,
  instructions: [
    'Swipe or press the arrow keys to slide every tile one way.',
    'Equal tiles merge into one worth double.',
    'With other players, everyone starts from the same board and gets the same new tiles. First to the goal wins, or the best score if nobody gets there.',
  ],
  defaultConfig: { targetTile: 2048, size: 4, timeLimit: 0 },
  configSchema: battle2048ConfigSchema,
  createInitialState(config, ctx) {
    const size = config.size ?? 4;
    const seed = ctx.rng.int(0, 0x7fffffff);
    const grid = Array<number>(size * size).fill(0);
    place(grid, spawnAt({ seed, upcoming: null }, 0));
    place(grid, spawnAt({ seed, upcoming: null }, 1));
    const board: Board2048PlayerState = { grid, score: 0, maxTile: Math.max(...grid), moves: 0, done: false, reachedTarget: false };
    return {
      state: {
        playerOrder: [...ctx.playerIds],
        targetTile: config.targetTile,
        size,
        seed,
        upcoming: null,
        boards: Object.fromEntries(ctx.playerIds.map((p) => [p, { ...board, grid: grid.slice() }])),
        endsAt: config.timeLimit ? Date.parse(ctx.nowIso) + config.timeLimit * 1000 : null,
        completed: false,
        winnerPlayerIds: [],
      },
      currentTurnPlayerId: null,
    };
  },
  validateAction(state, playerId, action) {
    const b = state.boards[playerId];
    if (!b) return { valid: false, reason: 'You are watching this one.' };
    if (state.completed || b.done) return { valid: false, reason: 'Your board is finished.' };
    if (action.type !== 'move' || !['U', 'D', 'L', 'R'].includes(action.dir)) return { valid: false, reason: 'Invalid action.' };
    if (!slide2048Grid(b.grid, action.dir).changed) return { valid: false, reason: 'No tiles can move that way.' };
    // The view from a player's own screen ends where the tiles they know about do
    return spawnAt(state, b.moves + 2) ? { valid: true } : { valid: false, reason: 'Waiting for the next tile.' };
  },
  applyAction(state, playerId, action) {
    const b = state.boards[playerId]!;
    const { grid, gained } = slide2048Grid(b.grid, action.dir);
    place(grid, spawnAt(state, b.moves + 2));
    const maxTile = Math.max(...grid);
    const reachedTarget = state.targetTile > 0 && maxTile >= state.targetTile;
    const mine: Board2048PlayerState = { grid, score: b.score + gained, maxTile, moves: b.moves + 1, done: reachedTarget || !hasAny2048Move(grid), reachedTarget };
    const next: Battle2048State = { ...state, boards: { ...state.boards, [playerId]: mine } };
    const playing = state.playerOrder.filter((id) => !next.boards[id]!.done);
    // The last board still moving wins as soon as it is ahead of the ones that filled up
    const lastAhead = state.playerOrder.length > 1 && playing.length === 1
      && state.playerOrder.every((id) => id === playing[0] || next.boards[id]!.score < next.boards[playing[0]!]!.score);
    if (reachedTarget || playing.length === 0 || lastAhead) return settle(next);
    return { state: next, winnerPlayerIds: [], isDraw: false, completed: false, currentTurnPlayerId: null };
  },
  deadline: (state) => (state.completed ? null : state.endsAt),
  onDeadline: (state) => settle(state),
  sanitizeStateForPlayer(state, playerId) {
    const from = (state.boards[playerId]?.moves ?? 0) + 2;
    return { ...state, seed: null, upcoming: { from, spawns: Array.from({ length: AHEAD }, (_, i) => spawnAt(state, from + i)!) } };
  },
  getBotAction(state, botId, difficulty, _config, rng: RandomSource) {
    const b = state.boards[botId]!;
    const dir = state.completed || b.done ? null : choose2048Move(b.grid, difficulty, rng);
    return dir && { type: 'move', dir };
  },
};
