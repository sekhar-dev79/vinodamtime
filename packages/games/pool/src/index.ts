import { z } from 'zod';
import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';
import type { GameModule } from '@vinodam/game-engine';
import { planPoolShot } from './bot.js';
import { BALL_R, FOOT_Y, freeSpot, HEAD_Y, POCKETS, simulatePool, TABLE_W, type PoolBall, type PoolShot } from './physics.js';

export * from './physics.js';

export const poolConfigSchema = z.object({
  rules: z.enum(['eight', 'nine', 'clear']).default('eight'),
  /** Name the pocket before you go for the eight */
  callEight: z.boolean().default(false),
});
export type PoolConfig = z.infer<typeof poolConfigSchema>;
export type PoolGroup = 'solids' | 'stripes';

export interface PoolShootAction extends PoolShot {
  type: 'shoot';
  /** Where the cue ball is put down, when it is in hand */
  place?: { x: number; y: number };
  call?: number;
}
export type PoolAction = PoolShootAction | { type: 'resign' };

export interface PoolState {
  playerOrder: string[];
  rules: PoolConfig['rules'];
  callEight: boolean;
  balls: PoolBall[];
  groups: Record<string, PoolGroup | null>;
  currentTurnPlayerId: string;
  /** 'line' is behind the head string, for the break. 'any' is the whole table, after a foul. */
  inHand: 'line' | 'any' | null;
  broken: boolean;
  shots: number;
  last: {
    by: string;
    shot: PoolShot;
    /** The table as it stood when the ball was struck */
    from: PoolBall[];
    potted: number[];
    foul: 'scratch' | 'no-hit' | 'wrong-ball' | 'no-rail' | null;
    tone: 'plain' | 'good' | 'foul' | 'win';
    text: string;
  } | null;
  winnerPlayerId: string | null;
  resigned: boolean;
}

export const groupOf = (n: number): PoolGroup | 'eight' | 'cue' => (n === 0 ? 'cue' : n === 8 ? 'eight' : n < 8 ? 'solids' : 'stripes');

/** The balls a player may hit first right now */
export function legalTargets(s: Pick<PoolState, 'rules' | 'balls' | 'groups' | 'broken'>, playerId: string): number[] {
  const up = s.balls.filter((b) => !b.potted && b.n !== 0).map((b) => b.n);
  if (!s.broken || s.rules === 'clear') return up;
  if (s.rules === 'nine') return up.length ? [Math.min(...up)] : [];
  const g = s.groups[playerId];
  if (!g) return up.filter((n) => n !== 8);
  const mine = up.filter((n) => groupOf(n) === g);
  return mine.length > 0 ? mine : [8];
}

const rack = (rules: PoolConfig['rules'], rng: RandomSource): PoolBall[] => {
  const gap = BALL_R * 2 + 0.015;
  const spots: Array<[number, number]> = [];
  const rows = rules === 'nine' ? [1, 2, 3, 2, 1] : [1, 2, 3, 4, 5];
  rows.forEach((n, r) => {
    for (let i = 0; i < n; i++) spots.push([TABLE_W / 2 + (i - (n - 1) / 2) * gap, FOOT_Y - r * gap * 0.8661]);
  });
  let order: number[];
  if (rules === 'nine') {
    const rest = fisherYatesShuffle([2, 3, 4, 5, 6, 7, 8], rng);
    order = [1, ...rest.slice(0, 3), 9, ...rest.slice(3)];
  } else {
    // The eight in the middle, and one of each group in the back corners
    const solids = fisherYatesShuffle([1, 2, 3, 4, 5, 6, 7], rng);
    const stripes = fisherYatesShuffle([9, 10, 11, 12, 13, 14, 15], rng);
    const corners = rng.int(0, 2) ? [solids.pop()!, stripes.pop()!] : [stripes.pop()!, solids.pop()!];
    const rest = fisherYatesShuffle([...solids, ...stripes], rng);
    order = Array.from({ length: 15 }, (_, i) => (i === 4 ? 8 : i === 10 ? corners[0]! : i === 14 ? corners[1]! : rest.pop()!));
  }
  // No two breaks are alike, because no rack is perfect
  const nudge = () => (rng.int(0, 1000) / 1000 - 0.5) * 0.012;
  return [
    { n: 0, x: TABLE_W / 2, y: HEAD_Y, potted: false },
    ...order.map((n, i) => ({ n, x: spots[i]![0] + nudge(), y: spots[i]![1] + nudge(), potted: false })).sort((a, b) => a.n - b.n),
  ];
};

/** Puts a ball back on the foot spot, or as near behind it as there is room */
function respot(balls: PoolBall[], n: number): void {
  const ball = balls.find((b) => b.n === n)!;
  for (let k = 0; k < 400; k++) {
    const y = FOOT_Y + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.4;
    if (freeSpot(balls, TABLE_W / 2, y, n)) { ball.x = TABLE_W / 2; ball.y = y; ball.potted = false; return; }
  }
}

const list = (ns: number[]) => (ns.length === 1 ? `the ${ns[0]}` : `${ns.length} balls`);

export const poolModule: GameModule<PoolConfig, PoolState, PoolAction> = {
  id: '8-ball-pool',
  name: '8 Ball Pool',
  description: 'Real ball physics with side spin, follow and draw. Eight ball, nine ball, or clear the table alone.',
  version: '1.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 2,
  maxPlayers: 2,
  offlineCapable: true,
  instructions: [
    'Drag round the table to aim, set the power, and let go to shoot.',
    'The first ball you pot decides your group: solids or stripes.',
    'Clear your group, then pot the eight.',
    'Pot the white ball, or hit the wrong ball first, and your rival may put the white ball anywhere.',
  ],
  defaultConfig: { rules: 'eight', callEight: false },
  configSchema: poolConfigSchema,
  createInitialState(config, ctx) {
    const rules = config.rules ?? 'eight';
    const players = rules === 'clear' ? [ctx.playerIds[0] ?? 'You'] : [ctx.playerIds[0] ?? 'player-1', ctx.playerIds[1] ?? 'Bot'];
    return {
      state: {
        playerOrder: players, rules, callEight: config.callEight ?? false, balls: rack(rules, ctx.rng), groups: Object.fromEntries(players.map((p) => [p, null])),
        currentTurnPlayerId: players[0]!, inHand: 'line', broken: false, shots: 0, last: null, winnerPlayerId: null, resigned: false,
      },
      currentTurnPlayerId: players[0]!,
    };
  },
  validateAction(s, playerId, a) {
    if (s.winnerPlayerId) return { valid: false, reason: 'The game is over.' };
    if (!s.playerOrder.includes(playerId)) return { valid: false, reason: 'You are watching this one.' };
    if (a.type === 'resign') return { valid: true };
    if (s.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Wait for your turn.' };
    if (a.type !== 'shoot' || ![a.angle, a.power, a.side, a.lift].every((v) => Number.isFinite(v)) || a.power <= 0 || a.power > 1 || Math.hypot(a.side, a.lift) > 1.001) return { valid: false, reason: 'That shot is not possible.' };
    if (a.place) {
      if (!s.inHand) return { valid: false, reason: 'The white ball stays where it is.' };
      if (!Number.isFinite(a.place.x) || !Number.isFinite(a.place.y) || !freeSpot(s.balls, a.place.x, a.place.y) || (s.inHand === 'line' && a.place.y < HEAD_Y - 0.01)) return { valid: false, reason: 'The white ball cannot go there.' };
    }
    if (s.callEight && s.rules === 'eight' && legalTargets(s, playerId).join() === '8' && !(Number.isInteger(a.call) && POCKETS[a.call!])) return { valid: false, reason: 'Choose a pocket for the eight.' };
    return { valid: true };
  },
  applyAction(s, playerId, a) {
    const rival = s.playerOrder.find((p) => p !== playerId) ?? playerId;
    const won = (state: PoolState, id: string) => ({ state: { ...state, winnerPlayerId: id }, winnerPlayerIds: [id], isDraw: false, completed: true, currentTurnPlayerId: null });
    if (a.type === 'resign') return won({ ...s, resigned: true }, rival);

    const from = s.balls.map((b) => (b.n === 0 && a.place ? { ...b, x: a.place.x, y: a.place.y, potted: false } : { ...b }));
    const shot: PoolShot = { angle: a.angle, power: a.power, side: a.side, lift: a.lift };
    const res = simulatePool(from, shot);
    const balls = res.balls;
    const pots = res.events.flatMap((e) => (e.kind === 'pot' ? [e] : []));
    const potted = pots.map((e) => e.ball).filter((n) => n !== 0);
    const scratch = pots.some((e) => e.ball === 0);
    const targets = legalTargets(s, playerId);
    const breaking = !s.broken;
    const foul: NonNullable<PoolState['last']>['foul'] =
      scratch ? 'scratch'
      : res.firstHit === null ? 'no-hit'
      : !targets.includes(res.firstHit) ? 'wrong-ball'
      : !breaking && potted.length === 0 && !res.railAfter ? 'no-rail'
      : null;
    const why = { scratch: 'The white ball went down', 'no-hit': 'Hit nothing', 'wrong-ball': 'Hit the wrong ball first', 'no-rail': 'No ball reached a cushion' };
    const base: PoolState = { ...s, balls, broken: true, shots: s.shots + 1 };
    const cue = balls.find((b) => b.n === 0)!;
    if (scratch) { cue.x = TABLE_W / 2; cue.y = HEAD_Y; cue.potted = false; if (!freeSpot(balls, cue.x, cue.y)) placeNear(balls); }
    const finish = (tone: NonNullable<PoolState['last']>['tone'], text: string, extra: Partial<PoolState>, keep: boolean) => {
      const turn = keep ? playerId : rival;
      const state: PoolState = { ...base, ...extra, currentTurnPlayerId: turn, inHand: foul ? 'any' : null, last: { by: playerId, shot, from, potted, foul, tone, text } };
      return { state, winnerPlayerIds: [], isDraw: false, completed: false, currentTurnPlayerId: turn };
    };
    const over = (id: string, text: string) => won({ ...base, last: { by: playerId, shot, from, potted, foul, tone: id === playerId ? 'win' : 'foul', text } }, id);
    const left = () => balls.filter((b) => !b.potted && b.n !== 0).length;

    if (s.rules === 'clear') {
      if (foul && potted.length > 0) for (const n of potted) respot(balls, n);
      if (left() === 0) return over(playerId, 'The table is clear.');
      return finish(foul ? 'foul' : potted.length ? 'good' : 'plain', foul ? `${why[foul]}. White ball in hand.` : potted.length ? `Potted ${list(potted)}.` : '', {}, true);
    }

    if (s.rules === 'nine') {
      if (potted.includes(9)) {
        if (!foul) return over(playerId, 'The nine is down.');
        respot(balls, 9);
      }
      return finish(foul ? 'foul' : potted.length ? 'good' : 'plain', foul ? `${why[foul]}. White ball in hand.` : potted.length ? `Potted ${list(potted)}.` : '', {}, !foul && potted.length > 0);
    }

    const group = s.groups[playerId] ?? null;
    if (potted.includes(8)) {
      if (breaking) {
        respot(balls, 8);
        const others = potted.filter((n) => n !== 8);
        return finish(foul ? 'foul' : 'good', foul ? `${why[foul]}. White ball in hand.` : 'The eight fell on the break and goes back.', {}, !foul && (others.length > 0 || potted.length > 0));
      }
      const onEight = targets.length === 1 && targets[0] === 8;
      const hole = pots.find((e) => e.ball === 8)!.pocket;
      if (onEight && !foul && (!s.callEight || a.call === hole)) return over(playerId, 'The eight is down.');
      return over(rival, !onEight ? 'The eight went down too early.' : foul ? `${why[foul]} on the eight.` : 'The eight went into the wrong pocket.');
    }
    // An open table is settled by the first legal pot after the break
    let groups = s.groups;
    if (!group && !breaking && !foul && potted.length > 0) {
      const g = groupOf(potted[0]!) as PoolGroup;
      groups = { [playerId]: g, [rival]: g === 'solids' ? 'stripes' : 'solids' };
    }
    const mine = groups[playerId];
    const good = !foul && potted.some((n) => (mine ? groupOf(n) === mine : true));
    const text = foul ? `${why[foul]}. White ball in hand.`
      : groups !== s.groups ? `Playing ${mine}.`
      : potted.length ? `Potted ${list(potted)}.`
      : '';
    return finish(foul ? 'foul' : good ? 'good' : 'plain', text, { groups }, good);
  },
  getBotAction(s, botId, difficulty, _config, rng) {
    if (s.winnerPlayerId || s.currentTurnPlayerId !== botId) return null;
    return planPoolShot(s, botId, difficulty, rng);
  },
};

function placeNear(balls: PoolBall[]): void {
  const cue = balls.find((b) => b.n === 0)!;
  for (let k = 0; k < 600; k++) {
    const x = TABLE_W / 2 + Math.cos(k * 2.4) * Math.sqrt(k) * 0.9;
    const y = HEAD_Y + Math.sin(k * 2.4) * Math.sqrt(k) * 0.9;
    if (freeSpot(balls, x, y)) { cue.x = x; cue.y = y; return; }
  }
}
