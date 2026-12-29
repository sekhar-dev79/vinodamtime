import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Users, WifiOff } from 'lucide-react';
import { GAME_CATALOG, GAME_CATEGORIES_META } from '@vinodam/config';
import type { GameCatalogItem } from '@vinodam/shared-types';
import { Badge, Button, Card } from '@vinodam/ui';
import { GameArtwork } from '../components/GameArtwork';

const GameCard: React.FC<{ game: GameCatalogItem }> = ({ game }) => (
  <Card className="flex flex-col overflow-hidden transition-transform hover:-translate-y-0.5 hover:shadow-md">
    <div className="p-2.5 pb-0">
      <GameArtwork gameId={game.id} className="h-24" />
    </div>
    <div className="flex flex-1 flex-col p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-base font-extrabold leading-tight truncate">{game.name}</h3>
          {game.teluguName && <p className="text-[11px] text-[var(--vt-fg-muted)] truncate">{game.teluguName}</p>}
        </div>
        {game.offlineCapable ? (
          <Badge tone="success" className="text-[10px] shrink-0"><WifiOff className="h-2.5 w-2.5" /> Offline</Badge>
        ) : (
          <Badge tone="primary" className="text-[10px] shrink-0">Online</Badge>
        )}
      </div>
      <p className="mt-1.5 flex-1 text-xs text-[var(--vt-fg-muted)] line-clamp-2">{game.shortDescription}</p>
      <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] text-[var(--vt-fg-muted)]">
        <span className="inline-flex items-center gap-1 rounded bg-[var(--vt-surface-muted)] px-1.5 py-0.5">
          <Users className="h-3 w-3" /> {game.recommendedPlayers}
        </span>
        <span className="rounded bg-[var(--vt-surface-muted)] px-1.5 py-0.5">{game.approxDurationMinutes}</span>
      </div>
      <div className="mt-3 flex gap-1.5">
        {game.supportedModes.includes('online_private') && (
          <Link to={`/rooms/create?game=${game.id}`} className="flex-1">
            <Button size="sm" className="w-full">Host</Button>
          </Link>
        )}
        {game.supportedModes.includes('solo') && (
          <Link to={`/solo/${game.id}`} className="flex-1">
            <Button size="sm" variant={game.supportedModes.includes('online_private') ? 'accent' : 'primary'} className="w-full">
              {game.supportedModes.includes('online_private') ? 'Solo' : 'Play'}
            </Button>
          </Link>
        )}
        <Link to={`/games/${game.id}`}>
          <Button size="sm" variant="outline">Rules</Button>
        </Link>
      </div>
    </div>
  </Card>
);

export const GamesPage: React.FC = () => {
  const [catFilter, setCatFilter] = useState<'all' | 'traditional' | 'strategy' | 'puzzle' | 'brain' | 'quick'>('all');
  const [modeFilter, setModeFilter] = useState<'all' | 'online' | 'solo'>('all');
  const [query, setQuery] = useState('');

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
            {GAME_CATALOG.length} organized games — Family Party, Mind &amp; Strategy, Logic Puzzles, Brain &amp; Quick Reflex.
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
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                {sec.items.map((g) => (
                  <GameCard key={g.id} game={g} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
