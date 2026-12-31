import React from 'react';
import { cn } from '@vinodam/ui';

export interface Swatch<T extends string> {
  id: T;
  label: string;
  /** Any CSS background */
  swatch?: string;
}

/** A row of round colours with the name of the chosen one above it */
export function Swatches<T extends string>({ label, options, value, onChange }: { label: string; options: ReadonlyArray<Swatch<T>>; value: T; onChange: (id: T) => void }) {
  return (
    <div>
      <p className="px-1 text-xs font-bold text-[var(--vt-fg-muted)]">
        {label}: <span className="text-white">{options.find((o) => o.id === value)?.label}</span>
      </p>
      <div role="group" aria-label={label} className="mt-1 flex flex-wrap gap-0.5">
        {options.map((o) => (
          <button key={o.id} type="button" aria-pressed={value === o.id} aria-label={o.label} title={o.label} onClick={() => onChange(o.id)} className="group inline-flex h-11 w-11 items-center justify-center focus-visible:outline-none">
            <span
              className={cn('h-8 w-8 rounded-full border-2 transition-transform group-focus-visible:ring-2 group-focus-visible:ring-white', value === o.id ? 'scale-110 border-white shadow-[0_0_0_3px_var(--vt-primary)]' : 'border-white/45 group-hover:scale-105')}
              style={{ background: o.swatch }}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
