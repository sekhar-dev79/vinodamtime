import { z } from 'zod';
import type { GameModule } from '@vinodam/game-engine';
import { planCarromShot } from './bot.js';
import {
  CARROM_COIN_RADIUS, CARROM_FRICTION, createInitialCarromRack, isLegalBaseline, simulateCarromShot,
  type CarromBoardSpeed, type CarromCoinKind, type CarromDisc, type CarromSeat, type CarromShot,
} from './physics.js';

export * from './physics.js';

export type CarromGameStyle = 'classic' | 'freestyle' | 'disc-pool';
export type CarromSide = 'white' | 'black';

export const carromConfigSchema = z.object({
  gameStyle: z.enum(['classic', 'freestyle', 'disc-pool']).default('classic'),
  /** Points needed in freestyle */
  targetScore: z.number().int().min(50).max(300).default(120),
  boardSpeed: z.enum(['slow', 'normal', 'fast']).default('normal'),
});
export type CarromConfig = z.infer<typeof carromConfigSchema>;

export const FREESTYLE_POINTS: Record<CarromCoinKind, number> = { white: 20, black: 10, queen: 50 };

export interface CarromLastShot {
  shooterId: string;
  seat: CarromSeat;
  shot: CarromShot;
  pocketed: CarromCoinKind[];
  strikerPocketed: boolean;
  /** Coins put back in the centre after the shot */
  returned: string[];
  tone: 'plain' | 'good' | 'queen' | 'foul' | 'win';
}

export interface CarromState {
  playerOrder: string[];
  seats: Record<string, CarromSeat>;
  /** Colour each player shoots for. Partners in a four-player game share one. */
  sides: Record<string, CarromSide>;
  gameStyle: CarromGameStyle;
  boardSpeed: CarromBoardSpeed;
  targetScore: number;
  coins: CarromDisc[];
  /** Coins cleared by the player's colour, or points in freestyle */
  scores: Record<string, number>;
  /** Penalty coins still owed because there was nothing to give back at the time */
  dues: Record<string, number>;
  currentTurnPlayerId: string;
  queenOwner: string | null;
  queenPendingCoverBy: string | null;
  lastEvent: string;
  shotsCount: number;
  winnerPlayerId: string | null;
  winnerPlayerIds: string[];
  /** Board points for the winner: rival coins left, plus 3 for the queen */
  boardPoints: number;
  lastShot: CarromLastShot | null;
}

export interface CarromAction extends CarromShot {
  type: 'shoot';
}

/** Classic rules only allow a forward stroke; the arcade styles let you shoot any way you like */
export const allowsBackShot = (style: CarromGameStyle): boolean => style !== 'classic';

const otherSide = (s: CarromSide): CarromSide => (s === 'white' ? 'black' : 'white');

/** Puts a coin back on (or right next to) the centre spot */
function returnToCentre(coins: CarromDisc[], coin: CarromDisc): void {
  coin.pocketed = false;
  const min = (CARROM_COIN_RADIUS * 2) ** 2;
  for (let ring = 0; ring < 60; ring++) {
    const spots = ring === 0 ? 1 : 8 + ring * 2;
    for (let a = 0; a < spots; a++) {
      const x = 50 + Math.cos((a * 2 * Math.PI) / spots) * ring * 0.8;
      const y = 50 + Math.sin((a * 2 * Math.PI) / spots) * ring * 0.8;
      if (coins.every((c) => c === coin || c.pocketed || (c.x - x) ** 2 + (c.y - y) ** 2 >= min)) {
        coin.x = Math.round(x * 1000) / 1000;
        coin.y = Math.round(y * 1000) / 1000;
        return;
      }
    }
  }
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const carromModule: GameModule<CarromConfig, CarromState, CarromAction> = {
  id: 'carrom',
  name: 'Carrom',
  description: 'A true-to-life carrom board: slide, aim, strike, and cover the queen.',
  version: '2.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 1,
  maxPlayers: 4,
  offlineCapable: true,
  instructions: [
    'Slide the striker along your line with the bar under the board.',
    'Pull back anywhere on the board to aim. Pull further for a harder shot, then let go.',
    'Pocket all nine of your coins. Pocketing one gives you another shot.',
    'After your first coin you may take the queen, but your very next shot must cover her with one of your coins.',
    'Pocketing the striker costs you a coin and your turn. Never sink the last coin while the queen is still out.',
  ],
  defaultConfig: { gameStyle: 'classic', targetScore: 120, boardSpeed: 'normal' },
  configSchema: carromConfigSchema,

  createInitialState(config, ctx) {
    const players = ctx.playerIds.slice(0, 4);
    if (players.length === 1) players.push('Bot');
    // Two colours cannot be shared fairly by three players, so three always play for points
    const gameStyle: CarromGameStyle = players.length === 3 ? 'freestyle' : (config.gameStyle ?? 'classic');
    const seatPlan: CarromSeat[] = players.length === 2 ? [0, 2] : [0, 1, 2, 3];
    const byPlayer = <T,>(value: (i: number) => T) => Object.fromEntries(players.map((p, i) => [p, value(i)]));
    const first = players[0]!;
    return {
      state: {
        playerOrder: players,
        seats: byPlayer((i) => seatPlan[i]!),
        sides: byPlayer((i): CarromSide => (i % 2 === 0 ? 'white' : 'black')),
        gameStyle,
        boardSpeed: config.boardSpeed ?? 'normal',
        targetScore: config.targetScore ?? 120,
        coins: createInitialCarromRack(gameStyle !== 'disc-pool'),
        scores: byPlayer(() => 0),
        dues: byPlayer(() => 0),
        currentTurnPlayerId: first,
        queenOwner: null,
        queenPendingCoverBy: null,
        lastEvent:
          gameStyle === 'freestyle'
            ? `White 20, black 10, queen 50. First to ${config.targetScore ?? 120} wins.`
            : 'Break the rack.',
        shotsCount: 0,
        winnerPlayerId: null,
        winnerPlayerIds: [],
        boardPoints: 0,
        lastShot: null,
      },
      currentTurnPlayerId: first,
    };
  },

  validateAction(state, playerId, action) {
    if (state.winnerPlayerId) return { valid: false, reason: 'This board is finished.' };
    if (state.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Wait for your turn.' };
    if (action.type !== 'shoot') return { valid: false, reason: 'Unknown carrom action.' };
    if (![action.baselineX, action.angleRad, action.power].every(Number.isFinite)) return { valid: false, reason: 'That shot is not valid.' };
    if (action.power < 0 || action.power > 1) return { valid: false, reason: 'That shot is not valid.' };
    if (!isLegalBaseline(state.coins, state.seats[playerId]!, action.baselineX)) {
      return { valid: false, reason: 'The striker cannot stand there.' };
    }
    if (!allowsBackShot(state.gameStyle) && Math.sin(action.angleRad) > 0.0001) {
      return { valid: false, reason: 'Classic rules only allow a forward shot.' };
    }
    return { valid: true };
  },

  applyAction(state, playerId, action) {
    const seat = state.seats[playerId]!;
    const side = state.sides[playerId]!;
    const rival = otherSide(side);
    const shot: CarromShot = { baselineX: action.baselineX, angleRad: action.angleRad, power: action.power };
    const sim = simulateCarromShot(state.coins, seat, shot, { friction: CARROM_FRICTION[state.boardSpeed] });
    const coins = sim.coins.map((c) => ({ ...c }));
    const down = sim.pocketedIds.map((id) => coins.find((c) => c.id === id)!);
    const own = down.filter((c) => c.kind === side);
    const queen = down.find((c) => c.kind === 'queen');
    const foul = sim.strikerPocketed;

    const scores = { ...state.scores };
    const dues = { ...state.dues };
    const returned: string[] = [];
    const giveBack = (coin: CarromDisc | undefined): boolean => {
      if (!coin) return false;
      returnToCentre(coins, coin);
      returned.push(coin.id);
      return true;
    };
    const anyPocketed = (kind: CarromCoinKind) => coins.find((c) => c.kind === kind && c.pocketed);
    const left = (kind: CarromCoinKind) => coins.filter((c) => c.kind === kind && !c.pocketed).length;

    let queenOwner = state.queenOwner;
    let pending = state.queenPendingCoverBy;
    let again = false;
    let tone: CarromLastShot['tone'] = 'plain';
    let text = down.length === 0 ? 'Nothing down.' : '';
    let winners: string[] = [];
    let boardPoints = 0;

    if (state.gameStyle === 'freestyle') {
      const gained = down.filter((c) => c.kind !== 'queen').reduce((sum, c) => sum + FREESTYLE_POINTS[c.kind], 0);
      const covering = Boolean(queen) || pending === playerId;
      if (foul) {
        down.forEach((c) => giveBack(c));
        if (pending) {
          giveBack(coins.find((c) => c.kind === 'queen' && c.pocketed));
          pending = null;
        }
        scores[playerId] = Math.max(0, scores[playerId]! - 10);
        tone = 'foul';
        text = 'Striker pocketed. 10 points off.';
      } else {
        scores[playerId]! += gained;
        if (gained > 0) {
          again = true;
          tone = 'good';
          text = `${gained} points.`;
        }
        if (covering && gained > 0) {
          queenOwner = playerId;
          pending = null;
          scores[playerId]! += FREESTYLE_POINTS.queen;
          tone = 'queen';
          text = `Queen covered. ${gained + FREESTYLE_POINTS.queen} points!`;
        } else if (queen) {
          pending = playerId;
          again = true;
          tone = 'queen';
          text = 'Queen down. Pocket any coin next to keep her.';
        } else if (pending === playerId) {
          giveBack(coins.find((c) => c.kind === 'queen'));
          pending = null;
          text = 'Queen not covered. She goes back.';
        }
      }
      const cleared = left('white') + left('black') === 0;
      if (scores[playerId]! >= state.targetScore || cleared) {
        const top = Math.max(...state.playerOrder.map((p) => scores[p]!));
        winners = state.playerOrder.filter((p) => scores[p] === top).slice(0, 1);
      }
    } else {
      const classic = state.gameStyle === 'classic';
      const hadCoin = state.coins.some((c) => c.kind === side && c.pocketed);
      const queenOut = classic && !queenOwner;

      /** One coin of the shooter's colour goes back; if none is down yet it is owed */
      const penalty = () => {
        if (!giveBack(anyPocketed(side))) dues[playerId]! += 1;
      };
      const queenBack = () => {
        const q = coins.find((c) => c.kind === 'queen' && c.pocketed);
        if (q && !queenOwner) giveBack(q);
        pending = null;
      };

      if (foul) {
        own.forEach((c) => giveBack(c));
        penalty();
        if (queenOut) queenBack();
        tone = 'foul';
        text = 'Striker pocketed. A coin goes back.';
      } else {
        if (own.length > 0) {
          again = true;
          tone = 'good';
          text = own.length === 1 ? 'Coin down. Shoot again.' : `${plural(own.length, 'coin')} down. Shoot again.`;
        } else if (down.length > 0) {
          text = "That was your rival's coin.";
        }
        if (queenOut) {
          if ((queen && own.length > 0) || (pending === playerId && own.length > 0)) {
            queenOwner = playerId;
            pending = null;
            tone = 'queen';
            text = 'Queen covered!';
          } else if (queen && !hadCoin) {
            queenBack();
            text = 'Pocket one of your own before the queen.';
          } else if (queen) {
            pending = playerId;
            again = true;
            tone = 'queen';
            text = 'Queen down. Cover her with your next shot.';
          } else if (pending === playerId) {
            queenBack();
            text = 'Queen not covered. She goes back.';
          }
        }
        // Pay an old penalty as soon as there is something to pay with
        while (dues[playerId]! > 0 && own.length > 0 && left(side) > 0 && giveBack(anyPocketed(side))) {
          dues[playerId]! -= 1;
          text += ' One goes back for an earlier foul.';
        }
      }

      const queenStillOut = classic && !queenOwner;
      if (left(side) === 0 || left(rival) === 0) {
        if (queenStillOut) {
          // The last coin of either colour may not go while the queen is uncovered
          const kind = left(side) === 0 ? side : rival;
          giveBack(down.find((c) => c.kind === kind && c.pocketed) ?? anyPocketed(kind));
          if (!foul) penalty();
          queenBack();
          again = false;
          tone = 'foul';
          text = 'Last coin before the queen. It goes back, with a penalty.';
        } else {
          const winningSide = left(side) === 0 ? side : rival;
          winners = state.playerOrder.filter((p) => state.sides[p] === winningSide);
          if (winners.includes(playerId)) winners = [playerId, ...winners.filter((p) => p !== playerId)];
          boardPoints = left(otherSide(winningSide)) + (queenOwner && winners.includes(queenOwner) ? 3 : 0);
        }
      }
      for (const p of state.playerOrder) scores[p] = 9 - left(state.sides[p]!);
    }

    const completed = winners.length > 0;
    if (completed) {
      tone = 'win';
      text = 'Board cleared!';
    }
    const order = state.playerOrder;
    const nextTurn = completed || again ? playerId : order[(order.indexOf(playerId) + 1) % order.length]!;

    return {
      state: {
        ...state,
        coins,
        scores,
        dues,
        queenOwner,
        queenPendingCoverBy: pending,
        currentTurnPlayerId: nextTurn,
        lastEvent: text.trim(),
        shotsCount: state.shotsCount + 1,
        winnerPlayerId: winners[0] ?? null,
        winnerPlayerIds: winners,
        boardPoints,
        lastShot: { shooterId: playerId, seat, shot, pocketed: down.map((c) => c.kind), strikerPocketed: foul, returned, tone },
      },
      winnerPlayerIds: winners,
      isDraw: false,
      completed,
      currentTurnPlayerId: completed ? null : nextTurn,
    };
  },

  getBotAction(state, botId, difficulty, _config, rng) {
    if (state.winnerPlayerId || state.currentTurnPlayerId !== botId) return null;
    const side = state.sides[botId]!;
    const free = state.gameStyle === 'freestyle';
    const ownLeft = state.coins.filter((c) => c.kind === side && !c.pocketed).length;
    const rivalLeft = state.coins.filter((c) => c.kind === otherSide(side) && !c.pocketed).length;
    const queenOut = !state.queenOwner && state.coins.some((c) => c.kind === 'queen');
    const covering = state.queenPendingCoverBy === botId;
    const mayTakeQueen = free || ownLeft < 9;
    const shot = planCarromShot(
      {
        coins: state.coins,
        seat: state.seats[botId]!,
        friction: CARROM_FRICTION[state.boardSpeed],
        firstShot: state.shotsCount === 0,
        worth: (c) => {
          if (free) return FREESTYLE_POINTS[c.kind] / 10;
          if (c.kind === 'queen') return mayTakeQueen ? (ownLeft <= 3 ? 9 : 5) : -1;
          if (c.kind === side) return queenOut && !covering && ownLeft === 1 ? -8 : 3;
          return -2.5;
        },
        judge: (down, foul) => {
          if (foul) return -9;
          const own = down.filter((c) => c.kind === side).length;
          const rivals = down.filter((c) => c.kind === otherSide(side)).length;
          if (free) return down.length > 0 ? 1 : 0;
          if (rivals >= rivalLeft && rivalLeft > 0) return -40;
          if (own >= ownLeft && (!queenOut || covering || down.some((c) => c.kind === 'queen'))) return 40;
          return own > 0 ? 1.5 : 0;
        },
      },
      difficulty as 'easy' | 'medium' | 'hard' | 'difficult',
      rng,
    );
    // Shots at coins level with the base line bank off the far cushion, so a bot never plays backwards
    return { type: 'shoot', ...shot, angleRad: Math.sin(shot.angleRad) > 0 && !allowsBackShot(state.gameStyle) ? -shot.angleRad : shot.angleRad };
  },
};
