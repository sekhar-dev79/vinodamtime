import { z } from 'zod';
import type { RandomSource } from '@vinodam/fairness';
import type { GameModule } from '@vinodam/game-engine';

export type CarromCoinKind = 'white' | 'black' | 'queen';
export type CarromSpeedMode = 'slow' | 'normal' | 'fast' | 'turbo';
export type CarromGameStyle = 'classic' | 'freestyle' | 'disc-pool';

export const CARROM_SPEED_MULTIPLIERS: Record<CarromSpeedMode, number> = {
  slow: 0.72,
  normal: 1.0,
  fast: 1.32,
  turbo: 1.65,
};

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
export const CARROM_POCKET_RADIUS = 4.65;
export const CARROM_COIN_RADIUS = 2.6;
export const CARROM_STRIKER_RADIUS = 3.25;
export const CARROM_WALL_MARGIN = 4.4;

export const CARROM_POCKETS: ReadonlyArray<readonly [number, number]> = [
  [5.4, 5.4],
  [94.6, 5.4],
  [5.4, 94.6],
  [94.6, 94.6],
];

export const carromConfigSchema = z.object({
  gameStyle: z.enum(['classic', 'freestyle', 'disc-pool']).default('classic'),
  targetScore: z.number().int().min(3).max(200).default(9),
});

export type CarromConfig = z.infer<typeof carromConfigSchema>;

export interface CarromShotEvent {
  kind: 'hit' | 'wall' | 'pocket' | 'foul';
  intensity: number;
  x?: number;
  y?: number;
}

export interface CarromShotFrame {
  striker: [number, number, boolean];
  coins: Array<[number, number, boolean]>;
  events: CarromShotEvent[];
}

export interface CarromState {
  playerOrder: string[];
  sides: Record<string, 'white' | 'black'>;
  gameStyle?: CarromGameStyle;
  targetScore?: number;
  coins: CarromDisc[];
  scores: Record<string, number>;
  currentTurnPlayerId: string;
  queenOwner: 'white' | 'black' | null;
  queenPendingCoverBy: 'white' | 'black' | null;
  lastEvent: string;
  shotsCount: number;
  winnerPlayerId: string | null;
  lastShotSummary: {
    shooterId: string;
    pocketedKinds: CarromCoinKind[];
    foul: boolean;
    baselineX: number;
    angleRad: number;
    power: number;
    speedMode: CarromSpeedMode;
  } | null;
}

export interface CarromAction {
  type: 'shoot';
  baselineX: number;
  angleRad: number;
  power: number;
  speedMode?: CarromSpeedMode;
}

/** Standard hexagonal Carrom initial rack: 1 Queen center (omitted in Disc Pool!), 6 inner ring, 12 outer ring */
export function createInitialCarromRack(includeQueen = true): CarromDisc[] {
  const cx = 50;
  const cy = 50;
  const d = CARROM_COIN_RADIUS * 2.06;
  const coins: CarromDisc[] = includeQueen
    ? [{ id: 'q0', kind: 'queen', x: cx, y: cy, vx: 0, vy: 0, pocketed: false }]
    : [];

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

export interface CarromAimPreview {
  hitX: number;
  hitY: number;
  hitKind: 'coin' | 'wall' | 'none';
  coinId?: string;
  deflectDir?: [number, number];
}

/** Pro-level ray-cast preview showing exact ghost striker impact point & coin deflection vector */
export function predictCarromAim(
  coins: ReadonlyArray<CarromDisc>,
  side: 'white' | 'black',
  baselineX: number,
  angleRad: number,
): CarromAimPreview {
  const sx = Math.max(18, Math.min(82, baselineX));
  const sy = side === 'white' ? 84.5 : 15.5;
  const dx = Math.cos(angleRad);
  const dy = Math.sin(angleRad);
  const minBound = CARROM_WALL_MARGIN + CARROM_STRIKER_RADIUS;
  const maxBound = CARROM_BOARD_SIZE - CARROM_WALL_MARGIN - CARROM_STRIKER_RADIUS;

  let bestT = 120;
  let hitKind: 'coin' | 'wall' | 'none' = 'none';
  let hitCoin: CarromDisc | null = null;

  // Check walls first
  if (dx < -0.0001) {
    const t = (minBound - sx) / dx;
    if (t > 0.5 && t < bestT) { bestT = t; hitKind = 'wall'; }
  } else if (dx > 0.0001) {
    const t = (maxBound - sx) / dx;
    if (t > 0.5 && t < bestT) { bestT = t; hitKind = 'wall'; }
  }
  if (dy < -0.0001) {
    const t = (minBound - sy) / dy;
    if (t > 0.5 && t < bestT) { bestT = t; hitKind = 'wall'; }
  } else if (dy > 0.0001) {
    const t = (maxBound - sy) / dy;
    if (t > 0.5 && t < bestT) { bestT = t; hitKind = 'wall'; }
  }

  // Circle ray-cast against all active coins
  const combinedR = CARROM_STRIKER_RADIUS + CARROM_COIN_RADIUS;
  for (const c of coins) {
    if (c.pocketed) continue;
    const fx = sx - c.x;
    const fy = sy - c.y;
    const b = 2 * (fx * dx + fy * dy);
    const q = fx * fx + fy * fy - combinedR * combinedR;
    const disc = b * b - 4 * q;
    if (disc < 0) continue;
    const t = (-b - Math.sqrt(disc)) * 0.5;
    if (t > 0.5 && t < bestT) {
      bestT = t;
      hitKind = 'coin';
      hitCoin = c;
    }
  }

  const hitX = sx + dx * bestT;
  const hitY = sy + dy * bestT;
  if (hitKind === 'coin' && hitCoin) {
    const nx = hitCoin.x - hitX;
    const ny = hitCoin.y - hitY;
    const len = Math.hypot(nx, ny) || 1;
    return {
      hitX,
      hitY,
      hitKind: 'coin',
      coinId: hitCoin.id,
      deflectDir: [nx / len, ny / len],
    };
  }
  return { hitX, hitY, hitKind };
}

/** Deterministic crisp powdered-plywood Carrom shot physics simulator shared by server & client canvas */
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
  const speedMode: CarromSpeedMode = action.speedMode ?? 'fast';
  const mult = CARROM_SPEED_MULTIPLIERS[speedMode] ?? 1.0;

  // Snappy tournament impulse (dramatically faster & livelier than before!)
  const clampedPower = Math.max(0.14, Math.min(1, action.power));
  const speed = (68 + clampedPower * 205) * mult;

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
  const dt = 0.011;
  // Sub-step twice per tick so ultra-fast Turbo shots never tunnel through coins!
  const subSteps = 2;
  const subDt = dt / subSteps;
  const frictionPerSub = Math.pow(0.986, 1 / subSteps);
  const wallRest = 0.85;
  const hitRest = 0.92;
  const minX = CARROM_WALL_MARGIN;
  const maxX = CARROM_BOARD_SIZE - CARROM_WALL_MARGIN;

  for (let step = 0; step < 360; step++) {
    const events: CarromShotEvent[] = [];

    for (let sub = 0; sub < subSteps; sub++) {
      // Move striker
      if (!striker.pocketed) {
        striker.x += striker.vx * subDt;
        striker.y += striker.vy * subDt;
        striker.vx *= frictionPerSub;
        striker.vy *= frictionPerSub;
        if (Math.hypot(striker.vx, striker.vy) < 1.1) {
          striker.vx = 0;
          striker.vy = 0;
        }
        if (striker.x - striker.r < minX) {
          striker.x = minX + striker.r;
          const imp = Math.min(1, Math.abs(striker.vx) / 140);
          striker.vx = Math.abs(striker.vx) * wallRest;
          if (imp > 0.12) events.push({ kind: 'wall', intensity: imp });
        }
        if (striker.x + striker.r > maxX) {
          striker.x = maxX - striker.r;
          const imp = Math.min(1, Math.abs(striker.vx) / 140);
          striker.vx = -Math.abs(striker.vx) * wallRest;
          if (imp > 0.12) events.push({ kind: 'wall', intensity: imp });
        }
        if (striker.y - striker.r < minX) {
          striker.y = minX + striker.r;
          const imp = Math.min(1, Math.abs(striker.vy) / 140);
          striker.vy = Math.abs(striker.vy) * wallRest;
          if (imp > 0.12) events.push({ kind: 'wall', intensity: imp });
        }
        if (striker.y + striker.r > maxX) {
          striker.y = maxX - striker.r;
          const imp = Math.min(1, Math.abs(striker.vy) / 140);
          striker.vy = -Math.abs(striker.vy) * wallRest;
          if (imp > 0.12) events.push({ kind: 'wall', intensity: imp });
        }
        if (CARROM_POCKETS.some(([px, py]) => Math.hypot(striker.x - px, striker.y - py) <= CARROM_POCKET_RADIUS + 0.1)) {
          striker.pocketed = true;
          striker.vx = 0;
          striker.vy = 0;
          events.push({ kind: 'foul', intensity: 1, x: striker.x, y: striker.y });
        }
      }

      // Move coins
      for (const c of coins) {
        if (c.pocketed) continue;
        c.x += c.vx * subDt;
        c.y += c.vy * subDt;
        c.vx *= frictionPerSub;
        c.vy *= frictionPerSub;
        if (Math.hypot(c.vx, c.vy) < 0.9) { c.vx = 0; c.vy = 0; }
        if (c.x - CARROM_COIN_RADIUS < minX) {
          c.x = minX + CARROM_COIN_RADIUS;
          const imp = Math.min(1, Math.abs(c.vx) / 140);
          c.vx = Math.abs(c.vx) * wallRest;
          if (imp > 0.15) events.push({ kind: 'wall', intensity: imp });
        }
        if (c.x + CARROM_COIN_RADIUS > maxX) {
          c.x = maxX - CARROM_COIN_RADIUS;
          const imp = Math.min(1, Math.abs(c.vx) / 140);
          c.vx = -Math.abs(c.vx) * wallRest;
          if (imp > 0.15) events.push({ kind: 'wall', intensity: imp });
        }
        if (c.y - CARROM_COIN_RADIUS < minX) {
          c.y = minX + CARROM_COIN_RADIUS;
          const imp = Math.min(1, Math.abs(c.vy) / 140);
          c.vy = Math.abs(c.vy) * wallRest;
          if (imp > 0.15) events.push({ kind: 'wall', intensity: imp });
        }
        if (c.y + CARROM_COIN_RADIUS > maxX) {
          c.y = maxX - CARROM_COIN_RADIUS;
          const imp = Math.min(1, Math.abs(c.vy) / 140);
          c.vy = -Math.abs(c.vy) * wallRest;
          if (imp > 0.15) events.push({ kind: 'wall', intensity: imp });
        }
        if (CARROM_POCKETS.some(([px, py]) => Math.hypot(c.x - px, c.y - py) <= CARROM_POCKET_RADIUS + 0.7)) {
          c.pocketed = true;
          c.vx = 0;
          c.vy = 0;
          pocketedIds.push(c.id);
          events.push({ kind: 'pocket', intensity: 1, x: c.x, y: c.y });
        }
      }

      // Striker vs coins (striker mass 1.75x heavier than coin)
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
            striker.x -= nx * overlap * 0.36;
            striker.y -= ny * overlap * 0.36;
            c.x += nx * overlap * 0.64;
            c.y += ny * overlap * 0.64;

            const rvx = c.vx - striker.vx;
            const rvy = c.vy - striker.vy;
            const velNorm = rvx * nx + rvy * ny;
            if (velNorm < 0) {
              const j = (-(1 + hitRest) * velNorm) / (1 / 1.75 + 1 / 1.0);
              striker.vx -= (j / 1.75) * nx;
              striker.vy -= (j / 1.75) * ny;
              c.vx += j * nx;
              c.vy += j * ny;
              const imp = Math.min(1, Math.abs(velNorm) / 140);
              if (imp > 0.08) events.push({ kind: 'hit', intensity: imp, x: c.x, y: c.y });
            }
          }
        }
      }

      // Coin vs coin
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
              const imp = Math.min(1, Math.abs(velNorm) / 120);
              if (imp > 0.1) events.push({ kind: 'hit', intensity: imp, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
            }
          }
        }
      }
    }

    if (recordFrames) {
      frames.push({
        striker: [Math.round(striker.x * 100) / 100, Math.round(striker.y * 100) / 100, striker.pocketed],
        coins: coins.map((c) => [Math.round(c.x * 100) / 100, Math.round(c.y * 100) / 100, c.pocketed]),
        events,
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
  version: '1.1.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 1,
  maxPlayers: 4,
  offlineCapable: true,
  instructions: [
    'Touch or hold the striker on your baseline to slide it left or right.',
    'Pull back behind the striker to aim in the opposite direction — release to strike!',
    'White coins belong to Player 1 and Black coins to Player 2. Pocket the Queen (+3) and cover it on the same or next shot.',
    'Pocketing the striker is a foul: lose one coin to the center and forfeit your turn.',
  ],
  defaultConfig: { gameStyle: 'classic', targetScore: 9 },
  configSchema: carromConfigSchema,
  createInitialState(config, ctx) {
    const gameStyle: CarromGameStyle = config.gameStyle ?? 'classic';
    const players = ctx.playerIds.slice(0, 4);
    if (players.length === 1) players.push('Bot');
    const sides: Record<string, 'white' | 'black'> = {};
    const scores: Record<string, number> = {};
    players.forEach((p, i) => {
      sides[p] = i % 2 === 0 ? 'white' : 'black';
      scores[p] = 0;
    });
    const first = players[0]!;
    const targetScore = gameStyle === 'freestyle' ? 120 : 9;
    return {
      state: {
        playerOrder: players,
        sides,
        gameStyle,
        targetScore,
        coins: createInitialCarromRack(gameStyle !== 'disc-pool'),
        scores,
        currentTurnPlayerId: first,
        queenOwner: null,
        queenPendingCoverBy: null,
        lastEvent:
          gameStyle === 'freestyle'
            ? 'Free Style! White = 20, Black = 10, Queen = 50. First to 120 wins!'
            : gameStyle === 'disc-pool'
              ? 'Disc Pool! No Queen — clear all 9 of your coins first!'
              : 'Drag striker along line, pull back & release!',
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
    const gameStyle: CarromGameStyle = state.gameStyle ?? 'classic';
    const targetScore = state.targetScore ?? (gameStyle === 'freestyle' ? 120 : 9);
    const speedMode: CarromSpeedMode = action.speedMode ?? 'fast';
    const sim = simulateCarromShot(state.coins, side, { ...action, speedMode }, false);
    const nextCoins = sim.coins;
    const pocketedObjs = nextCoins.filter((c) => sim.pocketedIds.includes(c.id));
    const pocketedKinds = pocketedObjs.map((c) => c.kind);

    const whitesPocketed = pocketedObjs.filter((c) => c.kind === 'white').length;
    const blacksPocketed = pocketedObjs.filter((c) => c.kind === 'black').length;
    const ownPocketed = pocketedObjs.filter((c) => c.kind === side).length;
    const oppKind: 'white' | 'black' = side === 'white' ? 'black' : 'white';
    const oppPocketed = pocketedObjs.filter((c) => c.kind === oppKind).length;
    const queenPocketed = pocketedObjs.some((c) => c.kind === 'queen');

    let queenOwner = state.queenOwner;
    let queenPendingCoverBy = state.queenPendingCoverBy;
    const scores = { ...state.scores };
    let msg = `${side.toUpperCase()} took a shot.`;
    let extraTurn = false;

    if (gameStyle === 'freestyle') {
      // Exact Carrom Pool Free Style rules: White = 20, Black = 10, Queen = 50 (with cover), first to 120 wins!
      const gained = whitesPocketed * 20 + blacksPocketed * 10;
      if (sim.strikerPocketed) {
        msg = `Foul! Striker pocketed (-10 pts).`;
        scores[playerId] = Math.max(0, (scores[playerId] ?? 0) - 10);
        returnCoinToCenter(nextCoins, blacksPocketed > 0 ? 'black' : 'white');
        if (queenPocketed || queenPendingCoverBy === side) {
          returnCoinToCenter(nextCoins, 'queen');
          queenPendingCoverBy = null;
        }
      } else {
        if (gained > 0) {
          scores[playerId] = (scores[playerId] ?? 0) + gained;
          extraTurn = true;
          msg = `🔥 +${gained} pts! (${whitesPocketed}W, ${blacksPocketed}B)`;
        }
        if (queenPocketed) {
          if (whitesPocketed + blacksPocketed > 0) {
            queenOwner = side;
            queenPendingCoverBy = null;
            scores[playerId] = (scores[playerId] ?? 0) + 50;
            msg = `👑 Queen covered! +${gained + 50} pts!`;
          } else {
            queenPendingCoverBy = side;
            extraTurn = true;
            msg = `👑 Queen pocketed! Sink ANY coin now to claim +50 pts!`;
          }
        } else if (queenPendingCoverBy === side) {
          if (whitesPocketed + blacksPocketed > 0) {
            queenOwner = side;
            queenPendingCoverBy = null;
            scores[playerId] = (scores[playerId] ?? 0) + 50;
            msg = `👑 Queen covered! +${gained + 50} pts!`;
          } else {
            returnCoinToCenter(nextCoins, 'queen');
            queenPendingCoverBy = null;
            msg = `Queen not covered — returned to center!`;
          }
        }
      }
    } else if (gameStyle === 'disc-pool') {
      // Disc Pool (No Queen): pure fast race to pocket all 9 of your own color!
      if (sim.strikerPocketed) {
        msg = `Foul! Striker pocketed by ${side.toUpperCase()}.`;
        if ((scores[playerId] ?? 0) > 0) {
          scores[playerId] = Math.max(0, (scores[playerId] ?? 0) - 1);
          returnCoinToCenter(nextCoins, side);
        }
      } else {
        if (ownPocketed > 0) {
          scores[playerId] = (scores[playerId] ?? 0) + ownPocketed;
          extraTurn = true;
          msg = `${side.toUpperCase()} sunk ${ownPocketed} ${side} disc${ownPocketed > 1 ? 's' : ''}!`;
        }
        if (oppPocketed > 0) {
          const oppPlayer = state.playerOrder.find((p) => state.sides[p] === oppKind);
          if (oppPlayer) scores[oppPlayer] = (scores[oppPlayer] ?? 0) + oppPocketed;
        }
      }
    } else {
      // Classic Carrom (with Queen +3 cover rule)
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
    }

    const whitesLeft = nextCoins.filter((c) => c.kind === 'white' && !c.pocketed).length;
    const blacksLeft = nextCoins.filter((c) => c.kind === 'black' && !c.pocketed).length;
    const freestyleReachedTarget =
      gameStyle === 'freestyle' &&
      (state.playerOrder.some((p) => (scores[p] ?? 0) >= targetScore) || (whitesLeft === 0 && blacksLeft === 0));
    const completed =
      gameStyle === 'freestyle'
        ? freestyleReachedTarget
        : whitesLeft === 0 || blacksLeft === 0;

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
          speedMode,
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
    const gameStyle: CarromGameStyle = state.gameStyle ?? 'classic';
    const baselineY = side === 'white' ? 84.5 : 15.5;
    const targets = state.coins.filter(
      (c) =>
        !c.pocketed &&
        (gameStyle === 'freestyle' ||
          c.kind === side ||
          (c.kind === 'queen' && (state.queenPendingCoverBy === null || state.queenPendingCoverBy === side))),
    );
    const pool = targets.length > 0 ? targets : state.coins.filter((c) => !c.pocketed);
    if (pool.length === 0) return null;

    if (difficulty === 'easy') {
      const chosen = pool[rng.int(0, pool.length)]!;
      const baselineX = Math.max(20, Math.min(80, chosen.x + (rng.int(0, 25) - 12)));
      const jitter = ((rng.int(0, 200) - 100) / 100) * 0.16;
      return {
        type: 'shoot',
        baselineX,
        angleRad: Math.atan2(chosen.y - baselineY, chosen.x - baselineX) + jitter,
        power: 0.55 + rng.int(0, 35) / 100,
        speedMode: 'fast',
      };
    }

    // Build pocket-aligned candidate shots for Medium / Hard / Difficult!
    const candidates: Array<CarromAction & { geomScore: number }> = [];
    for (const coin of pool) {
      for (const [px, py] of CARROM_POCKETS) {
        const vx = px - coin.x;
        const vy = py - coin.y;
        const distToPocket = Math.hypot(vx, vy) || 1;
        const ux = vx / distToPocket;
        const uy = vy / distToPocket;
        // Ideal contact point right behind the coin facing the pocket
        const aimX = coin.x - ux * (CARROM_COIN_RADIUS + CARROM_STRIKER_RADIUS);
        const aimY = coin.y - uy * (CARROM_COIN_RADIUS + CARROM_STRIKER_RADIUS);
        const denom = aimY - baselineY;
        if (side === 'white' && denom >= -4) continue;
        if (side === 'black' && denom <= 4) continue;
        // Solve baseline X along the ray extending backwards to baselineY
        if (Math.abs(uy) < 0.18) continue;
        const t = (baselineY - aimY) / -uy;
        const bx = aimX - ux * t;
        if (bx < 18 || bx > 82) continue;

        const shotAngle = Math.atan2(aimY - baselineY, aimX - bx);
        const shotDist = Math.hypot(aimX - bx, aimY - baselineY);
        const geomScore = 100 - distToPocket * 0.65 - shotDist * 0.35 + (coin.kind === 'queen' ? 18 : 0);
        candidates.push({
          type: 'shoot',
          baselineX: bx,
          angleRad: shotAngle,
          power: Math.min(1, Math.max(0.55, 0.45 + (distToPocket + shotDist) / 145)),
          speedMode: 'fast',
          geomScore,
        });
      }
    }

    candidates.sort((a, b) => b.geomScore - a.geomScore);

    // Difficult (Expert): run real deterministic physics lookahead on top 10 pocket-aligned candidates!
    if (difficulty === 'difficult' && candidates.length > 0) {
      let bestShot: CarromAction = candidates[0]!;
      let bestVal = -999;
      for (const cand of candidates.slice(0, 10)) {
        const sim = simulateCarromShot(state.coins, side, cand, false);
        const pocketed = sim.coins.filter((c) => sim.pocketedIds.includes(c.id));
        const own = pocketed.filter((c) => c.kind === side).length;
        const q = pocketed.some((c) => c.kind === 'queen') ? 1 : 0;
        const val = (sim.strikerPocketed ? -50 : 0) + own * 40 + q * 65 + cand.geomScore * 0.15;
        if (val > bestVal) {
          bestVal = val;
          bestShot = {
            type: 'shoot',
            baselineX: cand.baselineX,
            angleRad: cand.angleRad,
            power: cand.power,
            speedMode: 'fast',
          };
        }
      }
      return bestShot;
    }

    if (candidates.length > 0 && difficulty === 'hard') {
      const top = candidates[0]!;
      const jitter = ((rng.int(0, 200) - 100) / 100) * 0.022;
      return {
        type: 'shoot',
        baselineX: top.baselineX,
        angleRad: top.angleRad + jitter,
        power: top.power,
        speedMode: 'fast',
      };
    }

    // Medium fallback
    const chosen = pool[rng.int(0, pool.length)]!;
    const baselineX = Math.max(22, Math.min(78, chosen.x + (rng.int(0, 13) - 6)));
    const jitter = ((rng.int(0, 200) - 100) / 100) * 0.06;
    return {
      type: 'shoot',
      baselineX,
      angleRad: Math.atan2(chosen.y - baselineY, chosen.x - baselineX) + jitter,
      power: 0.72 + rng.int(0, 24) / 100,
      speedMode: 'fast',
    };
  },
};
