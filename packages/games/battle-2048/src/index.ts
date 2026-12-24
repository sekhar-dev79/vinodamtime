import { z } from 'zod';
import type { RandomSource } from '@vinodam/fairness';
import type { GameModule } from '@vinodam/game-engine';

export type Dir2048 = 'U' | 'D' | 'L' | 'R';

export interface Board2048PlayerState {
  grid: number[]; // length 16 (row-major 4×4, 0 = empty)
  score: number;
  maxTile: number;
  moves: number;
  done: boolean;
  reachedTarget: boolean;
}

export const battle2048ConfigSchema = z.object({
  targetTile: z.union([z.literal(512), z.literal(1024), z.literal(2048)]).default(2048),
});

export type Battle2048Config = z.infer<typeof battle2048ConfigSchema>;

export interface Battle2048State {
  playerOrder: string[];
  targetTile: number;
  /** Shared spawn queue of { slotOffset, value } so every player plays with equivalent luck! */
  spawnQueue: Array<{ slotPick: number; value: 2 | 4 }>;
  boards: Record<string, Board2048PlayerState>;
  winnerPlayerIds: string[];
}

export interface Battle2048Action {
  type: 'move';
  dir: Dir2048;
}

function slideLineLeft(line: number[]): { line: number[]; gained: number; changed: boolean } {
  const compact = line.filter((v) => v !== 0);
  const out: number[] = [];
  let gained = 0;
  for (let i = 0; i < compact.length; i++) {
    if (i + 1 < compact.length && compact[i] === compact[i + 1]) {
      const merged = compact[i]! * 2;
      out.push(merged);
      gained += merged;
      i++;
    } else {
      out.push(compact[i]!);
    }
  }
  while (out.length < 4) out.push(0);
  const changed = out.some((v, idx) => v !== line[idx]);
  return { line: out, gained, changed };
}

export function slide2048Grid(
  gridInput: ReadonlyArray<number>,
  dir: Dir2048,
): { grid: number[]; gained: number; changed: boolean } {
  const g = gridInput.slice();
  let gained = 0;
  let changed = false;

  for (let k = 0; k < 4; k++) {
    let indices: number[];
    if (dir === 'L') indices = [k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 3];
    else if (dir === 'R') indices = [k * 4 + 3, k * 4 + 2, k * 4 + 1, k * 4];
    else if (dir === 'U') indices = [k, k + 4, k + 8, k + 12];
    else indices = [k + 12, k + 8, k + 4, k];

    const line = indices.map((i) => g[i]!);
    const res = slideLineLeft(line);
    if (res.changed) changed = true;
    gained += res.gained;
    indices.forEach((cellIdx, pos) => {
      g[cellIdx] = res.line[pos]!;
    });
  }
  return { grid: g, gained, changed };
}

export function hasAny2048Move(grid: ReadonlyArray<number>): boolean {
  if (grid.some((v) => v === 0)) return true;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const v = grid[r * 4 + c]!;
      if (c < 3 && grid[r * 4 + c + 1] === v) return true;
      if (r < 3 && grid[(r + 1) * 4 + c] === v) return true;
    }
  }
  return false;
}

function spawnFromQueue(grid: number[], spawnQueue: ReadonlyArray<{ slotPick: number; value: 2 | 4 }>, moveIdx: number): void {
  const empties = grid.map((v, i) => (v === 0 ? i : -1)).filter((i) => i >= 0);
  if (empties.length === 0) return;
  const entry = spawnQueue[moveIdx % spawnQueue.length]!;
  const chosenCell = empties[entry.slotPick % empties.length]!;
  grid[chosenCell] = entry.value;
}

function makeSpawnQueue(rng: RandomSource, len = 256): Array<{ slotPick: number; value: 2 | 4 }> {
  const q: Array<{ slotPick: number; value: 2 | 4 }> = [];
  for (let i = 0; i < len; i++) {
    q.push({
      slotPick: rng.int(0, 16),
      value: rng.int(0, 10) === 0 ? 4 : 2,
    });
  }
  return q;
}

export const battle2048Module: GameModule<Battle2048Config, Battle2048State, Battle2048Action> = {
  id: 'battle-2048',
  name: '2048 Battle',
  description: 'Merge matching tiles from equivalent starts to outscore family members.',
  version: '1.0.0',
  supportedModes: ['online_private', 'solo', 'offline'],
  minPlayers: 1,
  maxPlayers: 10,
  offlineCapable: true,
  instructions: [
    'Swipe or press arrow/WASD keys to slide all tiles in one direction.',
    'Matching tiles merge into double their value (e.g., 2+2=4, 4+4=8).',
    'In multiplayer, everyone starts with the exact same board and tile queue for fair competition!',
  ],
  defaultConfig: { targetTile: 2048 },
  configSchema: battle2048ConfigSchema,
  createInitialState(config, ctx) {
    const spawnQueue = makeSpawnQueue(ctx.rng, 256);
    const startGrid = Array<number>(16).fill(0);
    spawnFromQueue(startGrid, spawnQueue, 0);
    spawnFromQueue(startGrid, spawnQueue, 1);
    const startMax = Math.max(...startGrid);

    const boards: Record<string, Board2048PlayerState> = {};
    ctx.playerIds.forEach((p) => {
      boards[p] = {
        grid: startGrid.slice(),
        score: 0,
        maxTile: startMax,
        moves: 0,
        done: false,
        reachedTarget: false,
      };
    });

    return {
      state: {
        playerOrder: [...ctx.playerIds],
        targetTile: config.targetTile,
        spawnQueue,
        boards,
        winnerPlayerIds: [],
      },
      currentTurnPlayerId: null,
    };
  },
  validateAction(state, playerId, action) {
    const b = state.boards[playerId];
    if (!b) return { valid: false, reason: 'Player board not found.' };
    if (b.done) return { valid: false, reason: 'Your board is finished.' };
    if (action.type !== 'move') return { valid: false, reason: 'Invalid action.' };
    const test = slide2048Grid(b.grid, action.dir);
    if (!test.changed) return { valid: false, reason: 'No tiles can move that way.' };
    return { valid: true };
  },
  applyAction(state, playerId, action) {
    const b = state.boards[playerId]!;
    const slid = slide2048Grid(b.grid, action.dir);
    if (!slid.changed) {
      return { state, winnerPlayerIds: [], isDraw: false, completed: false, currentTurnPlayerId: null };
    }
    const nextGrid = slid.grid;
    const moves = b.moves + 1;
    spawnFromQueue(nextGrid, state.spawnQueue, moves + 1);
    const score = b.score + slid.gained;
    const maxTile = Math.max(...nextGrid);
    const reachedTarget = maxTile >= state.targetTile;
    const done = reachedTarget || !hasAny2048Move(nextGrid);

    const boards = {
      ...state.boards,
      [playerId]: { grid: nextGrid, score, maxTile, moves, done, reachedTarget },
    };

    const completed = reachedTarget || state.playerOrder.every((p) => boards[p]!.done);
    let winnerPlayerIds: string[] = [];
    if (completed) {
      if (reachedTarget) {
        winnerPlayerIds = [playerId];
      } else {
        const best = Math.max(...state.playerOrder.map((p) => boards[p]!.score));
        winnerPlayerIds = state.playerOrder.filter((p) => boards[p]!.score === best);
      }
    }

    return {
      state: { ...state, boards, winnerPlayerIds },
      winnerPlayerIds,
      isDraw: completed && winnerPlayerIds.length > 1,
      completed,
      currentTurnPlayerId: null,
    };
  },
};
