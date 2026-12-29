import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  Download,
  Gamepad2,
  QrCode,
  ShieldCheck,
  Sparkles,
  Users,
  WifiOff,
} from 'lucide-react';
import { GAME_CATALOG } from '@vinodam/config';
import type { GameCatalogItem } from '@vinodam/shared-types';
import { Badge, Button, Card } from '@vinodam/ui';
import { GameArtwork } from '../components/GameArtwork';
import { useT } from '../lib/i18n';
import { useAppStore } from '../state/useAppStore';

const GameCatalogCard: React.FC<{ game: GameCatalogItem }> = ({ game }) => {
  const isAvailable = game.status === 'available';
  return (
    <Card className="group flex h-full flex-col overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="p-3 pb-0">
        <GameArtwork gameId={game.id} className="h-28 w-full" />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-bold leading-snug">{game.name}</h3>
            {game.teluguName && (
              <p className="text-xs font-medium text-[var(--vt-fg-muted)]">{game.teluguName}</p>
            )}
          </div>
          {!isAvailable ? (
            <Badge tone="warning">Coming Soon</Badge>
          ) : game.offlineCapable ? (
            <Badge tone="success">
              <WifiOff className="h-3 w-3" /> Offline
            </Badge>
          ) : (
            <Badge tone="primary">Online</Badge>
          )}
        </div>

        <p className="mt-2 flex-1 text-sm text-[var(--vt-fg-muted)] leading-relaxed">
          {game.shortDescription}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--vt-fg-muted)]">
          <span className="inline-flex items-center gap-1 rounded-md bg-[var(--vt-surface-muted)] px-2 py-0.5 font-medium">
            <Users className="h-3 w-3" /> {game.recommendedPlayers}
          </span>
          <span className="rounded-md bg-[var(--vt-surface-muted)] px-2 py-0.5 font-medium">
            {game.approxDurationMinutes}
          </span>
        </div>

        <div className="mt-4 flex gap-2">
          {isAvailable ? (
            <Link
              to={
                game.supportedModes.includes('online_private')
                  ? `/rooms/create?game=${game.id}`
                  : `/solo/${game.id}`
              }
              className="flex-1"
            >
              <Button variant="primary" size="sm" className="w-full">
                Play
              </Button>
            </Link>
          ) : (
            <Button variant="secondary" size="sm" className="flex-1" disabled>
              Coming Soon
            </Button>
          )}
          <Link to={`/games/${game.id}`}>
            <Button variant="outline" size="sm">
              Rules
            </Button>
          </Link>
        </div>
      </div>
    </Card>
  );
};

export const HomePage: React.FC = () => {
  const { t } = useT();
  const installPrompt = useAppStore((s) => s.installPrompt);
  const setInstallPrompt = useAppStore((s) => s.setInstallPrompt);
  const reducedMotion = useAppStore((s) => s.preferences.reducedMotion);

  const partyTraditional = GAME_CATALOG.filter((g) => g.status === 'available' && (g.category === 'traditional' || g.category === 'party'));
  const strategyMind = GAME_CATALOG.filter((g) => g.status === 'available' && g.category === 'strategy');
  const logicPuzzles = GAME_CATALOG.filter((g) => g.status === 'available' && g.category === 'puzzle');
  const brainQuick = GAME_CATALOG.filter((g) => g.status === 'available' && (g.category === 'brain' || g.category === 'quick'));

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-10 space-y-12">
      {/* Hero */}
      <section className="vt-paper-grain relative overflow-hidden rounded-3xl border border-[var(--vt-border)] bg-[var(--vt-surface)] p-6 sm:p-10 lg:p-12 shadow-sm">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-7"
          >
            <div className="inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[var(--vt-accent)]/30 bg-[var(--vt-accent)]/10 px-3 py-1 text-[11px] sm:text-xs font-bold text-[var(--vt-accent)]">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>{t('brand.tagline')}</span>
              <span className="hidden sm:inline">· No sign-up required</span>
            </div>
            <h1 className="mt-4 font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.12] text-[var(--vt-fg)]">
              {t('home.heroTitle')}
            </h1>
            <p className="mt-4 max-w-2xl text-base sm:text-lg text-[var(--vt-fg-muted)] leading-relaxed">
              {t('home.heroSubtitle')}
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/rooms/create">
                <Button size="lg" variant="primary">
                  <Sparkles className="h-5 w-5" />
                  {t('home.ctaCreate')}
                </Button>
              </Link>
              <Link to="/rooms/join">
                <Button size="lg" variant="accent">
                  <QrCode className="h-5 w-5" />
                  {t('home.ctaJoin')}
                </Button>
              </Link>
              <Link to="/solo">
                <Button size="lg" variant="outline">
                  <Gamepad2 className="h-5 w-5" />
                  {t('home.ctaSolo')}
                </Button>
              </Link>
              {installPrompt && (
                <Button size="lg" variant="secondary" onClick={handleInstall}>
                  <Download className="h-5 w-5" />
                  {t('home.installApp')}
                </Button>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm font-medium text-[var(--vt-fg-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[var(--vt-accent)]" />
                SHA-256 verifiable fairness
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-[var(--vt-primary)]" />
                Free virtual room coins only
              </span>
            </div>
          </motion.div>

          {/* Flagship preview tile */}
          <div className="lg:col-span-5">
            <Card className="border-2 border-[var(--vt-gold)]/50 bg-[var(--vt-bg)] p-5 shadow-md">
              <div className="flex items-center justify-between gap-2">
                <Badge tone="primary">Flagship · Live Multiplayer</Badge>
                <span className="font-mono text-xs font-semibold text-[var(--vt-fg-muted)]">1–90</span>
              </div>
              <h2 className="mt-3 font-display text-2xl font-extrabold text-[var(--vt-fg)]">
                Jaldi Five (Tambola)
              </h2>
              <p className="text-xs font-semibold text-[var(--vt-primary)]">జల్దీ ఫైవ్ · जल्दी फाइव</p>

              <div className="mt-4 grid grid-cols-5 gap-1.5" aria-hidden="true">
                {[7, 19, 24, 42, 68, 12, 31, 55, 73, 88].map((num, idx) => (
                  <div
                    key={num}
                    className={
                      idx === 3
                        ? 'flex aspect-square items-center justify-center rounded-lg bg-[var(--vt-primary)] text-sm font-extrabold text-[var(--vt-primary-fg)] ring-2 ring-[var(--vt-gold)]'
                        : idx < 5
                          ? 'flex aspect-square items-center justify-center rounded-lg bg-[var(--vt-accent)] text-sm font-bold text-[var(--vt-accent-fg)]'
                          : 'flex aspect-square items-center justify-center rounded-lg border border-[var(--vt-border)] bg-[var(--vt-surface)] text-sm font-bold text-[var(--vt-fg-muted)]'
                    }
                  >
                    {num}
                  </div>
                ))}
              </div>

              <div className="mt-4 flex items-center justify-between text-xs text-[var(--vt-fg-muted)]">
                <span>15+ custom patterns</span>
                <span>English · తెలుగు · हिन्दी voice</span>
              </div>

              <Link to="/rooms/create?game=jaldi-five" className="mt-4 block">
                <Button variant="primary" className="w-full">
                  Start Jaldi Five Party <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </Card>
          </div>
        </div>
      </section>

      {/* Party & Traditional */}
      <section aria-labelledby="party-heading">
        <div className="mb-4 flex items-end justify-between gap-2">
          <div>
            <h2 id="party-heading" className="font-display text-2xl font-extrabold">
              Party &amp; Traditional Favorites
            </h2>
            <p className="text-sm text-[var(--vt-fg-muted)]">Real-time private rooms &amp; pass-and-play ready.</p>
          </div>
          <Link to="/games" className="text-sm font-semibold text-[var(--vt-primary)] hover:underline whitespace-nowrap">
            See all ({GAME_CATALOG.length}) →
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {partyTraditional.map((g) => (
            <GameCatalogCard key={g.id} game={g} />
          ))}
        </div>
      </section>

      {/* Mind & Strategy */}
      <section aria-labelledby="strategy-heading">
        <div className="mb-4 flex items-end justify-between gap-2">
          <div>
            <h2 id="strategy-heading" className="font-display text-2xl font-extrabold">
              Mind &amp; Strategy Games
            </h2>
            <p className="text-sm text-[var(--vt-fg-muted)]">Chess, Checkers, Connect Four &amp; Tic-Tac-Toe — online or vs smart AI.</p>
          </div>
          <Link to="/games" className="text-sm font-semibold text-[var(--vt-primary)] hover:underline whitespace-nowrap">
            Explore →
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {strategyMind.map((g) => (
            <GameCatalogCard key={g.id} game={g} />
          ))}
        </div>
      </section>

      {/* Logic Puzzles */}
      <section aria-labelledby="puzzles-heading">
        <div className="mb-4 flex items-end justify-between gap-2">
          <div>
            <h2 id="puzzles-heading" className="font-display text-2xl font-extrabold">
              Logic Puzzles (Offline Ready)
            </h2>
            <p className="text-sm text-[var(--vt-fg-muted)]">Sudoku, Brainvita, Minesweeper &amp; 15-Puzzle — calm solo challenges.</p>
          </div>
          <Link to="/solo" className="text-sm font-semibold text-[var(--vt-accent)] hover:underline whitespace-nowrap">
            Solo Hub →
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {logicPuzzles.map((g) => (
            <GameCatalogCard key={g.id} game={g} />
          ))}
        </div>
      </section>

      {/* Brain, Word & Quick Reflex */}
      <section aria-labelledby="quick-heading">
        <div className="mb-4 flex items-end justify-between gap-2">
          <div>
            <h2 id="quick-heading" className="font-display text-2xl font-extrabold">
              Brain, Word &amp; Quick Reflex
            </h2>
            <p className="text-sm text-[var(--vt-fg-muted)]">Fast solo or party challenges — even without internet.</p>
          </div>
          <Link to="/offline" className="text-sm font-semibold text-[var(--vt-accent)] hover:underline whitespace-nowrap">
            Offline Hub →
          </Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {brainQuick.map((g) => (
            <GameCatalogCard key={g.id} game={g} />
          ))}
        </div>
      </section>

      {/* How It Works + Fair Play */}
      <section className="grid gap-4 md:grid-cols-2">
        <Card className="p-6">
          <h2 className="font-display text-xl font-extrabold">{t('home.howItWorks')}</h2>
          <ol className="mt-4 space-y-3 text-sm text-[var(--vt-fg-muted)]">
            {[t('home.step1'), t('home.step2'), t('home.step3')].map((step, i) => (
              <li key={i} className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--vt-primary)] text-xs font-extrabold text-[var(--vt-primary-fg)]">
                  {i + 1}
                </span>
                <span className="pt-1 text-[var(--vt-fg)]">{step}</span>
              </li>
            ))}
          </ol>
          <Link to="/how-to-play" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--vt-primary)] hover:underline">
            <BookOpen className="h-4 w-4" /> Read full guide
          </Link>
        </Card>

        <Card className="border-[var(--vt-accent)]/30 bg-[var(--vt-accent)]/[0.04] p-6">
          <div className="flex items-center gap-2 text-[var(--vt-accent)]">
            <ShieldCheck className="h-6 w-6" />
            <h2 className="font-display text-xl font-extrabold text-[var(--vt-fg)]">{t('brand.promise')}</h2>
          </div>
          <p className="mt-3 text-sm text-[var(--vt-fg-muted)] leading-relaxed">
            Every online Jaldi Five game locks unique tickets and commits to a CSPRNG Fisher–Yates draw sequence using SHA-256 <strong>before</strong> the first number is drawn. Once the game completes, anyone can verify the proof right in the browser.
          </p>
          <p className="mt-3 text-xs text-[var(--vt-fg-muted)]">
            {t('brand.entertainmentNote')}
          </p>
          <Link to="/fairness" className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--vt-accent)] hover:underline">
            Open Fairness Verifier →
          </Link>
        </Card>
      </section>
    </div>
  );
};
