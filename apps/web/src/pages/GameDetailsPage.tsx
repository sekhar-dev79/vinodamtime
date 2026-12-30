import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Play, Trophy, Users, WifiOff } from 'lucide-react';
import { GAME_CATALOG } from '@vinodam/config';
import { Button, Card } from '@vinodam/ui';
import { GameArtwork } from '../components/GameArtwork';
import { HeartButton } from '../components/HeartButton';
import { SectionTitle } from '../components/PlayerBits';
import { formatPlayTime, formatWinRate } from '../components/progress';
import { HOW_TO_PLAY } from '../lib/howToPlay';
import { moodCssVars, GAME_MOODS } from '../stage/moods';
import { useStats } from '../state/useProgress';

export const GameDetailsPage: React.FC = () => {
  const { gameId } = useParams();
  const game = GAME_CATALOG.find((g) => g.id === gameId);
  const tally = useStats().games[game?.id ?? 'ludo'];

  if (!game) {
    return (
      <div className="mx-auto max-w-lg px-4 py-12">
        <Card className="space-y-4 p-8 text-center">
          <h1 className="vt-heading text-3xl font-extrabold">No such game</h1>
          <Link to="/games" className="inline-block"><Button>See all games</Button></Link>
        </Card>
      </div>
    );
  }
  const rules = HOW_TO_PLAY[game.id];
  const online = game.supportedModes.includes('online_private');

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-6 sm:py-8">
      <Link to="/games" className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold underline-offset-4 hover:underline">
        <ArrowLeft className="h-4 w-4" /> All games
      </Link>

      <section className="grid items-center gap-6 md:grid-cols-5">
        <div className="vt-poster p-6 md:col-span-2" style={moodCssVars(GAME_MOODS[game.id])}>
          <GameArtwork gameId={game.id} className="vt-poster-art h-40 w-full sm:h-48" />
          <HeartButton gameId={game.id} className="absolute right-2 top-2 z-10" />
        </div>
        <div className="md:col-span-3">
          <h1 className="vt-heading text-5xl font-extrabold leading-none sm:text-6xl">{game.name}</h1>
          <p className="mt-3 max-w-prose text-lg font-semibold leading-snug">{game.shortDescription}</p>
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm font-bold">
            <span className="inline-flex items-center gap-1.5"><Users className="h-4 w-4" /> {game.maxPlayers === 1 ? '1 player' : `${game.minPlayers} to ${game.maxPlayers} players`}</span>
            <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" /> {game.approxDurationMinutes.replace('–', ' to ')}</span>
            {game.offlineCapable && <span className="inline-flex items-center gap-1.5"><WifiOff className="h-4 w-4" /> Works without internet</span>}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {game.supportedModes.includes('solo') && (
              <Link to={`/solo/${game.id}`}><Button size="lg"><Play className="h-5 w-5" /> Play now</Button></Link>
            )}
            {online && (
              <Link to={`/rooms/create?game=${game.id}`}><Button size="lg" variant="paper"><Users className="h-5 w-5" /> Play with friends</Button></Link>
            )}
          </div>
        </div>
      </section>

      <section>
        <SectionTitle>How to play</SectionTitle>
        <Card className="p-5 sm:p-6">
          <p className="text-lg font-extrabold leading-snug">{rules.goal}</p>
          <ul className="mt-4 space-y-2.5">
            {rules.steps.map((step) => (
              <li key={step} className="flex gap-3 font-semibold leading-snug">
                <span className="mt-[0.4em] h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--vt-primary)]" aria-hidden="true" />
                <span className="max-w-prose">{step}</span>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <section>
        <SectionTitle more={{ to: `/ranks?by=wins&game=${game.id}`, label: 'Who is best' }}>You and {game.name}</SectionTitle>
        <Card className="p-5 font-semibold sm:p-6">
          {tally?.plays ? (
            <p>
              {tally.plays.toLocaleString()} {tally.plays === 1 ? 'game' : 'games'} finished in {formatPlayTime(tally.timeMs)}, {tally.wins.toLocaleString()} won ({formatWinRate(tally)}).
              {Object.entries(tally.best).map(([variant, best]) => (
                <span key={variant} className="mt-2 flex items-center gap-1.5 font-extrabold">
                  <Trophy className="h-4 w-4 shrink-0 text-[var(--vt-accent)]" /> Best{variant && `, ${variant}`}: {best.label}
                </span>
              ))}
            </p>
          ) : (
            <p>You have not finished a game yet.</p>
          )}
        </Card>
      </section>
    </div>
  );
};
