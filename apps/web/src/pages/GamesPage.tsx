import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Dices, Heart, Search } from 'lucide-react';
import { GAME_CATALOG, GAME_CATEGORIES_META } from '@vinodam/config';
import { Button, Card, cn } from '@vinodam/ui';
import { GamePoster, PosterGrid } from '../components/GamePoster';
import { SectionTitle } from '../components/PlayerBits';
import { browserRng } from '../games/solo/shared';
import { useFavorites } from '../state/useFavorites';
import { useGameRecords } from '../state/useProgress';

const PLAYABLE = GAME_CATALOG.filter((g) => g.status === 'available');

export const FilterChip: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { on: boolean }> = ({ on, className, ...props }) => (
  <button type="button" aria-pressed={on} className={cn('vt-chip', on && 'vt-chip-on', className)} {...props} />
);

export const GamesPage: React.FC = () => {
  const navigate = useNavigate();
  const [category, setCategory] = useState<(typeof GAME_CATEGORIES_META)[number]['id']>('all');
  const [params, setParams] = useSearchParams();
  const loved = useFavorites((s) => s.list);
  const onlyLoved = params.get('show') === 'favourites';
  const [withFriends, setWithFriends] = useState(false);
  const [query, setQuery] = useState('');
  const records = useGameRecords();

  const q = query.trim().toLowerCase();
  const visible = PLAYABLE.filter(
    (g) =>
      (!onlyLoved || loved.includes(g.id)) &&
      (!withFriends || g.supportedModes.includes('online_private')) &&
      (!q || [g.name, g.shortDescription, g.teluguName ?? ''].some((text) => text.toLowerCase().includes(q))),
  );
  const byKind = GAME_CATEGORIES_META.filter((c) => c.id !== 'all' && (category === 'all' || category === c.id))
    .map((cat) => ({
      ...cat,
      items: visible.filter((g) => (cat.id === 'traditional' ? g.category === 'traditional' || g.category === 'party' : g.category === cat.id)),
    }))
    .filter((s) => s.items.length > 0);
  // Favourites are one list, the latest heart first, until a kind is picked as well
  const sections = onlyLoved && category === 'all' && visible.length > 0
    ? [{ id: 'loved', label: 'Your favourites', items: loved.flatMap((id) => visible.filter((g) => g.id === id)) }]
    : byKind;

  return (
    <div className="mx-auto max-w-6xl space-y-7 px-4 py-6 sm:py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="vt-heading text-4xl font-extrabold leading-tight sm:text-5xl">Pick a game</h1>
          <p className="mt-1 max-w-prose font-semibold">All {PLAYABLE.length} are free. Play the bot, pass the phone, or invite friends online.</p>
        </div>
        <Button size="lg" onClick={() => navigate(`/solo/${PLAYABLE[browserRng.int(0, PLAYABLE.length)]!.id}`)} className="shrink-0">
          <Dices className="h-5 w-5" /> Surprise me
        </Button>
      </div>

      <div className="space-y-3">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[var(--vt-fg-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a game"
            aria-label="Find a game"
            className="h-12 w-full rounded-[var(--vt-radius-btn)] border-[length:var(--vt-border-w)] border-[var(--vt-border)] bg-[var(--vt-surface)] pl-11 pr-3 text-base font-semibold text-[var(--vt-fg)] placeholder:text-[var(--vt-fg-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vt-ring)]"
          />
        </div>
        <div role="group" aria-label="Filter games" className="flex flex-wrap gap-2">
          {GAME_CATEGORIES_META.map((cat) => (
            <FilterChip key={cat.id} on={category === cat.id && !(cat.id === 'all' && onlyLoved)} onClick={() => { setCategory(cat.id); if (cat.id === 'all' && onlyLoved) setParams({}, { replace: true }); }}>{cat.id === 'all' ? 'All games' : cat.label}</FilterChip>
          ))}
          <FilterChip on={onlyLoved} onClick={() => setParams(onlyLoved ? {} : { show: 'favourites' }, { replace: true })} className="inline-flex items-center gap-1.5"><Heart className={cn('h-4 w-4', onlyLoved && 'fill-current')} aria-hidden="true" /> Favourites{loved.length > 0 && ` (${loved.length})`}</FilterChip>
          <FilterChip on={withFriends} onClick={() => setWithFriends(!withFriends)}>Online with friends</FilterChip>
        </div>
      </div>

      {sections.length === 0 && <Card className="p-8 text-center font-semibold">{onlyLoved && loved.length === 0 ? 'No favourites yet. Tap the heart on any game and it will be here.' : 'No game matches that. Try a shorter word, or show all games.'}</Card>}
      {sections.map((sec) => (
        <section key={sec.id} aria-labelledby={`cat-${sec.id}`}>
          <SectionTitle id={`cat-${sec.id}`}>{sec.label}</SectionTitle>
          <PosterGrid>
            {sec.items.map((g) => <GamePoster key={g.id} game={g} record={records[g.id]} showActions />)}
          </PosterGrid>
        </section>
      ))}
    </div>
  );
};
