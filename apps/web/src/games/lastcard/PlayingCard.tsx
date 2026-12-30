import React from 'react';
import type { Card, Suit } from '@vinodam/game-last-card';
import { cn } from '@vinodam/ui';

export const SUIT_LOOK: Record<Suit, { name: string; color: string; deep: string; path: string }> = {
  flame: { name: 'Flame', color: '#E5484D', deep: '#A81E2B', path: 'M12 1.8c.8 3.7-.9 5.3-2.6 7.2C7.3 11.4 5.5 13.4 5.5 16.2A6.5 6.3 0 0 0 12 22.4a6.5 6.3 0 0 0 6.5-6.2c0-2.7-1.3-4.5-2.5-6.1-.3 1.3-.9 2.2-2 2.8C14.7 8.8 14.3 4.7 12 1.8z' },
  sun: { name: 'Sun', color: '#F0A800', deep: '#A86800', path: 'M12 6.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11zM10.7 1h2.6l.5 3.8h-3.6zM10.7 23h2.6l.5-3.8h-3.6zM1 10.7v2.6l3.8.5v-3.6zM23 10.7v2.6l-3.8.5v-3.6zM3.3 5.2l1.9-1.9 3 2.3-2.6 2.6zM18.8 20.7l1.9-1.9-2.3-3-2.6 2.6zM3.3 18.8l1.9 1.9 3-2.3-2.6-2.6zM18.8 3.3l1.9 1.9-2.3 3-2.6-2.6z' },
  leaf: { name: 'Leaf', color: '#1F9D63', deep: '#0C6038', path: 'M20.8 2.5C12 2.2 4 5.5 3.5 13.2c-.1 1.7.3 3.3 1.1 4.7L2.5 21l1.6 1.3 2.2-2.8c1.5.9 3.4 1.3 5.3 1 7.6-1.2 9.7-9.5 9.2-18zM7.7 17.3C9.2 13.5 12 10 15.8 7.7 12.7 10.7 10.2 14 9 17.8z' },
  wave: { name: 'Wave', color: '#2F7CE8', deep: '#134A9E', path: 'M1 9.5C3.5 5 7 4 10 6.3c2 1.5 3.3 2.2 5.2 1.2 1.3-.7 2-2 1.7-3.5 3.3 1 5.6 3.8 6.1 7-2.5 2.7-6.2 3.3-9.7 1.2C10 10.2 7 10.6 4.7 13zM1 18.5c2.5-3.5 6-4.3 9-2.3 3.5 2.3 6.7 2.8 13-1.7v4.7c-4.5 3.3-9.5 3.7-13.7 1.3-2.8-1.6-5.3-1.3-8.3 1.3z' },
};

export const SuitMark: React.FC<{ suit: Suit; className?: string }> = ({ suit, className }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true"><path d={SUIT_LOOK[suit].path} /></svg>
);

export const cardName = (c: Card): string => {
  const kind = { skip: 'Skip', turn: 'Turn', plus2: 'Plus two', wild: 'Wild', plus4: 'Wild plus four' }[c.kind as string] ?? c.kind;
  return c.suit ? `${SUIT_LOOK[c.suit].name} ${kind}` : kind;
};

const Face: React.FC<{ kind: Card['kind']; small?: boolean }> = ({ kind, small }) => {
  if (/^\d$/.test(kind)) return <span className={cn(kind === '6' || kind === '9' ? 'underline decoration-[0.09em] underline-offset-[0.06em]' : '')}>{kind}</span>;
  if (kind === 'plus2') return <span className="tracking-tighter">+2</span>;
  if (kind === 'plus4') return <span className="tracking-tighter">+4</span>;
  return (
    <svg viewBox="0 0 24 24" className={small ? 'h-[1em] w-[1em]' : 'h-[0.95em] w-[0.95em]'} fill="none" stroke="currentColor" strokeWidth={kind === 'skip' ? 3.2 : 2.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {kind === 'skip' ? <><path d="M4 5l7 7-7 7M12 5l7 7-7 7" /><path d="M21.5 4v16" /></> : kind === 'turn' ? <><path d="M4 9h13l-4-4.5M20 15H7l4 4.5" /></> : <path d="M12 3l2.7 6.3L21.5 10l-5.2 4.5 1.6 6.7L12 17.7l-5.9 3.5 1.6-6.7L2.5 10l6.8-.7z" fill="currentColor" stroke="none" />}
    </svg>
  );
};

/** One card. `suit` paints a wild card in the suit that was chosen for it. */
export const PlayingCard: React.FC<{ card: Card; suit?: Suit; className?: string; dim?: boolean }> = ({ card, suit, className, dim }) => {
  const s = card.suit ? SUIT_LOOK[card.suit] : null;
  return (
    <span className={cn('vt-card-face', dim && 'vt-card-dim', className)} style={{ '--suit': s?.color ?? '#2A1C52', '--suit-deep': s?.deep ?? '#140B2E', '--chosen': suit ? SUIT_LOOK[suit].color : undefined } as React.CSSProperties} data-wild={!card.suit || undefined} data-chosen={(!card.suit && suit) || undefined}>
      <span className="vt-card-panel">
        {card.suit ? <SuitMark suit={card.suit} className="vt-card-ghost" /> : (
          <span className="vt-card-quarters" aria-hidden="true">{(['flame', 'sun', 'leaf', 'wave'] as const).map((q) => <i key={q} style={{ background: SUIT_LOOK[q].color }}><SuitMark suit={q} className="h-[46%] w-[46%]" /></i>)}</span>
        )}
        <span className="vt-card-corner"><Face kind={card.kind} small />{card.suit && <SuitMark suit={card.suit} className="h-[0.8em] w-[0.8em]" />}</span>
        <span className="vt-card-mid"><Face kind={card.kind} /></span>
        <span className="vt-card-corner vt-card-corner-b"><Face kind={card.kind} small />{card.suit && <SuitMark suit={card.suit} className="h-[0.8em] w-[0.8em]" />}</span>
      </span>
    </span>
  );
};

export const CardBack: React.FC<{ className?: string }> = ({ className }) => (
  <span className={cn('vt-card-face vt-card-back', className)} aria-hidden="true">
    <span className="vt-card-panel">
      <span className="vt-card-backmark">{(['flame', 'sun', 'leaf', 'wave'] as const).map((q) => <SuitMark key={q} suit={q} />)}</span>
    </span>
  </span>
);
