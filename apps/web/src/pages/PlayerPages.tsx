import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Pencil, Settings, ShieldCheck } from 'lucide-react';
import { ACHIEVEMENT_XP, ACHIEVEMENTS, GAME_CATALOG, MIND_GAMES, PROFILE_BANNERS, puzzleRank, readDayScore, titlesFor, type AchievementGroup } from '@vinodam/config';
import type { GameId, PlayDto, PublicPlayerDto, RankMetric, RankPeriod, RankRowDto } from '@vinodam/shared-types';
import { listLocalGameHistory } from '@vinodam/storage';
import { Avatar, AvatarPicker, Button, Card, cn, Dialog, Input, Select, Skeleton, Switch } from '@vinodam/ui';
import { AccountCard, AccountSecurity, errorText, FormError } from '../components/AccountForms';
import { Banner, BadgeRow, GameChip, gameName, GameTable, PlayerHeader, SectionTitle, StatTiles } from '../components/PlayerBits';
import { NextSet, PuzzleCard, RankGem } from '../components/Daily';
import { BadgeMedal, formatPlayTime, LevelShield, TIER_LABEL } from '../components/progress';
import { dailyLink, today, useDaily } from '../lib/daily';
import { apiClient } from '../lib/env';
import { formatTenths } from '../stage/StageTimer';
import { useAppStore } from '../state/useAppStore';
import { useFavorites } from '../state/useFavorites';
import { currentDayStreak, useProgress, useStats } from '../state/useProgress';
import { FilterChip } from './GamesPage';

const Page: React.FC<{ children: React.ReactNode; narrow?: boolean }> = ({ children, narrow }) => (
  <div className={cn('mx-auto space-y-8 px-4 py-6 sm:py-8', narrow ? 'max-w-lg' : 'max-w-4xl')}>{children}</div>
);
const Title: React.FC<{ children: React.ReactNode; intro?: string }> = ({ children, intro }) => (
  <div>
    <h1 className="vt-heading text-4xl font-extrabold leading-tight sm:text-5xl">{children}</h1>
    {intro && <p className="mt-1 max-w-prose font-semibold">{intro}</p>}
  </div>
);

/* Signing up and in */

export const AccountPage: React.FC<{ start: 'signup' | 'login' }> = ({ start }) => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'signup' | 'login' | 'recover'>(start);
  const signedIn = useProgress((s) => s.profile !== null);
  const [wasSignedIn] = useState(signedIn);
  if (wasSignedIn) return <Navigate to="/profile" replace />;
  return (
    <Page narrow>
      <AccountCard key={mode === 'signup' ? 'new' : 'back'} mode={mode} onMode={setMode} onDone={() => navigate('/profile', { replace: true })} />
      <p className="text-center text-sm font-semibold">You never need this to play. It only keeps your progress.</p>
    </Page>
  );
};

/* Profile */

const EditProfile: React.FC<{ player: PublicPlayerDto & { showOnRanks: boolean }; titles: string[]; onClose: () => void }> = ({ player, titles, onClose }) => {
  const setProfile = useProgress((s) => s.setProfile);
  const [draft, setDraft] = useState(player);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...patch }));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { displayName, avatarId, banner, title, favoriteGameId, showOnRanks } = draft;
      setProfile(await apiClient.updateAccount({ displayName, avatarId, banner, title, favoriteGameId, showOnRanks }));
      useAppStore.setState((s) => ({ session: s.session && { ...s.session, nickname: displayName, avatarId } }));
      onClose();
    } catch (err) {
      setError(errorText(err));
      setBusy(false);
    }
  };

  return (
    <Dialog open onClose={onClose} title="Edit profile">
      <form onSubmit={(e) => void save(e)} className="space-y-5">
        <Input label="Name" value={draft.displayName} onChange={(e) => set({ displayName: e.target.value })} maxLength={24} />
        <div>
          <span className="mb-2 block text-sm font-semibold">Character</span>
          <div className="vt-pick-scroll"><AvatarPicker value={draft.avatarId} onChange={(avatarId) => set({ avatarId })} /></div>
        </div>
        <div role="radiogroup" aria-label="Banner">
          <span className="mb-2 block text-sm font-semibold">Banner</span>
          <div className="grid grid-cols-4 gap-2">
            {PROFILE_BANNERS.map((b) => (
              <button
                key={b}
                type="button"
                role="radio"
                aria-checked={draft.banner === b}
                aria-label={b}
                onClick={() => set({ banner: b })}
                className={cn('overflow-hidden rounded-xl outline outline-[3px] outline-offset-2', draft.banner === b ? 'outline-[var(--vt-primary)]' : 'outline-transparent')}
              >
                <Banner id={b} className="h-12" />
              </button>
            ))}
          </div>
        </div>
        <Select label="Title under your name" value={draft.title ?? ''} onChange={(e) => set({ title: e.target.value || null })}>
          <option value="">Your rank</option>
          {titles.map((t) => <option key={t} value={t}>{t}</option>)}
        </Select>
        <Select label="Favourite game" value={draft.favoriteGameId ?? ''} onChange={(e) => set({ favoriteGameId: (e.target.value || null) as GameId | null })}>
          <option value="">None</option>
          {GAME_CATALOG.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
        </Select>
        <Switch label="Show me in the ranks" description="When off, nobody can open your profile either." checked={draft.showOnRanks} onChange={(showOnRanks) => set({ showOnRanks })} />
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" loading={busy} className="w-full">Save</Button>
      </form>
    </Dialog>
  );
};

export const ProfilePage: React.FC = () => {
  const stats = useStats();
  const account = useProgress((s) => s.profile?.account);
  const isAdmin = useProgress((s) => s.profile?.isAdmin);
  const session = useAppStore((s) => s.session);
  const [editing, setEditing] = useState(false);
  const loved = useFavorites((s) => s.list);
  const badges = Object.keys(stats.achievements).length;
  const player = account ?? { displayName: session?.nickname ?? 'Guest player', avatarId: session?.avatarId ?? 'sakura-idol', banner: 'sky', title: null, favoriteGameId: null };

  return (
    <Page>
      <PlayerHeader
        player={player}
        xp={stats.xp}
        actions={
          <>
            {account && <Button size="sm" variant="outline" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" /> Edit</Button>}
            {isAdmin && <Link to="/admin"><Button size="sm"><ShieldCheck className="h-4 w-4" /> Admin</Button></Link>}
            <Link to="/settings"><Button size="sm" variant="outline"><Settings className="h-4 w-4" /> Settings</Button></Link>
          </>
        }
      />
      {editing && account && <EditProfile player={account} titles={titlesFor(stats)} onClose={() => setEditing(false)} />}

      {!account && (
        <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="vt-heading text-2xl font-extrabold">Save your progress</h2>
            <p className="mt-1 max-w-prose text-sm font-semibold text-[var(--vt-fg-muted)]">
              Right now your progress lives only in this browser. Create a player to save it, use it on any device, and join the ranks. No email needed.
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Link to="/signup"><Button>Create player</Button></Link>
            <Link to="/login"><Button variant="outline">Sign in</Button></Link>
          </div>
        </Card>
      )}

      <StatTiles stats={stats} dayStreak={currentDayStreak(stats)} />
      <PuzzleCard stats={stats} mine />

      {loved.length > 0 && (
        <section>
          <SectionTitle more={{ to: '/games?show=favourites', label: 'See them all' }}>My favourites</SectionTitle>
          <ul className="flex flex-wrap gap-2">
            {loved.slice(0, 12).map((id) => <li key={id}><Link to={`/solo/${id}`} className="vt-chip inline-flex items-center gap-2 py-1 pl-1.5"><GameChip gameId={id} className="h-8 w-11" /> {gameName(id)}</Link></li>)}
          </ul>
        </section>
      )}

      {badges > 0 && (
        <section>
          <SectionTitle more={{ to: '/badges', label: `All badges (${badges} of ${ACHIEVEMENTS.length})` }}>Latest badges</SectionTitle>
          <BadgeRow stats={stats} />
        </section>
      )}

      {stats.plays > 0 ? (
        <section>
          <SectionTitle more={{ to: '/history', label: 'Every game played' }}>My games</SectionTitle>
          <GameTable stats={stats} />
        </section>
      ) : (
        <Card className="space-y-4 p-8 text-center">
          <p className="font-semibold">Finish a game and it shows up here.</p>
          <Link to="/games" className="inline-block"><Button>Pick a game</Button></Link>
        </Card>
      )}

      {account && (
        <section>
          <SectionTitle>Account</SectionTitle>
          <Card className="p-5"><AccountSecurity username={account.username} /></Card>
        </section>
      )}
    </Page>
  );
};

export const PlayerPage: React.FC = () => {
  const { username = '' } = useParams();
  const mine = useProgress((s) => s.profile?.account.username);
  const { data, isPending } = useQuery({ queryKey: ['player', username], queryFn: () => apiClient.getPlayer(username), retry: false, enabled: mine !== username });
  if (mine === username) return <Navigate to="/profile" replace />;
  if (isPending) return <Page><Skeleton className="h-72" /><Skeleton className="h-24" /></Page>;
  if (!data) {
    return (
      <Page narrow>
        <Card className="space-y-4 p-8 text-center">
          <h1 className="vt-heading text-3xl font-extrabold">No one here</h1>
          <p className="font-semibold text-[var(--vt-fg-muted)]">This player doesn&apos;t exist, or keeps their profile private.</p>
          <Link to="/ranks" className="inline-block"><Button>See the ranks</Button></Link>
        </Card>
      </Page>
    );
  }
  const { player, stats } = data;
  return (
    <Page>
      <PlayerHeader player={player} xp={stats.xp} />
      <StatTiles stats={stats} />
      <PuzzleCard stats={stats} />
      {Object.keys(stats.achievements).length > 0 && (
        <section><SectionTitle>Badges</SectionTitle><BadgeRow stats={stats} limit={12} /></section>
      )}
      {stats.plays > 0 && <section><SectionTitle>Games</SectionTitle><GameTable stats={stats} /></section>}
    </Page>
  );
};

/* Ranks */

const METRICS: ReadonlyArray<{ id: RankMetric; label: string; perGame: boolean; perWeek: boolean; show: (v: number) => React.ReactNode }> = [
  { id: 'xp', label: 'Level', perGame: false, perWeek: true, show: (v) => `${v.toLocaleString()} XP` },
  { id: 'wins', label: 'Most wins', perGame: true, perWeek: true, show: (v) => `${v.toLocaleString()} ${v === 1 ? 'win' : 'wins'}` },
  { id: 'plays', label: 'Most games', perGame: true, perWeek: true, show: (v) => `${v.toLocaleString()} ${v === 1 ? 'game' : 'games'}` },
  { id: 'time', label: 'Most time', perGame: true, perWeek: true, show: formatPlayTime },
  { id: 'streak', label: 'Longest run', perGame: true, perWeek: false, show: (v) => `${v} in a row` },
  { id: 'fast', label: 'Fastest', perGame: true, perWeek: false, show: formatTenths },
  { id: 'online', label: 'Beat friends', perGame: false, perWeek: false, show: (v) => `${v.toLocaleString()} online ${v === 1 ? 'win' : 'wins'}` },
];

/** One chip up front, with three ways to look at the puzzles of the day */
const PUZZLE_VIEWS: ReadonlyArray<{ id: RankMetric; label: string; show: (v: number) => React.ReactNode }> = [
  { id: 'daily', label: 'Today', show: formatTenths },
  { id: 'rating', label: 'Puzzle rank', show: (v) => <span className="flex items-center gap-2"><span>{puzzleRank(v).name}<span className="block text-xs font-bold opacity-80">{v.toLocaleString()} points</span></span><RankGem rating={v} className="h-9 w-9" /></span> },
  { id: 'dailystreak', label: 'Longest streak', show: (v) => `${v} ${v === 1 ? 'day' : 'days'}` },
];
/** On the podium there is only room for the gem and its name */
const showGem = (v: number): React.ReactNode => <><RankGem rating={v} className="h-9 w-9" />{puzzleRank(v).name}</>;
const showDay = (v: number): React.ReactNode => { const { count, ms } = readDayScore(v); return <>{formatTenths(ms)}<span className="block text-xs font-bold opacity-80">{count} of 10 solved</span></>; };

/** Games where the clock decides. Only the same setup, played without help, is compared. */
const FAST_GAMES: GameId[] = [...MIND_GAMES, 'brainvita', 'magic-cube', 'sudoku', 'minesweeper', 'sliding-puzzle', 'number-rush', 'maze-race', 'word-hunt', '8-ball-pool'];

const RankRow: React.FC<{ row: RankRowDto; show: (v: number) => React.ReactNode; mine: boolean }> = ({ row, show, mine }) => (
  <Link
    to={mine ? '/profile' : `/players/${row.player.username}`}
    aria-current={mine ? 'true' : undefined}
    className={cn('flex items-center gap-3 px-3 py-2.5 transition-colors sm:px-5', mine ? 'bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]' : 'hover:bg-[var(--vt-surface-muted)]')}
  >
    <span className="vt-numeral w-9 shrink-0 text-center text-xl font-extrabold tabular-nums">{row.rank}</span>
    <Avatar avatarId={row.player.avatarId} />
    <span className="min-w-0 flex-1">
      <span className="block truncate font-extrabold">{row.player.displayName}{mine && ' (you)'}</span>
      <span className={cn('block truncate text-xs font-semibold', !mine && 'text-[var(--vt-fg-muted)]')}>@{row.player.username}</span>
    </span>
    <span className="shrink-0 text-right text-sm font-extrabold tabular-nums sm:text-base">{show(row.value)}</span>
  </Link>
);

const STEP = [
  { h: 'h-28 sm:h-32', ink: 'var(--vt-pop-2)', order: 'order-2' },
  { h: 'h-20 sm:h-24', ink: 'var(--vt-pop-3)', order: 'order-1' },
  { h: 'h-14 sm:h-16', ink: 'var(--vt-pop-1)', order: 'order-3' },
];

const Podium: React.FC<{ rows: RankRowDto[]; show: (v: number) => React.ReactNode }> = ({ rows, show }) => (
  <ol className="mx-auto flex max-w-xl items-end">
    {rows.map((r, i) => (
      <li key={r.player.username} className={cn('min-w-0 flex-1', STEP[i]!.order)}>
        <Link to={`/players/${r.player.username}`} className="flex flex-col items-center px-1 text-center">
          <Avatar avatarId={r.player.avatarId} className={cn('ring-4 ring-[var(--vt-surface)]', i === 0 ? 'h-20 w-20 sm:h-24 sm:w-24' : 'h-16 w-16 sm:h-20 sm:w-20')} />
          <span className="mt-2 block w-full truncate text-sm font-extrabold sm:text-base">{r.player.displayName}</span>
          <span className="mb-2 flex flex-col items-center text-xs font-bold tabular-nums sm:text-sm">{show(r.value)}</span>
        </Link>
        <div className={cn('vt-podium flex items-start justify-center pt-2', STEP[i]!.h)} style={{ background: STEP[i]!.ink }}>
          <span className="vt-numeral text-4xl font-extrabold text-[#0B1030]">{r.rank}</span>
        </div>
      </li>
    ))}
  </ol>
);

export const RanksPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const account = useProgress((s) => s.profile?.account);
  const by = params.get('by') ?? 'daily';
  const puzzles = PUZZLE_VIEWS.find((v) => v.id === by);
  const metric = METRICS.find((m) => m.id === by) ?? METRICS[0]!;
  const { done } = useDaily();
  const asked = params.get('game') as GameId | null;
  const day = today();
  const puzzle = by === 'daily' && asked && MIND_GAMES.includes(asked) ? asked : undefined;
  const fast = metric.id === 'fast';
  const choices = fast ? GAME_CATALOG.filter((g) => FAST_GAMES.includes(g.id)) : GAME_CATALOG;
  const game = metric.perGame && choices.some((g) => g.id === asked) ? asked! : fast ? FAST_GAMES[0]! : undefined;
  const setup = fast ? params.get('setup') ?? undefined : undefined;
  const period: RankPeriod = !game && metric.perWeek && params.get('when') === 'week' ? 'week' : 'all';
  const change = (patch: Record<string, string>) => setParams({ ...Object.fromEntries(params), ...patch }, { replace: true });

  const { data, isPending, refetch } = useQuery({
    queryKey: puzzles ? ['ranks', puzzles.id, day, puzzle ?? ''] : ['ranks', metric.id, period, game, setup],
    queryFn: () => apiClient.getLeaderboard(puzzles ? { metric: puzzles.id, period: 'all', game: puzzle, day } : { metric: metric.id, period, game, variant: setup }),
    staleTime: 30_000,
    retry: 1,
  });
  const username = account?.username;
  const podium = data && data.rows.length >= 3 ? data.rows.slice(0, 3) : [];
  const rest = data ? data.rows.slice(podium.length) : [];
  const show = !puzzles ? metric.show : by === 'daily' && !puzzle ? showDay : puzzles.show;
  const listed = data?.rows.some((r) => r.player.username === username);

  return (
    <Page>
      <Title intro="Players who signed up and chose to be shown.">Ranks</Title>
      <div className="space-y-3">
        <div role="group" aria-label="Rank by" className="vt-chiprow">
          <FilterChip on={Boolean(puzzles)} onClick={() => setParams({ by: 'daily' }, { replace: true })}>Puzzles of the day</FilterChip>
          {METRICS.map((m) => <FilterChip key={m.id} on={!puzzles && m.id === metric.id} onClick={() => change({ by: m.id })}>{m.label}</FilterChip>)}
        </div>
        {puzzles && (
          <div role="group" aria-label="Look at" className="flex flex-wrap items-center gap-2">
            {PUZZLE_VIEWS.map((v) => <FilterChip key={v.id} on={v.id === by} onClick={() => setParams({ by: v.id }, { replace: true })}>{v.label}</FilterChip>)}
          </div>
        )}
        {by === 'daily' && (
          <>
            <ul className="vt-puzzle-tabs">
              {[undefined, ...MIND_GAMES].map((id) => (
                <li key={id ?? 'all'}>
                  <button type="button" ref={(el) => { if (el && id && id === puzzle && !el.dataset.seen) { el.dataset.seen = '1'; el.scrollIntoView({ inline: 'center', block: 'nearest' }); } }} aria-pressed={id === puzzle} onClick={() => setParams({ by: 'daily', ...(id ? { game: id } : {}) }, { replace: true })}>
                    {id ? <GameChip gameId={id} className="h-10 w-14" /> : <span className="vt-numeral flex h-10 w-14 items-center justify-center text-2xl font-extrabold">10</span>}
                    <span>{id ? gameName(id) : 'All ten'}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="flex flex-wrap justify-between gap-x-4 text-sm font-bold">
              <span>{puzzle ? done[puzzle] === undefined ? <>You have not solved {gameName(puzzle)} today. <Link to={dailyLink(puzzle)} className="underline underline-offset-4">Solve it now</Link></> : done[puzzle] ? `Your time today: ${done[puzzle]}` : 'You solved it with a hint, so there is no time.' : 'Most puzzles first, then the shortest time. Hints do not count.'}</span>
              <span>{data?.total ? `${data.total} ${data.total === 1 ? 'player' : 'players'} today. ` : ''}Next set in <NextSet /></span>
            </p>
          </>
        )}
        <div className={puzzles ? 'hidden' : 'flex flex-wrap items-center gap-2'}>
          {metric.perGame && (
            <select value={game ?? ''} onChange={(e) => change({ game: e.target.value, setup: '' })} aria-label="Game" className="vt-chip pr-8">
              {!fast && <option value="">All games together</option>}
              {choices.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select>
          )}
          {fast && data?.variants && data.variants.length > 1 && (
            <select value={data.variant ?? ''} onChange={(e) => change({ setup: e.target.value })} aria-label="Setup" className="vt-chip max-w-full pr-8">
              {data.variants.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          )}
          {fast && data?.variants?.length === 1 && <span className="font-bold">{data.variants[0]}</span>}
          {metric.perWeek && !game && (
            <>
              <FilterChip on={period === 'all'} onClick={() => change({ when: 'all' })}>All time</FilterChip>
              <FilterChip on={period === 'week'} onClick={() => change({ when: 'week' })}>This week</FilterChip>
            </>
          )}
        </div>
      </div>

      {isPending ? (
        <div className="space-y-2" aria-label="Loading">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : !data ? (
        <Card className="space-y-4 p-8 text-center">
          <p className="font-semibold">The ranks can&apos;t be reached right now. The server may still be waking up.</p>
          <Button onClick={() => void refetch()}>Try again</Button>
        </Card>
      ) : data.rows.length === 0 ? (
        <Card className="space-y-4 p-8 text-center">
          <p className="font-semibold">{by === 'daily' ? 'Nobody has a time today yet.' : game ? `Nobody has a place in ${gameName(game)} yet.` : 'Nobody has a place here yet.'} The first one is yours to take.</p>
          <Link to={puzzles ? dailyLink(puzzle ?? MIND_GAMES.find((id) => done[id] === undefined) ?? MIND_GAMES[0]!) : game ? `/solo/${game}` : '/games'} className="inline-block"><Button>{puzzles ? 'Solve a puzzle' : game ? `Play ${gameName(game)}` : 'Pick a game'}</Button></Link>
        </Card>
      ) : (
        <div>
          {podium.length > 0 && <Podium rows={podium} show={by === 'rating' ? showGem : show} />}
          <Card className="overflow-hidden">
            <div className="divide-y divide-[var(--vt-border)]">
              {rest.map((r) => <RankRow key={r.player.username} row={r} show={show} mine={r.player.username === username} />)}
              {data.me && !listed && <RankRow row={data.me} show={show} mine />}
            </div>
            {!data.me && (
              <p className="border-t border-[var(--vt-border)] p-4 text-center text-sm font-semibold first:border-t-0">
                {account
                  ? account.showOnRanks ? puzzles ? 'Solve a puzzle of the day without a hint to get your place here.' : 'Finish a game to get your place here.' : 'You are hidden from the ranks. You can change that in your profile.'
                  : <><Link to="/signup" className="font-bold text-[var(--vt-primary)] underline underline-offset-4">Create a player</Link> to get your place here.</>}
              </p>
            )}
          </Card>
        </div>
      )}
    </Page>
  );
};

/* Badges */

const GROUPS: ReadonlyArray<[AchievementGroup, string]> = [
  ['start', 'First steps'], ['habit', 'Coming back'], ['winner', 'Winning'], ['friends', 'With friends'], ['master', 'Mastery'],
];

export const BadgesPage: React.FC = () => {
  const stats = useStats();
  const won = ACHIEVEMENTS.filter((a) => stats.achievements[a.id]).length;
  return (
    <Page>
      <Title intro={`You have ${won} of ${ACHIEVEMENTS.length}. Each one also gives XP, and a gold badge is a title you can wear.`}>Badges</Title>
      {GROUPS.map(([group, label]) => (
        <section key={group}>
          <SectionTitle>{label}</SectionTitle>
          <ul className="grid gap-3 sm:grid-cols-2">
            {ACHIEVEMENTS.filter((a) => a.group === group).map((a) => {
              const at = stats.achievements[a.id];
              const [have, need] = a.progress(stats);
              return (
                <li key={a.id} className="vt-card flex items-center gap-3 p-3 sm:p-4">
                  <BadgeMedal badge={a} locked={!at} />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-extrabold leading-tight">{a.name}</h3>
                    <p className="text-sm font-semibold leading-snug text-[var(--vt-fg-muted)]">{a.how}</p>
                    {at ? (
                      <p className="mt-1 text-xs font-bold text-[var(--vt-success)]">{TIER_LABEL(a.tier)}, won {new Date(at).toLocaleDateString()}</p>
                    ) : need > 1 ? (
                      <div className="mt-1.5 flex items-center gap-2">
                        <div className="vt-meter flex-1"><span style={{ width: `${Math.min(100, (have / need) * 100)}%` }} /></div>
                        <span className="shrink-0 text-xs font-bold tabular-nums">{Math.min(have, need).toLocaleString()}/{need.toLocaleString()}</span>
                      </div>
                    ) : (
                      <p className="mt-1 text-xs font-bold text-[var(--vt-fg-muted)]">{TIER_LABEL(a.tier)}, {ACHIEVEMENT_XP[a.tier]} XP</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </Page>
  );
};

/* History */

const RESULT: Record<PlayDto['kind'], string> = { win: 'Won', loss: 'Lost', draw: 'Draw', done: 'Finished' };
const WHERE: Record<PlayDto['mode'], string> = { solo: '', same_device: 'on one device', online: 'online' };

export const HistoryPage: React.FC = () => {
  const username = useProgress((s) => s.profile?.account.username);
  const waiting = useProgress((s) => s.waiting);
  const [plays, setPlays] = useState<PlayDto[] | null>(null);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setPlays(null);
    setMore(false);
    const load = username
      ? apiClient.listPlays().then((list) => {
          if (live) setMore(list.length === 30);
          return list;
        })
      : listLocalGameHistory(200).then((list) =>
          list
            .filter((h) => !h.owner)
            .map((h): PlayDto => ({ id: h.id, gameId: h.gameId, kind: h.kind ?? 'done', mode: h.mode === 'same_device' ? 'same_device' : 'solo', variant: h.variant ?? h.outcome, durationMs: h.durationMs, playedAt: h.playedAt })),
        );
    load.then((list) => live && setPlays(list)).catch((err) => live && setError(errorText(err)));
    return () => {
      live = false;
    };
  }, [username]);

  const all = plays && username ? [...waiting.filter((w) => !plays.some((p) => p.id === w.id)).reverse(), ...plays] : plays;
  const byDay = new Map<string, PlayDto[]>();
  for (const p of all ?? []) {
    const day = new Date(p.playedAt).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    byDay.set(day, [...(byDay.get(day) ?? []), p]);
  }

  return (
    <Page>
      <Title intro={username ? undefined : 'Games finished in this browser.'}>Every game played</Title>
      {error && <FormError>{error}</FormError>}
      {!all && !error && <Skeleton className="h-64" />}
      {all?.length === 0 && (
        <Card className="space-y-4 p-8 text-center">
          <p className="font-semibold">Nothing here yet.</p>
          <Link to="/games" className="inline-block"><Button>Pick a game</Button></Link>
        </Card>
      )}
      {[...byDay].map(([day, list]) => (
        <section key={day}>
          <h2 className="mb-2 text-base font-extrabold">{day}</h2>
          <ul className="vt-card divide-y divide-[var(--vt-border)] overflow-hidden">
            {list.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
                <GameChip gameId={p.gameId} className="h-11 w-16" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{gameName(p.gameId)}</span>
                  <span className="block truncate text-xs font-semibold text-[var(--vt-fg-muted)]">
                    {[p.variant !== 'Online' && p.variant, WHERE[p.mode], formatPlayTime(p.durationMs)].filter(Boolean).join(', ')}
                  </span>
                </span>
                <span className="shrink-0 text-right text-sm font-extrabold">
                  {RESULT[p.kind]}
                  {p.score && <span className="block text-xs font-semibold text-[var(--vt-fg-muted)]">{p.score.label}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {more && plays && (
        <Button
          variant="paper"
          className="w-full"
          onClick={() =>
            void apiClient.listPlays(plays[plays.length - 1]!.playedAt).then((next) => {
              setPlays([...plays, ...next]);
              setMore(next.length === 30);
            }).catch((err) => setError(errorText(err)))
          }
        >
          Show older games
        </Button>
      )}
    </Page>
  );
};
