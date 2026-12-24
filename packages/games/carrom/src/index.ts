import { z } from 'zod';
import type { RandomSource } from '@vinodam/fairness';
import type { GameModule } from '@vinodam/game-engine';

export type CarromCoinKind = 'white' | 'black' | 'queen';

export interface CarromDisc {
  id: string;
  kind: CarromCoinKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  pocketed: boolean;
}

export const CARROM_BOARD_SIZE = 100;
export const CARROM_POCKET_RADIUS = 4.6;
export const CARROM_COIN_RADIUS = 2.6;
export const CARROM_STRIKER_RADIUS = 3.2;
export const CARROM_WALL_MARGIN = 4.2;

export const CARROM_POCKETS: ReadonlyArray<readonly [number, number]> = [
  [5.2, 5.2],
  [94.8, 5.2],
  [5.2, 94.8],
  [94.8, 94.8],
];

export const carromConfigSchema = z.object({
  targetScore: z.number().int().min(3).max(29).default(9),
});

export type CarromConfig = z.infer<typeof carromConfigSchema>;

export interface CarromShotFrame {
  striker: [number, number, boolean];
  coins: Array<[number, number, boolean]>;
}

export interface CarromState {
  playerOrder: string[];
  /** Team assignment: index % 2 === 0 plays white (bottom/left), index % 2 === 1 plays black (top/right) */
  sides: Record<string, 'white' | 'black'>;
  coins: CarromDisc[];
  scores: Record<string, number>;
  currentTurnPlayerId: string;
  queenOwner: 'white' | 'black' | null;
  queenPendingCoverBy: 'white' | 'black' | null;
  lastEvent: string;
  shotsCount: number;
  winnerPlayerId: string | null;
  /** Compact sampled animation frames for the most recent shot */
  lastShotSummary: {
    shooterId: string;
    pocketedKinds: CarromCoinKind[];
    foul: boolean;
    baselineX: number;
    angleRad: number;
    power: number;
  } | null;
}

export interface CarromAction {
  type: 'shoot';
  /** Normalized horizontal baseline position (18..82) */
  baselineX: number;
  /** Launch angle in radians */
  angleRad: number;
  /** Power 0.15..1 */
  power: number;
}

/** Standard hexagonal Carrom initial rack: 1 Queen center, 6 inner ring, 12 outer ring */
export function createInitialCarromRack(): CarromDisc[] {
  const cx = 50;
  const cy = 50;
  const d = CARROM_COIN_RADIUS * 2.08;
  const coins: CarromDisc[] = [{ id: 'q0', kind: 'queen', x: cx, y: cy, vx: 0, vy: 0, pocketed: false }];

  // Inner ring of 6 alternating white/black
  let wIdx = 0;
  let bIdx = 0;
  for (let i = 0; i < 6; i++) {
    const ang = (Math.PI / 3) * i - Math.PI / 2;
    const isWhite = i % 2 === 0;
    coins.push({
      id: isWhite ? `w${wIdx++}` : `b${bIdx++}`,
      kind: isWhite ? 'white' : 'black',
      x: cx + Math.cos(ang) * d,
      y: cy + Math.sin(ang) * d,
      vx: 0,
      vy: 0,
      pocketed: false,
    });
  }

  // Outer ring of 12 (6 white, 6 black)
  const outerDist = d * 1.98;
  for (let i = 0; i < 12; i++) {
    const ang = (Math.PI / 6) * i - Math.PI / 2;
    const isWhite = i % 2 === 0;
    coins.push({
      id: isWhite ? `w${wIdx++}` : `b${bIdx++}`,
      kind: isWhite ? 'white' : 'black',
      x: cx + Math.cos(ang) * outerDist,
      y: cy + Math.sin(ang) * outerDist,
      vx: 0,
      vy: 0,
      pocketed: false,
    });
  }
  return coins;
}

/** Deterministic fixed-timestep Carrom shot physics simulator shared by server and client canvas! */
export function simulateCarromShot(
  coinsInput: ReadonlyArray<CarromDisc>,
  side: 'white' | 'black',
  action: CarromAction,
  recordFrames = false,
): {
  coins: CarromDisc[];
  pocketedIds: string[];
  strikerPocketed: boolean;
  frames: CarromShotFrame[];
} {
  const coins: CarromDisc[] = coinsInput.map((c) => ({ ...c, vx: 0, vy: 0 }));
  const baselineY = side === 'white' ? 84.5 : 15.5;
  const speed = 38 + Math.max(0.15, Math.min(1, action.power)) * 125;

  const striker = {
    x: Math.max(18, Math.min(82, action.baselineX)),
    y: baselineY,
    vx: Math.cos(action.angleRad) * speed,
    vy: Math.sin(action.angleRad) * speed,
    r: CARROM_STRIKER_RADIUS,
    pocketed: false,
  };

  const pocketedIds: string[] = [];
  const frames: CarromShotFrame[] = [];
  const dt = 0.014;
  const friction = 0.981;
  const wallRest = 0.78;
  const hitRest = 0.88;
  const minX = CARROM_WALL_MARGIN;
  const maxX = CARROM_BOARD_SIZE - CARROM_WALL_MARGIN;

  for (let step = 0; step < 340; step++) {
    // Move striker
    if (!striker.pocketed) {
      striker.x += striker.vx * dt;
      striker.y += striker.vy * dt;
      striker.vx *= friction;
      striker.vy *= friction;
      if (Math.hypot(striker.vx, striker.vy) < 0.8) {
        striker.vx = 0;
        striker.vy = 0;
      }
      // Walls
      if (striker.x - striker.r < minX) { striker.x = minX + striker.r; striker.vx = Math.abs(striker.vx) * wallRest; }
      if (striker.x + striker.r > maxX) { striker.x = maxX - striker.r; striker.vx = -Math.abs(striker.vx) * wallRest; }
      if (striker.y - striker.r < minX) { striker.y = minX + striker.r; striker.vy = Math.abs(striker.vy) * wallRest; }
      if (striker.y + striker.r > maxX) { striker.y = maxX - striker.r; striker.vy = -Math.abs(striker.vy) * wallRest; }
      // Pocket check
      if (CARROM_POCKETS.some(([px, py]) => Math.hypot(striker.x - px, striker.y - py) <= CARROM_POCKET_RADIUS)) {
        striker.pocketed = true;
        striker.vx = 0;
        striker.vy = 0;
      }
    }

    // Move coins
    for (const c of coins) {
      if (c.pocketed) continue;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vx *= friction;
      c.vy *= friction;
      if (Math.hypot(c.vx, c.vy) < 0.7) { c.vx = 0; c.vy = 0; }
      if (c.x - CARROM_COIN_RADIUS < minX) { c.x = minX + CARROM_COIN_RADIUS; c.vx = Math.abs(c.vx) * wallRest; }
      if (c.x + CARROM_COIN_RADIUS > maxX) { c.x = maxX - CARROM_COIN_RADIUS; c.vx = -Math.abs(c.vx) * wallRest; }
      if (c.y - CARROM_COIN_RADIUS < minX) { c.y = minX + CARROM_COIN_RADIUS; c.vy = Math.abs(c.vy) * wallRest; }
      if (c.y + CARROM_COIN_RADIUS > maxX) { c.y = maxX - CARROM_COIN_RADIUS; c.vy = -Math.abs(c.vy) * wallRest; }
      if (CARROM_POCKETS.some(([px, py]) => Math.hypot(c.x - px, c.y - py) <= CARROM_POCKET_RADIUS + 0.6)) {
        c.pocketed = true;
        c.vx = 0;
        c.vy = 0;
        pocketedIds.push(c.id);
      }
    }

    // Resolve striker vs coins (mass striker = 1.6, coin = 1.0)
    if (!striker.pocketed) {
      for (const c of coins) {
        if (c.pocketed) continue;
        const dx = c.x - striker.x;
        const dy = c.y - striker.y;
        const dist = Math.hypot(dx, dy);
        const minDist = striker.r + CARROM_COIN_RADIUS;
        if (dist > 0.0001 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;
          striker.x -= nx * overlap * 0.38;
          striker.y -= ny * overlap * 0.38;
          c.x += nx * overlap * 0.62;
          c.y += ny * overlap * 0.62;

          const rvx = c.vx - striker.vx;
          const rvy = c.vy - striker.vy;
          const velNorm = rvx * nx + rvy * ny;
          if (velNorm < 0) {
            const j = (-(1 + hitRest) * velNorm) / (1 / 1.6 + 1 / 1.0);
            striker.vx -= (j / 1.6) * nx;
            striker.vy -= (j / 1.6) * ny;
            c.vx += j * nx;
            c.vy += j * ny;
          }
        }
      }
    }

    // Resolve coin vs coin
    for (let i = 0; i < coins.length; i++) {
      const a = coins[i]!;
      if (a.pocketed) continue;
      for (let j = i + 1; j < coins.length; j++) {
        const b = coins[j]!;
        if (b.pocketed) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = CARROM_COIN_RADIUS * 2;
        if (dist > 0.0001 && dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const velNorm = rvx * nx + rvy * ny;
          if (velNorm < 0) {
            const impulse = (-(1 + hitRest) * velNorm) / 2;
            a.vx -= impulse * nx;
            a.vy -= impulse * ny;
            b.vx += impulse * nx;
            b.vy += impulse * ny;
          }
        }
      }
    }

    if (recordFrames && step % 2 === 0) {
      frames.push({
        striker: [Math.round(striker.x * 100) / 100, Math.round(striker.y * 100) / 100, striker.pocketed],
        coins: coins.map((c) => [Math.round(c.x * 100) / 100, Math.round(c.y * 100) / 100, c.pocketed]),
      });
    }

    const moving =
      (!striker.pocketed && (striker.vx !== 0 || striker.vy !== 0)) ||
      coins.some((c) => !c.pocketed && (c.vx !== 0 || c.vy !== 0));
    if (!moving) break;
  }

  return { coins, pocketedIds, strikerPocketed: striker.pocketed, frames };
}

function returnCoinToCenter(coins: CarromDisc[], kind: CarromCoinKind): void {
  const target = coins.find((c) => c.kind === kind && c.pocketed);
  if (!target) return;
  target.pocketed = false;
  target.vx = 0;
  target.vy = 0;
  // Find free spot near (50,50)
  for (let r = 0; r < 24; r += 3) {
    for (let a = 0; a < 8; a++) {
      const x = 50 + Math.cos((a * Math.PI) / 4) * r;
      const y = 50 + Math.sin((a * Math.PI) / 4) * r;
      const collides = coins.some((c) => c !== target && !c.pocketed && Math.hypot(c.x - x, c.y - y) < CARROM_COIN_RADIUS * 2.1);
      if (!collides) {
        target.x = x;
        target.y = y;
        return;
      }
    }
  }
  target.x = 50;
  target.y = 50;
}

export const carromModule: GameModule<CarromConfig, CarromState, CarromAction> = {
  id: 'carrom',
  name: 'Carrom',
  description: 'Physics-based striker gameplay with queen cover rules and classic scoring.',
  version: '1.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 1,
  maxPlayers: 4,
  offlineCapable: true,
  instructions: [
    'Slide the striker along your baseline, drag to aim, and release to shoot.',
    'White coins belong to Player 1 (and teammate) and Black coins to Player 2 (and teammate).',
    'Pocket the Red Queen (3 bonus points) and cover it by pocketing your own coin on the same or next turn!',
    'Pocketing the striker is a foul: lose one coin to the center and forfeit your turn.',
  ],
  defaultConfig: { targetScore: 9 },
  configSchema: carromConfigSchema,
  createInitialState(_config, ctx) {
    const players = ctx.playerIds.slice(0, 4);
    if (players.length === 1) players.push('Bot');
    const sides: Record<string, 'white' | 'black'> = {};
    const scores: Record<string, number> = {};
    players.forEach((p, i) => {
      sides[p] = i % 2 === 0 ? 'white' : 'black';
      scores[p] = 0;
    });
    const first = players[0]!;
    return {
      state: {
        playerOrder: players,
        sides,
        coins: createInitialCarromRack(),
        scores,
        currentTurnPlayerId: first,
        queenOwner: null,
        queenPendingCoverBy: null,
        lastEvent: 'Slide striker & aim at the rack!',
        shotsCount: 0,
        winnerPlayerId: null,
        lastShotSummary: null,
      },
      currentTurnPlayerId: first,
    };
  },
  validateAction(state, playerId, action) {
    if (state.winnerPlayerId) return { valid: false, reason: 'Match already completed.' };
    if (state.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Wait for your turn.' };
    if (action.type !== 'shoot') return { valid: false, reason: 'Invalid Carrom action.' };
    if (!Number.isFinite(action.baselineX) || !Number.isFinite(action.angleRad) || !Number.isFinite(action.power)) {
      return { valid: false, reason: 'Invalid shot parameters.' };
    }
    return { valid: true };
  },
  applyAction(state, playerId, action) {
    const side = state.sides[playerId]!;
    const sim = simulateCarromShot(state.coins, side, action, false);
    const nextCoins = sim.coins;
    const pocketedObjs = nextCoins.filter((c) => sim.pocketedIds.includes(c.id));
    const pocketedKinds = pocketedObjs.map((c) => c.kind);

    const ownPocketed = pocketedObjs.filter((c) => c.kind === side).length;
    const oppKind: 'white' | 'black' = side === 'white' ? 'black' : 'white';
    const oppPocketed = pocketedObjs.filter((c) => c.kind === oppKind).length;
    const queenPocketed = pocketedObjs.some((c) => c.kind === 'queen');

    let queenOwner = state.queenOwner;
    let queenPendingCoverBy = state.queenPendingCoverBy;
    const scores = { ...state.scores };
    let msg = `${side.toUpperCase()} took a shot.`;
    let extraTurn = false;

    if (sim.strikerPocketed) {
      msg = `Foul! Striker pocketed by ${side.toUpperCase()}.`;
      if ((scores[playerId] ?? 0) > 0) {
        scores[playerId] = Math.max(0, (scores[playerId] ?? 0) - 1);
        returnCoinToCenter(nextCoins, side);
      }
      if (queenPocketed || queenPendingCoverBy === side) {
        returnCoinToCenter(nextCoins, 'queen');
        queenPendingCoverBy = null;
      }
    } else {
      if (ownPocketed > 0) {
        scores[playerId] = (scores[playerId] ?? 0) + ownPocketed;
        extraTurn = true;
        msg = `${side.toUpperCase()} pocketed ${ownPocketed} ${side} coin${ownPocketed > 1 ? 's' : ''}!`;
      }
      if (oppPocketed > 0) {
        const oppPlayer = state.playerOrder.find((p) => state.sides[p] === oppKind);
        if (oppPlayer) scores[oppPlayer] = (scores[oppPlayer] ?? 0) + oppPocketed;
      }
      if (queenPocketed) {
        if (ownPocketed > 0) {
          queenOwner = side;
          queenPendingCoverBy = null;
          scores[playerId] = (scores[playerId] ?? 0) + 3;
          msg = `👑 ${side.toUpperCase()} pocketed & covered the Queen (+3)!`;
        } else {
          queenPendingCoverBy = side;
          extraTurn = true;
          msg = `👑 Queen pocketed! Pocket a ${side} coin now to cover it!`;
        }
      } else if (queenPendingCoverBy === side) {
        if (ownPocketed > 0) {
          queenOwner = side;
          queenPendingCoverBy = null;
          scores[playerId] = (scores[playerId] ?? 0) + 3;
          msg = `👑 Queen covered by ${side.toUpperCase()} (+3 bonus)!`;
        } else {
          returnCoinToCenter(nextCoins, 'queen');
          queenPendingCoverBy = null;
          msg = `Queen not covered — returned to center!`;
        }
      }
    }

    const whitesLeft = nextCoins.filter((c) => c.kind === 'white' && !c.pocketed).length;
    const blacksLeft = nextCoins.filter((c) => c.kind === 'black' && !c.pocketed).length;
    const completed = whitesLeft === 0 || blacksLeft === 0;

    let winnerPlayerId: string | null = null;
    if (completed) {
      let bestScore = -1;
      for (const p of state.playerOrder) {
        const sc = scores[p] ?? 0;
        if (sc > bestScore) {
          bestScore = sc;
          winnerPlayerId = p;
        }
      }
      msg = `🏆 Match complete! Winner: ${winnerPlayerId}!`;
    }

    const nextIdx = (state.playerOrder.indexOf(playerId) + 1) % state.playerOrder.length;
    const nextTurn = completed ? playerId : extraTurn ? playerId : state.playerOrder[nextIdx]!;

    return {
      state: {
        ...state,
        coins: nextCoins,
        scores,
        queenOwner,
        queenPendingCoverBy,
        currentTurnPlayerId: nextTurn,
        lastEvent: msg,
        shotsCount: state.shotsCount + 1,
        winnerPlayerId,
        lastShotSummary: {
          shooterId: playerId,
          pocketedKinds,
          foul: sim.strikerPocketed,
          baselineX: action.baselineX,
          angleRad: action.angleRad,
          power: action.power,
        },
      },
      winnerPlayerIds: winnerPlayerId ? [winnerPlayerId] : [],
      isDraw: false,
      completed,
      currentTurnPlayerId: completed ? null : nextTurn,
    };
  },
  getBotAction(state, botId, difficulty, _config, rng: RandomSource) {
    if (state.winnerPlayerId || state.currentTurnPlayerId !== botId) return null;
    const side = state.sides[botId]!;
    const baselineY = side === 'white' ? 84.5 : 15.5;
    const targets = state.coins.filter((c) => !c.pocketed && (c.kind === side || (c.kind === 'queen' && state.queenPendingCoverBy === null)));
    const pool = targets.length > 0 ? targets : state.coins.filter((c) => !c.pocketed);
    const chosen = pool[rng.int(0, pool.length)]!;
    const baselineX = Math.max(22, Math.min(78, chosen.x + (rng.int(0, 17) - 8)));
    const noise = difficulty === 'easy' ? 0.14 : difficulty === 'medium' ? 0.07 : 0.025;
    const jitter = ((rng.int(0, 200) - 100) / 100) * noise;
    const angleRad = Math.atan2(chosen.y - baselineY, chosen.x - baselineX) + jitter;
    return {
      type: 'shoot',
      baselineX,
      angleRad,
      power: 0.72 + rng.int(0, 25) / 100,
    };
  },
};
