import React, { useEffect, useState } from 'react';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { buildThemeCssVars, THEME_DEFINITIONS, type ThemeCategory, type ThemeDefinition } from '@vinodam/config';
import type { AppearanceMode } from '@vinodam/shared-types';
import { cn } from '@vinodam/ui';
import { useAppStore } from '../state/useAppStore';
import { BrandMark } from './BrandLogo';

const GROUPS: ReadonlyArray<{ id: ThemeCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'party', label: 'Party' },
  { id: 'arcade', label: 'Arcade' },
  { id: 'board', label: 'Board games' },
  { id: 'adventure', label: 'Adventure' },
];

const LOOKS: ReadonlyArray<{ id: AppearanceMode; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'Match device', icon: Monitor },
];

/** Each name is set in its own theme's lettering. Only the letters used are fetched. */
function useThemeNameFonts() {
  useEffect(() => {
    if (document.getElementById('vt-theme-names')) return;
    const letters = [...new Set(THEME_DEFINITIONS.flatMap((t) => [...t.name]))].join('');
    const families = [...new Set(THEME_DEFINITIONS.map((t) => t.fonts.googleFontsQuery?.split('&')[0]).filter(Boolean))];
    const link = document.createElement('link');
    link.id = 'vt-theme-names';
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?${families.join('&')}&text=${encodeURIComponent(letters)}&display=swap`;
    // Before the full fonts, which must win once a theme is picked
    document.head.prepend(link);
  }, []);
}

/** Pixel letters run wide */
const SMALLER: Partial<Record<ThemeDefinition['id'], string>> = { 'retro-arcade': '0.6rem', 'pocket-handheld': '0.62rem' };

/** A theme shown as a small piece of the site wearing it */
const ThemeCard: React.FC<{ theme: ThemeDefinition; active: boolean; look: 'light' | 'dark'; onPick: () => void }> = ({ theme, active, look, onPick }) => (
  <button
    type="button"
    onClick={onPick}
    aria-pressed={active}
    className={cn(
      'group relative overflow-hidden rounded-2xl text-left outline outline-[3px] outline-offset-2 transition-transform duration-150 hover:-translate-y-0.5 focus-visible:outline-[var(--vt-ring)]',
      active ? 'outline-[var(--vt-primary)]' : 'outline-transparent',
    )}
  >
    <span
      className="block p-3"
      style={{ ...(buildThemeCssVars(theme.id, look) as React.CSSProperties), background: 'var(--vt-bg)', color: 'var(--vt-fg)' }}
    >
      <span className="flex items-center gap-2">
        <BrandMark className="h-8 w-8 shrink-0 sm:h-9 sm:w-9" />
        <span
          className="flex min-h-[2.25rem] min-w-0 items-center text-[0.8rem] font-bold leading-[1.15] sm:text-base sm:leading-tight"
          style={{ fontFamily: 'var(--vt-font-heading)', letterSpacing: 'var(--vt-heading-tracking)', fontSize: SMALLER[theme.id] }}
        >
          {theme.name}
        </span>
      </span>
      <span className="vt-card mt-2.5 flex items-center gap-1.5 p-2">
        <span className="vt-btn block px-2.5 py-1 text-[11px] font-extrabold leading-none">Play</span>
        <span className="h-3.5 w-3.5 rounded-full" style={{ background: 'var(--vt-primary)' }} />
        <span className="h-3.5 w-3.5 rounded-full" style={{ background: 'var(--vt-secondary)' }} />
        <span className="h-3.5 w-3.5 rounded-full" style={{ background: 'var(--vt-accent)' }} />
      </span>
      <span className="mt-2.5 block min-h-[2.1rem] text-xs font-semibold leading-snug" style={{ color: 'var(--vt-fg-muted)' }}>
        {theme.tagline}
      </span>
    </span>
    {active && (
      <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]">
        <Check className="h-4 w-4 stroke-[3]" />
      </span>
    )}
  </button>
);

export const ThemeGallery: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const prefs = useAppStore((s) => s.preferences);
  const setPreferences = useAppStore((s) => s.setPreferences);
  const [group, setGroup] = useState<(typeof GROUPS)[number]['id']>('all');
  useThemeNameFonts();
  const themes = group === 'all' ? THEME_DEFINITIONS : THEME_DEFINITIONS.filter((t) => t.category === group);

  return (
    <div className="min-w-0 space-y-4">
      <div role="group" aria-label="Light or dark" className="grid grid-cols-3 gap-1 rounded-2xl bg-[var(--vt-surface-muted)] p-1">
        {LOOKS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={prefs.appearance === id}
            onClick={() => setPreferences({ appearance: id })}
            className={cn(
              'flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors sm:text-sm',
              prefs.appearance === id ? 'bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]' : 'text-[var(--vt-fg)] hover:bg-[var(--vt-surface)]',
            )}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>

      <div role="group" aria-label="Kind of theme" className="flex flex-wrap gap-1.5">
        {GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            aria-pressed={group === g.id}
            onClick={() => setGroup(g.id)}
            className={cn(
              'min-h-[36px] rounded-full border px-3.5 text-xs font-bold transition-colors',
              group === g.id
                ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]'
                : 'border-[var(--vt-border)] text-[var(--vt-fg)] hover:bg-[var(--vt-surface-muted)]',
            )}
          >
            {g.label}
          </button>
        ))}
      </div>

      <div className={cn('grid grid-cols-2 gap-3 p-1', !compact && 'sm:grid-cols-3 lg:grid-cols-4')}>
        {themes.map((t) => (
          <ThemeCard
            key={t.id}
            theme={t}
            active={prefs.theme === t.id}
            look={prefs.theme === t.id && prefs.appearance !== 'system' ? prefs.appearance : t.defaultAppearance}
            onPick={() => {
              setPreferences({ theme: t.id, appearance: t.defaultAppearance, customPrimary: null, customAccent: null });
            }}
          />
        ))}
      </div>
    </div>
  );
};
