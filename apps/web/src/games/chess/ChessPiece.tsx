import React from 'react';
import type { ChessPieceKind } from '@vinodam/game-chess';

const BASE = 'M11.5 43h25v-2.6c0-2.2-1.9-3.4-4.4-3.9H15.9c-2.5.5-4.4 1.7-4.4 3.9z';

/** Our own Staunton-style set, drawn on a 48 unit square. `line` is engraved on top of the body. */
const SHAPES: Record<ChessPieceKind, { body: string; line?: string; dots?: ReadonlyArray<[number, number, number]> }> = {
  p: { body: 'M24 10.5a6.4 6.4 0 0 1 4.4 11h2a1.6 1.6 0 0 1 0 3.2h-2.6c.4 4.700 2.300 8.400 5.200 11.800H15c2.900-3.400 4.800-7.100 5.200-11.800h-2.600a1.600 1.600 0 0 1 0-3.200h2a6.400 6.400 0 0 1 4.400-11z' },
  r: { body: 'M13 9h5v3.800h3.600V9h4.800v3.800H30V9h5v8.300l-3.600 3.200.9 11.400 2.300 4.600H13.400l2.300-4.600.9-11.400-3.600-3.200z', line: 'M17 20.500h14M16.200 32h15.600' },
  b: { body: 'M24 5.500a2.500 2.500 0 0 1 1.900 4.100c4.200 2.900 7 6.700 7 11.100 0 3-1.500 5.300-3.900 6.700h1.300a1.600 1.600 0 0 1 0 3.200H28.700c.4 2.400 1.700 4.400 3.900 5.900H15.400c2.200-1.500 3.500-3.500 3.900-5.900h-1.600a1.600 1.600 0 0 1 0-3.200H19c-2.400-1.400-3.900-3.700-3.900-6.700 0-4.400 2.800-8.200 7-11.100a2.500 2.500 0 0 1 1.900-4.100z', line: 'M28 14.500l-4.600 7M19.300 30.600h9.400' },
  n: { body: 'M16 36.500c-.3-7.300 6.200-9.600 7.200-15.200-2 1.500-4.500 1.300-6 2.700-1.300 1.300-2.400 3.100-4.500 2.300-2.100-.7-2.900-2.900-2-4.700 2.200-4.200 3.500-8.500 7.300-11.100l.3-5 4.300 3.300c8.300.2 13.400 6.700 13.400 15.400 0 4.800-1.600 7.900-1.400 12.300z', line: 'M26.500 12.500c4.300 2.200 6 6.500 5.600 12.500', dots: [[19.8, 14.8, 1.35]] },
  q: { body: 'M10.200 14.500l6 8.800.8-13 5.100 11.800L24 8.800l1.900 13.300L31 10.300l.8 13 6-8.800-2.700 15.300c-.3 2-1.300 3.200-1.900 4.700l.4 2H14.400l.4-2c-.6-1.500-1.600-2.700-1.900-4.700z', line: 'M14.200 30.500h19.600', dots: [[9.900, 12.700, 2.200], [16.800, 8.500, 2.200], [24, 6.600, 2.400], [31.200, 8.500, 2.200], [38.100, 12.700, 2.200]] },
  k: { body: 'M22.500 3.500h3v2.800h2.800v2.900h-2.800v3.400c2 .5 3.100 2 3.300 4 2.600-1.900 9.600-1.800 9.600 4.500 0 4.600-3.700 6.900-4.700 10.200l.2 5.200H14.100l.2-5.200c-1-3.300-4.700-5.600-4.700-10.200 0-6.300 7-6.400 9.600-4.500.2-2 1.300-3.500 3.300-4V9.200h-2.800V6.300h2.800z', line: 'M15.200 31.300h17.600M24 17.500v9.500' },
};

export const ChessPieceIcon: React.FC<{ kind: ChessPieceKind; fill: string; className?: string }> = ({ kind, fill, className }) => {
  const { body, line, dots } = SHAPES[kind];
  // Dark sets are engraved in light lines, light sets in dark ones
  const n = parseInt(fill.slice(1), 16);
  const dark = ((n >> 16) * 3 + ((n >> 8) & 255) * 6 + (n & 255)) / 10 < 120;
  const cut = dark ? 'rgba(255,255,255,0.62)' : 'rgba(30,18,8,0.62)';
  return (
    <svg viewBox="4 1 40 44" className={className} aria-hidden="true" style={{ filter: 'drop-shadow(0 1.5px 1.5px rgba(0,0,0,0.45))' }}>
      <defs>
        <linearGradient id="vt-piece-side" x1="10" y1="0" x2="38" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" stopOpacity="0.1" /><stop offset="0.26" stopColor="#fff" stopOpacity="0.5" /><stop offset="0.5" stopColor="#fff" stopOpacity="0" /><stop offset="0.56" stopColor="#1A0D04" stopOpacity="0" /><stop offset="1" stopColor="#1A0D04" stopOpacity="0.42" />
        </linearGradient>
        <linearGradient id="vt-piece-top" x1="0" y1="4" x2="0" y2="44" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" stopOpacity="0.28" /><stop offset="0.4" stopColor="#fff" stopOpacity="0" /><stop offset="0.7" stopColor="#1A0D04" stopOpacity="0" /><stop offset="1" stopColor="#1A0D04" stopOpacity="0.25" />
        </linearGradient>
      </defs>
      <g fill={fill} stroke={dark ? 'rgba(255,255,255,0.75)' : 'rgba(25,14,6,0.9)'} strokeWidth="1.3" strokeLinejoin="round">
        {dots && kind === 'q' && dots.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} />)}
        <path d={body} />
        <path d={BASE} />
      </g>
      <g pointerEvents="none">
        <path d={body} fill="url(#vt-piece-side)" />
        <path d={BASE} fill="url(#vt-piece-side)" />
        <path d={body} fill="url(#vt-piece-top)" />
      </g>
      {line && <path d={line} fill="none" stroke={cut} strokeWidth="1.4" strokeLinecap="round" />}
      {dots && kind === 'n' && dots.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill={cut} />)}
    </svg>
  );
};
