import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Flame, Trophy, Users } from 'lucide-react';
import type { GameCatalogItem } from '@vinodam/shared-types';
import { cn } from '@vinodam/ui';
import { GAME_MOODS, moodCssVars } from '../stage/moods';
import type { GameRecord } from '../stage/records';
import { GameArtwork } from './GameArtwork';
import { HeartButton } from './HeartButton';

/** A 3×3 time next to a 5×5 time says nothing, so a best only shows while there is a single variant */
const bestLabel = (record: GameRecord | undefined): string | null => {
  const bests = Object.values(record?.best ?? {});
  return bests.length === 1 ? bests[0]!.label : null;
};

/**
 * One game as a poster lit in its own arena colours. The whole poster opens the game;
 * hosting a room and the rules stay one tap away in the footer.
 */
export const GamePoster: React.FC<{
  game: GameCatalogItem;
  record?: GameRecord;
  /** Adds the "Host a room" and rules links */
  showActions?: boolean;
  className?: string;
}> = ({ game, record, showActions = false, className }) => {
  const mood = GAME_MOODS[game.id];
  const best = bestLabel(record);
  const canHost = game.supportedModes.includes('online_private');
  const to = game.supportedModes.includes('solo') || game.offlineCapable ? `/solo/${game.id}` : `/rooms/create?game=${game.id}`;
  return (
    <article className={cn('vt-poster', className)} style={moodCssVars(mood)}>
      <div aria-hidden="true" className={cn('vt-arena-pattern', `vt-arena-${mood.pattern}`)} />
      <HeartButton gameId={game.id} className="absolute right-1.5 top-1.5 z-10" />
      <div className="px-5 pb-1 pt-5 sm:px-7">
        <div className="vt-poster-art aspect-[180/96]">
          <GameArtwork gameId={game.id} className="h-full w-full rounded-none" />
        </div>
      </div>
      <div className="flex flex-1 flex-col px-3.5 pb-3.5 pt-3">
        <h3 className="vt-poster-name text-base font-extrabold leading-tight sm:text-lg">
          <Link to={to} className="after:absolute after:inset-0 focus-visible:outline-none">
            {game.name}
          </Link>
        </h3>
        {game.teluguName && <p className="text-xs font-medium text-white/80">{game.teluguName}</p>}
        <p className="mt-0.5 text-xs font-semibold leading-snug text-white/80">
          {record && record.streak > 1 ? (
            <span className="inline-flex items-center gap-1 text-white">
              <Flame className="h-3.5 w-3.5" /> {record.streak} wins in a row
            </span>
          ) : best ? (
            <span className="inline-flex items-center gap-1 text-white">
              <Trophy className="h-3.5 w-3.5" /> Best {best}
            </span>
          ) : (
            `${game.recommendedPlayers} ${game.recommendedPlayers === '1' ? 'player' : 'players'}, ${game.approxDurationMinutes}`
          )}
        </p>
        {showActions && (
          <div className="relative z-10 mt-auto flex gap-1.5 pt-3">
            {canHost && (
              <Link
                to={`/rooms/create?game=${game.id}`}
                aria-label={`Play ${game.name} with friends in a private room`}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-black/40 px-2 text-xs font-bold transition-colors duration-150 hover:bg-black/60"
              >
                <Users className="h-3.5 w-3.5 shrink-0" /> Friends
              </Link>
            )}
            <Link
              to={`/games/${game.id}`}
              aria-label={`${game.name} rules`}
              className={cn(
                'inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-black/40 px-3 text-xs font-bold transition-colors duration-150 hover:bg-black/60',
                !canHost && 'flex-1',
              )}
            >
              <BookOpen className="h-3.5 w-3.5" /> {!canHost && 'Rules'}
            </Link>
          </div>
        )}
      </div>
    </article>
  );
};

export const PosterGrid: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">{children}</div>
);
