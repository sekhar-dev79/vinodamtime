import React from 'react';
import { cn } from '@vinodam/ui';

export interface TambolaBoardProps {
  drawnNumbers: ReadonlyArray<number>;
  currentNumber: number | null;
  compact?: boolean;
  tvMode?: boolean;
}

export const TambolaBoard: React.FC<TambolaBoardProps> = ({
  drawnNumbers,
  currentNumber,
  compact = false,
  tvMode = false,
}) => {
  const calledSet = new Set(drawnNumbers);
  const numbers = Array.from({ length: 90 }, (_, i) => i + 1);

  return (
    <div
      role="region"
      aria-label="1 to 90 number board"
      className={cn(
        'grid grid-cols-10 rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-surface)] p-2 sm:p-3 shadow-sm',
        compact ? 'gap-1' : 'gap-1 sm:gap-1.5',
      )}
    >
      {numbers.map((num) => {
        const isCurrent = currentNumber === num;
        const isCalled = calledSet.has(num);
        return (
          <div
            key={num}
            aria-current={isCurrent ? 'true' : undefined}
            aria-label={`${num}${isCurrent ? ' (current number)' : isCalled ? ' (called)' : ''}`}
            className={cn(
              'relative flex aspect-square items-center justify-center rounded-lg border font-bold tabular-nums transition-all',
              tvMode
                ? 'text-lg sm:text-2xl lg:text-3xl'
                : compact
                  ? 'text-[11px] sm:text-xs'
                  : 'text-xs sm:text-sm md:text-base',
              isCurrent
                ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)] text-[var(--vt-primary-fg)] ring-2 ring-[var(--vt-gold)] scale-105 z-10 shadow-md'
                : isCalled
                  ? 'border-[var(--vt-accent)] bg-[var(--vt-accent)] text-[var(--vt-accent-fg)]'
                  : 'border-[var(--vt-border)] bg-[var(--vt-bg)] text-[var(--vt-fg-muted)]',
            )}
          >
            {num}
            {isCurrent && (
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-[var(--vt-gold)] ring-2 ring-[var(--vt-surface)]"
              />
            )}
          </div>
        );
      })}
    </div>
  );
};
