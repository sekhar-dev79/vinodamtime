/**
 * A 9-foot table seen from above, in inches, standing on end so it fits a phone: 50 wide, 100 long.
 * Balls slide, grip the cloth and roll, so follow, draw and side spin come out of the motion by themselves.
 */
export const TABLE_W = 50;
export const TABLE_L = 100;
/** A quarter larger than life, as are the pockets, so a phone screen is big enough to aim on */
export const BALL_R = 1.42;
export const HEAD_Y = 75;
export const FOOT_Y = 25;
export const POOL_FPS = 60;

const G = 386;
const SLIDE = 0.2;
const ROLL = 0.036;
const SPIN_DOWN = 14;
const BALL_BOUNCE = 0.95;
export const TOP_SPEED = 330;
/** Fine control for soft shots, and still a full break */
export const speedOf = (power: number): number => 9 + (TOP_SPEED - 9) * Math.pow(Math.min(1, Math.max(0, power)), 1.55);

export interface PoolBall {
  n: number;
  x: number;
  y: number;
  potted: boolean;
}
export interface PoolShot {
  /** 0 points along +x, growing towards +y */
  angle: number;
  power: number;
  /** Where the tip meets the ball, from -1 to 1: right is right-hand side, up is follow */
  side: number;
  lift: number;
}

const CORNER = 6.1 / Math.SQRT2;
const SIDE = 3.35;
export interface Pocket { x: number; y: number; r: number; /** The middle of the mouth, which is what to aim for */ mx: number; my: number }
export const POCKETS: ReadonlyArray<Pocket> = [
  { x: -1.4, y: -1.4, r: 3.15, mx: 1.3, my: 1.3 },
  { x: TABLE_W + 1.4, y: -1.4, r: 3.15, mx: TABLE_W - 1.3, my: 1.3 },
  { x: -2.2, y: TABLE_L / 2, r: 2.4, mx: 0.25, my: TABLE_L / 2 },
  { x: TABLE_W + 2.2, y: TABLE_L / 2, r: 2.4, mx: TABLE_W - 0.25, my: TABLE_L / 2 },
  { x: -1.4, y: TABLE_L + 1.4, r: 3.15, mx: 1.3, my: TABLE_L - 1.3 },
  { x: TABLE_W + 1.4, y: TABLE_L + 1.4, r: 3.15, mx: TABLE_W - 1.3, my: TABLE_L - 1.3 },
];

export interface Rail { x1: number; y1: number; x2: number; y2: number; jaw: boolean }
/** One quarter of the table, mirrored to make the rest */
export const RAILS: ReadonlyArray<Rail> = (() => {
  const quarter: Rail[] = [
    { x1: CORNER, y1: 0, x2: TABLE_W / 2, y2: 0, jaw: false },
    { x1: 0, y1: CORNER, x2: 0, y2: TABLE_L / 2 - SIDE, jaw: false },
    { x1: CORNER, y1: 0, x2: CORNER - 0.788 * 3.1, y2: -0.616 * 3.1, jaw: true },
    { x1: 0, y1: CORNER, x2: -0.616 * 3.1, y2: CORNER - 0.788 * 3.1, jaw: true },
    { x1: 0, y1: TABLE_L / 2 - SIDE, x2: -0.97 * 2.8, y2: TABLE_L / 2 - SIDE + 0.242 * 2.8, jaw: true },
  ];
  const flipX = (r: Rail): Rail => ({ ...r, x1: TABLE_W - r.x1, x2: TABLE_W - r.x2 });
  const flipY = (r: Rail): Rail => ({ ...r, y1: TABLE_L - r.y1, y2: TABLE_L - r.y2 });
  const half = [...quarter, ...quarter.map(flipX)];
  return [...half, ...half.map(flipY)];
})();

export type PoolEvent =
  | { kind: 'hit'; a: number; b: number; x: number; y: number; speed: number }
  | { kind: 'rail'; ball: number; x: number; y: number; speed: number }
  | { kind: 'pot'; ball: number; pocket: number; speed: number };

export interface PoolFrame {
  /** x, y and the three spins of every ball, in the order the balls were given. Potted balls have x = NaN. */
  data: Float32Array;
  events: PoolEvent[];
}
export interface PoolResult {
  balls: PoolBall[];
  frames: PoolFrame[];
  /** In the order they happened */
  events: PoolEvent[];
  firstHit: number | null;
  /** The ball touched a cushion, or fell, after the first contact */
  railAfter: boolean;
  railsOnBreak: number;
}

interface Body { n: number; x: number; y: number; vx: number; vy: number; wx: number; wy: number; wz: number; in: boolean }

export function simulatePool(balls: ReadonlyArray<PoolBall>, shot: PoolShot, opts: { record?: boolean; maxSeconds?: number } = {}): PoolResult {
  const b: Body[] = balls.map((o) => ({ n: o.n, x: o.x, y: o.y, vx: 0, vy: 0, wx: 0, wy: 0, wz: 0, in: !o.potted }));
  const cue = b.find((o) => o.n === 0)!;
  const dx = Math.cos(shot.angle);
  const dy = Math.sin(shot.angle);
  const v0 = speedOf(shot.power);
  cue.vx = dx * v0;
  cue.vy = dy * v0;
  // The tip slips off the ball further out than half its radius
  const roll = (2.5 * v0 * Math.max(-1, Math.min(1, shot.lift)) * 0.5) / BALL_R;
  cue.wy = dx * roll;
  cue.wx = -dy * roll;
  // y runs down the screen, so right-hand side spins the other way round
  cue.wz = -(2.5 * v0 * Math.max(-1, Math.min(1, shot.side)) * 0.45) / BALL_R;

  const frames: PoolFrame[] = [];
  const events: PoolEvent[] = [];
  let firstHit: number | null = null;
  let railAfter = false;
  const railed = new Set<number>();
  let fresh: PoolEvent[] = [];
  const say = (e: PoolEvent) => { events.push(e); fresh.push(e); };
  const snap = () => {
    if (!opts.record) return;
    const data = new Float32Array(b.length * 5);
    b.forEach((o, i) => data.set(o.in ? [o.x, o.y, o.wx, o.wy, o.wz] : [NaN, NaN, 0, 0, 0], i * 5));
    frames.push({ data, events: fresh });
    fresh = [];
  };
  snap();

  const cloth = (o: Body, dt: number) => {
    const ux = o.vx - BALL_R * o.wy;
    const uy = o.vy + BALL_R * o.wx;
    const u = Math.hypot(ux, uy);
    const grip = 3.5 * SLIDE * G * dt;
    if (u > grip) {
      const ax = (-SLIDE * G * ux) / u;
      const ay = (-SLIDE * G * uy) / u;
      o.vx += ax * dt;
      o.vy += ay * dt;
      o.wx += (2.5 * ay * dt) / BALL_R;
      o.wy -= (2.5 * ax * dt) / BALL_R;
    } else {
      // The last bit of slip is shared between speed and spin, and from here the ball rolls
      o.vx -= (ux * 2) / 7;
      o.vy -= (uy * 2) / 7;
      const v = Math.hypot(o.vx, o.vy);
      const slow = ROLL * G * dt;
      const k = v <= slow ? 0 : (v - slow) / v;
      o.vx *= k;
      o.vy *= k;
      o.wy = o.vx / BALL_R;
      o.wx = -o.vy / BALL_R;
    }
    const s = SPIN_DOWN * dt;
    o.wz = Math.abs(o.wz) <= s ? 0 : o.wz - Math.sign(o.wz) * s;
  };

  const cushion = (o: Body, nx: number, ny: number) => {
    const vn = o.vx * nx + o.vy * ny;
    if (vn >= 0) return;
    const hit = -vn;
    const e = 0.86 - 0.2 * Math.min(1, hit / 250);
    const tx = -ny;
    const ty = nx;
    const vt = o.vx * tx + o.vy * ty;
    const slip = vt - BALL_R * o.wz;
    const most = 0.16 * (1 + e) * hit;
    const dvt = -Math.max(-most, Math.min(most, (2 / 7) * slip));
    const vn2 = hit * e;
    const vt2 = vt + dvt;
    o.vx = nx * vn2 + tx * vt2;
    o.vy = ny * vn2 + ty * vt2;
    o.wz -= (2.5 * dvt) / BALL_R;
    // The rubber takes most of the roll out of the ball
    o.wx = o.wx * 0.35 - (0.35 * o.vy) / BALL_R;
    o.wy = o.wy * 0.35 + (0.35 * o.vx) / BALL_R;
  };

  const MIN2 = 4 * BALL_R * BALL_R;
  const NEAR = 2 * BALL_R + 0.05;
  const maxFrames = (opts.maxSeconds ?? 26) * POOL_FPS;
  for (let f = 0; f < maxFrames; f++) {
    let top = 0;
    for (const o of b) if (o.in) top = Math.max(top, Math.hypot(o.vx, o.vy));
    const steps = Math.max(2, Math.ceil(top / POOL_FPS / 0.3));
    const dt = 1 / POOL_FPS / steps;
    for (let s = 0; s < steps; s++) {
      for (const o of b) {
        if (!o.in || (o.vx === 0 && o.vy === 0 && o.wx === 0 && o.wy === 0 && o.wz === 0)) continue;
        cloth(o, dt);
        o.x += o.vx * dt;
        o.y += o.vy * dt;
      }
      for (let i = 0; i < b.length; i++) {
        const p = b[i]!;
        if (!p.in) continue;
        for (let j = i + 1; j < b.length; j++) {
          const q = b[j]!;
          if (!q.in) continue;
          let rx = q.x - p.x;
          let ry = q.y - p.y;
          if (rx > NEAR || rx < -NEAR || ry > NEAR || ry < -NEAR) continue;
          let d2 = rx * rx + ry * ry;
          if (d2 >= MIN2) continue;
          const wx = q.vx - p.vx;
          const wy = q.vy - p.vy;
          const closing = rx * wx + ry * wy;
          // Go back to the moment they touched, or a thin cut would leave at the wrong angle
          let back = 0;
          if (closing < 0) {
            const a = wx * wx + wy * wy;
            const h = -closing;
            const disc = h * h - a * (d2 - MIN2);
            if (a > 1e-9 && disc > 0) back = Math.min(dt * 1.5, (Math.sqrt(disc) - h) / a);
            if (back < 0) back = 0;
          }
          p.x -= p.vx * back; p.y -= p.vy * back;
          q.x -= q.vx * back; q.y -= q.vy * back;
          rx = q.x - p.x; ry = q.y - p.y;
          d2 = rx * rx + ry * ry;
          const d = Math.sqrt(d2) || 1e-6;
          const nx = rx / d;
          const ny = ry / d;
          const vn = wx * nx + wy * ny;
          if (vn < 0) {
            const k = (-(1 + BALL_BOUNCE) * vn) / 2;
            p.vx -= k * nx; p.vy -= k * ny;
            q.vx += k * nx; q.vy += k * ny;
            if (firstHit === null && (p.n === 0 || q.n === 0)) firstHit = p.n === 0 ? q.n : p.n;
            if (-vn > 1.2) say({ kind: 'hit', a: p.n, b: q.n, x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, speed: -vn });
          }
          const push = (2 * BALL_R - d) / 2 + 1e-5;
          if (push > 0) { p.x -= nx * push; p.y -= ny * push; q.x += nx * push; q.y += ny * push; }
          p.x += p.vx * back; p.y += p.vy * back;
          q.x += q.vx * back; q.y += q.vy * back;
        }
      }
      for (const o of b) {
        if (!o.in || (o.x > 3.8 && o.x < TABLE_W - 3.8 && o.y > 3.8 && o.y < TABLE_L - 3.8)) continue;
        const hole = POCKETS.findIndex((p) => (o.x - p.x) ** 2 + (o.y - p.y) ** 2 < p.r * p.r);
        const gone = o.x < -4 || o.x > TABLE_W + 4 || o.y < -4 || o.y > TABLE_L + 4;
        if (hole >= 0 || gone) {
          const at = hole >= 0 ? hole : POCKETS.reduce((best, p, i) => ((o.x - p.x) ** 2 + (o.y - p.y) ** 2 < (o.x - POCKETS[best]!.x) ** 2 + (o.y - POCKETS[best]!.y) ** 2 ? i : best), 0);
          say({ kind: 'pot', ball: o.n, pocket: at, speed: Math.hypot(o.vx, o.vy) });
          o.in = false;
          o.vx = o.vy = o.wx = o.wy = o.wz = 0;
          if (firstHit !== null) railAfter = true;
          continue;
        }
        for (const r of RAILS) {
          const ex = r.x2 - r.x1;
          const ey = r.y2 - r.y1;
          const t = Math.max(0, Math.min(1, ((o.x - r.x1) * ex + (o.y - r.y1) * ey) / (ex * ex + ey * ey)));
          const cx = o.x - (r.x1 + ex * t);
          const cy = o.y - (r.y1 + ey * t);
          const d2 = cx * cx + cy * cy;
          if (d2 >= BALL_R * BALL_R) continue;
          const d = Math.sqrt(d2) || 1e-6;
          const nx = cx / d;
          const ny = cy / d;
          const speed = -(o.vx * nx + o.vy * ny);
          cushion(o, nx, ny);
          o.x += nx * (BALL_R - d);
          o.y += ny * (BALL_R - d);
          if (speed > 1.5) {
            say({ kind: 'rail', ball: o.n, x: o.x - nx * BALL_R, y: o.y - ny * BALL_R, speed });
            if (firstHit !== null) railAfter = true;
            if (o.n !== 0) railed.add(o.n);
          }
        }
      }
    }
    snap();
    if (b.every((o) => !o.in || (o.vx === 0 && o.vy === 0 && Math.abs(o.wz) < 6))) break;
  }
  const round = (v: number) => Math.round(v * 1000) / 1000;
  return {
    balls: b.map((o) => ({ n: o.n, x: round(o.x), y: round(o.y), potted: !o.in })),
    frames, events, firstHit, railAfter,
    railsOnBreak: railed.size + events.filter((e) => e.kind === 'pot' && e.ball !== 0).length,
  };
}

/** What the cue ball meets first along a line, for the aiming guide */
export function lookAlong(balls: ReadonlyArray<PoolBall>, angle: number): { x: number; y: number; ball: PoolBall | null; ballDir: number; cueDir: number } {
  const cue = balls.find((b) => b.n === 0)!;
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let best = Infinity;
  let ball: PoolBall | null = null;
  for (const o of balls) {
    if (o.n === 0 || o.potted) continue;
    const rx = o.x - cue.x;
    const ry = o.y - cue.y;
    const along = rx * dx + ry * dy;
    if (along <= 0) continue;
    const off2 = rx * rx + ry * ry - along * along;
    if (off2 >= 4 * BALL_R * BALL_R) continue;
    const t = along - Math.sqrt(4 * BALL_R * BALL_R - off2);
    if (t < best) { best = t; ball = o; }
  }
  if (!ball) {
    const wall = Math.min(
      dx > 1e-6 ? (TABLE_W - BALL_R - cue.x) / dx : dx < -1e-6 ? (BALL_R - cue.x) / dx : Infinity,
      dy > 1e-6 ? (TABLE_L - BALL_R - cue.y) / dy : dy < -1e-6 ? (BALL_R - cue.y) / dy : Infinity,
    );
    best = Math.max(0, wall);
  }
  const x = cue.x + dx * best;
  const y = cue.y + dy * best;
  const ballDir = ball ? Math.atan2(ball.y - y, ball.x - x) : 0;
  // A sliding ball leaves square to the line of centres
  const cross = Math.cos(ballDir) * dy - Math.sin(ballDir) * dx;
  return { x, y, ball, ballDir, cueDir: ballDir + (cross >= 0 ? Math.PI / 2 : -Math.PI / 2) };
}

export const freeSpot = (balls: ReadonlyArray<PoolBall>, x: number, y: number, ignore = 0): boolean =>
  x >= BALL_R && x <= TABLE_W - BALL_R && y >= BALL_R && y <= TABLE_L - BALL_R &&
  balls.every((b) => b.potted || b.n === ignore || (b.x - x) ** 2 + (b.y - y) ** 2 >= (2 * BALL_R + 0.02) ** 2);
