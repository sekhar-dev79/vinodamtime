import React, { useState } from 'react';
import { SoloTambola } from './jaldi/SoloTambola';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Dices } from 'lucide-react';
import { GAME_CATALOG, GAME_CATEGORIES_META } from '@vinodam/config';
import type { GameId } from '@vinodam/shared-types';
import { Button, Card } from '@vinodam/ui';
import { GamePoster, PosterGrid } from '../components/GamePoster';
import { GameStage } from '../stage/GameStage';
import { loadGameRecords, recentGameIds } from '../stage/records';
import { BrainvitaGameView } from './BrainvitaGameView';
import { MinesweeperGameView } from './MinesweeperGameView';
import { SlidingPuzzleGameView } from './SlidingPuzzleGameView';
import { SudokuGameView } from './SudokuGameView';
import {
  SoloCarrom,
  SoloLudo,
} from './solo/BoardGames';
import { SoloBattle2048 } from './solo/SoloBattle2048';
import { SoloMazeRace } from './solo/SoloMazeRace';
import { SoloQuizBattle } from './solo/SoloQuizBattle';
import { SoloWordHunt } from './solo/SoloWordHunt';
import { SoloColorRush } from './solo/SoloColorRush';
import { SoloMemoryMatch } from './solo/SoloMemoryMatch';
import { SoloNumberRush } from './solo/SoloNumberRush';
import { SoloReactionBattle } from './solo/SoloReactionBattle';
import { SoloConnectFour, SoloTicTacToe } from './solo/SoloLineGames';
import { SoloCheckers } from './solo/SoloCheckers';
import { SoloSnakeLadder } from './solo/SoloSnakeLadder';
import { SoloChess } from './solo/SoloChess';
import { browserRng } from './solo/shared';

const SOLO_GAMES: Record<GameId, React.FC> = {
  'jaldi-five': SoloTambola,
  'tic-tac-toe': SoloTicTacToe,
  'connect-four': SoloConnectFour,
  'memory-match': SoloMemoryMatch,
  'number-rush': SoloNumberRush,
  'color-rush': SoloColorRush,
  'reaction-battle': SoloReactionBattle,
  ludo: SoloLudo,
  'snake-and-ladder': SoloSnakeLadder,
  carrom: SoloCarrom,
  'word-hunt': SoloWordHunt,
  'quiz-battle': SoloQuizBattle,
  'maze-race': SoloMazeRace,
  'battle-2048': SoloBattle2048,
  chess: SoloChess,
  checkers: SoloCheckers,
  sudoku: () => <SudokuGameView rng={browserRng} />,
  brainvita: BrainvitaGameView,
  minesweeper: () => <MinesweeperGameView rng={browserRng} />,
  'sliding-puzzle': () => <SlidingPuzzleGameView rng={browserRng} />,
};

const isGameId = (id: string): id is GameId => Object.prototype.hasOwnProperty.call(SOLO_GAMES, id);

export const SoloGamesPage: React.FC = () => {
  const { gameId } = useParams();
  if (!gameId) return <SoloHub />;
  if (!isGameId(gameId)) return <UnknownGame />;
  const Game = SOLO_GAMES[gameId];
  // Keyed so moving straight from one game to another starts on a fresh title screen
  return (
    <GameStage key={gameId} gameId={gameId}>
      <Game />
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

const SoloHub: React.FC = () => {
  const navigate = useNavigate();
  const [catFilter, setCatFilter] = useState<(typeof GAME_CATEGORIES_META)[number]['id']>('all');
  const [records] = useState(loadGameRecords);
  const playable = GAME_CATALOG.filter((g) => g.status === 'available' && g.offlineCapable);
  const recent = recentGameIds(records, 4).flatMap((id) => playable.filter((g) => g.id === id));

  const sections = GAME_CATEGORIES_META.filter((c) => c.id !== 'all' && (catFilter === 'all' || catFilter === c.id))
    .map((cat) => ({
      ...cat,
      items: playable.filter((g) =>
        cat.id === 'traditional' ? g.category === 'traditional' || g.category === 'party' : g.category === cat.id,
      ),
    }))
    .filter((s) => s.items.length > 0);

  const surpriseMe = () => {
    const pick = playable[browserRng.int(0, playable.length)]!;
    navigate(`/solo/${pick.id}`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="vt-heading text-3xl font-extrabold sm:text-4xl">Pick a game</h1>
          <p className="mt-1 max-w-prose text-[var(--vt-fg-muted)]">
            All {playable.length} run on your device, with or without internet. Play the bot, pass the phone, or take on a puzzle.
          </p>
        </div>
        <Button size="lg" variant="accent" onClick={surpriseMe} className="shrink-0">
          <Dices className="h-5 w-5" /> Surprise me
        </Button>
      </div>

      {recent.length > 0 && catFilter === 'all' && (
        <section aria-labelledby="recent-heading" className="space-y-3">
          <h2 id="recent-heading" className="vt-heading text-xl font-extrabold">Jump back in</h2>
          <PosterGrid>
            {recent.map((g) => (
              <GamePoster key={g.id} game={g} record={records[g.id]} />
            ))}
          </PosterGrid>
        </section>
      )}

      <div role="group" aria-label="Game categories" className="flex flex-wrap gap-1.5">
        {GAME_CATEGORIES_META.map((cat) => (
          <Button
            key={cat.id}
            size="sm"
            variant={catFilter === cat.id ? 'primary' : 'outline'}
            aria-pressed={catFilter === cat.id}
            onClick={() => setCatFilter(cat.id)}
          >
            {cat.label}
          </Button>
        ))}
      </div>

      {sections.map((sec) => (
        <section key={sec.id} aria-labelledby={`cat-${sec.id}`} className="space-y-3">
          <div>
            <h2 id={`cat-${sec.id}`} className="vt-heading text-xl font-extrabold">{sec.label}</h2>
            <p className="text-sm text-[var(--vt-fg-muted)]">{sec.subtitle}</p>
          </div>
          <PosterGrid>
            {sec.items.map((g) => (
              <GamePoster key={g.id} game={g} record={records[g.id]} />
            ))}
          </PosterGrid>
        </section>
      ))}

      {sections.length === 0 && <Card className="p-8 text-center text-[var(--vt-fg-muted)]">Nothing in this category yet.</Card>}
    </div>
  );
};
