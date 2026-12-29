import React, { useEffect, useRef } from 'react';
import type { RoundMatch } from '@vinodam/game-engine';
import { cn } from '@vinodam/ui';

/** Rounds won so far, as lamps that light up. A single round shows nothing. */
export const RoundLamps: React.FC<{ match: RoundMatch; playerId: string; tone: string }> = ({ match, playerId, tone }) => {
  if (match.rounds === 1) return null;
  const won = match.wins[playerId] ?? 0;
  return (
    <span className="flex gap-1.5" role="img" aria-label={`${won} round${won === 1 ? '' : 's'} won`}>
      {Array.from({ length: Math.max(won, Math.floor(match.rounds / 2) + 1) }, (_, i) => (
        <span
          key={i}
          className={cn('h-4 w-4 rounded-full border-2', i < won ? 'vt-tile-pop border-white' : 'border-white/45 bg-black/25')}
          style={i < won ? { background: tone } : undefined}
        />
      ))}
    </span>
  );
};

/** Leaves a finished round on show for a moment, then whoever opens the next one deals it */
export function useNextRound(match: RoundMatch, canAct: boolean, start: () => void) {
  const startRef = useRef(start);
  startRef.current = start;
  const waiting = match.roundResult !== null && canAct;
  useEffect(() => {
    if (!waiting) return undefined;
    const t = setTimeout(() => startRef.current(), 2200);
    return () => clearTimeout(t);
  }, [waiting]);
}

export const roundNote = (match: RoundMatch, nextStarter: string, name: (id: string) => string): string | null => {
  if (!match.roundResult) return null;
  const { winnerId } = match.roundResult;
  const who = winnerId === null ? 'Nobody takes' : name(winnerId) === 'You' ? 'You take' : `${name(winnerId)} takes`;
  return `${who} round ${match.round}. ${name(nextStarter) === 'You' ? 'You open' : `${name(nextStarter)} opens`} the next one.`;
};
