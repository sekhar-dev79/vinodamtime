import React, { createContext, useContext, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Download, Lock, LogOut, RefreshCw, Search, Trash2 } from 'lucide-react';
import { ApiClientError } from '@vinodam/api-client';
import { dailyOf, levelInfo, MIND_GAMES, puzzleRank } from '@vinodam/config';
import type {
  AdminGameDto, AdminHealthDto, AdminLogDto, AdminMatchDto, AdminMessageDto, AdminOverviewDto, AdminPlayerDetailDto, AdminPlayerDto, AdminPlayerListDto, AdminPlayerSort, AdminRoomDto,
} from '@vinodam/shared-types';
import { Avatar, Button, Card, cn, Dialog, Input, Skeleton, Switch } from '@vinodam/ui';
import { errorText, FormError } from '../components/AccountForms';
import { DayBars, dayName, n, Ranked, Tile } from '../components/Charts';
import { GameChip, gameName, GameTable, SectionTitle } from '../components/PlayerBits';
import { formatPlayTime } from '../components/progress';
import { formatTenths } from '../stage/StageTimer';
import { apiClient } from '../lib/env';
import { PAGE_NAMES } from '../lib/visits';
import { useAppStore } from '../state/useAppStore';
import { useProgress } from '../state/useProgress';
import { FilterChip } from './GamesPage';

/* Getting in. The key lives as long as this tab, and the server forgets it after four hours. */

const KEY = 'vt_admin_key';
const Access = createContext<{ key: string; lock: () => void }>({ key: '', lock: () => {} });

function useAdmin<T>(path: string, every?: number) {
  const { key, lock } = useContext(Access);
  const q = useQuery({
    queryKey: ['admin', path],
    queryFn: () => apiClient.admin<T>(key, path),
    refetchInterval: every,
    placeholderData: (old) => old,
    retry: (tries, err) => tries < 1 && !(err instanceof ApiClientError && err.status < 500),
  });
  const locked = q.error instanceof ApiClientError && (q.error.code === 'ADMIN_LOCKED' || q.error.code === 'NOT_ADMIN' || q.error.status === 401);
  useEffect(() => { if (locked) lock(); }, [locked, lock]);
  return q;
}
/** Does something, says so, and brings every list up to date */
function useChange<A>(run: (key: string, arg: A) => Promise<unknown>, said: string) {
  const { key } = useContext(Access);
  const client = useQueryClient();
  const toast = useAppStore((s) => s.pushToast);
  return useMutation({
    mutationFn: (arg: A) => run(key, arg),
    onSuccess: () => { toast(said, 'success'); void client.invalidateQueries({ queryKey: ['admin'] }); },
    onError: (err) => toast(errorText(err), 'error'),
  });
}

const Door: React.FC<{ onOpen: (key: string) => void }> = ({ onOpen }) => {
  const profile = useProgress((s) => s.profile);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!profile?.isAdmin) {
    return (
      <Card className="mx-auto max-w-md space-y-4 p-7 text-center">
        <Lock className="mx-auto h-10 w-10" aria-hidden="true" />
        <h1 className="vt-heading text-3xl font-extrabold">For the site&apos;s owner</h1>
        <p className="font-semibold">{profile ? `@${profile.account.username} is not on the list of admins.` : 'Sign in with an admin account to open this page.'}</p>
        <Link to={profile ? '/' : '/login'} className="inline-block"><Button>{profile ? 'Back home' : 'Sign in'}</Button></Link>
      </Card>
    );
  }
  return (
    <Card className="mx-auto max-w-md p-7">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          setBusy(true);
          setError(null);
          apiClient.enterAdmin(password).then((r) => onOpen(r.key), (err: unknown) => setError(errorText(err))).finally(() => setBusy(false));
        }}
      >
        <h1 className="vt-heading text-3xl font-extrabold">Admin</h1>
        <p className="font-semibold">Type your password again, {profile.account.displayName}. The page then stays open for four hours in this tab.</p>
        <input type="text" name="username" autoComplete="username" value={profile.account.username} readOnly hidden />
        <Input label="Password" type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} required />
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" loading={busy} className="w-full">Open</Button>
      </form>
    </Card>
  );
};

/* Small things */

const when = (iso: string | null): string => (iso ? new Date(iso).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : 'Never');
const ago = (iso: string | null): string => {
  if (!iso) return 'Never';
  const min = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min} min ago`;
  if (min < 1440) return `${Math.floor(min / 60)} h ago`;
  return min < 1440 * 30 ? `${Math.floor(min / 1440)} d ago` : when(iso);
};
const bytes = (b: number) => (b < 1_048_576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1_048_576).toFixed(1)} MB`);
const Tag: React.FC<{ tone?: 'good' | 'bad' | 'plain'; children: React.ReactNode }> = ({ tone = 'plain', children }) => <span className="vt-tag" data-tone={tone}>{children}</span>;

const Load: React.FC<{ q: { isPending: boolean; error: unknown; refetch: () => unknown }; children: React.ReactNode }> = ({ q, children }) =>
  q.isPending ? <div className="space-y-3" aria-label="Loading"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>
    : q.error ? <Card className="space-y-4 p-8 text-center"><p className="font-semibold">{errorText(q.error)}</p><Button onClick={() => void q.refetch()}>Try again</Button></Card>
      : <>{children}</>;

const Table: React.FC<{ head: ReadonlyArray<string>; right?: ReadonlyArray<number>; children: React.ReactNode; empty?: string }> = ({ head, right = [], children, empty }) => (
  <Card className="overflow-x-auto">
    <table className="vt-table-list">
      <thead><tr>{head.map((h, i) => <th key={h} className={cn(right.includes(i) && 'text-right')}>{h}</th>)}</tr></thead>
      <tbody>{React.Children.count(children) ? children : <tr><td colSpan={head.length} className="py-8 text-center font-semibold">{empty ?? 'Nothing here yet.'}</td></tr>}</tbody>
    </table>
  </Card>
);

const save = (name: string, rows: Array<Array<string | number | null>>) => {
  // A leading sign would be run as a formula by a spreadsheet
  const cell = (v: string | number | null) => { const t = String(v ?? ''); return `"${(typeof v === 'string' && /^[=+\-@\t\r]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`; };
  const url = URL.createObjectURL(new Blob([`\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `${name}-${new Date().toISOString().slice(0, 10)}.csv` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

/* Dashboard */

const Dashboard: React.FC = () => {
  const q = useAdmin<AdminOverviewDto>('/overview?days=14', 30_000);
  const h = useAdmin<AdminHealthDto>('/health', 60_000);
  const d = q.data;
  const today = d?.days[d.days.length - 1];
  return (
    <Load q={q}>
      {d && today && (
        <div className="space-y-8">
          <section>
            <SectionTitle>Right now</SectionTitle>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Tile label="On the site" value={n(d.now.visitors)} note="in the last five minutes" />
              <Tile label="Games online" value={n(d.now.gamesRunning)} note={`${n(d.now.rooms)} open ${d.now.rooms === 1 ? 'room' : 'rooms'}`} />
              <Tile label="Live connections" value={n(d.now.connections)} note="browsers in rooms or games" />
              <Tile label="New messages" value={n(d.openMessages)} note={d.openMessages ? 'waiting to be read' : 'all read'} />
            </div>
          </section>
          <section>
            <SectionTitle>Players</SectionTitle>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Tile label="Signed up" value={n(d.players.total)} note={`${n(d.players.newToday)} today, ${n(d.players.newWeek)} this week`} />
              <Tile label="Played today" value={n(d.players.activeToday)} note={`${n(d.players.activeWeek)} in 7 days, ${n(d.players.activeMonth)} in 30`} />
              <Tile label="Signed in" value={n(d.now.signedIn)} note={`and ${n(d.now.guests)} guest names`} />
              <Tile label="Hidden from ranks" value={n(d.players.hidden)} />
            </div>
          </section>
          <section>
            <SectionTitle>Visits</SectionTitle>
            <div className="mb-3 grid grid-cols-2 gap-3 md:grid-cols-4">
              <Tile label="Visitors today" value={n(today.visitors)} note={`${n(today.views)} page views`} />
              <Tile label="Games started today" value={n(today.starts)} />
              <Tile label="Page views in all" value={n(d.site.views)} note={`since ${dayName(d.site.since)}`} />
              <Tile label="Games started in all" value={n(d.site.starts)} />
            </div>
            <Card className="p-4 sm:p-6"><DayBars days={d.days.map((x) => ({ day: x.day, value: x.visitors }))} one="visitor" many="visitors" /></Card>
          </section>
          <section>
            <SectionTitle>Server</SectionTitle>
            {h.data ? (
              <Card className="space-y-4 p-4 sm:p-5">
                <p className="flex flex-wrap gap-2">
                  <Tag tone="good">Running for {formatPlayTime(h.data.uptimeSec * 1000)}</Tag>
                  <Tag tone={h.data.databaseMs < 250 ? 'good' : 'bad'}>Database answers in {h.data.databaseMs} ms</Tag>
                  <Tag tone={h.data.memoryMb < 430 ? 'good' : 'bad'}>{h.data.memoryMb} MB of memory</Tag>
                  <Tag tone={h.data.ledgerIssues ? 'bad' : 'good'}>{h.data.ledgerIssues ? `${h.data.ledgerIssues} coin problems` : 'Room coins add up'}</Tag>
                  {h.data.databaseBytes !== null && <Tag>{bytes(h.data.databaseBytes)} stored</Tag>}
                  {h.data.version && <Tag>Version {h.data.version}</Tag>}
                  <Tag>Node {h.data.node}</Tag>
                </p>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm font-semibold sm:grid-cols-4">
                  {h.data.collections.map((c) => <div key={c.name} className="flex justify-between gap-2"><dt>{c.name}</dt><dd className="font-extrabold tabular-nums">{n(c.count)}</dd></div>)}
                </dl>
              </Card>
            ) : <Skeleton className="h-28" />}
          </section>
        </div>
      )}
    </Load>
  );
};

/* Analytics */

const MEASURES = [
  { id: 'visitors', label: 'Visitors', one: 'visitor', many: 'visitors' },
  { id: 'views', label: 'Page views', one: 'view', many: 'views' },
  { id: 'starts', label: 'Games started', one: 'game', many: 'games' },
  { id: 'signups', label: 'Sign-ups', one: 'sign-up', many: 'sign-ups' },
  { id: 'active', label: 'Active players', one: 'player', many: 'players' },
  { id: 'plays', label: 'Finished by players', one: 'game', many: 'games' },
] as const;
const MODE: Record<string, string> = { solo: 'Alone', same_device: 'On one phone', online: 'Online' };

const Analytics: React.FC = () => {
  const [span, setSpan] = useState(30);
  const [measure, setMeasure] = useState<(typeof MEASURES)[number]['id']>('visitors');
  const q = useAdmin<AdminOverviewDto>(`/overview?days=${span}`, 120_000);
  const d = q.data;
  const m = MEASURES.find((x) => x.id === measure)!;
  const devices = d ? d.devices.phone + d.devices.tablet + d.devices.computer : 0;
  const gameLabel = (id: AdminGameDto['gameId']) => <><GameChip gameId={id} className="h-7 w-10" /><span className="truncate">{gameName(id)}</span></>;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Time" className="flex flex-wrap gap-2">{[7, 30, 90, 365].map((s) => <FilterChip key={s} on={s === span} onClick={() => setSpan(s)}>{s === 365 ? 'A year' : `${s} days`}</FilterChip>)}</div>
        <Button size="sm" variant="outline" className="sm:ml-auto" disabled={!d} onClick={() => d && save('vinodamtime-days', [['Day', ...MEASURES.map((x) => x.label)], ...d.days.map((x) => [x.day, ...MEASURES.map((k) => x[k.id])])])}><Download className="h-4 w-4" /> Save as a table</Button>
      </div>
      <Load q={q}>
        {d && (
          <>
            <section>
              <div role="group" aria-label="Show" className="vt-chiprow mb-3">{MEASURES.map((x) => <FilterChip key={x.id} on={x.id === measure} onClick={() => setMeasure(x.id)}>{x.label}</FilterChip>)}</div>
              <Card className="p-4 sm:p-6">
                <DayBars days={d.days.map((x) => ({ day: x.day, value: x[measure] }))} one={m.one} many={m.many} sum={measure !== 'active'} />
                {(measure === 'active' || measure === 'plays') && <p className="mt-3 text-sm font-semibold text-[var(--vt-fg-muted)]">Signed-in players only. What guests play is counted under games started.</p>}
              </Card>
            </section>
            <div className="grid gap-6 md:grid-cols-2">
              <section><SectionTitle>Games started</SectionTitle><Ranked rows={d.started.map((g) => ({ key: g.gameId, value: g.plays, label: gameLabel(g.gameId) }))} /></section>
              <section><SectionTitle>Pages opened</SectionTitle><Ranked rows={d.pages.map((p) => ({ key: p.page, value: p.views, label: PAGE_NAMES[p.page] ?? 'Other pages' }))} /></section>
              <section><SectionTitle>Finished by players</SectionTitle><Ranked rows={d.finished.byGame.map((g) => ({ key: g.gameId, value: g.plays, label: gameLabel(g.gameId) }))} /></section>
              <section className="space-y-6">
                <div><SectionTitle>Devices</SectionTitle><Ranked rows={(['phone', 'computer', 'tablet'] as const).map((k) => ({ key: k, value: d.devices[k], label: `${{ phone: 'Phone', computer: 'Computer', tablet: 'Tablet' }[k]}${devices ? `, ${Math.round((d.devices[k] / devices) * 100)}%` : ''}` }))} /></div>
                <div><SectionTitle>How players play</SectionTitle><Ranked rows={Object.entries(d.finished.byMode).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ key: k, value: v, label: MODE[k] ?? k }))} /><p className="mt-3 text-sm font-semibold">{formatPlayTime(d.finished.timeMs)} played in {n(d.finished.total)} finished games.</p></div>
              </section>
            </div>
          </>
        )}
      </Load>
    </div>
  );
};

/* Players */

const SORTS: ReadonlyArray<{ id: AdminPlayerSort; label: string }> = [
  { id: 'joined', label: 'Newest' }, { id: 'seen', label: 'Last played' }, { id: 'xp', label: 'Level' }, { id: 'plays', label: 'Most games' }, { id: 'time', label: 'Most time' }, { id: 'rating', label: 'Puzzle rank' }, { id: 'streak', label: 'Streak' }, { id: 'name', label: 'Name' },
];
const PER_PAGE = 25;

const Players: React.FC<{ onOpen: (name: string) => void }> = ({ onOpen }) => {
  const { key } = useContext(Access);
  const [typed, setTyped] = useState('');
  const [find, setFind] = useState('');
  const [sort, setSort] = useState<AdminPlayerSort>('joined');
  const [page, setPage] = useState(0);
  const [saving, setSaving] = useState(false);
  const toast = useAppStore((s) => s.pushToast);
  useEffect(() => {
    const t = setTimeout(() => { setFind(typed.trim()); setPage(0); }, 300);
    return () => clearTimeout(t);
  }, [typed]);
  const path = (skip: number, limit: number) => `/players?sort=${sort}&skip=${skip}&limit=${limit}&q=${encodeURIComponent(find)}`;
  const q = useAdmin<AdminPlayerListDto>(path(page * PER_PAGE, PER_PAGE));
  const pages = Math.max(1, Math.ceil((q.data?.total ?? 0) / PER_PAGE));
  const saveAll = async () => {
    setSaving(true);
    try {
      const all: AdminPlayerDto[] = [];
      for (let total = 1; all.length < total;) {
        const part = await apiClient.admin<AdminPlayerListDto>(key, path(all.length, 200));
        if (part.rows.length === 0) break;
        all.push(...part.rows);
        total = part.total;
      }
      save('vinodamtime-players', [['Username', 'Name', 'Joined', 'Last played', 'Level', 'XP', 'Games', 'Wins', 'Minutes', 'Puzzles solved', 'Puzzle rank', 'Streak', 'In the ranks'], ...all.map((p) => [p.username, p.displayName, p.joinedAt, p.lastPlayedAt, levelInfo(p.xp).level, p.xp, p.plays, p.wins, Math.round(p.timeMs / 60_000), p.puzzles, puzzleRank(p.rating).name, p.dailyStreak, p.showOnRanks ? 'yes' : 'no'])]);
    } catch (err) { toast(errorText(err), 'error'); } finally { setSaving(false); }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[14rem] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--vt-fg-muted)]" />
          <input type="search" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Name or username" aria-label="Find a player" className="h-12 w-full rounded-[var(--vt-radius-btn)] border-[length:var(--vt-border-w)] border-[var(--vt-border)] bg-[var(--vt-surface)] pl-11 pr-3 font-semibold text-[var(--vt-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vt-ring)]" />
        </div>
        <Button variant="outline" size="sm" loading={saving} onClick={() => void saveAll()}><Download className="h-4 w-4" /> Save as a table</Button>
      </div>
      <div role="group" aria-label="Order" className="vt-chiprow">{SORTS.map((s) => <FilterChip key={s.id} on={s.id === sort} onClick={() => { setSort(s.id); setPage(0); }}>{s.label}</FilterChip>)}</div>
      <Load q={q}>
        <Table head={['Player', 'Level', 'Games', 'Time', 'Puzzles', 'Last played', 'Joined']} right={[1, 2, 3]} empty={find ? 'Nobody goes by that name.' : 'Nobody has signed up yet.'}>
          {q.data?.rows.map((p) => (
            <tr key={p.username} className="cursor-pointer" onClick={() => onOpen(p.username)}>
              <td>
                <button type="button" className="flex items-center gap-2.5 text-left" onClick={(e) => { e.stopPropagation(); onOpen(p.username); }}>
                  <Avatar avatarId={p.avatarId} size="sm" />
                  <span><span className="flex items-center gap-1.5 font-extrabold">{p.displayName}{p.isAdmin && <Tag tone="good">Admin</Tag>}{!p.showOnRanks && <Tag>Hidden</Tag>}</span><span className="block text-xs font-semibold text-[var(--vt-fg-muted)]">@{p.username}</span></span>
                </button>
              </td>
              <td className="text-right">{levelInfo(p.xp).level}</td>
              <td className="text-right">{n(p.plays)}</td>
              <td className="whitespace-nowrap text-right">{formatPlayTime(p.timeMs)}</td>
              <td className="whitespace-nowrap">{p.puzzles ? `${n(p.puzzles)}, ${puzzleRank(p.rating).name}` : '–'}</td>
              <td className="whitespace-nowrap">{ago(p.lastPlayedAt)}</td>
              <td className="whitespace-nowrap">{ago(p.joinedAt)}</td>
            </tr>
          ))}
        </Table>
        <div className="mt-3 flex items-center justify-between gap-3 text-sm font-bold">
          <Button size="sm" variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>Before</Button>
          <span>{n(q.data?.total ?? 0)} {q.data?.total === 1 ? 'player' : 'players'}, page {page + 1} of {pages}</span>
          <Button size="sm" variant="outline" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      </Load>
    </div>
  );
};

const KIND: Record<string, string> = { win: 'Won', loss: 'Lost', draw: 'Draw', done: 'Finished' };

const Player: React.FC<{ name: string; onBack: () => void }> = ({ name, onBack }) => {
  const at = `/players/${encodeURIComponent(name)}`;
  const q = useAdmin<AdminPlayerDetailDto>(at);
  const patch = useChange((key, body: { showOnRanks?: boolean; displayName?: string }) => apiClient.admin(key, at, { method: 'PATCH', body }), 'Saved.');
  const signOut = useChange((key, _: void) => apiClient.admin(key, `${at}/sign-out`, { method: 'POST' }), 'Signed out everywhere.');
  const remove = useChange((key, confirm: string) => apiClient.admin(key, `${at}/delete`, { method: 'POST', body: { confirm } }), 'The account is deleted.');
  const [rename, setRename] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);
  const d = q.data;
  const daily = d && dailyOf(d.stats);
  const facts: Array<[string, string]> = d && daily ? [
    ['Joined', when(d.player.joinedAt)], ['Last played', when(d.player.lastPlayedAt)], ['Level', `${levelInfo(d.stats.xp).level}, ${n(d.stats.xp)} XP`],
    ['Games', `${n(d.stats.plays)} (${n(d.stats.wins)} won, ${n(d.stats.losses)} lost)`], ['Online', `${n(d.stats.onlinePlays)}, ${n(d.stats.onlineWins)} won`], ['Time played', formatPlayTime(d.stats.timeMs)],
    ['Days in a row', `${d.stats.days.current}, best ${d.stats.days.best}`], ['Puzzles of the day', `${n(daily.solved)} solved, ${n(daily.clean)} without a hint`], ['Puzzle rank', `${puzzleRank(daily.rating).name}, ${n(daily.rating)} points`],
    ['Puzzle streak', `${d.player.dailyStreak}, best ${daily.best}`], ['Badges', n(Object.keys(d.stats.achievements).length)], ['Signed in on', `${d.sessions.length} ${d.sessions.length === 1 ? 'device' : 'devices'}`],
    ['Clock', `UTC${d.tzOffset <= 0 ? '+' : '-'}${Math.floor(Math.abs(d.tzOffset) / 60)}:${String(Math.abs(d.tzOffset) % 60).padStart(2, '0')}`], ['Favourites', d.favoriteGames.map(gameName).join(', ') || 'None'],
  ] : [];
  return (
    <div className="space-y-5">
      <Button size="sm" variant="ghost" onClick={onBack}><ArrowLeft className="h-4 w-4" /> All players</Button>
      <Load q={q}>
        {d && daily && (
          <>
            <Card className="space-y-5 p-5">
              <div className="flex flex-wrap items-center gap-4">
                <Avatar avatarId={d.player.avatarId} size="lg" />
                <div className="min-w-0 flex-1">
                  <h2 className="vt-heading text-3xl font-extrabold leading-tight">{d.player.displayName}</h2>
                  <p className="flex flex-wrap items-center gap-2 font-semibold">@{d.player.username} {d.player.isAdmin && <Tag tone="good">Admin</Tag>}{!d.player.showOnRanks && <Tag>Hidden from ranks</Tag>}</p>
                </div>
                {d.player.showOnRanks && <Link to={`/players/${d.player.username}`}><Button size="sm" variant="outline">Public page</Button></Link>}
              </div>
              <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
                {facts.map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-[var(--vt-border)] pb-1.5"><dt className="font-semibold text-[var(--vt-fg-muted)]">{k}</dt><dd className="text-right font-extrabold">{v}</dd></div>)}
              </dl>
              <div className="space-y-3 border-t border-[var(--vt-border)] pt-4">
                <Switch label="Shown in the ranks" description="Switch this off for made-up results. Their games stay." checked={d.player.showOnRanks} onChange={(showOnRanks) => patch.mutate({ showOnRanks })} />
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => setRename(d.player.displayName)}>Change the name</Button>
                  <Button size="sm" variant="outline" loading={signOut.isPending} onClick={() => signOut.mutate()}><LogOut className="h-4 w-4" /> Sign out everywhere</Button>
                  {!d.player.isAdmin && <Button size="sm" variant="danger" onClick={() => setConfirm('')}><Trash2 className="h-4 w-4" /> Delete account</Button>}
                </div>
              </div>
            </Card>
            {Object.keys(daily.today.times).length > 0 && (
              <section><SectionTitle>Puzzles on {dayName(daily.today.day)}</SectionTitle>
                <Card className="flex flex-wrap gap-x-6 gap-y-2 p-4 text-sm font-bold">{MIND_GAMES.flatMap((id) => { const t = daily.today.times[id]; return t === undefined ? [] : [<span key={id}>{gameName(id)} <span className="tabular-nums text-[var(--vt-fg-muted)]">{t ? formatTenths(t) : 'no time'}</span></span>]; })}</Card>
              </section>
            )}
            <div className="grid gap-6 lg:grid-cols-2">
              <section><SectionTitle>Latest games</SectionTitle>
                <Table head={['Game', 'Result', 'Took', 'When']}>
                  {d.plays.map((p) => <tr key={p.id}><td><span className="font-extrabold">{gameName(p.gameId)}</span><span className="block text-xs font-semibold text-[var(--vt-fg-muted)]">{p.variant}, {MODE[p.mode]?.toLowerCase()}</span></td><td>{KIND[p.kind]}{p.score && <span className="block text-xs font-semibold">{p.score.label}</span>}</td><td className="whitespace-nowrap tabular-nums">{formatTenths(p.durationMs).slice(0, -2)}</td><td className="whitespace-nowrap">{ago(p.playedAt)}</td></tr>)}
                </Table>
              </section>
              {d.stats.plays > 0 && <section><SectionTitle>By game</SectionTitle><GameTable stats={d.stats} limit={40} /></section>}
            </div>
            <Dialog open={rename !== null} onClose={() => setRename(null)} title="Change the name">
              <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); patch.mutate({ displayName: rename! }, { onSuccess: () => setRename(null) }); }}>
                <Input label="Name others see" value={rename ?? ''} onChange={(e) => setRename(e.target.value)} maxLength={24} required />
                <Button type="submit" loading={patch.isPending} className="w-full">Save</Button>
              </form>
            </Dialog>
            <Dialog open={confirm !== null} onClose={() => setConfirm(null)} title="Delete this account?">
              <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); remove.mutate(confirm!, { onSuccess: onBack }); }}>
                <p className="font-semibold">{d.player.displayName}&apos;s account and all {n(d.stats.plays)} games are removed for good. Type <b>{d.player.username}</b> to go ahead.</p>
                <Input label="Username" value={confirm ?? ''} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" />
                <Button type="submit" variant="danger" loading={remove.isPending} disabled={confirm?.trim().toLowerCase() !== d.player.username} className="w-full">Delete for good</Button>
              </form>
            </Dialog>
          </>
        )}
      </Load>
    </div>
  );
};

/* Rooms */

const STATUS: Record<string, string> = { LOBBY: 'In the lobby', CREATED: 'In the lobby', CONFIGURING: 'Setting up', READY: 'Ready', IN_PROGRESS: 'Playing', PAUSED: 'Paused', COMPLETED: 'Finished', CANCELLED: 'Called off' };

const Rooms: React.FC = () => {
  const q = useAdmin<{ rooms: AdminRoomDto[]; matches: AdminMatchDto[] }>('/rooms', 15_000);
  const [closing, setClosing] = useState<AdminRoomDto | null>(null);
  const close = useChange((key, code: string) => apiClient.admin(key, `/rooms/${code}/close`, { method: 'POST' }), 'The room is closed.');
  return (
    <Load q={q}>
      <div className="space-y-8">
        <section>
          <SectionTitle>Open rooms</SectionTitle>
          <Table head={['Room', 'Game', 'Now', 'People', 'Opened', '']} empty="No rooms are open.">
            {q.data?.rooms.map((r) => (
              <tr key={r.roomCode}>
                <td><span className="font-extrabold">{r.name}</span><span className="block text-xs font-semibold text-[var(--vt-fg-muted)]">{r.roomCode}{r.locked && ', locked'}</span></td>
                <td className="whitespace-nowrap">{gameName(r.gameId)}</td>
                <td><Tag tone={r.status === 'IN_PROGRESS' ? 'good' : 'plain'}>{STATUS[r.status] ?? r.status}</Tag></td>
                <td>{r.players.length ? r.players.map((p, i) => <span key={i} className={cn(!p.isConnected && 'opacity-55')}>{i > 0 && ', '}{p.nickname}{p.isHost && ' (host)'}{!p.isConnected && ' (away)'}</span>) : 'Nobody'}</td>
                <td className="whitespace-nowrap">{ago(r.createdAt)}</td>
                <td className="text-right"><Button size="sm" variant="outline" onClick={() => setClosing(r)}>Close</Button></td>
              </tr>
            ))}
          </Table>
        </section>
        <section>
          <SectionTitle>Latest online games</SectionTitle>
          <Table head={['Game', 'Now', 'Players', 'Won by', 'Started', 'Took']}>
            {q.data?.matches.map((m) => (
              <tr key={m.gameId}>
                <td><span className="font-extrabold">{gameName(m.gameType)}</span><span className="block text-xs font-semibold text-[var(--vt-fg-muted)]">{m.roomCode}</span></td>
                <td>{STATUS[m.status] ?? m.status}</td>
                <td>{m.players.join(', ') || '–'}</td>
                <td>{m.winners.join(', ') || '–'}</td>
                <td className="whitespace-nowrap">{ago(m.startedAt)}</td>
                <td className="whitespace-nowrap">{m.completedAt ? formatPlayTime(Date.parse(m.completedAt) - Date.parse(m.startedAt)) : '–'}</td>
              </tr>
            ))}
          </Table>
        </section>
        <Dialog open={closing !== null} onClose={() => setClosing(null)} title="Close this room?">
          <p className="mb-4 font-semibold">Everybody in {closing?.name} is sent out, and a game that is running ends without a result.</p>
          <Button variant="danger" className="w-full" loading={close.isPending} onClick={() => close.mutate(closing!.roomCode, { onSuccess: () => setClosing(null) })}>Close the room</Button>
        </Dialog>
      </div>
    </Load>
  );
};

/* Games, messages, log */

const Games: React.FC = () => {
  const q = useAdmin<AdminGameDto[]>('/games');
  const set = useChange((key, g: { gameId: string; enabled: boolean }) => apiClient.admin(key, `/games/${g.gameId}`, { method: 'PATCH', body: { enabled: g.enabled } }), 'Saved.');
  const rows = [...(q.data ?? [])].sort((a, b) => b.started - a.started);
  return (
    <Load q={q}>
      <Table head={['Game', 'Started', 'Finished by players', 'Time', 'In online rooms']} right={[1, 2, 3]}>
        {rows.map((g) => (
          <tr key={g.gameId}>
            <td><Link to={`/games/${g.gameId}`} className="flex items-center gap-2.5 font-extrabold hover:underline"><GameChip gameId={g.gameId} className="h-8 w-12" /> {gameName(g.gameId)}</Link></td>
            <td className="text-right">{n(g.started)}</td><td className="text-right">{n(g.finished)}</td><td className="whitespace-nowrap text-right">{formatPlayTime(g.timeMs)}</td>
            <td>{g.online ? <Switch label={g.enabled ? 'Open' : 'Closed'} checked={g.enabled} onChange={(enabled) => set.mutate({ gameId: g.gameId, enabled })} /> : <span className="text-[var(--vt-fg-muted)]">Not an online game</span>}</td>
          </tr>
        ))}
      </Table>
      <p className="mt-3 text-sm font-semibold">Closing a game stops new rooms from picking it. Rooms that are playing it finish as usual, and it can still be played alone.</p>
    </Load>
  );
};

const TOPIC: Record<string, string> = { bug: 'Something is broken', suggestion: 'An idea', fairness: 'Fair play', accessibility: 'Accessibility', other: 'Something else' };
const MARKS = [{ id: 'new', label: 'New' }, { id: 'reviewed', label: 'Read' }, { id: 'resolved', label: 'Done' }, { id: 'dismissed', label: 'Set aside' }] as const;

const Messages: React.FC = () => {
  const q = useAdmin<AdminMessageDto[]>('/messages', 60_000);
  const mark = useChange((key, m: { id: string; status: string }) => apiClient.admin(key, `/messages/${m.id}`, { method: 'PATCH', body: { status: m.status } }), 'Saved.');
  return (
    <Load q={q}>
      {q.data?.length === 0 && <Card className="p-8 text-center font-semibold">Nobody has written yet. Messages from the contact page arrive here.</Card>}
      <ul className="space-y-3">
        {q.data?.map((m) => (
          <li key={m.reportId}>
            <Card className="space-y-3 p-4 sm:p-5">
              <p className="flex flex-wrap items-center gap-2 text-sm font-bold"><Tag tone={m.status === 'new' ? 'good' : 'plain'}>{TOPIC[m.category] ?? m.category}</Tag><span className="text-[var(--vt-fg-muted)]">{when(m.createdAt)}</span>{m.contactEmail && <a href={`mailto:${encodeURIComponent(m.contactEmail)}`} className="underline underline-offset-4">{m.contactEmail}</a>}</p>
              <p className="whitespace-pre-wrap font-semibold [overflow-wrap:anywhere]">{m.message}</p>
              <div role="group" aria-label="Mark as" className="flex flex-wrap gap-2">{MARKS.map((s) => <FilterChip key={s.id} on={m.status === s.id} onClick={() => mark.mutate({ id: m.reportId, status: s.id })}>{s.label}</FilterChip>)}</div>
            </Card>
          </li>
        ))}
      </ul>
    </Load>
  );
};

const DID: Record<string, string> = { ENTER: 'opened the admin page', CHANGE_PLAYER: 'changed', SIGN_OUT_PLAYER: 'signed out', DELETE_PLAYER: 'deleted', CLOSE_ROOM: 'closed room', ENABLE_GAME: 'opened for rooms', DISABLE_GAME: 'closed for rooms', MARK_MESSAGE: 'marked a message' };
const Log: React.FC = () => {
  const q = useAdmin<AdminLogDto[]>('/log');
  return (
    <Load q={q}>
      <Table head={['When', 'Who', 'What']} empty="Nothing has been done here yet.">
        {q.data?.map((l) => (
          <tr key={l.logId}><td className="whitespace-nowrap">{when(l.createdAt)}</td><td className="font-extrabold">{l.adminId}</td>
            <td>{DID[l.action] ?? l.action} {l.targetType === 'game' ? gameName(l.targetId as AdminGameDto['gameId']) : ['player', 'room'].includes(l.targetType) ? l.targetId : ''}
              {l.action === 'CHANGE_PLAYER' && <span className="block text-xs font-semibold text-[var(--vt-fg-muted)]">{'displayName' in l.details && `New name: ${String(l.details.displayName)}. `}{'showOnRanks' in l.details && (l.details.showOnRanks ? 'Shown in the ranks.' : 'Hidden from the ranks.')}</span>}
              {l.action === 'MARK_MESSAGE' && ` as ${MARKS.find((m) => m.id === l.details.status)?.label.toLowerCase() ?? ''}`}</td></tr>
        ))}
      </Table>
    </Load>
  );
};

/* The page */

const TABS = [
  { id: 'dashboard', label: 'Dashboard' }, { id: 'analytics', label: 'Analytics' }, { id: 'players', label: 'Players' }, { id: 'rooms', label: 'Rooms' }, { id: 'games', label: 'Games' }, { id: 'messages', label: 'Messages' }, { id: 'log', label: 'Log' },
] as const;

const Inside: React.FC = () => {
  const { lock } = useContext(Access);
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const tab = TABS.find((t) => t.id === params.get('tab'))?.id ?? 'dashboard';
  const player = tab === 'players' ? params.get('player') : null;
  const [busy, setBusy] = useState(false);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="vt-heading text-4xl font-extrabold leading-tight sm:text-5xl">Admin</h1>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" loading={busy} onClick={() => { setBusy(true); void client.invalidateQueries({ queryKey: ['admin'] }).finally(() => setBusy(false)); }}><RefreshCw className="h-4 w-4" /> Refresh</Button>
          <Button size="sm" variant="outline" onClick={lock}><Lock className="h-4 w-4" /> Lock</Button>
        </div>
      </div>
      <nav aria-label="Admin" className="vt-chiprow">{TABS.map((t) => <FilterChip key={t.id} on={t.id === tab} onClick={() => setParams(t.id === 'dashboard' ? {} : { tab: t.id })}>{t.label}</FilterChip>)}</nav>
      {tab === 'dashboard' && <Dashboard />}
      {tab === 'analytics' && <Analytics />}
      {tab === 'players' && (player ? <Player key={player} name={player} onBack={() => setParams({ tab: 'players' })} /> : <Players onOpen={(name) => setParams({ tab: 'players', player: name })} />)}
      {tab === 'rooms' && <Rooms />}
      {tab === 'games' && <Games />}
      {tab === 'messages' && <Messages />}
      {tab === 'log' && <Log />}
    </>
  );
};

const AdminPage: React.FC = () => {
  const isAdmin = useProgress((s) => Boolean(s.profile?.isAdmin));
  const client = useQueryClient();
  const [key, setKey] = useState<string | null>(() => { try { return sessionStorage.getItem(KEY); } catch { return null; } });
  const access = React.useMemo(() => ({
    key: key ?? '',
    lock: () => {
      try { sessionStorage.removeItem(KEY); } catch { /* nothing was kept */ }
      setKey(null);
      client.removeQueries({ queryKey: ['admin'] });
    },
  }), [key, client]);
  useEffect(() => {
    // Search engines have no business here
    const tag = Object.assign(document.createElement('meta'), { name: 'robots', content: 'noindex' });
    document.head.append(tag);
    return () => tag.remove();
  }, []);
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:py-8">
      {key && isAdmin ? <Access.Provider value={access}><Inside /></Access.Provider>
        : <Door onOpen={(k) => { try { sessionStorage.setItem(KEY, k); } catch { /* the tab still remembers */ } setKey(k); }} />}
    </div>
  );
};
export default AdminPage;
