import { z } from 'zod';
import type { RandomSource } from '@vinodam/fairness';
import type { GameModule } from '@vinodam/game-engine';

export type LudoColor = 'red' | 'green' | 'yellow' | 'blue';

export const LUDO_COLORS: ReadonlyArray<LudoColor> = ['red', 'green', 'yellow', 'blue'];

/** Starting square on the 52-cell outer loop for each color */
export const LUDO_START_OFFSETS: Record<LudoColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

/** Safe squares on the 52-cell outer loop where tokens cannot be captured */
export const LUDO_SAFE_SQUARES: ReadonlyArray<number> = [0, 8, 13, 21, 26, 34, 39, 47];

/**
 * Relative token position:
 * -1 = inside home yard
 * 0..50 = outer shared ring (51 steps total from start square before turning home)
 * 51..55 = player's 5 colored home-column squares
 * 56 = finished (center home triangle!)
 */
export const LUDO_HOME_ENTRY = 51;
export const LUDO_FINISHED_POS = 56;

/**
 * Exact 15×15 board coordinates [row, col] for each of the 52 outer loop cells.
 * Red starts bottom-left of vertical arm? Standard clockwise Ludo cross:
 * Red yard = top-left (starts [6,1]), Green yard = top-right (starts [1,8]),
 * Yellow yard = bottom-right (starts [8,13]), Blue yard = bottom-left (starts [13,6]).
 */
export const LUDO_TRACK_COORDS: ReadonlyArray<readonly [number, number]> = [
  // 0..4 (Red arm going right)
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  // 5..10 (up into Green arm)
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  // 11..12 (top turn)
  [0, 7], [0, 8],
  // 13..17 (Green starts [1,8], going down)
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  // 18..23 (right into Yellow arm)
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  // 24..25 (right turn)
  [7, 14], [8, 14],
  // 26..30 (Yellow starts [8,13], going left)
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  // 31..36 (down into Blue arm)
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  // 37..38 (bottom turn)
  [14, 7], [14, 6],
  // 39..43 (Blue starts [13,6], going up)
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  // 44..49 (left into Red arm)
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  // 50..51 (left turn leading back to [6,1] — Red turns into [7,1] after 50)
  [7, 0], [6, 0],
];

export const LUDO_HOME_COLUMNS: Record<LudoColor, ReadonlyArray<readonly [number, number]>> = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
};

export const LUDO_YARD_COORDS: Record<LudoColor, ReadonlyArray<readonly [number, number]>> = {
  red: [[2, 2], [2, 3], [3, 2], [3, 3]],
  green: [[2, 11], [2, 12], [3, 11], [3, 12]],
  yellow: [[11, 11], [11, 12], [12, 11], [12, 12]],
  blue: [[11, 2], [11, 3], [12, 2], [12, 3]],
};

export const LUDO_FINISH_COORDS: Record<LudoColor, readonly [number, number]> = {
  red: [7, 6],
  green: [6, 7],
  yellow: [7, 8],
  blue: [8, 7],
};

export const ludoConfigSchema = z.object({
  tokensPerPlayer: z.union([z.literal(2), z.literal(4)]).default(4),
  requireSixToExit: z.boolean().default(true),
  forfeitOnThreeSixes: z.boolean().default(true),
});

export type LudoConfig = z.infer<typeof ludoConfigSchema>;

export interface LudoState {
  playerOrder: string[];
  colors: Record<string, LudoColor>;
  /** For each playerId: array of token relative positions (-1 yard, 0..50 track, 51..55 home col, 56 done) */
  tokens: Record<string, number[]>;
  tokensPerPlayer: number;
  currentTurnPlayerId: string;
  phase: 'roll' | 'move';
  lastDice: number | null;
  consecutiveSixes: number;
  movableTokenIndices: number[];
  rankings: string[];
  lastEvent: string;
  movesCount: number;
  winnerPlayerId: string | null;
  log: string[];
}

export type LudoAction = { type: 'roll' } | { type: 'move'; tokenIndex: number };

export function toAbsoluteTrackSquare(color: LudoColor, relPos: number): number | null {
  if (relPos < 0 || relPos >= LUDO_HOME_ENTRY) return null;
  return (LUDO_START_OFFSETS[color] + relPos) % 52;
}

export function getTokenBoardCoord(
  color: LudoColor,
  relPos: number,
  tokenIndex: number,
): readonly [number, number] {
  if (relPos === -1) return LUDO_YARD_COORDS[color][tokenIndex % 4]!;
  if (relPos === LUDO_FINISHED_POS) return LUDO_FINISH_COORDS[color];
  if (relPos >= LUDO_HOME_ENTRY) {
    const colIdx = Math.min(4, relPos - LUDO_HOME_ENTRY);
    return LUDO_HOME_COLUMNS[color][colIdx]!;
  }
  const abs = toAbsoluteTrackSquare(color, relPos)!;
  return LUDO_TRACK_COORDS[abs]!;
}

export function computeMovableTokens(
  playerTokens: ReadonlyArray<number>,
  dice: number,
  requireSixToExit: boolean,
): number[] {
  const movable: number[] = [];
  for (let i = 0; i < playerTokens.length; i++) {
    const pos = playerTokens[i]!;
    if (pos === LUDO_FINISHED_POS) continue;
    if (pos === -1) {
      if (!requireSixToExit || dice === 6) movable.push(i);
    } else if (pos + dice <= LUDO_FINISHED_POS) {
      movable.push(i);
    }
  }
  return movable;
}

function nextActivePlayer(state: LudoState, fromPlayerId: string): string {
  const idx = state.playerOrder.indexOf(fromPlayerId);
  for (let step = 1; step <= state.playerOrder.length; step++) {
    const cand = state.playerOrder[(idx + step) % state.playerOrder.length]!;
    if (!state.rankings.includes(cand)) return cand;
  }
  return fromPlayerId;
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

export const ludoModule: GameModule<LudoConfig, LudoState, LudoAction> = {
  id: 'ludo',
  name: 'Ludo',
  description: 'Classic four-player race around the board with safe zones, captures, and extra rolls.',
  version: '1.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 1,
  maxPlayers: 4,
  offlineCapable: true,
  instructions: [
    'Roll the die and bring all your tokens around the 52-square track into the center home.',
    'Roll a 6 to move a token out of the yard. Rolling a 6, capturing an opponent, or finishing a token earns an extra roll.',
    'Star squares are safe zones — tokens on safe squares cannot be captured.',
    'Exact roll is required to land in the center home triangle.',
  ],
  defaultConfig: { tokensPerPlayer: 4, requireSixToExit: true, forfeitOnThreeSixes: true },
  configSchema: ludoConfigSchema,
  createInitialState(config, ctx) {
    const players = ctx.playerIds.slice(0, 4);
    if (players.length === 1) players.push('Bot-Green');
    const colors: Record<string, LudoColor> = {};
    const tokens: Record<string, number[]> = {};
    const palette: LudoColor[] =
      players.length === 2 ? ['red', 'yellow'] : ['red', 'green', 'yellow', 'blue'];
    players.forEach((pid, i) => {
      colors[pid] = palette[i] ?? LUDO_COLORS[i % 4]!;
      tokens[pid] = Array<number>(config.tokensPerPlayer).fill(-1);
    });
    const first = players[0]!;
    return {
      state: {
        playerOrder: players,
        colors,
        tokens,
        tokensPerPlayer: config.tokensPerPlayer,
        currentTurnPlayerId: first,
        phase: 'roll',
        lastDice: null,
        consecutiveSixes: 0,
        movableTokenIndices: [],
        rankings: [],
        lastEvent: 'Tap Roll Dice to start!',
        movesCount: 0,
        winnerPlayerId: null,
        log: ['Game started!'],
      },
      currentTurnPlayerId: first,
    };
  },
  validateAction(state, playerId, action) {
    if (state.winnerPlayerId) return { valid: false, reason: 'Game has already ended.' };
    if (state.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Wait for your turn.' };
    if (action.type === 'roll') {
      if (state.phase !== 'roll') return { valid: false, reason: 'Select a token to move first.' };
      return { valid: true };
    }
    if (action.type === 'move') {
      if (state.phase !== 'move') return { valid: false, reason: 'Roll the die first.' };
      if (!state.movableTokenIndices.includes(action.tokenIndex)) {
        return { valid: false, reason: 'That token cannot move with the current roll.' };
      }
      return { valid: true };
    }
    return { valid: false, reason: 'Unknown Ludo action.' };
  },
  applyAction(state, playerId, action, config, rngArg) {
    const rng = rngArg ?? pickDefaultRng();
    const color = state.colors[playerId]!;

    if (action.type === 'roll') {
      const dice = rng.int(1, 7);
      const nextSixes = dice === 6 ? state.consecutiveSixes + 1 : 0;
      if (config.forfeitOnThreeSixes && nextSixes >= 3) {
        const nextTurn = nextActivePlayer(state, playerId);
        const msg = `Three 6s in a row! ${color.toUpperCase()} forfeits turn.`;
        return {
          state: {
            ...state,
            lastDice: dice,
            consecutiveSixes: 0,
            phase: 'roll',
            movableTokenIndices: [],
            currentTurnPlayerId: nextTurn,
            lastEvent: msg,
            movesCount: state.movesCount + 1,
            log: [msg, ...state.log].slice(0, 12),
          },
          winnerPlayerIds: [],
          isDraw: false,
          completed: false,
          currentTurnPlayerId: nextTurn,
        };
      }

      const movable = computeMovableTokens(state.tokens[playerId]!, dice, config.requireSixToExit);
      if (movable.length === 0) {
        const nextTurn = dice === 6 ? playerId : nextActivePlayer(state, playerId);
        const msg = `${color.toUpperCase()} rolled ${dice} — no moves available.`;
        return {
          state: {
            ...state,
            lastDice: dice,
            consecutiveSixes: dice === 6 ? nextSixes : 0,
            phase: 'roll',
            movableTokenIndices: [],
            currentTurnPlayerId: nextTurn,
            lastEvent: msg,
            movesCount: state.movesCount + 1,
            log: [msg, ...state.log].slice(0, 12),
          },
          winnerPlayerIds: [],
          isDraw: false,
          completed: false,
          currentTurnPlayerId: nextTurn,
        };
      }

      const msg = `${color.toUpperCase()} rolled ${dice}! Choose a token.`;
      return {
        state: {
          ...state,
          lastDice: dice,
          consecutiveSixes: nextSixes,
          phase: 'move',
          movableTokenIndices: movable,
          lastEvent: msg,
          movesCount: state.movesCount + 1,
          log: [msg, ...state.log].slice(0, 12),
        },
        winnerPlayerIds: [],
        isDraw: false,
        completed: false,
        currentTurnPlayerId: playerId,
      };
    }

    // Move action
    const dice = state.lastDice ?? 1;
    const nextTokens: Record<string, number[]> = {};
    for (const pid of state.playerOrder) nextTokens[pid] = state.tokens[pid]!.slice();

    const curPos = nextTokens[playerId]![action.tokenIndex]!;
    const newPos = curPos === -1 ? 0 : curPos + dice;
    nextTokens[playerId]![action.tokenIndex] = newPos;

    let captured = false;
    let finishedToken = newPos === LUDO_FINISHED_POS;
    let eventMsg = `${color.toUpperCase()} moved token ${action.tokenIndex + 1} by ${dice}.`;

    if (curPos === -1) {
      eventMsg = `${color.toUpperCase()} brought token ${action.tokenIndex + 1} onto the board!`;
    } else if (finishedToken) {
      eventMsg = `🏁 ${color.toUpperCase()} brought token ${action.tokenIndex + 1} HOME!`;
    }

    // Check captures on non-safe outer track squares
    const destAbs = toAbsoluteTrackSquare(color, newPos);
    if (destAbs !== null && !LUDO_SAFE_SQUARES.includes(destAbs)) {
      for (const oppId of state.playerOrder) {
        if (oppId === playerId) continue;
        const oppColor = state.colors[oppId]!;
        const oppArr = nextTokens[oppId]!;
        for (let t = 0; t < oppArr.length; t++) {
          const oppAbs = toAbsoluteTrackSquare(oppColor, oppArr[t]!);
          if (oppAbs === destAbs) {
            oppArr[t] = -1;
            captured = true;
            eventMsg = `💥 ${color.toUpperCase()} captured ${oppColor.toUpperCase()}! Extra roll!`;
          }
        }
      }
    }

    const allDone = nextTokens[playerId]!.every((p) => p === LUDO_FINISHED_POS);
    const rankings =
      allDone && !state.rankings.includes(playerId)
        ? [...state.rankings, playerId]
        : state.rankings;
    const winnerPlayerId = rankings[0] ?? null;
    const completed = Boolean(winnerPlayerId);

    const extraRoll = !completed && (dice === 6 || captured || finishedToken);
    const nextTurn = completed
      ? playerId
      : extraRoll
        ? playerId
        : nextActivePlayer({ ...state, rankings }, playerId);

    return {
      state: {
        ...state,
        tokens: nextTokens,
        phase: 'roll',
        movableTokenIndices: [],
        consecutiveSixes: extraRoll && dice === 6 ? state.consecutiveSixes : 0,
        currentTurnPlayerId: nextTurn,
        rankings,
        winnerPlayerId,
        lastEvent: completed ? `🎉 ${color.toUpperCase()} wins Ludo!` : eventMsg,
        movesCount: state.movesCount + 1,
        log: [eventMsg, ...state.log].slice(0, 12),
      },
      winnerPlayerIds: winnerPlayerId ? [winnerPlayerId] : [],
      isDraw: false,
      completed,
      currentTurnPlayerId: completed ? null : nextTurn,
    };
  },
  getBotAction(state, botPlayerId, difficulty, _config, rng) {
    if (state.currentTurnPlayerId !== botPlayerId || state.winnerPlayerId) return null;
    if (state.phase === 'roll') return { type: 'roll' };
    const dice = state.lastDice ?? 1;
    const color = state.colors[botPlayerId]!;
    const myTokens = state.tokens[botPlayerId]!;
    const movable = state.movableTokenIndices;
    if (movable.length === 0) return null;

    if (difficulty === 'easy') {
      return { type: 'move', tokenIndex: movable[rng.int(0, movable.length)]! };
    }

    let bestIdx = movable[0]!;
    let bestScore = -9999;

    for (const idx of movable) {
      const cur = myTokens[idx]!;
      const next = cur === -1 ? 0 : cur + dice;
      let score = next * 1.2;

      if (next === LUDO_FINISHED_POS) score += difficulty === 'difficult' ? 350 : 220;
      if (next >= LUDO_HOME_ENTRY) score += difficulty === 'difficult' ? 95 : 50;
      if (cur === -1) score += difficulty === 'difficult' ? 120 : 80;

      const abs = toAbsoluteTrackSquare(color, next);
      if (abs !== null) {
        if (LUDO_SAFE_SQUARES.includes(abs)) {
          score += difficulty === 'difficult' ? 65 : 35;
        } else {
          // Check capture opportunity
          let canCapture = false;
          let dangerAhead = 0;
          for (const opp of state.playerOrder) {
            if (opp === botPlayerId) continue;
            const oppCol = state.colors[opp]!;
            for (const op of state.tokens[opp]!) {
              const oppAbs = toAbsoluteTrackSquare(oppCol, op);
              if (oppAbs === null) continue;
              if (oppAbs === abs) canCapture = true;
              // For Hard/Difficult, penalize stopping 1-6 squares ahead of an opponent!
              const distBehind = (abs - oppAbs + 52) % 52;
              if (distBehind >= 1 && distBehind <= 6) {
                dangerAhead += difficulty === 'difficult' ? 45 : difficulty === 'hard' ? 25 : 0;
              }
            }
          }
          if (canCapture) score += difficulty === 'difficult' ? 260 : difficulty === 'hard' ? 180 : 120;
          score -= dangerAhead;
        }
      }

      // Bonus for escaping an opponent chasing our current square!
      const curAbs = toAbsoluteTrackSquare(color, cur);
      if (curAbs !== null && !LUDO_SAFE_SQUARES.includes(curAbs) && (difficulty === 'hard' || difficulty === 'difficult')) {
        for (const opp of state.playerOrder) {
          if (opp === botPlayerId) continue;
          const oppCol = state.colors[opp]!;
          for (const op of state.tokens[opp]!) {
            const oppAbs = toAbsoluteTrackSquare(oppCol, op);
            if (oppAbs === null) continue;
            const d = (curAbs - oppAbs + 52) % 52;
            if (d >= 1 && d <= 6) score += difficulty === 'difficult' ? 55 : 30;
          }
        }
      }

      score += difficulty === 'medium' ? rng.int(0, 45) : rng.int(0, 4);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    }
    return { type: 'move', tokenIndex: bestIdx };
  },
};
