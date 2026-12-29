import React from 'react';

/** A turned wooden pawn seen slightly from above */
export const Pawn: React.FC<{ look: { bg: string; dark: string }; lit?: boolean }> = ({ look, lit = false }) => (
  <svg viewBox="0 0 40 52" className="h-full w-full overflow-visible" aria-hidden="true">
    <ellipse cx="20" cy="45" rx="13.5" ry="4.6" fill="rgba(0,0,0,0.36)" />
    <path d="M7.5 41.5 C7.5 36 12 34.5 13.6 28.5 L26.4 28.5 C28 34.5 32.5 36 32.5 41.5 C32.5 46 26.9 48 20 48 C13.1 48 7.5 46 7.5 41.5 Z" fill={look.bg} stroke={look.dark} strokeWidth="1.8" />
    <ellipse cx="20" cy="28.6" rx="8" ry="2.7" fill={look.dark} opacity="0.55" />
    <circle cx="20" cy="17" r="12.2" fill={look.bg} stroke={lit ? '#FFFFFF' : look.dark} strokeWidth={lit ? 2.6 : 1.8} />
    <path d="M11 41.2 C11.6 37.6 14.6 35.4 15.8 31.6" stroke="rgba(255,255,255,0.6)" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    <ellipse cx="15.6" cy="12.2" rx="4.4" ry="3" fill="#FFFFFF" opacity="0.72" transform="rotate(-28 15.6 12.2)" />
  </svg>
);
