import { useEffect, useState } from 'react';
import { cn } from '@vinodam/ui';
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
}

/**
 * Compact board style/theme selector.
 * Automatically hidden in Full Screen game mode so only game UI and essential buttons remain.
 * Remains enabled on normal screen so players can switch visual styles anytime.
 */
export function BoardThemePills<T extends string>({
  options,
  value,
  onChange,
  className,
  darkSurface = false,
  compact = false,
  label = 'Board style',
}: BoardThemePillsProps<T>) {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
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
