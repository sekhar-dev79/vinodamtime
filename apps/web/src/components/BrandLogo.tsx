import React from 'react';
import { SUPPORTED_LOCALES_META } from '@vinodam/config';
import type { Locale } from '@vinodam/shared-types';
import { cn } from '@vinodam/ui';

/** Lettering drawn for this logo as single strokes on a 30-unit cap height: [path, advance width] */
const LETTERS: Record<string, [string, number]> = {
  V: ['M0 0 L11 30 L22 0', 22],
  I: ['M0 0 V30', 0],
  N: ['M0 30 V0 L18 30 V0', 18],
  O: ['M13 0 A13 15 0 1 1 13 30 A13 15 0 1 1 13 0 Z', 26],
  D: ['M0 0 H5 C25 0 25 30 5 30 H0 Z', 20],
  A: ['M0 30 L11 0 L22 30 M5.5 20.5 H16.5', 22],
  M: ['M0 30 V0 L12 17 L24 0 V30', 24],
  T: ['M0 0 H21 M10.5 0 V30', 21],
  E: ['M15 0 H0 V30 H15 M0 15 H12', 15],
};
const GAP = 13;
/** Each letter hops a little, like pieces being put down one by one */
const HOP = [0, 1.5, -1.5, 1, -1, 1.5, -0.5];

const place = (word: string, from: number) => {
  let x = from;
  return [...word].map((ch, i) => {
    const [d, width] = LETTERS[ch]!;
    const at = { d, x, y: HOP[i % HOP.length]!, ch };
    x += width + GAP;
    return at;
  });
};
const FUN = place('VINODAM', 8);
const TIME = place('TIME', 0);

/**
 * The mark: a die rolled to face you, its two clock hands making the V.
 * Colours come from the theme, the outline is always ink.
 */
export const BrandMark: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 64 64" className={className} fill="none" aria-hidden="true">
    <g transform="rotate(-8 32 32)" strokeLinejoin="round" strokeLinecap="round">
      {/* The thickness of the die */}
      <path d="M12 15 L18 9 H49 Q57 9 57 17 V46 L51 53 Z" fill="var(--vt-pop-3)" stroke="var(--vt-ink)" strokeWidth="3.5" />
      <rect x="7" y="13" width="44" height="44" rx="11" fill="var(--vt-pop-1)" stroke="var(--vt-ink)" strokeWidth="3.5" />
      <path d="M13 27 V24 Q13 19 18 19 H24" stroke="#fff" strokeOpacity="0.75" strokeWidth="2.6" />
      {/* Pips */}
      <circle cx="29" cy="22.5" r="3.6" fill="var(--vt-ink)" />
      <circle cx="15.5" cy="48.5" r="3.6" fill="var(--vt-ink)" />
      <circle cx="42.5" cy="48.5" r="3.6" fill="var(--vt-ink)" />
      {/* Hands */}
      <path d="M17.5 28.5 L29 47.5 L41.5 25" stroke="var(--vt-ink)" strokeWidth="11.5" />
      <path d="M17.5 28.5 L29 47.5 L41.5 25" stroke="var(--vt-pop-2)" strokeWidth="6" />
      <circle cx="29" cy="47.5" r="1.9" fill="var(--vt-ink)" />
    </g>
  </svg>
);

export const BrandWordmark: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 230 48" className={className} fill="none" role="img" aria-label="VinodamTime" strokeLinejoin="round" strokeLinecap="round">
    {/* Ink first for the whole word, so no outline covers a neighbour */}
    {[17, 9].map((w, layer) => (
      <g key={w} strokeWidth={w} transform="translate(2 9)">
        {FUN.map((l, i) => (
          <path key={i} d={l.d} transform={`translate(${l.x} ${l.y})`} stroke={layer === 0 ? 'var(--vt-ink)' : '#fff'} />
        ))}
      </g>
    ))}
  </svg>
);

const TimeTag: React.FC<{ className?: string }> = ({ className }) => (
  <svg viewBox="0 0 128 52" className={className} fill="none" aria-hidden="true" strokeLinejoin="round" strokeLinecap="round">
    <g transform="rotate(-4 64 26)">
      <path d="M7 8 H121 L113 26 L121 44 H7 Z" fill="var(--vt-pop-2)" stroke="var(--vt-ink)" strokeWidth="5" />
      <g transform="translate(20 14.5) scale(0.78)" strokeWidth="7.5" stroke="#0B1030">
        {TIME.map((l, i) => (
          <path key={i} d={l.d} transform={`translate(${l.x} 0)`} />
        ))}
      </g>
    </g>
  </svg>
);

export const BrandLogo: React.FC<{ locale: Locale; compact?: boolean; className?: string }> = ({ locale, compact = false, className }) => {
  const meta = SUPPORTED_LOCALES_META.find((l) => l.code === locale) ?? SUPPORTED_LOCALES_META[0]!;
  return (
    <span className={cn('inline-flex select-none items-center gap-1.5 sm:gap-2', className)}>
      <BrandMark className="h-11 w-11 shrink-0 transition-transform duration-300 group-hover:rotate-[14deg] sm:h-12 sm:w-12" />
      <span className="flex flex-col">
        <span className="flex items-center">
          <BrandWordmark className="h-[19px] w-auto sm:h-[23px]" />
          <TimeTag className="-ml-1 h-[24px] w-auto sm:h-[29px]" />
        </span>
        {!compact && (
          <span className="pl-0.5 text-[10px] font-extrabold leading-tight text-[var(--vt-fg-muted)] sm:text-[11px]">{meta.brandTitle}</span>
        )}
      </span>
    </span>
  );
};
