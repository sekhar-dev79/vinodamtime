import React from 'react';
import { cellOf, pathOf, safeCells, turnCell, type BoardSize, type SeatId } from '@vinodam/game-ashta-chamma';
import type { AshtaTheme } from './themes';

/** Lines with a hand's shake in them, always the same shake */
const rough = (x1: number, y1: number, x2: number, y2: number, seed: number): string => {
  const j = (k: number) => { const v = Math.sin(seed * 12.9 + k * 78.2) * 43758.5; return (v - Math.floor(v) - 0.5) * 0.055; };
  const n = 6;
  const p = Array.from({ length: n + 1 }, (_, i) => [x1 + ((x2 - x1) * i) / n + (y1 === y2 ? 0 : j(i)), y1 + ((y2 - y1) * i) / n + (y1 === y2 ? j(i) : 0)]);
  return `M${p.map(([a, b]) => `${a!.toFixed(3)} ${b!.toFixed(3)}`).join('L')}`;
};

/** The board, turned so that seat `viewer` sits at the bottom. It only draws again when that or the colours change. */
export const AshtaBoardArt = React.memo<{ size: BoardSize; theme: AshtaTheme; viewer: SeatId; seated: ReadonlyArray<{ seat: SeatId; color: string }>; live: SeatId | null; way: boolean }>(({ size, theme, viewer, seated, live, way }) => {
  const mid = (size - 1) / 2;
  const safe = safeCells(size);
  const seen = (cell: readonly [number, number]) => turnCell(cell as [number, number], (4 - viewer) % 4, size);
  const cells = Array.from({ length: size * size }, (_, k) => [Math.floor(k / size), k % size] as const);
  const homes = seated.map((s) => ({ ...s, at: seen(cellOf(size, s.seat, 0)) }));
  const lines = Array.from({ length: size + 1 }, (_, i) => i);
  const path = pathOf(size).map((c) => [c[1] + 0.5, c[0] + 0.5] as const);
  return (
    <svg viewBox={`-0.12 -0.12 ${size + 0.24} ${size + 0.24}`} className="absolute inset-0 h-full w-full" role="img" aria-label={`A board of ${size} by ${size} squares`}>
      <defs>
        <radialGradient id="ashta-light" cx="0.35" cy="0.25" r="0.95"><stop offset="0" stopColor="#fff" stopOpacity="0.2" /><stop offset="0.55" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.24" /></radialGradient>
        <filter id="ashta-grain" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="1.6" numOctaves="2" seed="4" /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.5 -0.18" /></filter>
      </defs>
      <rect x="-0.12" y="-0.12" width={size + 0.24} height={size + 0.24} fill={theme.ground} />
      {cells.map(([r, c]) => {
        const ring = Math.min(r, c, size - 1 - r, size - 1 - c);
        return <rect key={`${r}-${c}`} x={c + 0.02} y={r + 0.02} width="0.96" height="0.96" rx="0.05" fill={ring === mid ? theme.middle : ring % 2 === 0 ? theme.outer : theme.inner} />;
      })}
      {homes.map(({ seat, color, at: [r, c] }) => <rect key={seat} x={c + 0.05} y={r + 0.05} width="0.9" height="0.9" rx="0.08" fill={color} opacity={live === seat ? 0.62 : 0.34} />)}
      {way && (
        <polyline points={path.map((p) => p.join()).join(' ')} fill="none" stroke={theme.line} strokeOpacity="0.2" strokeWidth="0.11" strokeLinejoin="round" strokeLinecap="round" strokeDasharray="0.02 0.2" />
      )}
      <g stroke={theme.line} strokeWidth={theme.chalk ? 0.052 : 0.04} strokeLinecap="round" fill="none" opacity={theme.chalk ? 0.92 : 0.85}>
        {lines.map((i) => (theme.chalk ? <path key={i} d={rough(0, i, size, i, i + 1) + rough(i, 0, i, size, i + 40)} /> : <path key={i} d={`M0 ${i}H${size}M${i} 0V${size}`} />))}
      </g>
      <g stroke={theme.mark} strokeWidth="0.058" strokeLinecap="round" opacity="0.9">
        {cells.filter(([r, c]) => safe.has(r * size + c) && !(r === mid && c === mid)).map(([r, c]) => (theme.chalk ? <path key={`${r}${c}`} d={rough(c + 0.14, r + 0.14, c + 0.86, r + 0.86, r * 9 + c) + rough(c + 0.86, r + 0.14, c + 0.14, r + 0.86, r * 7 + c + 3)} fill="none" /> : <path key={`${r}${c}`} d={`M${c + 0.14} ${r + 0.14}l0.72 0.72M${c + 0.86} ${r + 0.14}l-0.72 0.72`} />))}
      </g>
      {/* A lotus in the middle */}
      <g transform={`translate(${mid + 0.5} ${mid + 0.5})`} fill="none" stroke={theme.mark} strokeWidth="0.035">
        {Array.from({ length: 8 }, (_, i) => <path key={i} transform={`rotate(${i * 45})`} d="M0 -0.4C0.16 -0.27 0.13 -0.13 0 -0.08C-0.13 -0.13 -0.16 -0.27 0 -0.4Z" fill={theme.mark} fillOpacity="0.22" />)}
        <circle r="0.075" fill={theme.mark} />
      </g>
      <rect x="-0.12" y="-0.12" width={size + 0.24} height={size + 0.24} fill="url(#ashta-light)" />
      <rect x="-0.12" y="-0.12" width={size + 0.24} height={size + 0.24} filter="url(#ashta-grain)" opacity="0.28" />
    </svg>
  );
});
AshtaBoardArt.displayName = 'AshtaBoardArt';
