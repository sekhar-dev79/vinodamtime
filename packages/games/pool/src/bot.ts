import type { RandomSource } from '@vinodam/fairness';
import { groupOf, legalTargets, type PoolShootAction, type PoolState } from './index.js';
import { BALL_R, freeSpot, HEAD_Y, POCKETS, simulatePool, TABLE_L, TABLE_W, type PoolBall, type PoolShot } from './physics.js';

const LEVELS = {
  /** `miss` is how far off the aim can be, in degrees. `look` is how many shots are played through in the head. */
  easy: { miss: 1.5, look: 5 },
  medium: { miss: 0.6, look: 12 },
  hard: { miss: 0.2, look: 26 },
  difficult: { miss: 0.04, look: 48 },
} as const;

const clear = (balls: ReadonlyArray<PoolBall>, x1: number, y1: number, x2: number, y2: number, skip: number[]): boolean => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1e-6;
  return balls.every((b) => {
    if (b.potted || skip.includes(b.n)) return true;
    const t = Math.max(0, Math.min(1, ((b.x - x1) * dx + (b.y - y1) * dy) / (len * len)));
    return Math.hypot(b.x - x1 - dx * t, b.y - y1 - dy * t) > 2 * BALL_R - 0.05;
  });
};

interface Idea { angle: number; ease: number; run: number; target: number; pocket: number; from: { x: number; y: number } }

/** Every straight pot that is open from a given spot, easiest first */
function pots(balls: ReadonlyArray<PoolBall>, targets: number[], from: { x: number; y: number }): Idea[] {
  const out: Idea[] = [];
  for (const n of targets) {
    const o = balls.find((b) => b.n === n)!;
    POCKETS.forEach((p, pocket) => {
      const gx = p.mx - o.x;
      const gy = p.my - o.y;
      const run = Math.hypot(gx, gy);
      // A side pocket cannot be entered along the cushion
      if (p.y === TABLE_L / 2 && Math.abs(gx) / run < 0.42) return;
      const hx = o.x - (gx / run) * 2 * BALL_R;
      const hy = o.y - (gy / run) * 2 * BALL_R;
      const cx = hx - from.x;
      const cy = hy - from.y;
      const way = Math.hypot(cx, cy);
      if (way < 0.5) return;
      const cut = (cx * gx + cy * gy) / (way * run);
      if (cut < 0.2) return;
      if (hx < BALL_R || hx > TABLE_W - BALL_R || hy < BALL_R || hy > TABLE_L - BALL_R) return;
      if (!clear(balls, from.x, from.y, hx, hy, [0, n]) || !clear(balls, o.x, o.y, p.mx, p.my, [0, n])) return;
      out.push({ angle: Math.atan2(cy, cx), ease: (cut * cut * 130) / (18 + run + way * 0.6), run: run / cut + way * 0.5, target: n, pocket, from });
    });
  }
  return out.sort((a, b) => b.ease - a.ease);
}

export function planPoolShot(s: PoolState, id: string, level: keyof typeof LEVELS, rng: RandomSource): PoolShootAction {
  const L = LEVELS[level];
  const rnd = () => rng.int(0, 10_001) / 10_000;
  const wobble = () => ((rnd() + rnd() + rnd()) / 1.5 - 1) * L.miss * (Math.PI / 180);
  const targets = legalTargets(s, id);
  const cue = s.balls.find((b) => b.n === 0)!;
  const onEight = s.rules === 'eight' && targets.join() === '8';

  if (!s.broken) {
    const x = TABLE_W / 2 + (rnd() - 0.5) * 12;
    const head = s.balls.reduce((a, b) => (b.n !== 0 && b.y > a.y ? b : a), { n: -1, x: 0, y: -1, potted: false });
    return { type: 'shoot', place: { x, y: HEAD_Y }, angle: Math.atan2(head.y - HEAD_Y, head.x - x) + wobble() * 0.4, power: 0.92 + rnd() * 0.08, side: 0, lift: 0 };
  }

  // With the white ball in hand, stand straight behind the easiest ball
  let ideas: Idea[] = [];
  if (s.inHand === 'any') {
    for (const n of targets) {
      const o = s.balls.find((b) => b.n === n)!;
      for (const p of POCKETS) {
        const d = Math.hypot(p.mx - o.x, p.my - o.y);
        for (const back of [9, 14, 6]) {
          const spot = { x: o.x - ((p.mx - o.x) / d) * back, y: o.y - ((p.my - o.y) / d) * back };
          if (freeSpot(s.balls, spot.x, spot.y)) ideas.push(...pots(s.balls, [n], spot).slice(0, 1));
        }
      }
    }
    ideas.sort((a, b) => b.ease - a.ease);
  }
  if (ideas.length === 0) ideas = pots(s.balls, targets, cue);

  const at = (from: { x: number; y: number }) => s.balls.map((b) => (b.n === 0 ? { ...b, x: from.x, y: from.y } : b));
  const wrong = (n: number) => s.rules === 'eight' && !onEight && n === 8;
  let best: { v: number; shot: PoolShot; from: { x: number; y: number }; pocket: number } | null = null;
  const consider = (shot: PoolShot, from: { x: number; y: number }, pocket: number, ease: number) => {
    const res = simulatePool(at(from), shot, { maxSeconds: 14 });
    const down = res.events.flatMap((e) => (e.kind === 'pot' ? [e] : []));
    let v = ease * 6;
    if (down.some((e) => e.ball === 0)) v -= 70;
    if (res.firstHit === null || !targets.includes(res.firstHit)) v -= 60;
    if (down.some((e) => wrong(e.ball))) v -= 400;
    const mine = down.filter((e) => targets.includes(e.ball));
    if (mine.length > 0) {
      v += 50;
      if (onEight && s.callEight && mine[0]!.pocket !== pocket) v -= 400;
      // A pot is worth more when the next one is on
      const after = { ...s, balls: res.balls, broken: true, groups: s.groups };
      const next = legalTargets(after, id).filter((n) => !res.balls.find((b) => b.n === n)!.potted);
      const spot = res.balls.find((b) => b.n === 0)!;
      if (!spot.potted) v += Math.min(20, (pots(res.balls, next, spot)[0]?.ease ?? 0) * 12);
    } else if (!res.railAfter) v -= 25;
    if (s.rules === 'eight') v -= down.filter((e) => e.ball !== 0 && !targets.includes(e.ball) && groupOf(e.ball) !== 'eight').length * 12;
    if (!best || v > best.v) best = { v, shot, from, pocket };
  };

  let looks = 0;
  const lifts = level === 'easy' ? [0] : level === 'medium' ? [0, 0.35] : [0, 0.5, -0.5, -0.2];
  for (const idea of ideas.slice(0, level === 'easy' ? 3 : 7)) {
    const need = Math.min(0.72, 0.17 + idea.run / 260);
    for (const lift of lifts) for (const more of level === 'easy' ? [0.05] : [0, 0.1]) {
      if (looks++ >= L.look) break;
      consider({ angle: idea.angle, power: Math.min(1, need + more), side: 0, lift }, idea.from, idea.pocket, idea.ease);
    }
  }
  // Nothing open: find any way to touch the right ball, off a cushion if it must be
  if (!best || (best as { v: number }).v < 20) {
    for (let k = 0; k < 40; k++) {
      const o = s.balls.find((b) => b.n === targets[k % targets.length])!;
      const mirror = [{ x: o.x, y: o.y }, { x: -o.x + 2 * BALL_R, y: o.y }, { x: 2 * (TABLE_W - BALL_R) - o.x, y: o.y }, { x: o.x, y: -o.y + 2 * BALL_R }, { x: o.x, y: 2 * (TABLE_L - BALL_R) - o.y }][Math.floor(k / targets.length) % 5]!;
      consider({ angle: Math.atan2(mirror.y - cue.y, mirror.x - cue.x) + (rnd() - 0.5) * 0.04, power: 0.3 + rnd() * 0.25, side: 0, lift: 0 }, cue, k % 6, 0);
      if (best && (best as { v: number }).v > 0 && k > 12) break;
    }
  }
  const pick = best! as { shot: PoolShot; from: { x: number; y: number }; pocket: number };
  return {
    type: 'shoot', ...pick.shot, angle: pick.shot.angle + wobble(), power: Math.max(0.05, Math.min(1, pick.shot.power * (1 + (rnd() - 0.5) * L.miss * 0.12))),
    ...(s.inHand ? { place: { x: pick.from.x, y: pick.from.y } } : {}),
    ...(onEight && s.callEight ? { call: pick.pocket } : {}),
  };
}
