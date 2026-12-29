import type { z } from 'zod';
import type { RandomSource } from '@vinodam/fairness';
import type { GameId, GamingMode, RoomStatus } from '@vinodam/shared-types';

/**
 * Explicit Room Lifecycle State Machine
 */
export const ROOM_TRANSITIONS: Record<RoomStatus, ReadonlyArray<RoomStatus>> = {
  CREATED: ['LOBBY', 'CLOSED'],
  LOBBY: ['CONFIGURING', 'READY', 'IN_PROGRESS', 'CLOSED'],
  CONFIGURING: ['LOBBY', 'READY', 'IN_PROGRESS', 'CLOSED'],
  READY: ['CONFIGURING', 'LOBBY', 'IN_PROGRESS', 'CLOSED'],
  IN_PROGRESS: ['PAUSED', 'COMPLETED', 'LOBBY', 'CLOSED'],
  PAUSED: ['IN_PROGRESS', 'COMPLETED', 'LOBBY', 'CLOSED'],
  COMPLETED: ['LOBBY', 'CONFIGURING', 'READY', 'IN_PROGRESS', 'CLOSED'],
  CLOSED: [],
};

export function canTransitionRoom(from: RoomStatus, to: RoomStatus): boolean {
  return ROOM_TRANSITIONS[from].includes(to);
}

export function assertRoomTransition(from: RoomStatus, to: RoomStatus): void {
  if (!canTransitionRoom(from, to)) {
    throw new Error(`Invalid room state transition: ${from} -> ${to}`);
  }
}

export type ActiveGameStatus = 'IN_PROGRESS' | 'PAUSED' | 'COMPLETED' | 'CANCELLED';

export const GAME_TRANSITIONS: Record<ActiveGameStatus, ReadonlyArray<ActiveGameStatus>> = {
  IN_PROGRESS: ['PAUSED', 'COMPLETED', 'CANCELLED'],
  PAUSED: ['IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

export function canTransitionGame(from: ActiveGameStatus, to: ActiveGameStatus): boolean {
  return GAME_TRANSITIONS[from].includes(to);
}

export function assertGameTransition(from: ActiveGameStatus, to: ActiveGameStatus): void {
  if (!canTransitionGame(from, to)) {
    throw new Error(`Invalid game state transition: ${from} -> ${to}`);
  }
}

/**
 * Shared GameModule Contract — every turn/session game implements this interface
 * independently of React, Express, DOM, or database APIs.
 */
export interface GameModuleContext {
  playerIds: ReadonlyArray<string>;
  rng: RandomSource;
  nowIso: string;
}

export interface GameActionResult<TState> {
  state: TState;
  winnerPlayerIds: string[];
  isDraw: boolean;
  completed: boolean;
  currentTurnPlayerId: string | null;
}

export interface GameModule<TConfig = Record<string, unknown>, TState = Record<string, unknown>, TAction = Record<string, unknown>> {
  id: GameId;
  name: string;
  description: string;
  version: string;
  supportedModes: ReadonlyArray<GamingMode>;
  minPlayers: number;
  maxPlayers: number;
  offlineCapable: boolean;
  instructions: ReadonlyArray<string>;
  defaultConfig: TConfig;
  configSchema: z.ZodType<TConfig, z.ZodTypeDef, unknown>;
  createInitialState: (config: TConfig, ctx: GameModuleContext) => {
    state: TState;
    currentTurnPlayerId: string | null;
  };
  validateAction: (state: TState, playerId: string, action: TAction, config: TConfig) => {
    valid: boolean;
    reason?: string;
  };
  applyAction: (
    state: TState,
    playerId: string,
    action: TAction,
    config: TConfig,
    rng?: RandomSource,
    /** The time on the clock that `deadline` is measured against */
    now?: number,
  ) => GameActionResult<TState>;
  /** When the game moves on by itself, whoever is playing, or null if it waits for the players */
  deadline?: (state: TState) => number | null;
  onDeadline?: (state: TState, config: TConfig, now: number) => GameActionResult<TState>;
  sanitizeStateForPlayer?: (state: TState, playerId: string) => unknown;
  getBotAction?: (
    state: TState,
    botPlayerId: string,
    difficulty: 'easy' | 'medium' | 'hard' | 'difficult',
    config: TConfig,
    rng: RandomSource,
  ) => TAction | null;
}

export class GameRegistry {
  private readonly modules = new Map<GameId, GameModule<unknown, unknown, unknown>>();

  register<TConfig, TState, TAction>(mod: GameModule<TConfig, TState, TAction>): void {
    if (this.modules.has(mod.id)) {
      throw new Error(`Game module "${mod.id}" is already registered`);
    }
    this.modules.set(mod.id, mod as GameModule<unknown, unknown, unknown>);
  }

  get(id: GameId): GameModule<unknown, unknown, unknown> | undefined {
    return this.modules.get(id);
  }

  has(id: GameId): boolean {
    return this.modules.has(id);
  }

  list(): Array<GameModule<unknown, unknown, unknown>> {
    return Array.from(this.modules.values());
  }
}
export * from './rounds.js';
