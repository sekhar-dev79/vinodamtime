import React from 'react';
import { Link } from 'react-router-dom';
import { ACHIEVEMENTS, GAME_CATALOG, levelInfo } from '@vinodam/config';
import type { GameId, PlayerStatsDto, PublicPlayerDto } from '@vinodam/shared-types';
import { Avatar, cn } from '@vinodam/ui';
import { GAME_MOODS, moodCssVars } from '../stage/moods';
import { GameArtwork } from './GameArtwork';
import { BadgeMedal, formatPlayTime, formatWinRate, LevelShield, XpBar } from './progress';

/** Paper colours for the strip behind a player's picture: ground, and the shape printed on it */
export const BANNER_INKS: Record<string, [string, string]> = {
  sky: ['#17CEF7', '#0A7CC9'],
  coral: ['#F47C60', '#B93A2C'],
  lemon: ['#FFDB3D', '#E79A0B'],
  pink: ['#F277AE', '#B72C74'],
  violet: ['#A999F2', '#5B46B8'],
  mint: ['#5FDDA9', '#13865A'],
  night: ['#28306B', '#0B1030'],
  sunset: ['#FFAF66', '#E0457B'],
};

export const Banner: React.FC<{ id: string; className?: string; children?: React.ReactNode }> = ({ id, className, children }) => {
  const [ground, print] = BANNER_INKS[id] ?? BANNER_INKS.sky!;
  return (
    <div
      className={cn('relative overflow-hidden', className)}
      style={{
        backgroundColor: ground,
        backgroundImage: `radial-gradient(circle at 88% 130%, ${print} 0 46%, transparent 46.4%), radial-gradient(circle, ${print}66 1.6px, transparent 2px)`,
        backgroundSize: '100% 100%, 11px 11px',
      }}
    >
      {children}
    </div>
  );
};

export const GameChip: React.FC<{ gameId: GameId; className?: string }> = ({ gameId, className }) => (
  <span className={cn('vt-game-chip', className)} style={moodCssVars(GAME_MOODS[gameId])} aria-hidden="true">
    <GameArtwork gameId={gameId} className="h-full w-full rounded-none" />
  </span>
);

export const gameName = (id: GameId): string => GAME_CATALOG.find((g) => g.id === id)?.name ?? id;

/** Banner, picture, name, level. The same card on your own page and on everyone else's. */
export const PlayerHeader: React.FC<{
  player: Pick<PublicPlayerDto, 'displayName' | 'avatarId' | 'banner' | 'title' | 'favoriteGameId'> & Partial<Pick<PublicPlayerDto, 'username' | 'joinedAt'>>;
  xp: number;
  actions?: React.ReactNode;
}> = ({ player, xp, actions }) => {
  const info = levelInfo(xp);
  return (
    <section className="vt-card overflow-hidden">
      <Banner id={player.banner} className="h-24 border-b-[length:var(--vt-border-w)] border-[var(--vt-border)] sm:h-32" />
      <div className="px-4 pb-5 sm:px-6">
        <div className="flex items-end justify-between gap-3">
          <Avatar avatarId={player.avatarId} className="relative -mt-12 h-24 w-24 text-4xl ring-4 ring-[var(--vt-surface)] sm:-mt-14 sm:h-28 sm:w-28" />
          <div className="flex flex-wrap justify-end gap-2 pt-3">{actions}</div>
        </div>
        <h1 className="vt-heading mt-3 break-words text-3xl font-extrabold leading-tight">{player.displayName}</h1>
        <p className="mt-0.5 text-sm font-semibold text-[var(--vt-fg-muted)]">
          {[
            player.username && `@${player.username}`,
            player.title ?? info.rank,
            player.joinedAt && `playing since ${new Date(player.joinedAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}`,
          ].filter(Boolean).join(', ')}
        </p>
        {player.favoriteGameId && (
          <Link to={`/solo/${player.favoriteGameId}`} className="mt-3 inline-flex items-center gap-2 text-sm font-bold hover:text-[var(--vt-primary)]">
            <GameChip gameId={player.favoriteGameId} className="h-8 w-12" /> Favourite: {gameName(player.favoriteGameId)}
          </Link>
        )}
        <div className="mt-4 flex items-center gap-3">
          <LevelShield level={info.level} />
          <div className="min-w-0 flex-1">
            <p className="flex justify-between gap-2 text-sm font-bold">
              <span>{info.rank}</span>
              <span className="tabular-nums text-[var(--vt-fg-muted)]">
                {info.into.toLocaleString()} of {info.span.toLocaleString()} XP to level {info.level + 1}
              </span>
            </p>
            <XpBar xp={xp} className="mt-1.5" />
          </div>
        </div>
      </div>
    </section>
  );
};

export const StatTiles: React.FC<{ stats: PlayerStatsDto; dayStreak?: number }> = ({ stats, dayStreak }) => (
  <dl className="vt-card grid grid-cols-3 overflow-hidden sm:grid-cols-6">
    {[
      ['Games', stats.plays.toLocaleString()],
      ['Wins', stats.wins.toLocaleString()],
      ['Win rate', formatWinRate(stats)],
      ['Time played', formatPlayTime(stats.timeMs)],
      ['Best run', `${stats.bestStreak} ${stats.bestStreak === 1 ? 'win' : 'wins'}`],
      dayStreak === undefined ? ['Best days in a row', stats.days.best] : ['Days in a row', dayStreak],
    ].map(([label, value], i) => (
      <div
        key={label}
        className={cn(
          'flex flex-col-reverse justify-end gap-0.5 border-[var(--vt-border)] px-3 py-3.5 text-center',
          i % 3 > 0 && 'border-l',
          i >= 3 && 'border-t sm:border-t-0',
          i === 3 && 'sm:border-l',
        )}
      >
        <dt className="text-xs font-semibold leading-tight text-[var(--vt-fg-muted)]">{label}</dt>
        <dd className="vt-numeral text-xl font-extrabold leading-tight sm:text-2xl">{value}</dd>
      </div>
    ))}
  </dl>
);

/** Every game played, the most played first */
export const GameTable: React.FC<{ stats: PlayerStatsDto; limit?: number }> = ({ stats, limit = 20 }) => {
  const rows = (Object.entries(stats.games) as Array<[GameId, NonNullable<PlayerStatsDto['games'][GameId]>]>)
    .sort((a, b) => b[1].plays - a[1].plays || b[1].timeMs - a[1].timeMs)
    .slice(0, limit);
  return (
    <ul className="vt-card divide-y divide-[var(--vt-border)] overflow-hidden">
      {rows.map(([id, g]) => {
        const best = Object.entries(g.best);
        return (
          <li key={id}>
            <Link to={`/solo/${id}`} className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-[var(--vt-surface-muted)] sm:px-4">
              <GameChip gameId={id} className="h-11 w-16" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{gameName(id)}</span>
                <span className="block truncate text-xs font-semibold text-[var(--vt-fg-muted)]">
                  {formatPlayTime(g.timeMs)}
                  {best.length > 0 && `, best ${best[0]![1].label}${best.length > 1 ? ` (${best[0]![0]})` : ''}`}
                </span>
              </span>
              <span className="shrink-0 text-right text-sm font-bold tabular-nums">
                {/* Puzzles and races on your own have no winner to count */}
                {g.wins + g.losses + g.draws === 0
                  ? <>{g.plays} <span className="font-semibold text-[var(--vt-fg-muted)]">finished</span></>
                  : <>{g.wins} <span className="font-semibold text-[var(--vt-fg-muted)]">{g.wins === 1 ? 'win' : 'wins'} in</span> {g.plays}</>}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
};

/** The latest badges in a row */
export const BadgeRow: React.FC<{ stats: PlayerStatsDto; limit?: number }> = ({ stats, limit = 6 }) => {
  const won = ACHIEVEMENTS.filter((a) => stats.achievements[a.id])
    .sort((a, b) => stats.achievements[b.id]!.localeCompare(stats.achievements[a.id]!))
    .slice(0, limit);
  return (
    <ul className="vt-card grid grid-cols-3 gap-x-2 gap-y-4 p-4 sm:grid-cols-6">
      {won.map((b) => (
        <li key={b.id} className="flex flex-col items-center gap-1.5 text-center">
          <BadgeMedal badge={b} />
          <span className="text-xs font-bold leading-tight">{b.name}</span>
        </li>
      ))}
    </ul>
  );
};

export const SectionTitle: React.FC<{ children: React.ReactNode; more?: { to: string; label: string }; id?: string }> = ({ children, more, id }) => (
  <div className="mb-3 flex items-end justify-between gap-3">
    <h2 id={id} className="vt-heading text-2xl font-extrabold leading-tight">{children}</h2>
    {more && (
      <Link to={more.to} className="shrink-0 pb-0.5 text-sm font-bold underline decoration-2 underline-offset-4 hover:decoration-4">
        {more.label}
      </Link>
    )}
  </div>
);
