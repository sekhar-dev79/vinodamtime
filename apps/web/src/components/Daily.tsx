import React, { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Check, Flame, Lightbulb, Play, Trophy } from 'lucide-react';
import { dailyOf, FORM_SIZE, liveDailyStreak, MIND_GAMES, PUZZLE_RANKS, puzzleRank, readDayScore, speedPoints, speedWord } from '@vinodam/config';
import type { GameId, PlayerStatsDto } from '@vinodam/shared-types';
import { Button, Card, cn, Dialog } from '@vinodam/ui';
import { dailyLink, loadRun, nextOpen, today, useDaily, type DoneToday } from '../lib/daily';
import { apiClient } from '../lib/env';
import { formatTenths } from '../stage/StageTimer';
import { useProgress } from '../state/useProgress';
import { GameChip, gameName, SectionTitle } from './PlayerBits';

/** The puzzle rank as a cut gem. Every step up adds a facet, and the last one shines. */
export const RankGem: React.FC<{ rating: number; className?: string }> = ({ rating, className }) => {
  const r = puzzleRank(rating);
  const id = useId();
  const sides = Math.min(8, 4 + Math.floor(r.index / 2));
  const at = (radius: number, i: number) => { const a = -Math.PI / 2 + (i / sides) * Math.PI * 2; return [32 + radius * Math.cos(a), 32 + radius * Math.sin(a)] as const; };
  const ring = (radius: number) => Array.from({ length: sides }, (_, i) => at(radius, i).map((v) => v.toFixed(1)).join()).join(' ');
  const top = r.index === PUZZLE_RANKS.length - 1;
  return (
    <svg viewBox="0 0 64 64" className={cn('shrink-0', className ?? 'h-14 w-14')} role="img" aria-label={`Puzzle rank ${r.name}`}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="0.42" stopColor={r.face} /><stop offset="1" stopColor={r.rim} /></linearGradient></defs>
      {top && <g fill={r.rim}>{Array.from({ length: 12 }, (_, i) => <path key={i} d="M32 0 L34.6 8 H29.4z" transform={`rotate(${i * 30} 32 32)`} />)}</g>}
      <polygon points={ring(top ? 23.5 : 28)} fill={r.rim} stroke="#0B1030" strokeWidth="2.6" strokeLinejoin="round" />
      <polygon points={ring(top ? 19.5 : 23)} fill={`url(#${id})`} />
      <g stroke="#0B1030" strokeOpacity="0.28" strokeWidth="1.2">{Array.from({ length: sides }, (_, i) => { const [a, b] = at(top ? 10 : 12, i); const [x, y] = at(top ? 19.5 : 23, i); return <line key={i} x1={a} y1={b} x2={x} y2={y} />; })}</g>
      <polygon points={ring(top ? 10 : 12)} fill="#fff" fillOpacity="0.45" stroke="#0B1030" strokeOpacity="0.28" strokeWidth="1.2" />
      <text x="32" y="33" textAnchor="middle" dominantBaseline="central" fontSize="13" fontWeight="900" fill="#0B1030" className="vt-numeral">{r.index + 1}</text>
    </svg>
  );
};

/** The ten of today. Open ones start with one tap, done ones show their time. */
export const TodayGrid: React.FC<{ done: DoneToday; row?: boolean; replace?: boolean; hide?: GameId }> = ({ done, row = false, replace = false, hide }) => (
  <ul className={row ? 'vt-today' : 'vt-today-mini'}>
    {[...MIND_GAMES].sort((a, b) => Number(done[a] !== undefined) - Number(done[b] !== undefined)).filter((id) => id !== hide).map((id) => {
      const time = done[id];
      const begun = time === undefined ? loadRun(id) : undefined;
      return (
        <li key={id}>
          <Link to={time === undefined ? dailyLink(id) : `/solo/${id}`} replace={replace} className="vt-today-card" data-done={time !== undefined || undefined}>
            <GameChip gameId={id} className={row ? 'h-16 w-full' : 'h-10 w-full'} />
            <span className="block w-full truncate font-extrabold">{gameName(id)}</span>
            {time !== undefined && <span className="vt-today-tick">{time ? <Check className="h-4 w-4" aria-hidden="true" /> : <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />} {time || 'Done'}</span>}
            {begun && <span className="vt-today-tick" data-begun=""><Play className="h-3 w-3 fill-current" aria-hidden="true" /> {formatTenths(begun.ms).slice(0, -2)}</span>}
          </Link>
        </li>
      );
    })}
  </ul>
);

export const StreakFlame: React.FC<{ days: number; done: boolean; className?: string }> = ({ days, done, className }) => (
  <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap text-sm font-extrabold', className)}>
    <Flame className={cn('h-5 w-5', done ? 'fill-[#FF8A1F] text-[#D9480F]' : 'opacity-60')} aria-hidden="true" />
    {days === 0 ? 'No streak yet' : `${days}-day streak`}
  </span>
);

/** On the front page: where you stand today, and the way on */
export const TodaysPuzzles: React.FC = () => {
  const { done, left, streak, daily } = useDaily();
  const n = MIND_GAMES.length - left.length;
  const go = nextOpen(left);
  const rank = puzzleRank(daily.rating);
  return (
    <section aria-labelledby="today">
      <SectionTitle id="today" more={{ to: '/ranks?by=daily', label: 'Who is fastest?' }}>Today&apos;s puzzles</SectionTitle>
      <Card className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-3 p-3.5 sm:px-5">
        <div className="min-w-[13rem] flex-1">
          <p className="font-extrabold">{n === 0 ? 'Ten puzzles, the same for everybody' : left.length === 0 ? 'All ten done!' : `${n} of ${MIND_GAMES.length} done`}</p>
          <div className="vt-meter mt-1.5" role="progressbar" aria-label="Done today" aria-valuemin={0} aria-valuemax={MIND_GAMES.length} aria-valuenow={n}><span style={{ width: `${n * 10}%` }} /></div>
        </div>
        <span className="flex items-center gap-4">
          <StreakFlame days={streak} done={n > 0} />
          {daily.solved > 0 && <Link to="/profile" className="inline-flex items-center gap-1.5 text-sm font-extrabold"><RankGem rating={daily.rating} className="h-8 w-8" /> {rank.name}</Link>}
        </span>
        {go ? <Link to={dailyLink(go)} className="w-full sm:w-auto"><Button className="w-full">{n === 0 ? 'Start with' : 'Next:'} {gameName(go)} <ArrowRight className="h-4 w-4" /></Button></Link> : <p className="text-sm font-bold">New ones come at midnight.</p>}
      </Card>
      <TodayGrid done={done} row />
    </section>
  );
};

/** Your place today, once the server has counted the game that has just ended */
const MyPlace: React.FC<{ game?: GameId }> = ({ game }) => {
  const account = useProgress((s) => s.profile?.account);
  const waiting = useProgress((s) => s.waiting.length);
  const day = today();
  const { data } = useQuery({
    queryKey: ['ranks', 'daily', day, game ?? '', 'mine'],
    queryFn: () => apiClient.getLeaderboard({ metric: 'daily', period: 'all', game, day }),
    enabled: Boolean(account) && waiting === 0,
    staleTime: 0,
    gcTime: 0,
    retry: 1,
  });
  if (!account) return <p className="text-sm font-bold"><Link to="/signup" className="underline underline-offset-4">Create a player</Link> to get a place among today&apos;s fastest.</p>;
  if (!account.showOnRanks) return null;
  const me = data?.me;
  return (
    <Link to={`/ranks?by=daily${game ? `&game=${game}` : ''}`} className="inline-flex min-h-[2.75rem] items-center justify-center gap-2 text-sm font-extrabold underline-offset-4 hover:underline">
      <Trophy className="h-5 w-5 text-[var(--vt-primary)]" />
      {me ? <>You are {place(me.rank)} of {data!.total} today{game ? ` in ${gameName(game)}` : ''}</> : data ? 'See who is fastest today' : 'Finding your place...'}
    </Link>
  );
};
const place = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;

/** On the result card of a puzzle of the day: how fast it was, your place, and the ones still open */
export const DailyAfter: React.FC<{ game: GameId; ms: number; helped: boolean }> = ({ game, ms, helped }) => {
  const { done, left, streak, daily } = useDaily();
  const points = helped ? 0 : speedPoints(game, ms);
  const total = readDayScore(daily.today.score);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
        {!helped && <span className="rounded-full bg-[var(--vt-primary)] px-3 py-1 text-sm font-extrabold text-[var(--vt-primary-fg)]">{speedWord(points)} speed, +{points}</span>}
        <StreakFlame days={streak} done />
        <span className="inline-flex items-center gap-1.5 text-sm font-extrabold"><RankGem rating={daily.rating} className="h-7 w-7" /> {puzzleRank(daily.rating).name}</span>
      </div>
      <MyPlace game={helped ? undefined : game} />
      {left.length > 0 ? (
        <div className="space-y-2">
          <p className="text-sm font-extrabold">{left.length === 1 ? 'One puzzle left today' : `${left.length} puzzles left today`}</p>
          <TodayGrid done={done} replace />
        </div>
      ) : (
        <div className="rounded-2xl bg-[var(--vt-bg)] p-4">
          <p className="vt-heading text-xl font-extrabold">All ten done!</p>
          <p className="text-sm font-bold text-[var(--vt-fg-muted)]">{total.count === 10 ? `${formatTenths(total.ms)} for the whole set. ` : ''}New ones come at midnight.</p>
        </div>
      )}
    </div>
  );
};

/** How the rank is reached, for anybody who wonders */
const RankTable: React.FC<{ rating: number; onClose: () => void }> = ({ rating, onClose }) => {
  const now = puzzleRank(rating).index;
  return (
    <Dialog open onClose={onClose} title="Puzzle ranks">
      <p className="mb-3 text-sm font-semibold">Your last {FORM_SIZE} puzzles of the day count. Each gives 20 to 100 points: the faster you solve it, the more. One solved with a hint gives 10.</p>
      <ol className="space-y-1.5">
        {[...PUZZLE_RANKS].reverse().map((r) => {
          const mine = PUZZLE_RANKS.indexOf(r) === now;
          return (
            <li key={r.name} className={cn('flex items-center gap-3 rounded-2xl px-3 py-1.5', mine && 'bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]')}>
              <RankGem rating={r.from} className="h-9 w-9" />
              <span className="flex-1 font-extrabold">{r.name}{mine && ', you are here'}</span>
              <span className="text-sm font-bold tabular-nums">{r.from.toLocaleString()} points</span>
            </li>
          );
        })}
      </ol>
    </Dialog>
  );
};

/** Everything about the puzzles of the day on a player's page */
export const PuzzleCard: React.FC<{ stats: PlayerStatsDto; mine?: boolean }> = ({ stats, mine = false }) => {
  const [table, setTable] = useState(false);
  const d = dailyOf(stats);
  const r = puzzleRank(d.rating);
  const day = today();
  const streak = liveDailyStreak(d, day);
  const best = MIND_GAMES.flatMap((id) => { const b = stats.games[id]?.best.Daily; return b ? [{ id, ms: b.value, points: speedPoints(id, b.value) }] : []; });
  const now = d.today.day === day ? readDayScore(d.today.score) : { count: 0, ms: 0 };
  if (d.solved === 0) {
    return mine ? (
      <section>
        <SectionTitle>Puzzles of the day</SectionTitle>
        <Card className="flex flex-col items-center gap-3 p-6 text-center sm:flex-row sm:text-left">
          <RankGem rating={0} />
          <p className="flex-1 font-semibold">Solve one today to start a streak and get your puzzle rank, from Beginner up to Godlike.</p>
          <Link to={dailyLink(MIND_GAMES[0]!)}><Button>Start now</Button></Link>
        </Card>
      </section>
    ) : null;
  }
  return (
    <section>
      <SectionTitle more={{ to: '/ranks?by=rating', label: 'Puzzle ranks' }}>Puzzles of the day</SectionTitle>
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
          <RankGem rating={d.rating} className="h-20 w-20" />
          <div className="min-w-[12rem] flex-1">
            <p className="vt-heading text-3xl font-extrabold leading-none">{r.name}</p>
            <div className="vt-meter mt-2.5" role="progressbar" aria-label="Puzzle rank points" aria-valuemin={0} aria-valuemax={r.span} aria-valuenow={r.into}><span style={{ width: `${Math.max(3, Math.min(100, (r.into / r.span) * 100))}%` }} /></div>
            <p className="mt-1.5 text-sm font-bold tabular-nums text-[var(--vt-fg-muted)]">
              {d.rating.toLocaleString()} points{r.next && `, ${(r.next.from - d.rating).toLocaleString()} to ${r.next.name}`}
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={() => setTable(true)}>How ranks work</Button>
        </div>
        <dl className="grid grid-cols-2 border-t border-[var(--vt-border)] sm:grid-cols-4">
          {([
            ['Streak now', `${streak} ${streak === 1 ? 'day' : 'days'}`], ['Best streak', `${d.best} ${d.best === 1 ? 'day' : 'days'}`],
            ['Puzzles solved', d.solved.toLocaleString()], ['Without a hint', d.clean.toLocaleString()],
          ] as const).map(([label, value], i) => (
            <div key={label} className={cn('flex flex-col-reverse justify-end px-3 py-3.5 text-center border-[var(--vt-border)]', i % 2 > 0 && 'border-l', i === 2 && 'sm:border-l', i > 1 && 'border-t sm:border-t-0')}>
              <dt className="text-xs font-semibold text-[var(--vt-fg-muted)]">{label}</dt>
              <dd className="vt-numeral text-2xl font-extrabold leading-tight">{value}</dd>
            </div>
          ))}
        </dl>
        {(now.count > 0 || d.fullDays > 0) && (
          <p className="flex flex-wrap justify-center gap-x-5 border-t border-[var(--vt-border)] px-4 py-3 text-center text-sm font-bold">
            {now.count > 0 && <span>Today: {now.count} of 10 in {formatTenths(now.ms)}</span>}
            {d.fullDays > 0 && <span>{d.fullDays === 1 ? 'All ten in one day, once' : `All ten in one day, ${d.fullDays} times`}</span>}
          </p>
        )}
        {best.length > 0 && (
          <ul className="grid border-t border-[var(--vt-border)] sm:grid-cols-2">
            {best.map(({ id, ms, points }) => (
              <li key={id} className="border-b border-[var(--vt-border)] last:border-b-0">
                <Link to={`/ranks?by=daily&game=${id}`} className="flex items-center gap-3 px-3 py-2 hover:bg-[var(--vt-surface-muted)] sm:px-4">
                  <GameChip gameId={id} className="h-9 w-12" />
                  <span className="min-w-0 flex-1 truncate font-bold">{gameName(id)}</span>
                  <span className="text-right"><span className="block font-extrabold tabular-nums leading-tight">{formatTenths(ms)}</span><span className="block text-xs font-bold text-[var(--vt-fg-muted)]">{speedWord(points)}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {table && <RankTable rating={d.rating} onClose={() => setTable(false)} />}
    </section>
  );
};

/** Counts down to the next set */
export const NextSet: React.FC = () => {
  const [left, setLeft] = useState('');
  useEffect(() => {
    const show = () => {
      const now = new Date();
      const min = Math.ceil((new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime()) / 60_000);
      setLeft(min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`);
    };
    show();
    const t = setInterval(show, 30_000);
    return () => clearInterval(t);
  }, []);
  return <>{left}</>;
};
