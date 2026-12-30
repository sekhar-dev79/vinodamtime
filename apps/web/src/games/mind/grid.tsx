import React, { useRef } from 'react';

/** Which square a pointer is over, however fast it moves */
export function useCells(cols: number, rows: number) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const at = (x: number, y: number): number => {
    const r = ref.current!.getBoundingClientRect();
    const c = Math.floor(((x - r.left) / r.width) * cols);
    const q = Math.floor(((y - r.top) / r.height) * rows);
    return c < 0 || q < 0 || c >= cols || q >= rows ? -1 : q * cols + c;
  };
  return {
    ref,
    at: (e: { clientX: number; clientY: number }) => at(e.clientX, e.clientY),
    /** Every square crossed since the last call, in order */
    crossed: (e: { clientX: number; clientY: number }): number[] => {
      const from = last.current ?? { x: e.clientX, y: e.clientY };
      last.current = { x: e.clientX, y: e.clientY };
      const size = ref.current!.getBoundingClientRect().width / cols;
      const n = Math.max(1, Math.ceil(Math.hypot(e.clientX - from.x, e.clientY - from.y) / (size / 3)));
      const out: number[] = [];
      for (let i = 1; i <= n; i++) {
        const c = at(from.x + ((e.clientX - from.x) * i) / n, from.y + ((e.clientY - from.y) * i) / n);
        if (c >= 0 && c !== out[out.length - 1]) out.push(c);
      }
      return out;
    },
    /** Where a pointer is, counted in squares */
    spot: (e: { clientX: number; clientY: number }): [number, number] => { const r = ref.current!.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * cols, ((e.clientY - r.top) / r.height) * rows]; },
    release: () => { last.current = null; },
  };
}

export const place = (i: number, w: number): string => `Row ${Math.floor(i / w) + 1}, column ${(i % w) + 1}`;

export const SunIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <g fill="#F08C1A">{Array.from({ length: 10 }, (_, i) => <path key={i} d="M20 1.5 L23 9 H17z" transform={`rotate(${i * 36} 20 20)`} />)}</g>
    <circle cx="20" cy="20" r="11.5" fill="#FFC933" stroke="#E58A12" strokeWidth="1.6" />
    <path d="M13.5 16.5 a8 8 0 0 1 6-4.5" stroke="#FFF3C4" strokeWidth="2.2" strokeLinecap="round" fill="none" />
  </svg>
);
export const MoonIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <path d="M27.5 5.5 A16 16 0 1 0 35.5 26 A13.5 13.5 0 0 1 27.5 5.5z" fill="#8FA8E8" stroke="#4B62A8" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M9.5 24 a11 11 0 0 1 5-13" stroke="#E3EBFF" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    <circle cx="19" cy="27" r="2.2" fill="#6F88CC" /><circle cx="14" cy="20" r="1.5" fill="#6F88CC" /><circle cx="25" cy="31" r="1.4" fill="#6F88CC" />
  </svg>
);
export const CrownIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <path d="M6 31 L3.5 12 L13 19.5 L20 6.5 L27 19.5 L36.5 12 L34 31z" fill="#FFCB2E" stroke="#7A4A00" strokeWidth="2.2" strokeLinejoin="round" />
    <rect x="6" y="29" width="28" height="5.5" rx="2" fill="#F0A30A" stroke="#7A4A00" strokeWidth="2" />
    <circle cx="20" cy="25" r="2.6" fill="#E5484D" /><circle cx="12" cy="26" r="1.8" fill="#2F7CE8" /><circle cx="28" cy="26" r="1.8" fill="#2F7CE8" />
  </svg>
);
export const DiyaIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <g className="vt-flame"><path d="M20 3 C26 11 27 15 25 19 A6 6 0 0 1 15 19 C13 15 16 12 20 3z" fill="#FF9A1F" /><path d="M20 10 C23 15 23.5 17 22.5 19.5 A3 3 0 0 1 17.5 19.5 C16.5 17 18 15 20 10z" fill="#FFF0A8" /></g>
    <path d="M3.5 22 C9 25.5 31 25.5 36.5 22 C36 32 29 37 20 37 S4 32 3.5 22z" fill="#C4572B" stroke="#6A2408" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M9 28.5 q3.7 3 7.3 0 t7.3 0 t7.3 0" stroke="#FFCF6B" strokeWidth="1.7" fill="none" strokeLinecap="round" />
  </svg>
);
