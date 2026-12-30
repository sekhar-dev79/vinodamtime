import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, Skeleton } from '@vinodam/ui';
import { DayBars, dayName, n, Ranked, Tile } from '../components/Charts';
import { GameChip, gameName, SectionTitle } from '../components/PlayerBits';
import { apiClient } from '../lib/env';
import { PAGE_NAMES } from '../lib/visits';
import { FilterChip } from './GamesPage';

type Measure = 'views' | 'visitors' | 'plays';
const MEASURES: ReadonlyArray<{ id: Measure; label: string; one: string; many: string }> = [
  { id: 'views', label: 'Page views', one: 'view', many: 'views' },
  { id: 'visitors', label: 'Visitors', one: 'visitor', many: 'visitors' },
  { id: 'plays', label: 'Games started', one: 'game', many: 'games' },
];
const SPANS = [{ id: 7, label: '7 days' }, { id: 30, label: '30 days' }, { id: 90, label: '90 days' }] as const;
export const StatsPage: React.FC = () => {
  const [span, setSpan] = useState<7 | 30 | 90>(30);
  const [measure, setMeasure] = useState<Measure>('views');
  const { data, isPending, refetch } = useQuery({ queryKey: ['site', span], queryFn: () => apiClient.getSiteStats(span), refetchInterval: 60_000, placeholderData: (old) => old, retry: 1 });
  const shown = MEASURES.find((m) => m.id === measure)!;
  const today = data?.days[data.days.length - 1];
  const devices = data ? data.devices.phone + data.devices.tablet + data.devices.computer : 0;
  const share = (v: number) => (devices ? `${Math.round((v / devices) * 100)}%` : '–');
  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-6 sm:py-8">
      <div>
        <h1 className="vt-heading text-4xl font-extrabold leading-tight sm:text-5xl">Site numbers</h1>
        <p className="mt-1 max-w-prose font-semibold">How many people come by, and what they play. Open to everyone.</p>
      </div>
      {isPending ? (
        <div className="space-y-3" aria-label="Loading"><Skeleton className="h-24" /><Skeleton className="h-72" /></div>
      ) : !data || !today ? (
        <Card className="space-y-4 p-8 text-center">
          <p className="font-semibold">The numbers can&apos;t be reached right now. The server may still be waking up.</p>
          <Button onClick={() => void refetch()}>Try again</Button>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Tile label="Here right now" value={n(data.now)} note="in the last five minutes" />
            <Tile label="Visitors today" value={n(today.visitors)} note={`${n(today.views)} page views`} />
            <Tile label="Page views in all" value={n(data.total.views)} note={`since ${dayName(data.total.since)}`} />
            <Tile label="Games started in all" value={n(data.total.plays)} note={`${n(data.players)} ${data.players === 1 ? 'player has' : 'players have'} signed up`} />
          </div>

          <section>
            <SectionTitle>Day by day</SectionTitle>
            <div className="mb-3 flex flex-wrap gap-2">
              <div role="group" aria-label="Show" className="flex flex-wrap gap-2">{MEASURES.map((m) => <FilterChip key={m.id} on={m.id === measure} onClick={() => setMeasure(m.id)}>{m.label}</FilterChip>)}</div>
              <div role="group" aria-label="Time" className="flex flex-wrap gap-2 sm:ml-auto">{SPANS.map((s) => <FilterChip key={s.id} on={s.id === span} onClick={() => setSpan(s.id)}>{s.label}</FilterChip>)}</div>
            </div>
            <Card className="p-4 sm:p-6">
              <DayBars days={data.days.map((d) => ({ day: d.day, value: d[measure] }))} one={shown.one} many={shown.many} />
              <details className="mt-4 text-sm">
                <summary className="min-h-[36px] cursor-pointer font-bold">Show as a table</summary>
                <div className="max-h-80 overflow-auto">
                  <table className="w-full text-left tabular-nums">
                    <thead><tr className="border-b border-[var(--vt-border)]"><th className="py-1.5">Day</th>{MEASURES.map((m) => <th key={m.id} className="py-1.5 text-right">{m.label}</th>)}</tr></thead>
                    <tbody>{[...data.days].reverse().map((d) => <tr key={d.day} className="border-b border-[var(--vt-border)]"><td className="py-1.5">{dayName(d.day)}</td>{MEASURES.map((m) => <td key={m.id} className="py-1.5 text-right">{n(d[m.id])}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              </details>
            </Card>
          </section>

          <div className="grid gap-6 md:grid-cols-2">
            <section>
              <SectionTitle>Most played</SectionTitle>
              <Ranked rows={data.games.map((g) => ({ key: g.gameId, value: g.plays, label: <Link to={`/games/${g.gameId}`} className="flex min-w-0 items-center gap-2 hover:underline"><GameChip gameId={g.gameId} className="h-8 w-12" /><span className="truncate">{gameName(g.gameId)}</span></Link> }))} />
            </section>
            <section>
              <SectionTitle>Most opened</SectionTitle>
              <Ranked rows={data.pages.map((p) => ({ key: p.page, value: p.views, label: PAGE_NAMES[p.page] ?? 'Other pages' }))} />
              <p className="mt-4 text-sm font-semibold">Visitors came on a phone {share(data.devices.phone)}, a computer {share(data.devices.computer)}, a tablet {share(data.devices.tablet)}.</p>
            </section>
          </div>

          <p className="max-w-prose text-sm font-semibold">
            These are counts and nothing more. There are no cookies and no outside trackers, addresses are never stored, and browsers that ask not to be tracked are left out. <Link to="/privacy" className="font-bold underline underline-offset-4">How this works</Link>
          </p>
        </>
      )}
    </div>
  );
};
