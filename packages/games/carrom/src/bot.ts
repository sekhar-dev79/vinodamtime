import type { RandomSource } from '@vinodam/fairness';
import {
  boardToSeat, CARROM_BASELINE_MAX, CARROM_BASELINE_MIN, CARROM_BASELINE_Y, CARROM_COIN_RADIUS, CARROM_FRAME, CARROM_POCKETS,
  CARROM_STRIKER_RADIUS, isLaneClear, isLegalBaseline, nearestLegalBaseline, simulateCarromShot,
  type CarromDisc, type CarromSeat, type CarromShot,
} from './physics.js';

export interface CarromBotBrief {
  coins: ReadonlyArray<CarromDisc>;
  seat: CarromSeat;
  friction: number;
  /** Value of pocketing each coin right now; negative means avoid */
  worth: (coin: CarromDisc) => number;
  /** Extra value once the shot is over, e.g. avoiding last-coin fouls */
  judge: (pocketed: ReadonlyArray<CarromDisc>, strikerPocketed: boolean) => number;
  firstShot: boolean;
}

const LEVELS = {
  easy: { wobble: 0.25, tries: 0 },
  medium: { wobble: 0.125, tries: 4 },
  hard: { wobble: 0.044, tries: 12 },
  difficult: { wobble: 0.004, tries: 40 },
} as const;

interface Idea extends CarromShot {
  promise: number;
}

/** Plans like a person: picks a coin and a pocket, finds where to stand, and tries the best ideas in its head */
export function planCarromShot(brief: CarromBotBrief, difficulty: keyof typeof LEVELS, rng: RandomSource): CarromShot {
  const { coins, seat } = brief;
  const { wobble, tries } = LEVELS[difficulty];
  const noise = () => (rng.int(0, 2001) - 1000) / 1000;
  const shaky = (shot: CarromShot): CarromShot => ({
    baselineX: shot.baselineX,
    angleRad: shot.angleRad + ((noise() + noise()) / 2) * wobble,
    power: Math.max(0.12, Math.min(1, shot.power * (1 + noise() * Math.min(0.2, wobble * 2.5)))),
  });

  // Everything below is in the shooter's own view, with the shooter at the bottom
  const seen: CarromDisc[] = coins.filter((c) => !c.pocketed).map((c) => {
    const [x, y] = boardToSeat(seat, c.x, c.y);
    return { ...c, x, y };
  });

  if (brief.firstShot) {
    const x = nearestLegalBaseline(coins, seat, 50 + noise() * 14);
    return shaky({ baselineX: x, angleRad: Math.atan2(50 - CARROM_BASELINE_Y, 50 - x), power: 0.8 + rng.int(0, 15) / 100 });
  }

  const reach = CARROM_FRAME + CARROM_STRIKER_RADIUS;
  const ideas: Idea[] = [];
  for (const coin of seen) {
    const worth = brief.worth(coin);
    if (worth <= 0) continue;
    for (const pocket of CARROM_POCKETS) {
      const px = pocket[0] - coin.x;
      const py = pocket[1] - coin.y;
      const toPocket = Math.hypot(px, py) || 1;
      const ux = px / toPocket;
      const uy = py / toPocket;
      if (!isLaneClear(seen, [coin.x, coin.y], pocket, CARROM_COIN_RADIUS, coin.id)) continue;
      const contact = CARROM_COIN_RADIUS + CARROM_STRIKER_RADIUS;
      const gx = coin.x - ux * contact;
      const gy = coin.y - uy * contact;
      // The striker has to fit where it would meet the coin; behind its own line is fine
      if (gx < reach || gx > 100 - reach || gy < reach || gy > 100 - reach) continue;
      for (let x = CARROM_BASELINE_MIN; x <= CARROM_BASELINE_MAX; x += 2.75) {
        const dx = gx - x;
        const dy = gy - CARROM_BASELINE_Y;
        const run = Math.hypot(dx, dy) || 1;
        const cut = (dx * ux + dy * uy) / run;
        if (cut < 0.32 || !isLegalBaseline(coins, seat, x)) continue;
        if (!isLaneClear(seen, [x, CARROM_BASELINE_Y], [gx, gy], CARROM_STRIKER_RADIUS, coin.id)) continue;
        ideas.push({
          baselineX: x,
          angleRad: Math.atan2(dy, dx),
          power: Math.min(1, 0.16 + (run + toPocket / (cut * cut)) / 330),
          promise: worth * (cut * 1.4 - toPocket / 160 - run / 260),
        });
      }
    }
  }
  ideas.sort((a, b) => b.promise - a.promise);
  // Not three versions of the same shot
  const distinct: Idea[] = [];
  for (const idea of ideas) {
    if (distinct.every((d) => Math.abs(d.baselineX - idea.baselineX) > 5 || Math.abs(d.angleRad - idea.angleRad) > 0.06)) distinct.push(idea);
    if (distinct.length >= Math.max(3, tries)) break;
  }

  // Nothing on: break up a cluster by aiming straight at something useful
  while (distinct.length < Math.max(2, tries / 2)) {
    const wanted = seen.filter((c) => brief.worth(c) > 0);
    const pool = wanted.length > 0 ? wanted : seen;
    const coin = pool[rng.int(0, pool.length)];
    const x = nearestLegalBaseline(coins, seat, CARROM_BASELINE_MIN + rng.int(0, 56));
    const bank = rng.int(0, 3) === 0 || !coin;
    const ty = coin ? (bank ? -coin.y : coin.y) : 50;
    distinct.push({ baselineX: x, angleRad: Math.atan2(ty - CARROM_BASELINE_Y, (coin?.x ?? 50) - x), power: 0.45 + rng.int(0, 45) / 100, promise: 0 });
  }

  if (tries === 0) return shaky(distinct[rng.int(0, Math.min(3, distinct.length))]!);

  let best: CarromShot = distinct[0]!;
  let bestValue = -Infinity;
  for (const idea of distinct.slice(0, tries)) {
    for (const power of tries > 10 ? [idea.power, Math.min(1, idea.power * 1.35)] : [idea.power]) {
      const shot = { baselineX: idea.baselineX, angleRad: idea.angleRad, power };
      const sim = simulateCarromShot(coins, seat, shot, { friction: brief.friction });
      const down = coins.filter((c) => sim.pocketedIds.includes(c.id));
      const value = down.reduce((sum, c) => sum + brief.worth(c), 0) + brief.judge(down, sim.strikerPocketed) + idea.promise * 0.05;
      if (value > bestValue) {
        bestValue = value;
        best = shot;
      }
    }
  }
  return shaky(best);
}
