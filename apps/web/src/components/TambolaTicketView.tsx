import React from 'react';
import type { JaldiTicketDto, TicketTheme } from '@vinodam/shared-types';
import { cn } from '@vinodam/ui';

export interface TambolaTicketViewProps {
  ticket: Pick<JaldiTicketDto, 'ticketId' | 'ticketIndex' | 'grid' | 'marks'>;
  theme: TicketTheme;
  /** Called numbers to point out when they are not marked yet */
  missed?: ReadonlySet<number>;
  /** Numbers outlined for a moment, such as the ones a prize needs */
  focus?: ReadonlySet<number>;
  autoMark?: boolean;
  largeText?: boolean;
  /** Out of the game after a wrong claim */
  out?: boolean;
  onToggleMark?: (ticketId: string, num: number, nextMarked: boolean) => void;
  label?: string;
}

const NONE: ReadonlySet<number> = new Set();

export const TambolaTicketView: React.FC<TambolaTicketViewProps> = ({
  ticket, theme, missed = NONE, focus = NONE, autoMark = false, largeText = false, out = false, onToggleMark, label,
}) => {
  const marked = new Set(ticket.marks);
  const name = label ?? `Ticket ${ticket.ticketIndex + 1}`;
  return (
    <div className={cn('vt-ticket', `ticket-${theme}`, out && 'vt-ticket-out')}>
      <div className="flex items-center justify-between gap-2 px-1 pb-1.5 text-xs font-extrabold">
        <span className="truncate">{name}</span>
        <span className="tabular-nums opacity-75">{out ? 'Out of the game' : `${marked.size} of 15`}</span>
      </div>
      <div role="grid" aria-label={name} className="vt-ticket-grid">
        {ticket.grid.map((row, r) => (
          <div key={r} role="row" className="contents">
            {row.map((cell, c) =>
              cell === null ? (
                <div key={c} role="gridcell" aria-label="Empty" className="vt-ticket-cell vt-ticket-blank" />
              ) : (
                <button
                  key={c}
                  type="button"
                  role="gridcell"
                  disabled={autoMark || out || !onToggleMark}
                  aria-pressed={marked.has(cell)}
                  aria-label={`${cell}${marked.has(cell) ? ', marked' : missed.has(cell) ? ', called, not marked yet' : ''}`}
                  onClick={() => onToggleMark?.(ticket.ticketId, cell, !marked.has(cell))}
                  className={cn('vt-ticket-cell', largeText && 'vt-ticket-large', missed.has(cell) && !marked.has(cell) && 'vt-ticket-missed', focus.has(cell) && 'vt-ticket-focus')}
                >
                  {marked.has(cell) && (
                    // Every dab lands a little differently, like a real marker pen
                    <span aria-hidden="true" className="vt-dab" style={{ '--dab': `${(cell * 47) % 360}deg` } as React.CSSProperties} />
                  )}
                  <span className="relative">{cell}</span>
                </button>
              ),
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
