import type { RandomSource } from '@vinodam/fairness';

export interface ReactionRoundResult {
  round: number;
  falseStart: boolean;
  reactionMs: number | null;
}

export function sampleReactionDelayMs(rng: RandomSource, minMs = 1500, maxMs = 4500): number {
  return rng.int(minMs, maxMs + 1);
}

export function computeAverageReactionMs(
  results: ReadonlyArray<ReactionRoundResult>,
  falseStartPenaltyMs = 1500,
): number {
  if (results.length === 0) return 0;
  const total = results.reduce(
    (sum, r) => sum + (r.falseStart || r.reactionMs === null ? falseStartPenaltyMs : r.reactionMs),
    0,
  );
  return Math.round(total / results.length);
}
