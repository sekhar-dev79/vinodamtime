import type { JaldiPatternConfig, TambolaGrid } from '@vinodam/shared-types';
import type { RandomSource } from '@vinodam/fairness';
import { evaluatePattern, isFullHouseType, PATTERN_LIBRARY } from './patterns.js';
import { generateSixTicketStrip } from './ticket.js';

/**
 * A whole Tambola hall on one device: a caller, one person, and rivals who watch their own
 * tickets and shout after a human-like delay. Pure state in, state out; time is passed in.
 */
export type HallLevel = 'easy' | 'medium' | 'hard' | 'difficult';
export type HallPrizeSet = 'classic' | 'festive' | 'lines';

export interface HallTicket {
  id: string;
  grid: TambolaGrid;
}
export interface HallPlayer {
  id: string;
  name: string;
  tickets: HallTicket[];
}
export interface HallWin {
  patternId: string;
  playerId: string;
  ticketId: string;
  drawIndex: number;
}
export interface HallCheck {
  playerId: string;
  ticketId: string;
  patternId: string;
  valid: boolean;
  text: string;
  /** Milliseconds this check stays on show while calling waits */
  left: number;
}
interface HallShout {
  playerId: string;
  ticketId: string;
  patternId: string;
  dueIn: number;
}
export interface HallState {
  sequence: number[];
  /** How many of the sequence are out */
  called: number;
  /** Milliseconds between calls, or 0 when the person calls */
  pace: number;
  nextCallIn: number;
  level: HallLevel;
  prizes: JaldiPatternConfig[];
  players: HallPlayer[];
  wins: HallWin[];
  shouts: HallShout[];
  check: HallCheck | null;
  /** A wrong claim takes the ticket out of the game */
  strict: boolean;
  outTickets: string[];
  /** Milliseconds you still have to share the last Full House */
  lastCall: number;
  over: boolean;
}

const REACTION: Record<HallLevel, readonly [number, number]> = {
  easy: [4200, 8000],
  medium: [2800, 5200],
  hard: [1700, 3200],
  difficult: [900, 1700],
};
const CHECK_MS = 3400;
export const HALL_RIVALS = ['Asha', 'Ravi', 'Meera', 'Kabir', 'Leela', 'Dev', 'Nila', 'Arjun'] as const;

const PRIZE_SETS: Record<HallPrizeSet, ReadonlyArray<readonly [string, number]>> = {
  lines: [['top_line', 20], ['middle_line', 20], ['bottom_line', 20], ['full_house', 60]],
  classic: [['early_five', 10], ['top_line', 20], ['middle_line', 20], ['bottom_line', 20], ['full_house', 50]],
  festive: [
    ['early_five', 10], ['four_corners', 15], ['breakfast', 15], ['lunch', 15], ['dinner', 15],
    ['top_line', 20], ['middle_line', 20], ['bottom_line', 20], ['full_house', 50], ['second_full_house', 30],
  ],
};

export function hallPrizes(set: HallPrizeSet): JaldiPatternConfig[] {
  return PRIZE_SETS[set].map(([id, rewardCoins], order) => ({
    ...PATTERN_LIBRARY.find((p) => p.id === id)!, enabled: true, rewardCoins, order,
  }));
}

export interface HallOptions {
  sequence: number[];
  rivals: number;
  ticketsEach: number;
  pace: number;
  level: HallLevel;
  prizeSet: HallPrizeSet;
  strict: boolean;
}

export function createHall(opts: HallOptions, rng: RandomSource): HallState {
  const names = ['you', ...HALL_RIVALS.slice(0, opts.rivals)];
  return {
    sequence: opts.sequence,
    called: 0,
    pace: opts.pace,
    nextCallIn: 1200,
    level: opts.level,
    prizes: hallPrizes(opts.prizeSet),
    players: names.map((id) => ({
      id,
      name: id === 'you' ? 'You' : id,
      // Tickets cut from one sheet never repeat a number between them
      tickets: generateSixTicketStrip(rng).slice(0, opts.ticketsEach).map((grid, k) => ({ id: `${id}-${k + 1}`, grid })),
    })),
    wins: [],
    shouts: [],
    check: null,
    strict: opts.strict,
    outTickets: [],
    lastCall: 5000,
    over: false,
  };
}

export const hallCalled = (s: HallState): number[] => s.sequence.slice(0, s.called);

/** Winners of one prize share its points when they finished on the same number */
export function hallPoints(s: HallState, playerId: string): number {
  return s.prizes.reduce((sum, p) => {
    const w = s.wins.filter((x) => x.patternId === p.id);
    const mine = w.filter((x) => x.playerId === playerId).length;
    return mine ? sum + Math.round((p.rewardCoins * mine) / w.length) : sum;
  }, 0);
}

/** Why this ticket may not take this prize right now, or null when it may */
export function hallClaimProblem(s: HallState, ticketId: string, patternId: string): string | null {
  const prize = s.prizes.find((p) => p.id === patternId);
  const ticket = s.players.flatMap((p) => p.tickets).find((t) => t.id === ticketId);
  if (!prize || !ticket) return 'No such prize.';
  if (s.outTickets.includes(ticketId)) return 'This ticket is out after a wrong claim.';
  const wins = s.wins.filter((w) => w.patternId === patternId);
  if (wins.some((w) => w.ticketId === ticketId)) return 'This ticket already has that prize.';
  if (wins.some((w) => w.drawIndex < s.called)) return `${prize.label} is already gone.`;
  if (isFullHouseType(prize)) {
    if (s.wins.some((w) => w.ticketId === ticketId && s.prizes.some((p) => p.id === w.patternId && isFullHouseType(p)))) {
      return 'This ticket already won a Full House.';
    }
    if (patternId === 'second_full_house' && !s.wins.some((w) => w.patternId === 'full_house')) return 'The first Full House is still open.';
  }
  const res = evaluatePattern(ticket.grid, prize, new Set(hallCalled(s)));
  return res.satisfied ? null : `Only ${res.matchedCount} of ${res.targetCount} have been called.`;
}

function claimed(s: HallState, playerId: string, ticketId: string, patternId: string): HallState {
  const problem = hallClaimProblem(s, ticketId, patternId);
  const prize = s.prizes.find((p) => p.id === patternId)!;
  // Only an incomplete pattern is a bogey; being beaten to a prize is just bad luck
  const bogey = problem?.startsWith('Only ') ?? false;
  const wins = problem ? s.wins : [...s.wins, { patternId, playerId, ticketId, drawIndex: s.called }];
  const text = problem ?? `${prize.label} is good.`;
  return {
    ...s,
    wins,
    outTickets: bogey && s.strict ? [...s.outTickets, ticketId] : s.outTickets,
    check: { playerId, ticketId, patternId, valid: !problem, text: bogey && s.strict ? `${text} This ticket is out.` : text, left: CHECK_MS },
    nextCallIn: Math.max(s.nextCallIn, 1800),
  };
}

export function claimInHall(s: HallState, playerId: string, ticketId: string, patternId: string): HallState {
  if (s.over || s.check) return s;
  return claimed(s, playerId, ticketId, patternId);
}

export function callNext(s: HallState, rng: RandomSource): HallState {
  if (s.over || s.check || s.called >= s.sequence.length) return s;
  const next = { ...s, called: s.called + 1, nextCallIn: s.pace };
  const before = new Set(hallCalled(s));
  const now = new Set(hallCalled(next));
  const [lo, hi] = REACTION[s.level];
  const shouts = [...s.shouts];
  for (const player of next.players.slice(1)) {
    for (const t of player.tickets) {
      for (const p of next.prizes) {
        if (p.id === 'second_full_house') continue;
        if (evaluatePattern(t.grid, p, before).satisfied || !evaluatePattern(t.grid, p, now).satisfied) continue;
        // Nobody else can beat a slow caller, so reactions never drag past the next number by much
        const cap = s.pace ? s.pace * 1.15 : hi;
        shouts.push({ playerId: player.id, ticketId: t.id, patternId: p.id, dueIn: Math.min(cap, rng.int(lo, hi)) });
      }
    }
  }
  return { ...next, shouts };
}

/** Can anyone still share a Full House won on the current number? */
function housesOpen(s: HallState): boolean {
  return s.prizes.filter(isFullHouseType).some((p) => s.players.some((pl) => pl.tickets.some((t) => hallClaimProblem(s, t.id, p.id) === null)));
}

function finished(s: HallState): boolean {
  if (s.check) return false;
  const houses = s.prizes.filter(isFullHouseType);
  // Hold the door open for a shared Full House until the shouts die down
  if (houses.every((p) => s.wins.some((w) => w.patternId === p.id))) return s.lastCall <= 0 || !housesOpen(s);
  return s.called >= s.sequence.length && s.shouts.length === 0;
}

/** Let `ms` pass: checks expire, rivals shout, and an automatic caller calls */
export function tickHall(state: HallState, ms: number, rng: RandomSource): HallState {
  if (state.over) return state;
  let s = state;
  if (s.check) {
    const left = s.check.left - ms;
    if (left > 0) return { ...s, check: { ...s.check, left } };
    s = { ...s, check: null };
    if (finished(s)) return { ...s, over: true };
    return s;
  }
  if (s.shouts.length) {
    const shouts = s.shouts.map((x) => ({ ...x, dueIn: x.dueIn - ms }));
    const due = shouts.filter((x) => x.dueIn <= 0).sort((a, b) => a.dueIn - b.dueIn);
    s = { ...s, shouts };
    for (const x of due) {
      s = { ...s, shouts: s.shouts.filter((y) => y !== x) };
      // Beaten to the first Full House: the same ticket goes for the second
      const second = x.patternId === 'full_house' && hallClaimProblem(s, x.ticketId, 'full_house') !== null;
      const patternId = second && s.prizes.some((p) => p.id === 'second_full_house') ? 'second_full_house' : x.patternId;
      // Rivals only shout when they are right, so nothing here interrupts play for no reason
      if (hallClaimProblem(s, x.ticketId, patternId) === null) return claimed(s, x.playerId, x.ticketId, patternId);
    }
  }
  if (finished(s)) return { ...s, over: true };
  if (s.prizes.filter(isFullHouseType).every((p) => s.wins.some((w) => w.patternId === p.id))) return { ...s, lastCall: s.lastCall - ms };
  if (s.pace && s.called < s.sequence.length) {
    const nextCallIn = s.nextCallIn - ms;
    if (nextCallIn > 0) return { ...s, nextCallIn };
    return callNext(s, rng);
  }
  // The last number is out and the person has everything they can claim in front of them
  return s;
}

/** Fewest numbers any of this player's tickets still needs for a Full House */
export function hallToGo(s: HallState, player: HallPlayer): number {
  const called = new Set(hallCalled(s));
  const live = player.tickets.filter((t) => !s.outTickets.includes(t.id));
  return Math.min(15, ...live.map((t) => t.grid.flat().filter((n) => n !== null && !called.has(n)).length));
}
