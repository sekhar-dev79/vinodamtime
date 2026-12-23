import React from 'react';
import { SUPPORTED_LOCALES_META } from '@vinodam/config';
import type { Locale } from '@vinodam/shared-types';
import { cn } from '@vinodam/ui';

export const BrandLogo: React.FC<{
  locale: Locale;
  compact?: boolean;
  className?: string;
}> = ({ locale, compact = false, className }) => {
  const meta = SUPPORTED_LOCALES_META.find((l) => l.code === locale) ?? SUPPORTED_LOCALES_META[0]!;
  const subtitle = locale === 'en' ? 'వినోదం టైమ్' : meta.brandTitle;

  return (
    <div className={cn('inline-flex items-center gap-2 sm:gap-2.5 select-none', className)}>
      {/* Theme-aware crisp emblem */}
      <div
        className="relative flex h-10 w-10 sm:h-11 sm:w-11 shrink-0 items-center justify-center overflow-hidden shadow-md transition-transform duration-200 group-hover:scale-105"
        style={{
          borderRadius: 'calc(var(--vt-radius) * 0.72)',
          background: 'var(--vt-btn-bg, var(--vt-primary))',
          border: '2px solid var(--vt-accent)',
          boxShadow: 'var(--vt-shadow-btn)',
        }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 64 64" className="h-8 w-8 sm:h-9 sm:w-9" fill="none">
          <g transform="rotate(-7 32 33)">
            <rect x="10" y="15" width="44" height="34" rx="8" fill="#FFFDF8" fillOpacity="0.96" stroke="var(--vt-accent)" strokeWidth="2.5" />
            <path d="M21 23L32 42L43 23" stroke="var(--vt-primary)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="32" cy="23.5" r="5" fill="var(--vt-accent)" stroke="#FFFFFF" strokeWidth="1.5" />
            <circle cx="30.5" cy="22" r="1.4" fill="#FFFFFF" fillOpacity="0.9" />
          </g>
          <path d="M51 9L52.3 12.2L55.5 13.5L52.3 14.8L51 18L49.7 14.8L46.5 13.5L49.7 12.2L51 9Z" fill="#FEF08A" />
        </svg>
      </div>

      {/* Expressive Header Wordmark */}
      <div className="flex flex-col leading-none">
        <div className="flex items-center gap-0.5">
          <span
            className="vt-heading text-[18px] sm:text-[22px] font-extrabold tracking-tight"
            style={{
              fontFamily: 'var(--vt-font-heading)',
              color: 'var(--vt-primary)',
            }}
          >
            Vinodam
          </span>
          <span
            className="vt-heading text-[18px] sm:text-[22px] font-extrabold tracking-tight"
            style={{
              fontFamily: 'var(--vt-font-heading)',
              color: 'var(--vt-secondary)',
            }}
          >
            Time
          </span>
          <span
            aria-hidden="true"
            className="ml-0.5 hidden sm:inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: 'var(--vt-accent)' }}
          />
        </div>
        {!compact && (
          <span className="mt-0.5 text-[10px] sm:text-[11px] font-bold tracking-wide text-[var(--vt-fg-muted)]">
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
};
