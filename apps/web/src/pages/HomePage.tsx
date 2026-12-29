import React, { useState } from 'react';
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
} from 'lucide-react';
import { GAME_CATALOG } from '@vinodam/config';
import { Badge, Button, Card } from '@vinodam/ui';
import { GamePoster, PosterGrid } from '../components/GamePoster';
import { useT } from '../lib/i18n';
import { loadGameRecords, recentGameIds } from '../stage/records';
import { useAppStore } from '../state/useAppStore';

export const HomePage: React.FC = () => {
  const { t } = useT();
  const installPrompt = useAppStore((s) => s.installPrompt);
  const setInstallPrompt = useAppStore((s) => s.setInstallPrompt);
  const reducedMotion = useAppStore((s) => s.preferences.reducedMotion);

  const [records] = useState(loadGameRecords);
  const recent = recentGameIds(records, 4).flatMap((id) => GAME_CATALOG.filter((g) => g.id === id));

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

      {recent.length > 0 && (
        <section aria-labelledby="recent-heading">
          <h2 id="recent-heading" className="mb-4 font-display text-2xl font-extrabold">Jump back in</h2>
          <PosterGrid>
            {recent.map((g) => (
              <GamePoster key={g.id} game={g} record={records[g.id]} />
            ))}
          </PosterGrid>
        </section>
      )}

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
        <PosterGrid>
          {partyTraditional.map((g) => (
            <GamePoster key={g.id} game={g} record={records[g.id]} showActions />
          ))}
        </PosterGrid>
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
        <PosterGrid>
          {strategyMind.map((g) => (
            <GamePoster key={g.id} game={g} record={records[g.id]} showActions />
          ))}
        </PosterGrid>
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
        <PosterGrid>
          {logicPuzzles.map((g) => (
            <GamePoster key={g.id} game={g} record={records[g.id]} showActions />
          ))}
        </PosterGrid>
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
        <PosterGrid>
          {brainQuick.map((g) => (
            <GamePoster key={g.id} game={g} record={records[g.id]} showActions />
          ))}
        </PosterGrid>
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
