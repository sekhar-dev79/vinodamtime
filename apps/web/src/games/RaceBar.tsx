import React from 'react';
import { Bot, Check } from 'lucide-react';
import { cn } from '@vinodam/ui';

/** Player colours for games where everyone plays at once. Yours is always the first. */
const TONES = ['#22B07D', '#F0597A', '#3B8DFF', '#F5A524', '#A66BFF', '#12B5CB', '#FF7A45', '#7CB518', '#D65DB1', '#8D99AE'];
export function raceTones(order: ReadonlyArray<string>, me?: string): Record<string, string> {
  const mineFirst = [...order].sort((a, b) => Number(b === me) - Number(a === me));
  return Object.fromEntries(mineFirst.map((id, i) => [id, TONES[i % TONES.length]!]));
}

export interface Racer {
  id: string;
  name: string;
  tone: string;
  value: React.ReactNode;
  /** A short word on what just happened to them, e.g. "+120" */
  note?: React.ReactNode;
  done?: boolean;
  leading?: boolean;
}

/** Everyone in the race with their score. Hidden when you play on your own. */
export const RaceBar: React.FC<{ racers: ReadonlyArray<Racer> }> = ({ racers }) => {
  if (racers.length < 2) return null;
  return (
    <ul className="vt-race" data-many={racers.length > 4 || undefined}>
      {racers.map((r) => (
        <li key={r.id} className={cn('vt-racer', r.leading && 'vt-racer-lead')} style={{ '--tone': r.tone } as React.CSSProperties}>
          <span className="flex min-w-0 items-center gap-1 text-sm font-bold text-white">
            {r.name.startsWith('Bot') && <Bot className="h-4 w-4 shrink-0 opacity-80" aria-hidden="true" />}
            <span className="truncate">{r.name}</span>
            {r.done && <Check className="h-4 w-4 shrink-0 text-[var(--vt-primary)]" aria-label="Done" />}
          </span>
          <span className="flex flex-wrap items-baseline gap-x-1.5">
            <strong className="font-display text-lg leading-none tabular-nums text-white">{r.value}</strong>
            {r.note && <span className="vt-tile-pop text-[13px] font-bold leading-none text-[var(--vt-primary)]">{r.note}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
};
