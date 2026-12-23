import React, { useState } from 'react';
import { Moon, RotateCcw, Sparkles, Sun, Monitor, Volume2, Check } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import {
  DEFAULT_USER_PREFERENCES,
  SUPPORTED_LOCALES_META,
  THEME_DEFINITIONS,
  TICKET_THEMES,
} from '@vinodam/config';
import type {
  AnimationIntensity,
  AppearanceMode,
  FontOverride,
  GlobalTheme,
  Locale,
  TicketTheme,
} from '@vinodam/shared-types';
import { Button, cn, Select, Switch } from '@vinodam/ui';
import { useAppStore } from '../state/useAppStore';
import { NumberBall } from './NumberBall';

const CATEGORIES = [
  { id: 'all', label: 'All (26)' },
  { id: 'playful', label: 'Playful' },
  { id: 'retro', label: 'Retro / Pixel' },
  { id: 'futuristic', label: 'Sci-Fi / Neon' },
  { id: 'cultural', label: 'Indian & Earth' },
  { id: 'tactile', label: '3D / Craft' },
  { id: 'premium', label: 'Royal / Glass' },
  { id: 'clean', label: 'Minimal / Aqua' },
] as const;

export const ThemeStudioPanel: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const prefs = useAppStore((s) => s.preferences);
  const setPreferences = useAppStore((s) => s.setPreferences);
  const triggerCelebration = useAppStore((s) => s.triggerCelebration);
  const [cat, setCat] = useState<(typeof CATEGORIES)[number]['id']>('all');

  const themes =
    cat === 'all' ? THEME_DEFINITIONS : THEME_DEFINITIONS.filter((t) => t.category === cat);

  const selectTheme = (id: GlobalTheme, defaultAppearance: 'light' | 'dark') => {
    setPreferences({
      theme: id,
      appearance: defaultAppearance,
      customPrimary: null,
      customAccent: null,
    });
  };

  return (
    <div className="space-y-5 min-w-0 w-full overflow-x-hidden">
      {/* Live Mini Preview */}
      <div className="vt-card vt-surface-pattern p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <NumberBall value={42} size="md" />
          <div>
            <p className="vt-heading text-lg font-extrabold leading-tight">Live Preview</p>
            <p className="text-xs text-[var(--vt-fg-muted)]">
              Presentation only — never affects fairness or odds.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              audioManager.testVoice(prefs.locale);
              triggerCelebration();
            }}
            className="vt-btn px-3.5 py-2 text-xs font-bold flex items-center gap-1.5"
          >
            <Sparkles className="h-3.5 w-3.5" /> Test Pop
          </button>
        </div>
      </div>

      {/* Light / Dark / System Appearance */}
      <div className="space-y-2">
        <span className="block text-xs font-bold uppercase tracking-wider text-[var(--vt-fg-muted)]">
          Appearance Mode (Custom Light &amp; Dark per Theme)
        </span>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'light', label: 'Light', icon: Sun },
              { id: 'dark', label: 'Dark', icon: Moon },
              { id: 'system', label: 'System', icon: Monitor },
            ] as ReadonlyArray<{ id: AppearanceMode; label: string; icon: React.ComponentType<{ className?: string }> }>
          ).map((item) => {
            const Icon = item.icon;
            const active = prefs.appearance === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPreferences({ appearance: item.id })}
                className={cn(
                  'flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border text-xs sm:text-sm font-bold transition-all',
                  active
                    ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)] text-[var(--vt-primary-fg)] shadow-sm'
                    : 'border-[var(--vt-border)] bg-[var(--vt-bg)] text-[var(--vt-fg)] hover:bg-[var(--vt-surface-muted)]',
                )}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[var(--vt-fg-muted)]">
            Gaming Themes ({THEME_DEFINITIONS.length})
          </span>
          <button
            type="button"
            onClick={() =>
              setPreferences({
                theme: DEFAULT_USER_PREFERENCES.theme,
                appearance: DEFAULT_USER_PREFERENCES.appearance,
                customPrimary: null,
                customAccent: null,
                fontOverride: 'theme',
                fontScale: 1,
                animationIntensity: 'full',
              })
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--vt-primary)] hover:underline"
          >
            <RotateCcw className="h-3 w-3" /> Reset Defaults
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 pb-1">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={cn(
                'whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-bold transition-colors',
                cat === c.id
                  ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]'
                  : 'border-[var(--vt-border)] bg-[var(--vt-bg)] text-[var(--vt-fg-muted)] hover:text-[var(--vt-fg)]',
              )}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Visual Theme Cards Grid */}
        <div
          className={cn(
            'grid gap-2.5 pr-1',
            compact ? 'grid-cols-2 max-h-[300px] overflow-y-auto' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4',
          )}
        >
          {themes.map((t) => {
            const active = prefs.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => selectTheme(t.id, t.defaultAppearance)}
                aria-pressed={active}
                className={cn(
                  'relative flex flex-col gap-2 rounded-2xl border-2 p-2.5 text-left transition-all',
                  active
                    ? 'border-[var(--vt-primary)] ring-2 ring-[var(--vt-ring)]/40 bg-[var(--vt-surface-muted)]'
                    : 'border-[var(--vt-border)] bg-[var(--vt-bg)] hover:border-[var(--vt-border-strong)]',
                )}
              >
                <div className="flex items-center gap-1">
                  {t.previewSwatches.map((hex, i) => (
                    <span
                      key={i}
                      className={cn('rounded-full border border-black/15', i === 0 ? 'h-6 w-6' : 'h-4 w-4')}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  {active && (
                    <span className="ml-auto flex h-5 w-5 items-center justify-center rounded-full bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]">
                      <Check className="h-3 w-3 stroke-[3]" />
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs sm:text-sm font-extrabold text-[var(--vt-fg)]">{t.name}</p>
                  <p className="truncate text-[10px] sm:text-[11px] text-[var(--vt-fg-muted)]">{t.tagline}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Colors & Typography */}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-3 py-2">
          <span className="text-xs font-bold">Custom Primary</span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Custom primary color"
              value={prefs.customPrimary ?? '#c2410c'}
              onChange={(e) => setPreferences({ customPrimary: e.target.value })}
              className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent"
            />
            {prefs.customPrimary && (
              <button type="button" onClick={() => setPreferences({ customPrimary: null })} className="text-[11px] underline text-[var(--vt-fg-muted)]">
                Reset
              </button>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-3 py-2">
          <span className="text-xs font-bold">Custom Accent</span>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Custom accent color"
              value={prefs.customAccent ?? '#eab308'}
              onChange={(e) => setPreferences({ customAccent: e.target.value })}
              className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent"
            />
            {prefs.customAccent && (
              <button type="button" onClick={() => setPreferences({ customAccent: null })} className="text-[11px] underline text-[var(--vt-fg-muted)]">
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Select
          label="Language (11 Indian Languages)"
          value={prefs.locale}
          onChange={(e) => setPreferences({ locale: e.target.value as Locale })}
        >
          {SUPPORTED_LOCALES_META.map((l) => (
            <option key={l.code} value={l.code}>
              {l.nativeLabel} — {l.label}
            </option>
          ))}
        </Select>
        <Select
          label="Typography Style"
          value={prefs.fontOverride}
          onChange={(e) => setPreferences({ fontOverride: e.target.value as FontOverride })}
        >
          <option value="theme">Theme Default Font</option>
          <option value="rounded">Playful Rounded (Fredoka)</option>
          <option value="sans">Clean Modern (Inter)</option>
          <option value="classic">Classic Serif (Playfair)</option>
          <option value="mono">Tech Mono (Space Grotesk)</option>
        </Select>
      </div>

      {!compact && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Jaldi Five Ticket Style"
            value={prefs.ticketTheme}
            onChange={(e) => setPreferences({ ticketTheme: e.target.value as TicketTheme })}
          >
            {TICKET_THEMES.map((t) => (
              <option key={t.id} value={t.id}>{t.label}</option>
            ))}
          </Select>
          <Select
            label="Animation Intensity"
            value={prefs.animationIntensity}
            onChange={(e) => setPreferences({ animationIntensity: e.target.value as AnimationIntensity })}
          >
            <option value="full">Full (Playful & Bouncy)</option>
            <option value="subtle">Subtle (Battery-friendly)</option>
            <option value="off">Off (Minimal motion)</option>
          </Select>
        </div>
      )}

      {/* Font scale + Audio Test */}
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="vt-font-scale" className="text-xs font-bold flex justify-between">
            <span>Font Size</span>
            <span>{Math.round((prefs.fontScale ?? 1) * 100)}%</span>
          </label>
          <input
            id="vt-font-scale"
            type="range"
            min={0.9}
            max={1.2}
            step={0.05}
            value={prefs.fontScale ?? 1}
            onChange={(e) => setPreferences({ fontScale: Number(e.target.value) })}
            className="w-full accent-[var(--vt-primary)]"
          />
        </div>
        <div>
          <label htmlFor="vt-voice-rate" className="text-xs font-bold flex justify-between">
            <span>Voice Speed</span>
            <span>{(prefs.voiceRate ?? 0.95).toFixed(2)}×</span>
          </label>
          <input
            id="vt-voice-rate"
            type="range"
            min={0.7}
            max={1.3}
            step={0.05}
            value={prefs.voiceRate ?? 0.95}
            onChange={(e) => setPreferences({ voiceRate: Number(e.target.value) })}
            className="w-full accent-[var(--vt-primary)]"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Switch label="Celebration Confetti" checked={prefs.celebrationsEnabled} onChange={(v) => setPreferences({ celebrationsEnabled: v })} />
        <Switch label="Large Text Mode" checked={prefs.largeText} onChange={(v) => setPreferences({ largeText: v })} />
        <Switch label="Voice Calling" checked={prefs.voiceEnabled} onChange={(v) => setPreferences({ voiceEnabled: v })} />
        <Switch label="Sound Effects" checked={prefs.sfxEnabled} onChange={(v) => setPreferences({ sfxEnabled: v })} />
      </div>

      <Button
        size="sm"
        variant="outline"
        onClick={() => audioManager.testVoice(prefs.locale)}
      >
        <Volume2 className="h-4 w-4" /> Test Voice in {SUPPORTED_LOCALES_META.find((l) => l.code === prefs.locale)?.nativeLabel}
      </Button>
    </div>
  );
};
