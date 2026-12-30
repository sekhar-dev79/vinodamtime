import React, { useState } from 'react';
import { Card, cn } from '@vinodam/ui';

export const n = (v: number) => v.toLocaleString();
export const dayName = (day: string, long = false) => new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(long ? { weekday: 'long' } : {}), timeZone: 'UTC' });

/** Round numbers for the axis: 1, 2 or 5 times a power of ten */
function ticks(max: number): number[] {
  if (max <= 4) return Array.from({ length: Math.max(1, max) + 1 }, (_, i) => i);
  const raw = max / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((k) => k * p).find((s) => s >= raw)!;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

export interface DayValue { day: string; value: number }
/** One number for each day. Point at a bar, or tab to it, to read it. */
export const DayBars: React.FC<{ days: DayValue[]; one: string; many: string; sum?: boolean }> = ({ days, one, many, sum = true }) => {
  const [at, setAt] = useState<number | null>(null);
  const axis = ticks(Math.max(1, ...days.map((d) => d.value)));
  const top = axis[axis.length - 1]!;
  const labels = days.length <= 7 ? 1 : Math.ceil(days.length / 6);
  const shown = at !== null ? days[at]! : null;
  return (
    <figure>
      <figcaption className="flex min-h-[2.75rem] flex-wrap items-baseline gap-x-3" aria-live="polite">
        {shown ? (
          <><b className="vt-numeral text-2xl font-extrabold">{n(shown.value)}</b> <span className="font-semibold text-[var(--vt-fg-muted)]">{shown.value === 1 ? one : many} on {dayName(shown.day, true)}</span></>
        ) : (
          <><b className="vt-numeral text-2xl font-extrabold">{n(sum ? days.reduce((s, d) => s + d.value, 0) : days[days.length - 1]?.value ?? 0)}</b> <span className="font-semibold text-[var(--vt-fg-muted)]">{sum ? `${many} in ${days.length} days` : `${many} today`}</span></>
        )}
      </figcaption>
      <div className="vt-plot" onPointerLeave={() => setAt(null)}>
        <div className="vt-plot-axis" aria-hidden="true">{axis.map((t) => <span key={t} style={{ bottom: `${(t / top) * 100}%` }}>{n(t)}</span>)}</div>
        <div className="vt-plot-area">
          {axis.map((t) => <i key={t} className={cn('vt-plot-line', t === 0 && 'vt-plot-base')} style={{ bottom: `${(t / top) * 100}%` }} aria-hidden="true" />)}
          {days.map((d, i) => (
            <button key={d.day} type="button" className="vt-plot-slot" onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} onClick={() => setAt(i)} aria-label={`${dayName(d.day, true)}: ${d.value} ${d.value === 1 ? one : many}`}>
              <span className={cn(at !== null && at !== i && 'vt-plot-quiet')} style={{ height: d.value ? `max(3px, ${(d.value / top) * 100}%)` : 0 }} />
            </button>
          ))}
        </div>
        <div className="vt-plot-days" aria-hidden="true">{days.map((d, i) => <span key={d.day}>{(days.length - 1 - i) % labels === 0 ? dayName(d.day) : ''}</span>)}</div>
      </div>
    </figure>
  );
};

export const Tile: React.FC<{ label: string; value: string; note?: string }> = ({ label, value, note }) => (
  <Card className="p-4">
    <p className="text-sm font-bold text-[var(--vt-fg-muted)]">{label}</p>
    <p className="vt-numeral mt-0.5 text-3xl font-extrabold leading-tight">{value}</p>
    {note && <p className="text-xs font-semibold text-[var(--vt-fg-muted)]">{note}</p>}
  </Card>
);

export const Ranked: React.FC<{ rows: Array<{ key: string; label: React.ReactNode; value: number }> }> = ({ rows }) => {
  const top = Math.max(1, ...rows.map((r) => r.value));
  return (
    <Card className="p-4 sm:p-5">
      {rows.length === 0 ? <p className="font-semibold text-[var(--vt-fg-muted)]">Nothing counted yet.</p> : (
        <ol className="space-y-2.5">
          {rows.map((r) => (
            <li key={r.key}>
              <div className="flex items-center justify-between gap-3 text-sm font-bold"><span className="flex min-w-0 items-center gap-2">{r.label}</span><span className="tabular-nums">{n(r.value)}</span></div>
              <div className="mt-1 h-2 rounded-r-[4px] bg-[var(--vt-primary)]" style={{ width: `${Math.max(1, (r.value / top) * 100)}%` }} aria-hidden="true" />
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
};
