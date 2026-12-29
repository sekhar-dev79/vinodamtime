import React, { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  Compass,
  Download,
  Gamepad2,
  Home,
  Moon,
  Palette,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { resolveEffectiveAppearance, SUPPORTED_LOCALES_META } from '@vinodam/config';
import type { Locale } from '@vinodam/shared-types';
import { Avatar, Button, cn, Dialog } from '@vinodam/ui';
import { useT } from '../lib/i18n';
import { useAppStore } from '../state/useAppStore';
import { BrandLogo } from './BrandLogo';
import { CelebrationOverlay } from './CelebrationOverlay';
import { ThemeStudioPanel } from './ThemeStudioPanel';

export const AppShell: React.FC = () => {
  const { t, locale } = useT();
  const location = useLocation();
  const session = useAppStore((s) => s.session);
  const prefs = useAppStore((s) => s.preferences);
  const online = useAppStore((s) => s.online);
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const setGameFullscreen = useAppStore((s) => s.setGameFullscreen);
  const toasts = useAppStore((s) => s.toasts);
  const dismissToast = useAppStore((s) => s.dismissToast);
  const setPreferences = useAppStore((s) => s.setPreferences);
  const installPrompt = useAppStore((s) => s.installPrompt);
  const setInstallPrompt = useAppStore((s) => s.setInstallPrompt);
  const [themeOpen, setThemeOpen] = useState(false);

  const isGameRoute =
    location.pathname.startsWith('/solo/') ||
    location.pathname.startsWith('/spectate/') ||
    location.pathname.endsWith('/host') ||
    location.pathname.endsWith('/play');

  // Auto-exit fullscreen game mode when navigating away from a game screen
  useEffect(() => {
    if (!isGameRoute && gameFullscreen) {
      setGameFullscreen(false);
      if (typeof document !== 'undefined' && document.fullscreenElement) {
        void document.exitFullscreen?.().catch(() => {});
      }
    }
  }, [isGameRoute, gameFullscreen, setGameFullscreen]);

  const isImmersiveGame =
    gameFullscreen ||
    location.pathname.startsWith('/solo/') ||
    location.pathname.startsWith('/spectate/') ||
    location.pathname.endsWith('/host') ||
    location.pathname.endsWith('/play');

  const prefersDark =
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  const effectiveAppearance = resolveEffectiveAppearance(prefs.theme, prefs.appearance, prefersDark);

  const toggleLightDark = () => {
    setPreferences({ appearance: effectiveAppearance === 'dark' ? 'light' : 'dark' });
  };

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[var(--vt-bg)] text-[var(--vt-fg)]">
      <CelebrationOverlay />

      {!online && (
        <div
          role="status"
          className="flex items-center justify-center gap-2 bg-amber-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white"
        >
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>Offline mode: Solo &amp; offline games work; live rooms need internet.</span>
        </div>
      )}

      {/* Clean, Minimal, Mobile-First Header */}
      {!isImmersiveGame && (
        <header className="sticky top-0 z-40 border-b border-[var(--vt-border)] bg-[var(--vt-surface)]/95 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-4">
            <Link
              to="/"
              className="group shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vt-ring)]"
            >
              <BrandLogo locale={locale} />
            </Link>

            <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
              {[
                { to: '/', label: t('nav.home') },
                { to: '/games', label: t('nav.games') },
                { to: '/solo', label: t('nav.solo') },
                { to: '/offline', label: t('nav.offline') },
                { to: '/fairness', label: t('nav.fairness') },
                { to: '/help', label: t('nav.help') },
              ].map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'rounded-lg px-3 py-2 text-sm font-bold transition-colors',
                      isActive
                        ? 'bg-[var(--vt-primary)]/15 text-[var(--vt-primary)]'
                        : 'text-[var(--vt-fg-muted)] hover:bg-[var(--vt-surface-muted)] hover:text-[var(--vt-fg)]',
                    )
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Quick Light / Dark toggle */}
              <button
                type="button"
                onClick={toggleLightDark}
                aria-label={effectiveAppearance === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] text-[var(--vt-fg)] hover:bg-[var(--vt-surface-muted)] transition-colors"
              >
                {effectiveAppearance === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              </button>

              {/* Quick Theme Studio button (26 gaming themes!) */}
              <button
                type="button"
                onClick={() => setThemeOpen(true)}
                aria-label="Open Themes & Colors"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-2.5 text-xs font-bold text-[var(--vt-fg)] hover:bg-[var(--vt-surface-muted)] transition-colors"
              >
                <Palette className="h-4 w-4 text-[var(--vt-primary)]" />
                <span className="hidden lg:inline">Themes</span>
              </button>

              {/* Compact language selector (11 Indian languages) */}
              <label className="sr-only" htmlFor="vt-lang-select">
                Language
              </label>
              <div className="relative hidden sm:inline-flex shrink-0 items-center">
                <select
                  id="vt-lang-select"
                  value={locale}
                  onChange={(e) => setPreferences({ locale: e.target.value as Locale })}
                  className="appearance-none h-9 rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] pl-3 pr-7 py-0 text-xs font-bold text-[var(--vt-fg)] leading-9 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vt-ring)] cursor-pointer"
                >
                  {SUPPORTED_LOCALES_META.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeLabel}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-[var(--vt-fg-muted)]"
                />
              </div>

              {installPrompt && (
                <Button variant="outline" size="sm" onClick={handleInstall} className="hidden lg:inline-flex">
                  <Download className="h-3.5 w-3.5" />
                  {t('home.installApp')}
                </Button>
              )}

              <Link
                to="/profile"
                className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--vt-border)] bg-[var(--vt-bg)] p-0.5 sm:pr-2.5 text-xs font-bold hover:bg-[var(--vt-surface-muted)]"
                aria-label={session ? `Profile: ${session.nickname}` : 'Guest Profile'}
              >
                {session ? (
                  <>
                    <Avatar avatarId={session.avatarId} size="sm" className="h-8 w-8 text-sm" />
                    <span className="hidden sm:inline max-w-[80px] truncate">{session.nickname}</span>
                  </>
                ) : (
                  <span className="px-2.5 py-1 font-bold text-[var(--vt-fg)]">Play</span>
                )}
              </Link>
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main className={cn('flex-1', !isImmersiveGame && 'pb-20 md:pb-8')}>
        <Outlet />
      </main>

      {/* Footer */}
      {!isImmersiveGame && (
        <footer className="hidden md:block border-t border-[var(--vt-border)] bg-[var(--vt-surface)]">
          <div className="mx-auto max-w-6xl px-4 py-8">
            <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
              <div className="max-w-sm">
                <BrandLogo locale={locale} />
                <p className="mt-2.5 text-sm text-[var(--vt-fg-muted)]">
                  {t('brand.tagline')} {t('brand.promise')}
                </p>
                <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[var(--vt-surface-muted)] px-2.5 py-1 text-xs font-semibold text-[var(--vt-fg-muted)]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--vt-accent)] shrink-0" />
                  {t('brand.entertainmentNote')}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-6 text-sm">
                <div className="flex flex-col gap-2">
                  <span className="font-bold text-[var(--vt-fg)]">Play</span>
                  <Link className="text-[var(--vt-fg-muted)] hover:text-[var(--vt-primary)]" to="/rooms/create">Create Room</Link>
                  <Link className="text-[var(--vt-fg-muted)] hover:text-[var(--vt-primary)]" to="/rooms/join">Join Room</Link>
                  <Link className="text-[var(--vt-fg-muted)] hover:text-[var(--vt-primary)]" to="/games">All Games</Link>
                  <Link className="text-[var(--vt-fg-muted)] hover:text-[var(--vt-primary)]" to="/solo">Solo Games</Link>
                </div>
                <div className="flex flex-col gap-2">
                  <span className="font-bold text-[var(--vt-fg)]">Trust</span>
                  <Link className="text-[var(--vt-fg-muted)] hover:text-[var(--vt-primary)]" to="/fairness">Verify Fairness</Link>
                  <Link className="text-[var(--vt-fg-muted)] hover:text-[var(--vt-primary)]" to="/fair-play">Fair Play Policy</Link>
                  <Link className="text-[var(--vt-fg-muted)] hover:text-[var(--vt-primary)]" to="/privacy">Privacy Policy</Link>
                  <Link className="text-[var(--vt-fg-muted)] hover:text-[var(--vt-primary)]" to="/terms">Terms of Use</Link>
                </div>
                <div className="flex flex-col gap-2">
                  <span className="font-bold text-[var(--vt-fg)]">Support</span>
                  <Link className="text-[var(--vt-fg-muted)] hover:text-[var(--vt-primary)]" to="/how-to-play">How to Play</Link>
                  <Link className="text-[var(--vt-fg-muted)] hover:text-[var(--vt-primary)]" to="/faq">FAQ</Link>
                  <Link className="text-[var(--vt-fg-muted)] hover:text-[var(--vt-primary)]" to="/about">About</Link>
                  <Link className="text-[var(--vt-fg-muted)] hover:text-[var(--vt-primary)]" to="/contact">Contact &amp; Feedback</Link>
                </div>
              </div>
            </div>
            <div className="mt-6 border-t border-[var(--vt-border)] pt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--vt-fg-muted)]">
              <span>© {new Date().getFullYear()} VinodamTime (vinodamtime.com)</span>
              <Link to="/admin" className="hover:text-[var(--vt-primary)]">Admin Portal</Link>
            </div>
          </div>
        </footer>
      )}

      {/* Mobile Bottom Navigation */}
      {!isImmersiveGame && (
        <nav
          aria-label="Mobile navigation"
          className="fixed bottom-0 inset-x-0 z-40 border-t border-[var(--vt-border)] bg-[var(--vt-surface)] shadow-[0_-4px_16px_rgba(0,0,0,0.08)] pb-safe md:hidden"
        >
          <div className="grid grid-cols-5 h-16 items-center">
            {[
              { to: '/', label: t('nav.home'), icon: Home },
              { to: '/games', label: t('nav.games'), icon: Compass },
              { to: '/rooms/create', label: 'Party', icon: Sparkles },
              { to: '/solo', label: t('nav.solo'), icon: Gamepad2 },
              { to: '/settings', label: t('nav.settings'), icon: Settings },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'flex flex-col items-center justify-center gap-0.5 h-full text-[11px] font-bold',
                      isActive ? 'text-[var(--vt-primary)]' : 'text-[var(--vt-fg-muted)]',
                    )
                  }
                >
                  <Icon className="h-5 w-5" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>
      )}

      {/* Quick Theme & Language Studio Dialog */}
      <Dialog open={themeOpen} onClose={() => setThemeOpen(false)} title="Theme & Language Studio">
        <ThemeStudioPanel compact />
      </Dialog>

      {/* Toast stack */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-20 right-4 md:bottom-6 z-50 flex flex-col gap-2 max-w-sm"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={cn(
              'pointer-events-auto flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-semibold shadow-lg',
              toast.tone === 'success' && 'bg-emerald-700 text-white border-emerald-600',
              toast.tone === 'warning' && 'bg-amber-600 text-white border-amber-500',
              toast.tone === 'error' && 'bg-[#DC2626] text-white border-red-500',
              toast.tone === 'info' && 'bg-[var(--vt-surface)] text-[var(--vt-fg)] border-[var(--vt-border-strong)]',
            )}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="opacity-80 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
