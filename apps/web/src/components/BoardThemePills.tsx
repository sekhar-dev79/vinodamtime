import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@vinodam/ui';
import { useOptionalStage } from '../stage/GameStage';
import { useAppStore } from '../state/useAppStore';

export interface BoardThemeOption<T extends string = string> {
  id: T;
  label: string;
  swatch?: string;
  isDark?: boolean;
}

/**
 * Persists a game's selected board style/theme in localStorage safely.
 */
export function useBoardTheme<T extends string>(
  storageKey: string,
  validIds: ReadonlyArray<T>,
  defaultId: T,
): [T, (id: T) => void] {
  const [theme, setTheme] = useState<T>(() => {
    try {
      const saved = localStorage.getItem(storageKey) as T | null;
      if (saved && validIds.includes(saved)) return saved;
    } catch {
      // ignore storage errors
    }
    return defaultId;
  });

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, theme);
    } catch {
      // ignore storage errors
    }
  }, [storageKey, theme]);

  return [theme, setTheme];
}

export interface BoardThemePillsProps<T extends string> {
  options: ReadonlyArray<BoardThemeOption<T>>;
  value: T;
  onChange: (id: T) => void;
  className?: string;
  darkSurface?: boolean;
  compact?: boolean;
  label?: string;
  noun?: string;
}

/**
 * Board skin selector. On the solo stage it moves into the title and pause menus as large swatches,
 * so the board itself stays uncluttered; in online rooms it renders inline (hidden in full screen).
 */
export function BoardThemePills<T extends string>({
  options,
  value,
  onChange,
  className,
  darkSurface = false,
  compact = false,
  label = 'Board style',
  noun = 'Board',
}: BoardThemePillsProps<T>) {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const stage = useOptionalStage();
  if (stage) {
    if (!stage.styleSlot) return null;
    return createPortal(
      <div>
        <p className="px-1 text-xs font-bold text-[var(--vt-fg-muted)]">
          {noun}: <span className="text-white">{options.find((o) => o.id === value)?.label}</span>
        </p>
        <div role="group" aria-label={label} className="mt-1 flex flex-wrap gap-0.5">
          {options.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={value === opt.id}
              aria-label={opt.label}
              title={opt.label}
              onClick={() => onChange(opt.id)}
              className="group inline-flex h-11 w-11 items-center justify-center focus-visible:outline-none"
            >
              <span
                className={cn(
                  'h-8 w-8 rounded-full border-2 transition-transform group-focus-visible:ring-2 group-focus-visible:ring-white',
                  value === opt.id ? 'scale-110 border-white shadow-[0_0_0_3px_var(--vt-primary)]' : 'border-white/45 group-hover:scale-105',
                )}
                style={{ backgroundColor: opt.swatch }}
              />
            </button>
          ))}
        </div>
      </div>,
      stage.styleSlot,
    );
  }
  if (gameFullscreen) return null;

  return (
    <div
      role="group"
      aria-label={label}
      className={cn('flex flex-wrap justify-center gap-1', className)}
    >
      {options.map((opt) => {
        const active = value === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.id)}
            className={cn(
              'inline-flex items-center gap-1 rounded-full border font-bold transition-all active:scale-95',
              compact ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-0.5 text-[11px]',
              active
                ? darkSurface
                  ? 'border-amber-300 bg-amber-400/25 text-white'
                  : 'border-[var(--vt-primary)] bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]'
                : darkSurface
                  ? 'border-white/20 bg-black/30 text-white/80 hover:bg-black/45'
                  : 'border-[var(--vt-border)] bg-[var(--vt-surface)] text-[var(--vt-fg-muted)] hover:bg-[var(--vt-surface-muted)]',
            )}
          >
            {opt.swatch && (
              <span
                className="h-2.5 w-2.5 rounded-full border border-black/20 shrink-0"
                style={{ backgroundColor: opt.swatch }}
              />
            )}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
