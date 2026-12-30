import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Check, Download, Flame, Gamepad2, QrCode, ShieldCheck, Users } from 'lucide-react';
import { GAME_CATALOG, levelInfo, MIND_GAMES } from '@vinodam/config';
import { Avatar, Button, Card } from '@vinodam/ui';
import { GamePoster, PosterGrid } from '../components/GamePoster';
import { HeroScene } from '../components/HeroScene';
import { GameChip, gameName, SectionTitle } from '../components/PlayerBits';
import { LevelShield, XpBar } from '../components/progress';
import { doneToday } from '../lib/daily';
import { apiClient } from '../lib/env';
import { useT } from '../lib/i18n';
import { recentGameIds } from '../stage/records';
import { useAppStore } from '../state/useAppStore';
import { currentDayStreak, playedToday, useGameRecords, useProgress, useStats } from '../state/useProgress';

/** The games people come for stand at the front */
const SHELF = [...GAME_CATALOG].sort((a, b) => Number(b.featured) - Number(a.featured) || Number(b.popular) - Number(a.popular));

/** Where you stand, and what keeps it going */
const PlayerStrip: React.FC = () => {
  const stats = useStats();
  const account = useProgress((s) => s.profile?.account);
  const nickname = useAppStore((s) => s.session?.nickname);
  const info = levelInfo(stats.xp);
  const days = currentDayStreak(stats);
  if (stats.plays === 0 && !account) return null;
  return (
    <Card className="flex flex-wrap items-center gap-x-5 gap-y-3 p-4 sm:px-6">
      <Link to="/profile" className="flex min-w-[15rem] flex-1 items-center gap-3">
        <LevelShield level={info.level} className="h-14 w-[3.2rem] text-xl" />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="truncate text-lg font-extrabold">{account?.displayName ?? nickname ?? 'Guest player'}</span>
            <span className="shrink-0 text-xs font-bold tabular-nums text-[var(--vt-fg-muted)]">{info.span - info.into} XP to level {info.level + 1}</span>
          </span>
          <XpBar xp={stats.xp} className="mt-1.5" />
        </span>
      </Link>
      {days > 0 && (
        <p className="flex items-center gap-1.5 text-sm font-bold">
          <Flame className="h-5 w-5 text-[var(--vt-accent)]" />
          {days === 1 ? 'Played today or yesterday' : `${days} days in a row`}
          {!playedToday(stats) && <span className="font-semibold text-[var(--vt-fg-muted)]">, play today to keep it</span>}
        </p>
      )}
      {!account && (
        <Link to="/signup">
          <Button size="sm" variant="outline">Save my progress</Button>
        </Link>
      )}
    </Card>
  );
};

/** This week's best three, once there are three */
const WeekLeaders: React.FC = () => {
  const { data } = useQuery({
    queryKey: ['ranks', 'xp', 'week', undefined],
    queryFn: () => apiClient.getLeaderboard({ metric: 'xp', period: 'week' }),
    staleTime: 60_000,
    retry: false,
  });
  if (!data || data.rows.length < 3) return null;
  return (
    <section aria-labelledby="leaders">
      <SectionTitle id="leaders" more={{ to: '/ranks', label: 'All ranks' }}>Best this week</SectionTitle>
      <Card className="divide-y divide-[var(--vt-border)] overflow-hidden sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {data.rows.slice(0, 3).map((r) => (
          <Link key={r.player.username} to={`/players/${r.player.username}`} className="flex items-center gap-3 p-4 hover:bg-[var(--vt-surface-muted)]">
            <span className="vt-numeral w-6 text-center text-3xl font-extrabold text-[var(--vt-primary)]">{r.rank}</span>
            <Avatar avatarId={r.player.avatarId} size="lg" />
            <span className="min-w-0">
              <span className="block truncate font-extrabold">{r.player.displayName}</span>
              <span className="block text-sm font-semibold tabular-nums text-[var(--vt-fg-muted)]">{r.value.toLocaleString()} XP</span>
            </span>
          </Link>
        ))}
      </Card>
    </section>
  );
};

/** The ten puzzles that are the same for everybody today, with the ones you have done ticked off */
const TodaysPuzzles: React.FC = () => {
  const done = doneToday();
  const n = MIND_GAMES.filter((id) => done[id] !== undefined).length;
  return (
    <section aria-labelledby="today">
      <SectionTitle id="today">Today&apos;s puzzles</SectionTitle>
      <p className="-mt-2 mb-3 font-semibold">{n === 0 ? 'Ten small brain teasers, new every morning and the same for everybody.' : n === MIND_GAMES.length ? 'All ten done. New ones come at midnight.' : `${n} of ${MIND_GAMES.length} done today.`}</p>
      <ul className="vt-today">
        {MIND_GAMES.map((id) => (
          <li key={id}>
            <Link to={`/solo/${id}?daily`} className="vt-today-card">
              <GameChip gameId={id} className="h-16 w-full" />
              <span className="truncate font-extrabold">{gameName(id)}</span>
              {done[id] !== undefined && <span className="vt-today-tick"><Check className="h-4 w-4" aria-hidden="true" /> {done[id] || 'Done'}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
};

export const HomePage: React.FC = () => {
  const { t } = useT();
  const installPrompt = useAppStore((s) => s.installPrompt);
  const setInstallPrompt = useAppStore((s) => s.setInstallPrompt);
  const records = useGameRecords();
  const recent = recentGameIds(records, 5).flatMap((id) => GAME_CATALOG.filter((g) => g.id === id));

  return (
    <div className="mx-auto max-w-6xl space-y-12 px-4 pb-12 pt-4 sm:pt-8">
      <section className="grid items-center gap-x-6 gap-y-2 md:grid-cols-2">
        <div className="md:order-2">
          <HeroScene className="mx-auto w-full max-w-[21rem] sm:max-w-[26rem] md:max-w-none" />
        </div>
        <div className="text-center md:text-left">
          <h1 className="vt-hero-title text-[2.6rem] font-extrabold leading-[1.04] sm:text-6xl lg:text-7xl">{t('brand.tagline')}</h1>
          <p className="mx-auto mt-4 max-w-md text-lg font-semibold leading-snug md:mx-0">
            {t('home.heroTitle')}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center md:justify-start">
            <Link to="/games">
              <Button size="lg" className="w-full sm:w-auto"><Gamepad2 className="h-5 w-5" /> {t('home.ctaSolo')}</Button>
            </Link>
            <div className="grid grid-cols-2 gap-3 sm:flex">
              <Link to="/rooms/create">
                <Button size="lg" variant="paper" className="w-full px-4"><Users className="h-5 w-5" /> {t('home.ctaCreate')}</Button>
              </Link>
              <Link to="/rooms/join">
                <Button size="lg" variant="paper" className="w-full px-4"><QrCode className="h-5 w-5" /> {t('home.ctaJoin')}</Button>
              </Link>
            </div>
          </div>
          {installPrompt && (
            <button
              type="button"
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 text-sm font-bold underline underline-offset-4"
              onClick={() => void installPrompt.prompt().then(() => setInstallPrompt(null))}
            >
              <Download className="h-4 w-4" /> {t('home.installApp')}
            </button>
          )}
        </div>
      </section>

      <PlayerStrip />

      {recent.length > 0 && (
        <section aria-labelledby="recent">
          <SectionTitle id="recent">Jump back in</SectionTitle>
          <PosterGrid>
            {recent.map((g) => <GamePoster key={g.id} game={g} record={records[g.id]} />)}
          </PosterGrid>
        </section>
      )}

      <TodaysPuzzles />

      <WeekLeaders />

      <section aria-labelledby="all-games">
        <SectionTitle id="all-games" more={{ to: '/games', label: 'Find by kind' }}>All {GAME_CATALOG.length} games</SectionTitle>
        <PosterGrid>
          {SHELF.map((g) => <GamePoster key={g.id} game={g} record={records[g.id]} showActions />)}
        </PosterGrid>
      </section>

      <section className="grid gap-5 md:grid-cols-5">
        <Card className="p-6 md:col-span-3">
          <h2 className="vt-heading text-2xl font-extrabold">{t('home.howItWorks')}</h2>
          <ol className="mt-4 space-y-3">
            {[t('home.step1'), t('home.step2'), t('home.step3')].map((step, i) => (
              <li key={step} className="flex items-start gap-3 text-sm font-semibold sm:text-base">
                <span className="vt-numeral flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--vt-primary)] text-base font-extrabold text-[var(--vt-primary-fg)]">{i + 1}</span>
                <span className="pt-1">{step}</span>
              </li>
            ))}
          </ol>
        </Card>
        <Card className="flex flex-col p-6 md:col-span-2">
          <h2 className="vt-heading text-2xl font-extrabold">Nobody can rig the draw</h2>
          <p className="mt-3 text-sm font-semibold leading-relaxed text-[var(--vt-fg-muted)]">
            Online Tambola locks its number order before the first call. When the game ends you can check, in your own browser, that nothing was changed.
          </p>
          <Link to="/fairness" className="mt-auto inline-flex min-h-[44px] items-center gap-1.5 pt-3 text-sm font-bold text-[var(--vt-primary)] underline-offset-4 hover:underline">
            <ShieldCheck className="h-4 w-4" /> Check a game
          </Link>
        </Card>
      </section>
    </div>
  );
};
