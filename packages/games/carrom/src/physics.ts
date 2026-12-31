/**
 * Carrom table physics. Units: the board is 100 wide including its frame, time is in seconds.
 *
 * Discs slide on a powdered board, so they lose speed at a constant rate (sliding friction) instead of
 * fading out exponentially: slow discs stop crisply and hard shots keep their pace. They also turn: a thin
 * hit or a glancing cushion sets a disc spinning, spin changes the way it leaves the next contact, and a
 * spinning disc glides a little further. Contacts are played one after another in the exact order they
 * happen, so a blow runs through a packed rack coin by coin, and a drawn aim line matches the real shot.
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
export const CARROM_FRICTION: Record<CarromBoardSpeed, number> = { slow: 220, normal: 155, fast: 115 };
const COIN_BOUNCE = 0.95;
const CUSHION_BOUNCE = 0.74;
/** Rubbing where two polished edges meet, and where an edge meets the wooden frame */
const EDGE_GRIP = 0.07;
const CUSHION_GRIP = 0.16;
/** A disc needs this long over a hole to drop in: slow ones always do, a fast one clipping the rim can skim past */
const FALL_SECONDS = 0.011;

export const CARROM_FRAMES_PER_SECOND = 180;
const STEPS_PER_FRAME = 2;
const DT = 1 / (CARROM_FRAMES_PER_SECOND * STEPS_PER_FRAME);
const MAX_FRAMES = CARROM_FRAMES_PER_SECOND * 9;

/** Launch speed for a power between 0 and 1 */
export const carromLaunchSpeed = (power: number): number => 42 + 438 * Math.max(0, Math.min(1, power));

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

/** Place, whether it is down a pocket, and how far it has turned since the shot began, in radians */
export type CarromPose = [x: number, y: number, gone: boolean, angle: number];

export interface CarromShotFrame {
  striker: CarromPose;
  coins: CarromPose[];
  events: CarromShotEvent[];
}

export interface CarromSimulation {
  coins: CarromDisc[];
  pocketedIds: string[];
  strikerPocketed: boolean;
  /** From the flick until everything is still */
  ms: number;
  frames: CarromShotFrame[];
}

interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Turning speed in radians per second, and the angle so far */
  w: number;
  a: number;
  r: number;
  m: number;
  /** Time spent over a hole */
  sink: number;
  gone: boolean;
}

/** Slides and turns against the board for `dt`. Both share one friction, so both come to rest together. */
function drag(b: Body, friction: number, dt: number): boolean {
  const v2 = b.vx * b.vx + b.vy * b.vy;
  const rim = 0.6 * b.w * b.r;
  const s = Math.sqrt(v2 + rim * rim);
  const loss = friction * dt;
  if (s <= loss) {
    b.vx = 0;
    b.vy = 0;
    b.w = 0;
    return false;
  }
  const keep = 1 - loss / s;
  b.vx *= keep;
  b.vy *= keep;
  b.w *= Math.max(0, 1 - (0.8 * loss) / s);
  return true;
}

/** Bounce off a flat cushion whose normal (nx, ny) points into the board. A disc is taken as solid: I = mr²/2. */
function hitCushion(b: Pick<Body, 'vx' | 'vy' | 'w' | 'r'>, nx: number, ny: number): number {
  const into = -(b.vx * nx + b.vy * ny);
  const push = (1 + (into > 8 ? CUSHION_BOUNCE : 0.2)) * into;
  const slip = b.vy * nx - b.vx * ny - b.w * b.r;
  const grip = Math.max(-CUSHION_GRIP * push, Math.min(CUSHION_GRIP * push, slip / 3));
  b.vx += push * nx + grip * ny;
  b.vy += push * ny - grip * nx;
  b.w += (2 * grip) / b.r;
  return into;
}

/** Two discs meet; (nx, ny) points from a to b. Returns how fast they closed in. */
function hitDisc(a: Pick<Body, 'vx' | 'vy' | 'w' | 'r' | 'm'>, b: Pick<Body, 'vx' | 'vy' | 'w' | 'r' | 'm'>, nx: number, ny: number): number {
  const rx = b.vx - a.vx;
  const ry = b.vy - a.vy;
  const closing = -(rx * nx + ry * ny);
  const give = 1 / a.m + 1 / b.m;
  const push = ((1 + (closing > 8 ? COIN_BOUNCE : 0.6)) * closing) / give;
  // The edges rub as they meet, which throws a cut coin slightly forward and sets both turning
  const slip = ry * nx - rx * ny - a.w * a.r - b.w * b.r;
  const rub = Math.max(-EDGE_GRIP * push, Math.min(EDGE_GRIP * push, -slip / (3 * give)));
  a.vx -= (push * nx - rub * ny) / a.m;
  a.vy -= (push * ny + rub * nx) / a.m;
  b.vx += (push * nx - rub * ny) / b.m;
  b.vy += (push * ny + rub * nx) / b.m;
  a.w -= (2 * rub) / (a.m * a.r);
  b.w -= (2 * rub) / (b.m * b.r);
  return closing;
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

  const still = { w: 0, a: 0, sink: 0 };
  const striker: Body = { ...still, x: sx, y: sy, vx: (tx - ox) * speed, vy: (ty - oy) * speed, r: CARROM_STRIKER_RADIUS, m: STRIKER_MASS, gone: false };
  const bodies: Body[] = [
    striker,
    ...coinsInput.map((c) => ({ ...still, x: c.x, y: c.y, vx: 0, vy: 0, r: CARROM_COIN_RADIUS, m: 1, gone: c.pocketed })),
  ];
  const pocketedIds: string[] = [];
  const frames: CarromShotFrame[] = [];
  const near: Array<[Body, Body]> = [];
  let events: CarromShotEvent[] = [];
  let count = 0;

  /** Everything glides on for `t`; whatever has hung over a hole long enough goes down */
  const glide = (t: number) => {
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i]!;
      if (b.gone || (b.vx === 0 && b.vy === 0 && b.w === 0)) continue;
      b.x += b.vx * t;
      b.y += b.vy * t;
      b.a += b.w * t;
      // Only the corners have holes
      const px = b.x < 50 ? POCKET_INSET : CARROM_BOARD_SIZE - POCKET_INSET;
      const py = b.y < 50 ? POCKET_INSET : CARROM_BOARD_SIZE - POCKET_INSET;
      const dx = b.x - px;
      const dy = b.y - py;
      // It tips once its centre is over the hole
      if (dx * dx + dy * dy >= CARROM_POCKET_RADIUS * CARROM_POCKET_RADIUS) {
        if (b.sink > 0) {
          // Back out over the rim, which takes some of its pace
          const keep = 1 - 0.5 * (b.sink / FALL_SECONDS);
          b.vx *= keep;
          b.vy *= keep;
          b.sink = 0;
        }
        continue;
      }
      b.sink += t;
      const v2 = b.vx * b.vx + b.vy * b.vy;
      if (b.sink < FALL_SECONDS && v2 > 900) continue;
      b.gone = true;
      b.vx = 0;
      b.vy = 0;
      b.w = 0;
      if (i === 0) events.push({ kind: 'foul', intensity: 1, x: px, y: py });
      else {
        pocketedIds.push(coinsInput[i - 1]!.id);
        events.push({ kind: 'pocket', intensity: 1, x: px, y: py });
      }
    }
  };

  /** One small step of time, stopping at each contact on the way in the order they come */
  const step = () => {
    let fastest = 0;
    for (const b of bodies) if (!b.gone) fastest = Math.max(fastest, b.vx * b.vx + b.vy * b.vy);
    // A light coin can leave quicker than the striker came, so look a little further than the fastest disc gets
    const reach = 3 * Math.sqrt(fastest) * DT + 0.01;
    near.length = 0;
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i]!;
      if (a.gone) continue;
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j]!;
        if (b.gone) continue;
        const far = a.r + b.r + reach;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (dx * dx + dy * dy < far * far) near.push([a, b]);
      }
    }

    let left = DT;
    for (let contacts = 0; contacts < 240; contacts++) {
      let first = left;
      let hardest = 0;
      let one: Body | null = null;
      let two: Body | null = null;
      let wx = 0;
      let wy = 0;
      const sooner = (t: number, closing: number) => t < first - 1e-9 || (t <= first + 1e-9 && closing > hardest);
      for (const [a, b] of near) {
        if (a.gone || b.gone) continue;
        const rx = b.vx - a.vx;
        const ry = b.vy - a.vy;
        if (rx === 0 && ry === 0) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const along = dx * rx + dy * ry;
        if (along >= 0) continue;
        const min = a.r + b.r;
        const gap = dx * dx + dy * dy - min * min;
        const closing = -along / min;
        if (closing < 0.05) continue;
        let t = 0;
        if (gap > 0) {
          const vv = rx * rx + ry * ry;
          const root = along * along - vv * gap;
          if (root <= 0) continue;
          t = (-along - Math.sqrt(root)) / vv;
        }
        if (t <= left && sooner(t, closing)) {
          first = t;
          hardest = closing;
          one = a;
          two = b;
        }
      }
      for (const b of bodies) {
        if (b.gone || (b.vx === 0 && b.vy === 0)) continue;
        const lo = CARROM_FRAME + b.r;
        const hi = CARROM_BOARD_SIZE - lo;
        const tx = b.vx < 0 ? (lo - b.x) / b.vx : b.vx > 0 ? (hi - b.x) / b.vx : Infinity;
        const ty = b.vy < 0 ? (lo - b.y) / b.vy : b.vy > 0 ? (hi - b.y) / b.vy : Infinity;
        const t = Math.max(0, Math.min(tx, ty));
        const speedIn = tx <= ty ? Math.abs(b.vx) : Math.abs(b.vy);
        if (t <= left && sooner(t, speedIn)) {
          first = t;
          hardest = speedIn;
          one = b;
          two = null;
          wx = tx <= ty ? (b.vx < 0 ? 1 : -1) : 0;
          wy = tx <= ty ? 0 : b.vy < 0 ? 1 : -1;
        }
      }
      if (!one) break;
      if (first > 0) {
        glide(first);
        left -= first;
      }
      if (one.gone || two?.gone) continue;
      if (two) {
        const dx = two.x - one.x;
        const dy = two.y - one.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const nx = dx / dist;
        const ny = dy / dist;
        const closing = hitDisc(one, two, nx, ny);
        if (closing > 9) events.push({ kind: 'hit', intensity: Math.min(1, closing / 330), x: one.x + nx * one.r, y: one.y + ny * one.r });
      } else {
        const into = hitCushion(one, wx, wy);
        if (into > 14) events.push({ kind: 'wall', intensity: Math.min(1, into / 330), x: one.x, y: one.y });
        // Too soft to bounce: it rests against the frame and slides along it
        else if (into < 3) {
          if (wx) one.vx = 0;
          else one.vy = 0;
        }
      }
    }
    if (left > 0) glide(left);

    // Rounding can leave a hair of overlap in a packed rack: ease it apart
    for (const [a, b] of near) {
      if (a.gone || b.gone) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const min = a.r + b.r - 0.002;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const dist = Math.sqrt(d2);
      const push = (min - dist) / dist / (a.m + b.m);
      a.x -= dx * push * b.m;
      a.y -= dy * push * b.m;
      b.x += dx * push * a.m;
      b.y += dy * push * a.m;
    }
    for (const b of bodies) {
      const lo = CARROM_FRAME + b.r;
      const hi = CARROM_BOARD_SIZE - lo;
      b.x = b.x < lo ? lo : b.x > hi ? hi : b.x;
      b.y = b.y < lo ? lo : b.y > hi ? hi : b.y;
    }
  };

  const dragAll = () => {
    let moving = false;
    for (const b of bodies) if (!b.gone && (b.vx !== 0 || b.vy !== 0 || b.w !== 0) && drag(b, friction, DT / 2)) moving = true;
    return moving;
  };
  const pose = (b: Body): CarromPose => [round(b.x, 3), round(b.y, 3), b.gone, round(b.a, 3)];

  for (let moving = true; moving && count < MAX_FRAMES; count++) {
    events = [];
    for (let i = 0; i < STEPS_PER_FRAME && moving; i++) {
      // Half the friction before and half after, so a disc stops exactly where it should
      dragAll();
      step();
      moving = dragAll();
    }
    if (options.recordFrames) frames.push({ striker: pose(striker), coins: bodies.slice(1).map(pose), events });
  }

  return {
    coins: coinsInput.map((c, i) => {
      const b = bodies[i + 1]!;
      return { ...c, x: round(b.x, 3), y: round(b.y, 3), pocketed: b.gone };
    }),
    pocketedIds,
    strikerPocketed: striker.gone,
    ms: Math.round((count / CARROM_FRAMES_PER_SECOND) * 1000),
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
  /** Where the striker itself goes on to after the contact; shorter when it gave more of its pace away */
  carryDir?: [number, number];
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
    const after = { vx: dx * 100, vy: dy * 100, w: 0, r: CARROM_STRIKER_RADIUS };
    if (offX) hitCushion(after, dx < 0 ? 1 : -1, 0);
    if (offY) hitCushion(after, 0, dy < 0 ? 1 : -1);
    let bx = after.vx;
    let by = after.vy;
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
  const own = { vx: dx * 100, vy: dy * 100, w: 0, r: CARROM_STRIKER_RADIUS, m: STRIKER_MASS };
  const struck = { vx: 0, vy: 0, w: 0, r: CARROM_COIN_RADIUS, m: 1 };
  hitDisc(own, struck, nx / len, ny / len);
  const pace = Math.hypot(struck.vx, struck.vy) || 1;
  return {
    hitX, hitY, hitKind: 'coin', coinId: coin.id,
    deflectDir: [struck.vx / pace, struck.vy / pace],
    carryDir: [own.vx / 100, own.vy / 100],
    fullness: Math.max(0, (nx * dx + ny * dy) / len),
  };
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
