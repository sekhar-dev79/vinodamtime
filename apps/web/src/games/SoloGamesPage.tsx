import React, { Suspense } from 'react';
import { Link, useParams } from 'react-router-dom';
import { GAME_CATALOG } from '@vinodam/config';
import type { GameId } from '@vinodam/shared-types';
import { Button } from '@vinodam/ui';
import { GamesPage } from '../pages/GamesPage';
import { GameStage } from '../stage/GameStage';
import { SoloGame } from './lazyGames';

const isGameId = (id: string): id is GameId => GAME_CATALOG.some((g) => g.id === id && g.status === 'available' && g.offlineCapable);

export const SoloGamesPage: React.FC = () => {
  const { gameId } = useParams();
  if (!gameId) return <GamesPage />;
  if (!isGameId(gameId)) return <UnknownGame />;
  // Keyed so moving straight from one game to another starts on a fresh title screen
  return (
    <GameStage key={gameId} gameId={gameId}>
      <Suspense fallback={null}>
        <SoloGame gameId={gameId} />
      </Suspense>
    </GameStage>
  );
};

const UnknownGame: React.FC = () => (
  <div className="mx-auto flex min-h-[70vh] max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
    <h1 className="vt-heading text-3xl font-extrabold">That game isn&apos;t here</h1>
    <p className="text-[var(--vt-fg-muted)]">The link may be old or mistyped. Every game we have is on the games page.</p>
    <Link to="/solo">
      <Button size="lg">See all games</Button>
    </Link>
  </div>
);
