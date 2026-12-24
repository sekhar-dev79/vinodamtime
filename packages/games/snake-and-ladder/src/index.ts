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

export const snakeLadderConfigSchema = z.object({
  exactFinish: z.boolean().default(true),
  bonusOnSix: z.boolean().default(true),
  forfeitOnThreeSixes: z.boolean().default(true),
});

export type SnakeLadderConfig = z.infer<typeof snakeLadderConfigSchema>;

export interface SnakeLadderState {
  playerOrder: string[];
  /** Position 0 = off board waiting to start; 1..100 = square on board */
  positions: Record<string, number>;
  ladders: Record<number, number>;
  snakes: Record<number, number>;
  currentTurnPlayerId: string;
  lastDice: number | null;
  consecutiveSixes: number;
  lastEvent: string;
  lastEventKind: 'start' | 'normal' | 'ladder' | 'snake' | 'bounce' | 'finish' | 'forfeit';
  winnerPlayerId: string | null;
  movesCount: number;
  log: string[];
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

function pickDefaultRng(): RandomSource {
  return {
    int(min: number, maxExclusive: number): number {
      const span = maxExclusive - min;
      const limit = Math.floor(0x100000000 / span) * span;
      const buf = new Uint32Array(1);
      while (true) {
        globalThis.crypto.getRandomValues(buf);
        const val = buf[0]!;
        if (val < limit) return min + (val % span);
      }
    },
  };
}

export const snakeLadderModule: GameModule<SnakeLadderConfig, SnakeLadderState, SnakeLadderAction> = {
  id: 'snake-and-ladder',
  name: 'Snake & Ladder',
  description: 'Climb ladders and watch out for snakes on a 100-square classic board.',
  version: '1.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 1,
  maxPlayers: 6,
  offlineCapable: true,
  instructions: [
    'Take turns rolling the die to advance from square 1 to 100.',
    'Land on the base of a ladder to climb straight up!',
    'Land on a snake’s head and slide down to its tail.',
    'First player to reach square 100 exactly wins the game.',
  ],
  defaultConfig: { exactFinish: true, bonusOnSix: true, forfeitOnThreeSixes: true },
  configSchema: snakeLadderConfigSchema,
  createInitialState(_config, ctx) {
    const players = ctx.playerIds.slice(0, 6);
    if (players.length === 1) players.push('Bot');
    const positions: Record<string, number> = {};
    players.forEach((p) => { positions[p] = 0; });
    const first = players[0]!;
    return {
      state: {
        playerOrder: players,
        positions,
        ladders: { ...CLASSIC_LADDERS },
        snakes: { ...CLASSIC_SNAKES },
        currentTurnPlayerId: first,
        lastDice: null,
        consecutiveSixes: 0,
        lastEvent: 'Roll the die to begin your climb!',
        lastEventKind: 'start',
        winnerPlayerId: null,
        movesCount: 0,
        log: ['Game ready!'],
      },
      currentTurnPlayerId: first,
    };
  },
  validateAction(state, playerId, action) {
    if (state.winnerPlayerId) return { valid: false, reason: 'Game already finished.' };
    if (state.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Wait for your turn.' };
    if (action.type !== 'roll') return { valid: false, reason: 'Invalid action.' };
    return { valid: true };
  },
  applyAction(state, playerId, _action, config, rngArg) {
    const rng = rngArg ?? pickDefaultRng();
    const dice = rng.int(1, 7);
    const cur = state.positions[playerId] ?? 0;
    const nextIdx = (state.playerOrder.indexOf(playerId) + 1) % state.playerOrder.length;
    const defaultNextTurn = state.playerOrder[nextIdx]!;

    const nextSixes = dice === 6 ? state.consecutiveSixes + 1 : 0;
    if (config.forfeitOnThreeSixes && nextSixes >= 3) {
      const msg = `Three 6s in a row! ${playerId} forfeits turn.`;
      return {
        state: {
          ...state,
          lastDice: dice,
          consecutiveSixes: 0,
          currentTurnPlayerId: defaultNextTurn,
          lastEvent: msg,
          lastEventKind: 'forfeit',
          movesCount: state.movesCount + 1,
          log: [msg, ...state.log].slice(0, 12),
        },
        winnerPlayerIds: [],
        isDraw: false,
        completed: false,
        currentTurnPlayerId: defaultNextTurn,
      };
    }

    let nextPos = cur + dice;
    let kind: SnakeLadderState['lastEventKind'] = 'normal';
    let msg = `${playerId} rolled ${dice}: ${cur} → ${Math.min(100, nextPos)}.`;

    if (nextPos > 100) {
      if (config.exactFinish) {
        nextPos = cur;
        kind = 'bounce';
        msg = `${playerId} rolled ${dice} (needs exact ${100 - cur} to finish).`;
      } else {
        nextPos = 100;
      }
    }

    if (state.ladders[nextPos]) {
      const top = state.ladders[nextPos]!;
      msg = `🪜 Ladder! ${playerId} rolled ${dice}: ${cur} → ${nextPos} → climbed to ${top}!`;
      nextPos = top;
      kind = 'ladder';
    } else if (state.snakes[nextPos]) {
      const tail = state.snakes[nextPos]!;
      msg = `🐍 Snake! ${playerId} rolled ${dice}: ${cur} → ${nextPos} → slid to ${tail}!`;
      nextPos = tail;
      kind = 'snake';
    }

    const won = nextPos === 100;
    if (won) {
      kind = 'finish';
      msg = `🏆 ${playerId} rolled ${dice} and reached 100!`;
    }

    const bonusTurn = !won && config.bonusOnSix && dice === 6;
    const nextTurn = won ? playerId : bonusTurn ? playerId : defaultNextTurn;

    return {
      state: {
        ...state,
        positions: { ...state.positions, [playerId]: nextPos },
        lastDice: dice,
        consecutiveSixes: bonusTurn ? nextSixes : 0,
        currentTurnPlayerId: nextTurn,
        lastEvent: bonusTurn ? `${msg} Extra roll!` : msg,
        lastEventKind: kind,
        winnerPlayerId: won ? playerId : null,
        movesCount: state.movesCount + 1,
        log: [msg, ...state.log].slice(0, 12),
      },
      winnerPlayerIds: won ? [playerId] : [],
      isDraw: false,
      completed: won,
      currentTurnPlayerId: won ? null : nextTurn,
    };
  },
  getBotAction(state, botId) {
    if (state.winnerPlayerId || state.currentTurnPlayerId !== botId) return null;
    return { type: 'roll' };
  },
};
