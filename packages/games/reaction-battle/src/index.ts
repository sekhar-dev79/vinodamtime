import type { RandomSource } from '@vinodam/fairness';

export interface ReactionRoundResult {
  round: number;
  falseStart: boolean;
  reactionMs: number | null;
}

export function sampleReactionDelayMs(rng: RandomSource, minMs = 1500, maxMs = 4500): number {
  return rng.int(minMs, maxMs + 1);
}

export function computeAverageReactionMs(results: ReadonlyArray<ReactionRoundResult>, falseStartPenaltyMs = 1500): number {
  if (results.length === 0) return 0;
  const total = results.reduce((sum, r) => sum + (r.falseStart || r.reactionMs === null ? falseStartPenaltyMs : r.reactionMs), 0);
  return Math.round(total / results.length);
}

export type ReactionLevel = 'easy' | 'medium' | 'hard' | 'difficult';
/** Typical time, how much it varies, and false starts out of a hundred. People mostly land between 200 and 300 ms. */
const BOTS: Record<ReactionLevel, [mid: number, spread: number, early: number]> = {
  easy: [390, 90, 8], medium: [305, 60, 5], hard: [250, 40, 3], difficult: [205, 25, 1],
};

/** How fast the bot is this round, or null if it jumps the light */
export function sampleBotReaction(level: ReactionLevel, rng: RandomSource): number | null {
  const [mid, spread, early] = BOTS[level];
  if (rng.int(0, 100) < early) return null;
  // Two rolls added together bunch around the middle, as real reactions do
  return mid - spread + rng.int(0, spread + 1) + rng.int(0, spread + 1);
}

/** When the wrong lights flash while waiting, in ms from the start of the wait */
export function sampleDecoys(delayMs: number, rng: RandomSource): number[] {
  const out: number[] = [];
  for (let at = 500 + rng.int(0, 700); at < delayMs - 650; at += 750 + rng.int(0, 900)) if (rng.int(0, 100) < 70) out.push(at);
  return out;
}

/** Who takes a round of a duel. Jumping the light hands it to the other side. */
export function reactionWinner(a: number | null, b: number | null): 'a' | 'b' | null {
  if (a === b) return null;
  if (a === null) return 'b';
  if (b === null) return 'a';
  return a < b ? 'a' : 'b';
}
