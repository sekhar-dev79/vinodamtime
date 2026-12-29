/**
 * Carrom table physics. Units: the board is 100 wide including its frame, time is in seconds.
 *
 * Discs slide on a powdered board, so they lose speed at a constant rate (sliding friction) instead of
 * fading out exponentially: slow discs stop crisply and hard shots keep their pace. Contacts are resolved
 * at the exact moment two discs touch, which is what makes a drawn aim line match the real shot.
 * Only + - * / sqrt are used after launch, so server and every browser compute identical results.
 */
export const CARROM_BOARD_SIZE = 100;
export const CARROM_FRAME = 4.4;
export const CARROM_COIN_RADIUS = 2.4;
export const CARROM_STRIKER_RADIUS = 3.1;
export const CARROM_POCKET_RADIUS = 3.9;
/** A 15 g striker against 5.5 g coins */
const STRIKER_MASS = 2.7;

/** Distance of the striking line from the board edge, and the reach of the striker along it */
export const CARROM_BASELINE_Y = 81.6;
export const CARROM_BASELINE_MIN = 22.5;
export const CARROM_BASELINE_MAX = 77.5;
export const CARROM_BASE_CIRCLE_RADIUS = 1.9;

const POCKET_INSET = CARROM_FRAME + CARROM_POCKET_RADIUS;
export const CARROM_POCKETS: ReadonlyArray<readonly [number, number]> = [
  [POCKET_INSET, POCKET_INSET],
  [100 - POCKET_INSET, POCKET_INSET],
  [POCKET_INSET, 100 - POCKET_INSET],
  [100 - POCKET_INSET, 100 - POCKET_INSET],
];

export type CarromBoardSpeed = 'slow' | 'normal' | 'fast';
/** Speed lost per second. A freshly powdered board is the fast one. */
export const CARROM_FRICTION: Record<CarromBoardSpeed, number> = { slow: 250, normal: 185, fast: 135 };
const COIN_BOUNCE = 0.9;
const CUSHION_BOUNCE = 0.74;
const CUSHION_GRIP = 0.95;

export const CARROM_FRAMES_PER_SECOND = 60;
const STEPS_PER_FRAME = 8;
const DT = 1 / (CARROM_FRAMES_PER_SECOND * STEPS_PER_FRAME);
const MAX_FRAMES = CARROM_FRAMES_PER_SECOND * 9;

/** Launch speed for a power between 0 and 1 */
export const carromLaunchSpeed = (power: number): number => 42 + 388 * Math.max(0, Math.min(1, power));

export type CarromCoinKind = 'white' | 'black' | 'queen';
export interface CarromDisc {
  id: string;
  kind: CarromCoinKind;
  x: number;
  y: number;
  pocketed: boolean;
}

/** Seats run clockwise from the bottom: 0 bottom, 1 left, 2 top, 3 right */
export type CarromSeat = 0 | 1 | 2 | 3;

/** Turns a point from a seat's own view (that player at the bottom) into board coordinates */
export function seatToBoard(seat: CarromSeat, x: number, y: number): [number, number] {
  if (seat === 0) return [x, y];
  if (seat === 1) return [100 - y, x];
  if (seat === 2) return [100 - x, 100 - y];
  return [y, 100 - x];
}

export function boardToSeat(seat: CarromSeat, x: number, y: number): [number, number] {
  return seatToBoard(((4 - seat) % 4) as CarromSeat, x, y);
}

export interface CarromShot {
  /** Striker position along the shooter's own base line, seen from their seat */
  baselineX: number;
  /** Direction in the shooter's own view: -PI/2 is straight ahead */
  angleRad: number;
  power: number;
}

export interface CarromShotEvent {
  kind: 'hit' | 'wall' | 'pocket' | 'foul';
  intensity: number;
  x: number;
  y: number;
}

export interface CarromShotFrame {
  striker: [number, number, boolean];
  coins: Array<[number, number, boolean]>;
  events: CarromShotEvent[];
}

export interface CarromSimulation {
  coins: CarromDisc[];
  pocketedIds: string[];
  strikerPocketed: boolean;
  frames: CarromShotFrame[];
}

interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  m: number;
  gone: boolean;
}

const round = (v: number, digits: number) => {
  const k = 10 ** digits;
  return Math.round(v * k) / k;
};

export function simulateCarromShot(
  coinsInput: ReadonlyArray<CarromDisc>,
  seat: CarromSeat,
  shot: CarromShot,
  options: { friction?: number; recordFrames?: boolean } = {},
): CarromSimulation {
  const friction = options.friction ?? CARROM_FRICTION.normal;
  const speed = carromLaunchSpeed(shot.power);
  const [sx, sy] = seatToBoard(seat, shot.baselineX, CARROM_BASELINE_Y);
  // Direction is rotated as a point around the origin; rounding hides sin/cos differences between browsers
  const lx = round(Math.cos(shot.angleRad), 9);
  const ly = round(Math.sin(shot.angleRad), 9);
  const [ox, oy] = seatToBoard(seat, 50, 50);
  const [tx, ty] = seatToBoard(seat, 50 + lx, 50 + ly);

  const striker: Body = { x: sx, y: sy, vx: (tx - ox) * speed, vy: (ty - oy) * speed, r: CARROM_STRIKER_RADIUS, m: STRIKER_MASS, gone: false };
  const bodies: Body[] = [
    striker,
    ...coinsInput.map((c) => ({ x: c.x, y: c.y, vx: 0, vy: 0, r: CARROM_COIN_RADIUS, m: 1, gone: c.pocketed })),
  ];
  const pocketedIds: string[] = [];
  const frames: CarromShotFrame[] = [];

  for (let frame = 0; frame < MAX_FRAMES; frame++) {
    const events: CarromShotEvent[] = [];
    let moving = false;

    for (let step = 0; step < STEPS_PER_FRAME; step++) {
      moving = false;
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i]!;
        if (b.gone || (b.vx === 0 && b.vy === 0)) continue;
        const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
        const left = v - friction * DT;
        if (left <= 0) {
          b.vx = 0;
          b.vy = 0;
          continue;
        }
        moving = true;
        b.vx *= left / v;
        b.vy *= left / v;
        b.x += b.vx * DT;
        b.y += b.vy * DT;

        const lo = CARROM_FRAME + b.r;
        const hi = CARROM_BOARD_SIZE - lo;
        const hitWall = (impact: number) => {
          if (impact > 14) events.push({ kind: 'wall', intensity: Math.min(1, impact / 330), x: b.x, y: b.y });
        };
        if ((b.x < lo && b.vx < 0) || (b.x > hi && b.vx > 0)) {
          hitWall(Math.abs(b.vx));
          b.x = b.x < lo ? 2 * lo - b.x : 2 * hi - b.x;
          b.vx *= -CUSHION_BOUNCE;
          b.vy *= CUSHION_GRIP;
        }
        if ((b.y < lo && b.vy < 0) || (b.y > hi && b.vy > 0)) {
          hitWall(Math.abs(b.vy));
          b.y = b.y < lo ? 2 * lo - b.y : 2 * hi - b.y;
          b.vy *= -CUSHION_BOUNCE;
          b.vx *= CUSHION_GRIP;
        }
        // A disc tips in as soon as its centre is over the hole
        for (const [px, py] of CARROM_POCKETS) {
          const dx = b.x - px;
          const dy = b.y - py;
          if (dx * dx + dy * dy < CARROM_POCKET_RADIUS * CARROM_POCKET_RADIUS) {
            b.gone = true;
            b.vx = 0;
            b.vy = 0;
            if (i === 0) events.push({ kind: 'foul', intensity: 1, x: px, y: py });
            else {
              pocketedIds.push(coinsInput[i - 1]!.id);
              events.push({ kind: 'pocket', intensity: 1, x: px, y: py });
            }
            break;
          }
        }
      }

      for (let i = 0; i < bodies.length; i++) {
        const a = bodies[i]!;
        if (a.gone) continue;
        for (let j = i + 1; j < bodies.length; j++) {
          const b = bodies[j]!;
          if (b.gone) continue;
          const min = a.r + b.r;
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let d2 = dx * dx + dy * dy;
          if (d2 >= min * min || d2 === 0) continue;
          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const closing = dx * rvx + dy * rvy;
          let back = 0;
          if (closing < 0) {
            // Rewind to first contact so the collision normal is exact
            const vv = rvx * rvx + rvy * rvy;
            const root = closing * closing - vv * (d2 - min * min);
            back = Math.min(DT, (closing + Math.sqrt(root)) / vv);
            back = back > 0 ? back : 0;
            a.x -= a.vx * back;
            a.y -= a.vy * back;
            b.x -= b.vx * back;
            b.y -= b.vy * back;
            dx = b.x - a.x;
            dy = b.y - a.y;
            d2 = dx * dx + dy * dy;
          }
          const dist = Math.sqrt(d2) || 1;
          const nx = dx / dist;
          const ny = dy / dist;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            const k = (-(1 + (vn < -8 ? COIN_BOUNCE : 0.3)) * vn) / (1 / a.m + 1 / b.m);
            a.vx -= (k / a.m) * nx;
            a.vy -= (k / a.m) * ny;
            b.vx += (k / b.m) * nx;
            b.vy += (k / b.m) * ny;
            if (vn < -9) events.push({ kind: 'hit', intensity: Math.min(1, -vn / 330), x: a.x + nx * a.r, y: a.y + ny * a.r });
            a.x += a.vx * back;
            a.y += a.vy * back;
            b.x += b.vx * back;
            b.y += b.vy * back;
            moving = true;
          }
          // Whatever overlap is left (packed rack) is pushed apart gently
          const rest = min - Math.sqrt((b.x - a.x) ** 2 + (b.y - a.y) ** 2);
          if (rest > 0) {
            const share = b.m / (a.m + b.m);
            a.x -= nx * rest * share;
            a.y -= ny * rest * share;
            b.x += nx * rest * (1 - share);
            b.y += ny * rest * (1 - share);
          }
        }
      }
    }

    if (options.recordFrames) {
      frames.push({
        striker: [round(striker.x, 2), round(striker.y, 2), striker.gone],
        coins: bodies.slice(1).map((b) => [round(b.x, 2), round(b.y, 2), b.gone]),
        events,
      });
    }
    if (!moving) break;
  }

  return {
    coins: coinsInput.map((c, i) => {
      const b = bodies[i + 1]!;
      return { ...c, x: round(b.x, 3), y: round(b.y, 3), pocketed: b.gone };
    }),
    pocketedIds,
    strikerPocketed: striker.gone,
    frames,
  };
}

/** Queen in the middle, six around her, twelve outside, all touching. Whites form the classic Y. */
export function createInitialCarromRack(includeQueen = true): CarromDisc[] {
  const coins: CarromDisc[] = includeQueen ? [{ id: 'q0', kind: 'queen', x: 50, y: 50, pocketed: false }] : [];
  const gap = CARROM_COIN_RADIUS * 2 * 1.004;
  const count = { white: 0, black: 0 };
  const add = (kind: 'white' | 'black', deg: number, dist: number) => {
    const a = (deg * Math.PI) / 180;
    coins.push({ id: `${kind[0]}${count[kind]++}`, kind, x: round(50 + Math.cos(a) * dist, 4), y: round(50 + Math.sin(a) * dist, 4), pocketed: false });
  };
  for (let i = 0; i < 6; i++) add(i % 2 === 0 ? 'white' : 'black', i * 60 - 90, gap);
  for (let i = 0; i < 12; i++) {
    if (i % 2 === 0) add('white', i * 30 - 90, gap * 2);
    else add('black', i * 30 - 90, gap * Math.sqrt(3));
  }
  return coins;
}

/** Can the striker stand here? It may not touch a coin, and must cover an end circle fully or not at all. */
export function isLegalBaseline(coins: ReadonlyArray<CarromDisc>, seat: CarromSeat, x: number): boolean {
  if (x < CARROM_BASELINE_MIN || x > CARROM_BASELINE_MAX) return false;
  const clear = CARROM_BASE_CIRCLE_RADIUS + CARROM_STRIKER_RADIUS;
  for (const end of [CARROM_BASELINE_MIN, CARROM_BASELINE_MAX]) {
    const d = Math.abs(x - end);
    if (d > 0.001 && d < clear - 0.001) return false;
  }
  const [bx, by] = seatToBoard(seat, x, CARROM_BASELINE_Y);
  const min = CARROM_STRIKER_RADIUS + CARROM_COIN_RADIUS;
  return coins.every((c) => c.pocketed || (c.x - bx) ** 2 + (c.y - by) ** 2 >= min * min);
}

/** The closest place to `x` where the striker may stand */
export function nearestLegalBaseline(coins: ReadonlyArray<CarromDisc>, seat: CarromSeat, x: number): number {
  const want = Math.max(CARROM_BASELINE_MIN, Math.min(CARROM_BASELINE_MAX, x));
  for (let off = 0; off <= 55; off += 0.25) {
    for (const c of [want + off, want - off]) {
      const spot = c < CARROM_BASELINE_MIN + 0.13 ? CARROM_BASELINE_MIN : c > CARROM_BASELINE_MAX - 0.13 ? CARROM_BASELINE_MAX : c;
      if (Math.abs(spot - c) <= 0.25 && isLegalBaseline(coins, seat, spot)) return spot;
    }
  }
  return want;
}

export interface CarromAimPreview {
  /** Where the striker's centre is when it first touches something, in the shooter's view */
  hitX: number;
  hitY: number;
  hitKind: 'coin' | 'wall' | 'pocket';
  coinId?: string;
  /** Direction the struck coin leaves in, in the shooter's view */
  deflectDir?: [number, number];
  /** How full the contact is: 1 head-on, 0 a graze */
  fullness?: number;
  /** After a cushion: where the striker rebounds to, up to the next thing it touches */
  rebound?: { x: number; y: number; into: 'coin' | 'wall' | 'pocket' };
}

/** First thing a moving disc touches along a straight line */
function castDisc(
  discs: ReadonlyArray<{ id: string; x: number; y: number }>,
  x: number, y: number, dx: number, dy: number, radius: number, otherRadius: number,
): { t: number; id: string | null } {
  const lo = CARROM_FRAME + radius;
  const hi = CARROM_BOARD_SIZE - lo;
  let t = Infinity;
  let id: string | null = null;
  if (dx < -1e-6) t = Math.min(t, (lo - x) / dx);
  if (dx > 1e-6) t = Math.min(t, (hi - x) / dx);
  if (dy < -1e-6) t = Math.min(t, (lo - y) / dy);
  if (dy > 1e-6) t = Math.min(t, (hi - y) / dy);
  const reach = radius + otherRadius;
  for (const c of discs) {
    const fx = x - c.x;
    const fy = y - c.y;
    const b = fx * dx + fy * dy;
    const q = b * b - (fx * fx + fy * fy - reach * reach);
    if (q < 0) continue;
    // A disc resting right against the coin still hits it when it moves that way
    if (b >= -1e-6) continue;
    const hit = Math.max(0, -b - Math.sqrt(q));
    if (hit < t) {
      t = hit;
      id = c.id;
    }
  }
  return { t: Math.max(0, t), id };
}

/** How far along a line a disc gets before its centre is over a pocket, if that happens within `t` */
function pocketOnWay(x: number, y: number, dx: number, dy: number, t: number): number | null {
  for (const [px, py] of CARROM_POCKETS) {
    const fx = x - px;
    const fy = y - py;
    const b = fx * dx + fy * dy;
    const q = b * b - (fx * fx + fy * fy - CARROM_POCKET_RADIUS * CARROM_POCKET_RADIUS);
    if (q <= 0 || b >= 0) continue;
    const at = -b - Math.sqrt(q);
    if (at < t) return Math.max(0, at);
  }
  return null;
}

export function predictCarromAim(
  coins: ReadonlyArray<CarromDisc>, seat: CarromSeat, baselineX: number, angleRad: number,
): CarromAimPreview {
  const seen = coins.filter((c) => !c.pocketed).map((c) => {
    const [x, y] = boardToSeat(seat, c.x, c.y);
    return { id: c.id, x, y };
  });
  const dx = Math.cos(angleRad);
  const dy = Math.sin(angleRad);
  const { t, id } = castDisc(seen, baselineX, CARROM_BASELINE_Y, dx, dy, CARROM_STRIKER_RADIUS, CARROM_COIN_RADIUS);
  const drop = pocketOnWay(baselineX, CARROM_BASELINE_Y, dx, dy, t);
  if (drop !== null) return { hitX: baselineX + dx * drop, hitY: CARROM_BASELINE_Y + dy * drop, hitKind: 'pocket' };
  const hitX = baselineX + dx * t;
  const hitY = CARROM_BASELINE_Y + dy * t;
  const coin = seen.find((c) => c.id === id);
  if (!coin) {
    // Same losses as the simulation, so the drawn rebound is the one that will be played
    const lo = CARROM_FRAME + CARROM_STRIKER_RADIUS + 0.001;
    const hi = CARROM_BOARD_SIZE - lo;
    const offX = hitX <= lo || hitX >= hi;
    const offY = hitY <= lo || hitY >= hi;
    let bx = dx * (offX ? -CUSHION_BOUNCE : 1) * (offY ? CUSHION_GRIP : 1);
    let by = dy * (offY ? -CUSHION_BOUNCE : 1) * (offX ? CUSHION_GRIP : 1);
    const len = Math.hypot(bx, by) || 1;
    bx /= len;
    by /= len;
    const next = castDisc(seen, hitX, hitY, bx, by, CARROM_STRIKER_RADIUS, CARROM_COIN_RADIUS);
    const sink = pocketOnWay(hitX, hitY, bx, by, next.t);
    const go = sink ?? next.t;
    return { hitX, hitY, hitKind: 'wall', rebound: { x: hitX + bx * go, y: hitY + by * go, into: sink !== null ? 'pocket' : next.id ? 'coin' : 'wall' } };
  }
  const nx = coin.x - hitX;
  const ny = coin.y - hitY;
  const len = Math.hypot(nx, ny) || 1;
  const deflectDir: [number, number] = [nx / len, ny / len];
  return { hitX, hitY, hitKind: 'coin', coinId: coin.id, deflectDir, fullness: Math.max(0, deflectDir[0] * dx + deflectDir[1] * dy) };
}

/** True when a disc of `radius` can travel from one point to another without touching a coin */
export function isLaneClear(
  coins: ReadonlyArray<CarromDisc>, from: readonly [number, number], to: readonly [number, number], radius: number, ignoreId?: string,
): boolean {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const reach = radius + CARROM_COIN_RADIUS - 0.05;
  return coins.every((c) => {
    if (c.pocketed || c.id === ignoreId) return true;
    const along = (c.x - from[0]) * ux + (c.y - from[1]) * uy;
    if (along < 0 || along > len) return true;
    return Math.abs((c.x - from[0]) * uy - (c.y - from[1]) * ux) >= reach;
  });
}
