/** A match of several short rounds, shared by the games that are over in a minute */
export interface RoundMatch {
  /** How many rounds at most; the match stops as soon as nobody can catch the leader */
  rounds: number;
  round: number;
  wins: Record<string, number>;
  /** Who opens this round. Going first is an advantage, so it alternates. */
  starter: string;
  /** Set while a finished round is on show and the match goes on */
  roundResult: { winnerId: string | null } | null;
}

export const newRoundMatch = (rounds: number, playerIds: readonly string[]): RoundMatch => ({
  rounds, round: 1, wins: Object.fromEntries(playerIds.map((p) => [p, 0])), starter: playerIds[0]!, roundResult: null,
});

/** Score a finished round. `over` is set once the match is decided, with no champion if it is level. */
export function settleRound(m: RoundMatch, playerIds: readonly string[], winnerId: string | null): { match: RoundMatch; over: boolean; championId: string | null; nextStarter: string } {
  const wins = winnerId ? { ...m.wins, [winnerId]: (m.wins[winnerId] ?? 0) + 1 } : m.wins;
  const [first, second] = [...playerIds].sort((a, b) => wins[b]! - wins[a]!);
  const lead = wins[first!]! - wins[second!]!;
  const over = lead > m.rounds - m.round || m.round >= m.rounds;
  const nextStarter = playerIds.find((p) => p !== m.starter)!;
  // Only the match fields: `m` is usually a whole game state, and its board must not come along
  return { match: { rounds: m.rounds, round: m.round, starter: m.starter, wins, roundResult: over ? null : { winnerId } }, over, championId: over && lead > 0 ? first! : null, nextStarter };
}

export const nextRound = (m: RoundMatch, starter: string): RoundMatch => ({ rounds: m.rounds, wins: m.wins, round: m.round + 1, starter, roundResult: null });
