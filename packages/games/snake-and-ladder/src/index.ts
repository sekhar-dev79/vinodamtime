import { z } from 'zod';
import type { RandomSource } from '@vinodam/fairness';
import type { GameModule } from '@vinodam/game-engine';

export const CLASSIC_LADDERS: Record<number, number> = {
  4: 14,
  9: 31,
  20: 38,
  28: 84,
  40: 59,
  51: 67,
  63: 81,
  71: 91,
};

export const CLASSIC_SNAKES: Record<number, number> = {
  17: 7,
  54: 34,
  62: 19,
  64: 60,
  87: 24,
  93: 73,
  95: 75,
  99: 78,
};

export const SNAKE_PLAYER_COLORS = ['#DC2626', '#2563EB', '#16A34A', '#D97706', '#9333EA', '#0D9488'] as const;
export const SNAKE_PLAYER_SYMBOLS = ['●', '▲', '■', '◆', '★', '⬟'] as const;

export type SnakeLadderBoard = 'classic' | 'towers' | 'surprise';

/** Fewer, longer snakes and ladders: big swings either way */
const TOWER_LADDERS: Record<number, number> = { 3: 38, 13: 46, 27: 76, 42: 81, 58: 79 };
const TOWER_SNAKES: Record<number, number> = { 36: 5, 55: 14, 74: 29, 89: 51, 98: 40 };

export const snakeLadderConfigSchema = z.object({
  board: z.enum(['classic', 'towers', 'surprise']).default('classic'),
  /** A roll that is too big for 100: stay put, count back from 100, or finish anyway */
  overshoot: z.enum(['stay', 'bounce', 'finish']).default('stay'),
  /** What brings a pawn onto the board */
  startOn: z.enum(['any', 'six']).default('any'),
  bonusOnSix: z.boolean().default(true),
  forfeitOnThreeSixes: z.boolean().default(true),
});

export type SnakeLadderConfig = z.infer<typeof snakeLadderConfigSchema>;

/** Everything a screen needs to replay the last roll */
export interface SnakeLadderEvent {
  playerId: string;
  dice: number;
  from: number;
  /** Squares stepped on, one by one. Empty when the pawn could not move. */
  path: number[];
  jump: { kind: 'snake' | 'ladder'; to: number } | null;
  outcome: 'move' | 'too-many' | 'needs-six' | 'three-sixes';
  again: boolean;
}

export interface SnakeLadderState {
  playerOrder: string[];
  /** Position 0 = off board waiting to start; 1..100 = square on board */
  positions: Record<string, number>;
  ladders: Record<number, number>;
  snakes: Record<number, number>;
  currentTurnPlayerId: string;
  lastDice: number | null;
  consecutiveSixes: number;
  lastEventKind: 'start' | 'normal' | 'ladder' | 'snake' | 'bounce' | 'finish' | 'forfeit';
  event: SnakeLadderEvent | null;
  winnerPlayerId: string | null;
  movesCount: number;
  climbs: Record<string, number>;
  slides: Record<string, number>;
}

export interface SnakeLadderAction {
  type: 'roll';
}

/** Convert square 1..100 into 0-indexed [rowFromTop, colFromLeft] on standard boustrophedon board */
export function squareToGridCoord(square: number): readonly [number, number] {
  const clamped = Math.max(1, Math.min(100, square));
  const zero = clamped - 1;
  const rowFromBottom = Math.floor(zero / 10);
  const colInRow = zero % 10;
  const col = rowFromBottom % 2 === 0 ? colInRow : 9 - colInRow;
  return [9 - rowFromBottom, col];
}

/** Two straight lines cross? Used to keep a made-up board readable. */
function crosses(a: readonly [number, number], b: readonly [number, number]): boolean {
  const [p, q, r, s] = [a[0], a[1], b[0], b[1]].map(squareToGridCoord) as [readonly [number, number], readonly [number, number], readonly [number, number], readonly [number, number]];
  const turn = (u: readonly [number, number], v: readonly [number, number], w: readonly [number, number]) =>
    Math.sign((v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]));
  return turn(p, q, r) !== turn(p, q, s) && turn(r, s, p) !== turn(r, s, q);
}

/** A new board every match: seven snakes, seven ladders, no two sharing a square, as few crossings as we can find */
export function makeSurpriseBoard(rng: RandomSource): { ladders: Record<number, number>; snakes: Record<number, number> } {
  let best: Array<readonly [number, number]> = [];
  let fewest = Infinity;
  for (let attempt = 0; attempt < 24; attempt++) {
    const used = new Set([1, 100]);
    const links: Array<readonly [number, number]> = [];
    while (links.length < 14) {
      const climbs = links.length < 7;
      const low = rng.int(2, 80);
      const high = low + rng.int(9, 48);
      if (high > 98 || Math.floor((low - 1) / 10) === Math.floor((high - 1) / 10) || used.has(low) || used.has(high)) continue;
      used.add(low).add(high);
      links.push(climbs ? [low, high] : [high, low]);
    }
    const count = links.reduce((n, a, i) => n + links.slice(i + 1).filter((b) => crosses(a, b)).length, 0);
    if (count < fewest) {
      fewest = count;
      best = links;
    }
  }
  return { ladders: Object.fromEntries(best.slice(0, 7)), snakes: Object.fromEntries(best.slice(7)) };
}

export const snakeLadderModule: GameModule<SnakeLadderConfig, SnakeLadderState, SnakeLadderAction> = {
  id: 'snake-and-ladder',
  name: 'Snake & Ladder',
  description: 'Climb ladders and dodge snakes on a 100-square board, for up to six players.',
  version: '2.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 1,
  maxPlayers: 6,
  offlineCapable: true,
  instructions: [
    'Take turns rolling the die to advance from square 1 to 100.',
    'Land on the foot of a ladder to climb it.',
    'Land on a snake’s head and you slide down to its tail.',
    'First to reach square 100 wins.',
  ],
  defaultConfig: { board: 'classic', overshoot: 'stay', startOn: 'any', bonusOnSix: true, forfeitOnThreeSixes: true },
  configSchema: snakeLadderConfigSchema,
  createInitialState(config, ctx) {
    const players = ctx.playerIds.slice(0, 6);
    if (players.length === 1) players.push('Bot');
    const zero = () => Object.fromEntries(players.map((p) => [p, 0]));
    const links =
      config.board === 'surprise' ? makeSurpriseBoard(ctx.rng)
      : config.board === 'towers' ? { ladders: { ...TOWER_LADDERS }, snakes: { ...TOWER_SNAKES } }
      : { ladders: { ...CLASSIC_LADDERS }, snakes: { ...CLASSIC_SNAKES } };
    return {
      state: {
        playerOrder: players, positions: zero(), ...links, currentTurnPlayerId: players[0]!, lastDice: null, consecutiveSixes: 0,
        lastEventKind: 'start', event: null, winnerPlayerId: null, movesCount: 0, climbs: zero(), slides: zero(),
      },
      currentTurnPlayerId: players[0]!,
    };
  },
  validateAction(state, playerId, action) {
    if (state.winnerPlayerId) return { valid: false, reason: 'The game is over.' };
    if (state.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Wait for your turn.' };
    if (action.type !== 'roll') return { valid: false, reason: 'Invalid action.' };
    return { valid: true };
  },
  applyAction(state, playerId, _action, config, rng) {
    const dice = rng!.int(1, 7);
    const from = state.positions[playerId] ?? 0;
    const nextUp = state.playerOrder[(state.playerOrder.indexOf(playerId) + 1) % state.playerOrder.length]!;
    const sixes = dice === 6 ? state.consecutiveSixes + 1 : 0;

    let outcome: SnakeLadderEvent['outcome'] = 'move';
    const path: number[] = [];
    if (config.forfeitOnThreeSixes && sixes >= 3) outcome = 'three-sixes';
    else if (from === 0 && config.startOn === 'six' && dice !== 6) outcome = 'needs-six';
    else if (from === 0 && config.startOn === 'six') path.push(1);
    else if (from + dice > 100 && config.overshoot === 'stay') outcome = 'too-many';
    else {
      for (let i = 1; i <= dice; i++) {
        const sq = from + i;
        if (sq > 100 && config.overshoot === 'finish') break;
        path.push(sq > 100 ? 200 - sq : sq);
      }
    }

    const landed = path.at(-1) ?? from;
    const up = path.length ? state.ladders[landed] : undefined;
    const down = path.length ? state.snakes[landed] : undefined;
    const jump = up ? { kind: 'ladder' as const, to: up } : down ? { kind: 'snake' as const, to: down } : null;
    const position = jump?.to ?? landed;
    const won = position === 100;
    const again = !won && outcome !== 'three-sixes' && config.bonusOnSix && dice === 6;
    const turn = won || again ? playerId : nextUp;
    const bump = (r: Record<string, number>, yes: boolean) => (yes ? { ...r, [playerId]: (r[playerId] ?? 0) + 1 } : r);
    return {
      state: {
        ...state,
        positions: { ...state.positions, [playerId]: position },
        lastDice: dice,
        consecutiveSixes: again ? sixes : 0,
        currentTurnPlayerId: turn,
        lastEventKind: won ? 'finish' : outcome === 'three-sixes' ? 'forfeit' : outcome === 'move' ? (jump?.kind ?? 'normal') : 'bounce',
        event: { playerId, dice, from, path, jump, outcome, again },
        winnerPlayerId: won ? playerId : null,
        movesCount: state.movesCount + 1,
        climbs: bump(state.climbs, jump?.kind === 'ladder'),
        slides: bump(state.slides, jump?.kind === 'snake'),
      },
      winnerPlayerIds: won ? [playerId] : [],
      isDraw: false,
      completed: won,
      currentTurnPlayerId: won ? null : turn,
    };
  },
  getBotAction(state, botId) {
    if (state.winnerPlayerId || state.currentTurnPlayerId !== botId) return null;
    return { type: 'roll' };
  },
};
