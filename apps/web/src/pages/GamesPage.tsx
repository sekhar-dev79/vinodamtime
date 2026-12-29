import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { GAME_CATALOG, GAME_CATEGORIES_META } from '@vinodam/config';
import { Badge, Button, Card } from '@vinodam/ui';
import { GamePoster, PosterGrid } from '../components/GamePoster';
import { loadGameRecords } from '../stage/records';

export const GamesPage: React.FC = () => {
  const [catFilter, setCatFilter] = useState<'all' | 'traditional' | 'strategy' | 'puzzle' | 'brain' | 'quick'>('all');
  const [modeFilter, setModeFilter] = useState<'all' | 'online' | 'solo'>('all');
  const [query, setQuery] = useState('');
  const [records] = useState(loadGameRecords);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GAME_CATALOG.filter((g) => {
      if (g.status !== 'available') return false;
      if (modeFilter === 'online' && !g.supportedModes.includes('online_private')) return false;
      if (modeFilter === 'solo' && !g.supportedModes.includes('solo')) return false;
      if (q && !g.name.toLowerCase().includes(q) && !g.shortDescription.toLowerCase().includes(q) && !(g.teluguName ?? '').includes(q)) {
        return false;
      }
      return true;
    });
  }, [modeFilter, query]);

  const sections = useMemo(
    () =>
      GAME_CATEGORIES_META.filter((c) => c.id !== 'all' && (catFilter === 'all' || catFilter === c.id))
        .map((cat) => ({
          ...cat,
          items: visible.filter((g) =>
            cat.id === 'traditional' ? g.category === 'traditional' || g.category === 'party' : g.category === cat.id,
          ),
        }))
        .filter((s) => s.items.length > 0),
    [catFilter, visible],
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="vt-heading text-3xl font-extrabold">Explore Games</h1>
          <p className="mt-1 text-sm text-[var(--vt-fg-muted)]">
            {GAME_CATALOG.length} games. Tap one to play now, or open a private room for friends.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--vt-fg-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Chess, Sudoku, Ludo..."
            aria-label="Search games"
            className="h-10 w-full rounded-xl border border-[var(--vt-border-strong)] bg-[var(--vt-surface)] pl-9 pr-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vt-ring)]"
          />
        </div>
      </div>

      {/* Category & Mode Filters */}
      <div className="space-y-2">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Game categories">
          {GAME_CATEGORIES_META.map((cat) => (
            <Button
              key={cat.id}
              size="sm"
              variant={catFilter === cat.id ? 'primary' : 'outline'}
              onClick={() => setCatFilter(cat.id)}
            >
              {cat.id === 'all' ? `All (${GAME_CATALOG.length})` : cat.label}
            </Button>
          ))}
        </div>
        <div className="flex gap-1.5">
          {([
            ['all', 'All Modes'],
            ['online', 'Online Rooms'],
            ['solo', 'Solo & Offline'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setModeFilter(id)}
              className={`rounded-full border px-3 py-1 text-xs font-bold transition-colors ${
                modeFilter === id
                  ? 'border-[var(--vt-accent)] bg-[var(--vt-accent)]/15 text-[var(--vt-accent)]'
                  : 'border-[var(--vt-border)] bg-[var(--vt-surface)] text-[var(--vt-fg-muted)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {sections.length === 0 ? (
        <Card className="p-8 text-center text-sm text-[var(--vt-fg-muted)]">
          No games matched your filter. Try clearing the search or choosing <strong>All Games</strong>.
        </Card>
      ) : (
        <div className="space-y-8">
          {sections.map((sec) => (
            <section key={sec.id} className="space-y-3">
              <div className="flex items-end justify-between border-b border-[var(--vt-border)] pb-2">
                <div>
                  <h2 className="vt-heading text-xl font-extrabold">{sec.label}</h2>
                  <p className="text-xs text-[var(--vt-fg-muted)]">{sec.subtitle}</p>
                </div>
                <Badge tone="neutral">{sec.items.length}</Badge>
              </div>
              <PosterGrid>
                {sec.items.map((g) => (
                  <GamePoster key={g.id} game={g} record={records[g.id]} showActions />
                ))}
              </PosterGrid>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
