import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, WifiOff } from 'lucide-react';
import { GAME_CATALOG } from '@vinodam/config';
import { Badge, Button, Card } from '@vinodam/ui';
import { GameArtwork } from '../components/GameArtwork';

export const GamesPage: React.FC = () => {
  const [filter, setFilter] = useState<'all' | 'online' | 'offline' | 'traditional' | 'brain'>('all');

  const filtered = GAME_CATALOG.filter((g) => {
    if (g.status !== 'available') return false;
    if (filter === 'online') return g.supportedModes.includes('online_private');
    if (filter === 'offline') return g.offlineCapable;
    if (filter === 'traditional') return g.category === 'traditional';
    if (filter === 'brain') return g.category === 'brain' || g.category === 'party';
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <h1 className="font-display text-3xl font-extrabold">Explore Games</h1>
      <p className="mt-1 text-sm sm:text-base text-[var(--vt-fg-muted)]">
        All {GAME_CATALOG.length} family digital games are live and playable — online with friends, solo, or offline!
      </p>

      <div className="mt-5 flex flex-wrap gap-2" role="tablist" aria-label="Filter games">
        {[
          { id: 'all', label: `All (${GAME_CATALOG.length})` },
          { id: 'online', label: 'Online Rooms' },
          { id: 'offline', label: 'Offline Ready' },
          { id: 'traditional', label: 'Traditional' },
          { id: 'brain', label: 'Brain & Quiz' },
        ].map((tab) => (
          <Button
            key={tab.id}
            size="sm"
            variant={filter === tab.id ? 'primary' : 'outline'}
            onClick={() => setFilter(tab.id as typeof filter)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((game) => (
          <Card key={game.id} className="flex flex-col overflow-hidden">
            <div className="p-3 pb-0">
              <GameArtwork gameId={game.id} className="h-28" />
            </div>
            <div className="flex flex-1 flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold">{game.name}</h2>
                  {game.teluguName && <p className="text-xs text-[var(--vt-fg-muted)]">{game.teluguName}</p>}
                </div>
                {game.status === 'available' ? (
                  game.offlineCapable ? (
                    <Badge tone="success"><WifiOff className="h-3 w-3" /> Offline</Badge>
                  ) : (
                    <Badge tone="primary">Online</Badge>
                  )
                ) : (
                  <Badge tone="warning">Coming Soon</Badge>
                )}
              </div>
              <p className="mt-2 flex-1 text-sm text-[var(--vt-fg-muted)]">{game.shortDescription}</p>
              <div className="mt-3 flex flex-wrap gap-2 text-xs text-[var(--vt-fg-muted)]">
                <span className="inline-flex items-center gap-1 rounded bg-[var(--vt-surface-muted)] px-2 py-0.5">
                  <Users className="h-3 w-3" /> {game.recommendedPlayers}
                </span>
                <span className="rounded bg-[var(--vt-surface-muted)] px-2 py-0.5">{game.approxDurationMinutes}</span>
                <span className="rounded bg-[var(--vt-surface-muted)] px-2 py-0.5 capitalize">{game.category}</span>
              </div>
              <div className="mt-4 flex gap-2">
                {game.status === 'available' ? (
                  <>
                    {game.supportedModes.includes('online_private') && (
                      <Link to={`/rooms/create?game=${game.id}`} className="flex-1">
                        <Button size="sm" className="w-full">Host Room</Button>
                      </Link>
                    )}
                    {game.supportedModes.includes('solo') && (
                      <Link to={`/solo/${game.id}`} className="flex-1">
                        <Button size="sm" variant={game.supportedModes.includes('online_private') ? 'accent' : 'primary'} className="w-full">
                          Solo
                        </Button>
                      </Link>
                    )}
                  </>
                ) : (
                  <Button size="sm" variant="secondary" disabled className="flex-1">Coming Soon</Button>
                )}
                <Link to={`/games/${game.id}`}>
                  <Button size="sm" variant="outline">Details</Button>
                </Link>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};
