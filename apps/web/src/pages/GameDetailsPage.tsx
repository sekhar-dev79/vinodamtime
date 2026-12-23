import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Users, WifiOff } from 'lucide-react';
import { GAME_CATALOG } from '@vinodam/config';
import { Badge, Button, Card } from '@vinodam/ui';
import { GameArtwork } from '../components/GameArtwork';

export const GameDetailsPage: React.FC = () => {
  const { gameId } = useParams();
  const game = GAME_CATALOG.find((g) => g.id === gameId);

  if (!game) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center">
        <h1 className="font-display text-2xl font-bold">Game not found</h1>
        <Link to="/games" className="mt-4 inline-block"><Button>Back to Games</Button></Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:py-8 space-y-6">
      <Link to="/games" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--vt-fg-muted)] hover:text-[var(--vt-primary)]">
        <ArrowLeft className="h-4 w-4" /> Back to Games
      </Link>

      <Card className="p-6">
        <div className="grid gap-6 md:grid-cols-12 md:items-center">
          <div className="md:col-span-5">
            <GameArtwork gameId={game.id} className="h-44" />
          </div>
          <div className="md:col-span-7 space-y-3">
            <div className="flex flex-wrap gap-2">
              {game.status === 'available' ? <Badge tone="success">Playable Now</Badge> : <Badge tone="warning">Coming Soon</Badge>}
              {game.offlineCapable && <Badge tone="primary"><WifiOff className="h-3 w-3" /> Offline Capable</Badge>}
              <Badge tone="neutral">v{game.version}</Badge>
            </div>
            <h1 className="font-display text-3xl font-extrabold">{game.name}</h1>
            {game.teluguName && <p className="text-sm font-semibold text-[var(--vt-primary)]">{game.teluguName}</p>}
            <p className="text-sm sm:text-base text-[var(--vt-fg-muted)]">{game.shortDescription}</p>
            <div className="flex flex-wrap gap-3 text-sm">
              <span className="inline-flex items-center gap-1 font-medium"><Users className="h-4 w-4" /> {game.minPlayers}–{game.maxPlayers} players</span>
              <span>Duration: {game.approxDurationMinutes}</span>
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              {game.status === 'available' ? (
                <>
                  {game.supportedModes.includes('online_private') && (
                    <Link to={`/rooms/create?game=${game.id}`}><Button>Create Private Room</Button></Link>
                  )}
                  {game.supportedModes.includes('solo') && (
                    <Link to={`/solo/${game.id}`}><Button variant="accent">Play Solo / Offline</Button></Link>
                  )}
                </>
              ) : (
                <Button disabled>Coming Soon</Button>
              )}
            </div>
          </div>
        </div>
      </Card>

      <Card className="p-6 space-y-3">
        <h2 className="font-display text-xl font-bold">Supported Modes & Highlights</h2>
        <div className="flex flex-wrap gap-2">
          {game.supportedModes.map((m) => (
            <Badge key={m} tone="neutral">
              <CheckCircle2 className="h-3 w-3 text-emerald-600" /> {m.replace(/_/g, ' ')}
            </Badge>
          ))}
        </div>
        {game.id === 'jaldi-five' && (
          <div className="mt-4 space-y-2 text-sm text-[var(--vt-fg-muted)]">
            <p><strong>Ticket structure:</strong> Traditional 3×9 grid, 15 unique numbers, 5 per row, 1–3 per column, strictly ascending columns (1–9, 10–19, ..., 80–90).</p>
            <p><strong>Patterns:</strong> Early Five, Early Seven, Early Ten, Top/Middle/Bottom Lines, Four Corners, Top/Bottom Corners, Breakfast, Lunch, Dinner, Center Number, First/Last Column, Two-Line combos, Odd/Even, Full House (1st/2nd/3rd), and safe declarative custom builder.</p>
            <p><strong>Fairness:</strong> Independent CSPRNG domains for tickets and number permutation, SHA-256 commitment published before draw #1, full browser Web Crypto verification after settlement.</p>
          </div>
        )}
      </Card>
    </div>
  );
};
