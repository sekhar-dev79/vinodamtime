import React from 'react';
import { Check } from 'lucide-react';
import type { JaldiTicketDto, TicketTheme } from '@vinodam/shared-types';
import { cn } from '@vinodam/ui';

export interface TambolaTicketViewProps {
  ticket: JaldiTicketDto;
  theme: TicketTheme;
  calledNumbers: ReadonlySet<number>;
  autoMark?: boolean;
  interactive?: boolean;
  largeText?: boolean;
  onToggleMark?: (ticketId: string, num: number, nextMarked: boolean) => void;
  label?: string;
}

export const TambolaTicketView: React.FC<TambolaTicketViewProps> = ({
  ticket,
  theme,
  calledNumbers,
  autoMark = false,
  interactive = true,
  largeText = false,
  onToggleMark,
  label,
}) => {
  const markedSet = new Set(ticket.marks);
  const markedCount = ticket.grid.flat().filter((n) => n !== null && markedSet.has(n)).length;

  return (
    <div
      className={cn(
        'w-full rounded-2xl border-2 p-2 sm:p-3.5 shadow-sm select-none transition-colors',
        `ticket-${theme}`,
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2 text-xs font-bold">
        <span className="truncate opacity-85">
          {label ?? `Ticket #${ticket.ticketIndex + 1}`} ·{' '}
          <span className="font-mono opacity-75">{ticket.ticketId.slice(-6)}</span>
        </span>
        <span className="rounded-full bg-current/10 px-2 py-0.5 tabular-nums">
          {markedCount}/15 marked
        </span>
      </div>

      <div
        role="grid"
        aria-label={label ?? `Tambola Ticket ${ticket.ticketIndex + 1}`}
        className="grid grid-rows-3 gap-1 sm:gap-1.5 font-sans"
        style={{ fontFamily: '"Nunito", "Inter", system-ui, sans-serif' }}
      >
        {ticket.grid.map((row, rIdx) => (
          <div key={rIdx} role="row" className="grid grid-cols-9 gap-1 sm:gap-1.5">
            {row.map((cell, cIdx) => {
              if (cell === null) {
                return (
                  <div
                    key={cIdx}
                    role="gridcell"
                    aria-label="Empty cell"
                    className="aspect-square min-h-[34px] rounded-md border border-dashed border-current/20 bg-current/[0.04]"
                  />
                );
              }
              const isMarked = markedSet.has(cell);
              const isCalled = calledNumbers.has(cell);
              return (
                <button
                  key={cIdx}
                  type="button"
                  role="gridcell"
                  disabled={!interactive || autoMark}
                  aria-pressed={isMarked}
                  aria-label={`Number ${cell}${isCalled ? ', called' : ''}${isMarked ? ', marked' : ''}`}
                  onClick={() => onToggleMark?.(ticket.ticketId, cell, !isMarked)}
                  className={cn(
                    'relative flex aspect-square min-h-[30px] w-full items-center justify-center rounded-md border font-bold tabular-nums transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vt-ring)]',
                    largeText ? 'text-base sm:text-xl' : 'text-xs sm:text-base md:text-lg',
                    isMarked
                      ? theme === 'high-contrast'
                        ? 'border-[#facc15] bg-[#facc15] text-black font-extrabold'
                        : 'border-emerald-700 bg-emerald-600 text-white shadow-inner'
                      : isCalled
                        ? 'border-amber-500 bg-amber-200/80 text-slate-900 ring-1 ring-amber-500/60'
                        : 'border-current/25 bg-white/80 dark:bg-white/10',
                    theme === 'high-contrast' && !isMarked && 'bg-black text-white border-white/70',
                    interactive && !autoMark && 'hover:brightness-95 active:scale-95',
                  )}
                >
                  <span>{cell}</span>
                  {isMarked && (
                    <Check
                      className="absolute right-0.5 top-0.5 h-2.5 w-2.5 sm:h-3 sm:w-3 stroke-[3]"
                      aria-hidden="true"
                    />
                  )}
                  {!isMarked && isCalled && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0.5 h-1 w-1 sm:h-1.5 sm:w-1.5 rounded-full bg-amber-700"
                    />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
