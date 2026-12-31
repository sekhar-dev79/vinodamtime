import React, { useId } from 'react';

/**
 * A turned pawn, lit from the upper left, in two layers: the body can hop while its shadow stays on the board.
 * The light is laid over the colour, so any colour works.
 */
export const Pawn: React.FC<{ look: { bg: string; dark: string }; lit?: boolean }> = ({ look, lit = false }) => {
  const id = useId().replace(/:/g, '');
  const skirt = 'M7 41.6 C7 36.4 11.6 34.6 13.4 28.6 L26.6 28.6 C28.4 34.6 33 36.4 33 41.6 C33 46.2 27.2 48.4 20 48.4 C12.8 48.4 7 46.2 7 41.6 Z';
  return (
    <>
      <svg data-shade viewBox="0 0 40 52" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
        <ellipse cx="23.5" cy="45.6" rx="15.5" ry="5" fill="rgba(0,0,0,0.34)" />
        <ellipse cx="21" cy="46" rx="13" ry="3.8" fill="rgba(0,0,0,0.3)" />
      </svg>
      <svg data-body viewBox="0 0 40 52" className="absolute inset-0 h-full w-full origin-bottom overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={`${id}s`} x1="0" x2="1" y1="0" y2="0.15">
            <stop offset="0" stopColor="#fff" stopOpacity="0.16" /><stop offset="0.24" stopColor="#fff" stopOpacity="0.5" /><stop offset="0.5" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.72" stopColor="#000" stopOpacity="0.22" /><stop offset="1" stopColor="#000" stopOpacity="0.5" />
          </linearGradient>
          <radialGradient id={`${id}b`} cx="0.34" cy="0.28" r="0.78">
            <stop offset="0" stopColor="#fff" stopOpacity="0.95" /><stop offset="0.16" stopColor="#fff" stopOpacity="0.45" /><stop offset="0.42" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.7" stopColor="#000" stopOpacity="0.16" /><stop offset="1" stopColor="#000" stopOpacity="0.52" />
          </radialGradient>
        </defs>
        <path d={skirt} fill={look.bg} />
        <path d={skirt} fill={`url(#${id}s)`} />
        <path d="M7.4 40.2 C10 44.6 15 45.6 20 45.6 C25 45.6 30 44.6 32.6 40.2" fill="none" stroke="#fff" strokeOpacity="0.32" strokeWidth="1.1" />
        <path d={skirt} fill="none" stroke={look.dark} strokeWidth="1.5" />
        <ellipse cx="20" cy="29" rx="8.6" ry="3.2" fill={look.bg} stroke={look.dark} strokeWidth="1.3" />
        <ellipse cx="20" cy="28.8" rx="8" ry="2.6" fill={`url(#${id}s)`} />
        <ellipse cx="20" cy="27.2" rx="6.4" ry="2" fill={look.dark} opacity="0.6" />
        <circle cx="20" cy="16.8" r="12" fill={look.bg} />
        <circle cx="20" cy="16.8" r="12" fill={`url(#${id}b)`} />
        <path d="M11.4 24 A12 12 0 0 0 28.6 24" fill="none" stroke="#fff" strokeOpacity="0.3" strokeWidth="1.3" strokeLinecap="round" />
        <circle cx="20" cy="16.8" r="12" fill="none" stroke={lit ? '#FFFFFF' : look.dark} strokeWidth={lit ? 2.4 : 1.5} />
        <ellipse cx="15.2" cy="11.2" rx="3.9" ry="2.5" fill="#FFFFFF" opacity="0.92" transform="rotate(-32 15.2 11.2)" />
      </svg>
    </>
  );
};
