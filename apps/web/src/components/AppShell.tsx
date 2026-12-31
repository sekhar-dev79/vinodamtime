import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { Compass, Download, Home, Languages, Moon, Palette, Settings, Sun, Trophy, UserRound, Users, WifiOff, X, type LucideIcon } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { resolveEffectiveAppearance, SUPPORTED_LOCALES_META } from '@vinodam/config';
import { Avatar, Button, cn, Dialog } from '@vinodam/ui';
import { useT } from '../lib/i18n';
import { rememberPage } from '../lib/lastPage';
import { countView } from '../lib/visits';
import { useAppStore } from '../state/useAppStore';
import { useProgress } from '../state/useProgress';
import { BrandLogo } from './BrandLogo';
import { CelebrationOverlay } from './CelebrationOverlay';
import { DeveloperLine } from './DeveloperCredit';
import { BadgeToaster } from './progress';
import { ThemeGallery } from './ThemeGallery';

const NAV: ReadonlyArray<{ to: string; label: string; icon: LucideIcon; also?: string[] }> = [
  { to: '/', label: 'nav.home', icon: Home },
  { to: '/games', label: 'nav.games', icon: Compass, also: ['/solo'] },
  { to: '/rooms/create', label: 'nav.friends', icon: Users, also: ['/rooms', '/join'] },
  { to: '/ranks', label: 'nav.ranks', icon: Trophy, also: ['/players'] },
  { to: '/profile', label: 'nav.me', icon: UserRound, also: ['/badges', '/history', '/login', '/signup'] },
];

const FOOTER: ReadonlyArray<[string, ReadonlyArray<[string, string]>]> = [
  ['Play', [['/games', 'All games'], ['/rooms/create', 'Create a room'], ['/rooms/join', 'Join a room'], ['/offline', 'Without internet']]],
  ['You', [['/profile', 'Profile'], ['/badges', 'Badges'], ['/ranks', 'Ranks'], ['/settings', 'Settings']]],
  ['Help', [['/how-to-play', 'How to play'], ['/faq', 'Questions'], ['/fairness', 'Check a game'], ['/contact', 'Contact'], ['/about', 'About'], ['/stats', 'Site numbers'], ['/privacy', 'Privacy'], ['/terms', 'Terms']]],
];

const ICON_BUTTON =
  'inline-flex h-10 w-10 items-center justify-center rounded-[var(--vt-radius-btn)] text-[var(--vt-fg)] transition-colors hover:bg-[var(--vt-surface-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vt-ring)]';
const IconButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement>> = ({ className, ...props }) => (
  <button type="button" className={cn(ICON_BUTTON, className)} {...props} />
);

export const AppShell: React.FC = () => {
  const isAdmin = useProgress((s) => Boolean(s.profile?.isAdmin));
  const footer = isAdmin ? FOOTER.map(([title, links]) => (title === 'You' ? [title, [...links, ['/admin', 'Admin']]] as const : [title, links] as const)) : FOOTER;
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
  const account = useProgress((s) => s.profile?.account);
  const [panel, setPanel] = useState<'theme' | 'language' | null>(null);

  useEffect(() => countView(location.pathname), [location.pathname]);
  useEffect(() => rememberPage(location.pathname + location.search), [location]);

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

  // A new page starts at its top. Going back returns to where you were, which the browser does by itself.
  const how = useNavigationType();
  useLayoutEffect(() => {
    if (how !== 'POP' && !location.hash) window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  // Every button on the pages and round a game has one soft tap. The boards make their own sounds.
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const hit = (e.target as Element).closest('button, a[href], select, [role="switch"], [role="radio"]');
      if (hit && (hit.matches('[data-btn]') || !hit.closest('.vt-stage-board, .vt-stage-cta'))) audioManager.playSfx(hit.matches('[role="switch"]') ? 'toggle' : 'tap');
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, []);

  return (
    <div className="vt-page flex min-h-screen flex-col">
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

      {!isImmersiveGame && (
        <header className="sticky top-0 z-40 border-b-[length:var(--vt-border-w)] border-[var(--vt-border)] bg-[var(--vt-surface)]">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-4">
            <Link to="/" className="group shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vt-ring)]">
              <BrandLogo locale={locale} />
            </Link>

            <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
              {NAV.slice(0, 4).map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    cn(
                      'rounded-[var(--vt-radius-btn)] px-3.5 py-2 text-[15px] font-extrabold transition-colors',
                      isActive || item.also?.some((p) => location.pathname.startsWith(p))
                        ? 'bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]'
                        : 'text-[var(--vt-fg)] hover:bg-[var(--vt-surface-muted)]',
                    )
                  }
                >
                  {t(item.label)}
                </NavLink>
              ))}
            </nav>

            <div className="flex items-center gap-1 sm:gap-1.5">
              <IconButton
                onClick={() => setPreferences({ appearance: effectiveAppearance === 'dark' ? 'light' : 'dark' })}
                aria-label={effectiveAppearance === 'dark' ? 'Switch to light' : 'Switch to dark'}
                className="hidden sm:inline-flex"
              >
                {effectiveAppearance === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              </IconButton>
              <IconButton onClick={() => setPanel('language')} aria-label="Language" className="hidden sm:inline-flex">
                <Languages className="h-5 w-5" />
              </IconButton>
              <IconButton onClick={() => setPanel('theme')} aria-label="Themes">
                <Palette className="h-5 w-5" />
              </IconButton>
              <Link to="/settings" aria-label={t('nav.settings')} className={ICON_BUTTON}>
                <Settings className="h-5 w-5" />
              </Link>
              {account || session ? (
                <Link to="/profile" aria-label="Your profile" className="ml-1 flex items-center gap-2 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vt-ring)]">
                  <Avatar avatarId={account?.avatarId ?? session!.avatarId} className="h-10 w-10 ring-[var(--vt-ink)]" />
                </Link>
              ) : (
                <Link to="/login" className="ml-1 whitespace-nowrap">
                  <Button size="sm" className="px-3.5">Sign in</Button>
                </Link>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main className={cn('flex-1', !isImmersiveGame && 'pb-8')}>
        <Outlet />
      </main>

      {!isImmersiveGame && (
        <footer className="border-t-[length:var(--vt-border-w)] border-[var(--vt-border)] bg-[var(--vt-surface)] pb-20 md:pb-0">
          <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-8 md:flex-row md:justify-between">
            <div className="max-w-xs">
              <BrandLogo locale={locale} />
              <p className="mt-3 text-sm font-semibold text-[var(--vt-fg-muted)]">{t('brand.entertainmentNote')}</p>
              {installPrompt && (
                <Button variant="outline" size="sm" className="mt-3" onClick={() => void installPrompt.prompt().then(() => setInstallPrompt(null))}>
                  <Download className="h-4 w-4" /> {t('home.installApp')}
                </Button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-x-8 gap-y-6 text-sm sm:grid-cols-3">
              {footer.map(([title, links]) => (
                <nav key={title} aria-label={title} className="flex flex-col">
                  <span className="mb-1 font-extrabold">{title}</span>
                  {links.map(([to, label]) => (
                    <Link key={to} to={to} className="py-1 font-semibold text-[var(--vt-fg-muted)] hover:text-[var(--vt-primary)]">{label}</Link>
                  ))}
                </nav>
              ))}
            </div>
          </div>
          <DeveloperLine className="mx-auto max-w-6xl border-t border-[var(--vt-border)] px-4 py-4" />
        </footer>
      )}

      {!isImmersiveGame && (
        <nav aria-label="Main" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t-[length:var(--vt-border-w)] border-[var(--vt-border)] bg-[var(--vt-surface)] md:hidden">
          <div className="grid h-16 grid-cols-5">
            {NAV.map(({ to, label, icon: Icon, also }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-extrabold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--vt-ring)]"
              >
                {({ isActive }) => {
                  const on = isActive || also?.some((p) => location.pathname.startsWith(p));
                  return (
                    <>
                      <span className={cn('flex h-7 w-12 items-center justify-center rounded-full', on ? 'bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]' : 'text-[var(--vt-fg-muted)]')}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className={cn('max-w-full truncate px-0.5', !on && 'text-[var(--vt-fg-muted)]')}>{t(label)}</span>
                    </>
                  );
                }}
              </NavLink>
            ))}
          </div>
        </nav>
      )}

      <Dialog open={panel === 'theme'} onClose={() => setPanel(null)} title="Themes">
        <ThemeGallery compact />
      </Dialog>
      <Dialog open={panel === 'language'} onClose={() => setPanel(null)} title="Language">
        <div className="grid grid-cols-2 gap-2">
          {SUPPORTED_LOCALES_META.map((l) => (
            <button
              key={l.code}
              type="button"
              aria-pressed={l.code === locale}
              onClick={() => {
                setPreferences({ locale: l.code });
                setPanel(null);
              }}
              className={cn('flex min-h-[56px] flex-col items-start justify-center rounded-xl border-2 px-3 text-left', l.code === locale ? 'border-[var(--vt-primary)] bg-[var(--vt-surface-muted)]' : 'border-[var(--vt-border)]')}
            >
              <span className="font-extrabold">{l.nativeLabel}</span>
              <span className="text-xs font-semibold text-[var(--vt-fg-muted)]">{l.label}</span>
            </button>
          ))}
        </div>
      </Dialog>
      <BadgeToaster />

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
