import type React from 'react';
import type { ReactElement } from 'react';
import { cn } from '@vinodam/ui';

export interface StageChoice<T extends string | number> {
  id: T;
  label: string;
}

/** One labelled segmented control — the single pattern for every match setting on the title screen */
export function StageOption<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: ReadonlyArray<StageChoice<T>>;
  value: T;
  onChange: (id: T) => void;
}): ReactElement {
  return (
    <div className="space-y-1.5">
      <p className="px-1 text-xs font-bold text-[var(--vt-fg-muted)]">{label}</p>
      <div role="group" aria-label={label} className="flex flex-wrap gap-1 rounded-2xl bg-black/30 p-1">
        {options.map((opt) => (
          <button
            key={opt.id}
            type="button"
            aria-pressed={value === opt.id}
            onClick={() => onChange(opt.id)}
            className={cn(
              'min-h-[40px] flex-1 whitespace-nowrap rounded-xl px-2.5 text-sm font-bold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
              value === opt.id
                ? 'bg-[var(--vt-primary)] text-[var(--vt-primary-fg)] shadow'
                : 'text-[var(--vt-fg-muted)] hover:bg-white/10 hover:text-white',
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** House rules and other settings most people never touch */
export function StageMore({ label = 'More options', children }: { label?: string; children: React.ReactNode }): ReactElement {
  return (
    <details className="rounded-2xl bg-black/25 px-4 py-3">
      <summary className="cursor-pointer text-sm font-bold text-white">{label}</summary>
      <div className="mt-3 space-y-3">{children}</div>
    </details>
  );
}
