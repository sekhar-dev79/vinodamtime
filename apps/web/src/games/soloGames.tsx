import React, { lazy, Suspense } from 'react';
import type { GameId } from '@vinodam/shared-types';
import { SoloTambola } from './jaldi/SoloTambola';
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
import { SoloAshtaChamma } from './solo/SoloAshtaChamma';
import { SoloSnakeLadder } from './solo/SoloSnakeLadder';
import { SoloChess } from './solo/SoloChess';
import { SoloLastCard, SoloMorris, SoloPool, SoloReversi, SoloVamana } from './solo/SoloDuels';
import { SoloDrawGuess } from './solo/SoloDrawGuess';
import { SoloMagicCube } from './solo/SoloMagicCube';
import { browserRng } from './solo/shared';

/** The mind games share a file of their own, so the others open without waiting for it */
const loadMind = () => import('./mind');
const Mind = lazy(loadMind);
export const warmMind = loadMind;
const mind = (gameId: GameId): React.FC => () => <Suspense fallback={null}><Mind gameId={gameId} /></Suspense>;

/** Every solo game. Loaded on its own, so pages without a game stay light. */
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
  'draw-and-guess': SoloDrawGuess,
  'maze-race': SoloMazeRace,
  'battle-2048': SoloBattle2048,
  chess: SoloChess,
  checkers: SoloCheckers,
  sudoku: () => <SudokuGameView rng={browserRng} />,
  brainvita: BrainvitaGameView,
  minesweeper: () => <MinesweeperGameView rng={browserRng} />,
  'nine-mens-morris': SoloMorris,
  reversi: SoloReversi,
  'ashta-chamma': SoloAshtaChamma,
  'vamana-guntalu': SoloVamana,
  'last-card': SoloLastCard,
  '8-ball-pool': SoloPool,
  'magic-cube': SoloMagicCube,
  'one-path': mind('one-path'),
  'sun-and-moon': mind('sun-and-moon'),
  crowns: mind('crowns'),
  'sum-up': mind('sum-up'),
  'word-trails': mind('word-trails'),
  quilt: mind('quilt'),
  'hidden-picture': mind('hidden-picture'),
  bridges: mind('bridges'),
  diyas: mind('diyas'),
  'water-sort': mind('water-sort'),
  'sliding-puzzle': () => <SlidingPuzzleGameView rng={browserRng} />,
};

const SoloGame: React.FC<{ gameId: GameId }> = ({ gameId }) => {
  const Game = SOLO_GAMES[gameId];
  return <Game />;
};
export default SoloGame;
