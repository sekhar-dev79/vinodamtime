import type { ImpactKind, SfxType } from '@vinodam/audio';
import type { GameId } from '@vinodam/shared-types';

const ENDS: SfxType[] = ['fanfare', 'defeat', 'complete', 'whoosh', 'tick', 'error', 'tap', 'pick'];

/** The recordings each game needs, fetched while its title screen is up */
const OWN: Record<GameId, Array<SfxType | ImpactKind>> = {
  'jaldi-five': ['draw', 'daub', 'undaub'],
  'tic-tac-toe': ['chalk-x', 'chalk-o', 'chalk-line'],
  'connect-four': ['disc-drop', 'disc-pop'],
  'memory-match': ['card-flip', 'card-pair', 'card-deal'],
  'number-rush': ['bubble', 'winner'],
  'color-rush': [],
  'reaction-battle': ['stop-watch'],
  ludo: ['dice', 'ludo-hop', 'ludo-out', 'ludo-hit', 'ludo-six', 'ludo-home'],
  'snake-and-ladder': ['dice', 'counter-hop', 'ladder', 'snake', 'winner'],
  carrom: ['carrom-hit', 'carrom-wall', 'carrom-pocket'],
  'word-hunt': [],
  'quiz-battle': ['quiz-pick', 'quiz-right', 'quiz-wrong'],
  'draw-and-guess': ['card-pair', 'card-flip', 'winner'],
  'maze-race': ['footstep', 'bump'],
  'battle-2048': ['swipe', 'tile-slide', 'tile-merge', 'winner'],
  chess: ['chess-move', 'chess-take', 'chess-castle'],
  checkers: ['disc-move', 'disc-jump', 'crown'],
  sudoku: ['pencil', 'pen', 'rub', 'pen-wrong', 'winner'],
  brainvita: ['marble-lift', 'marble-jump', 'winner'],
  minesweeper: ['hold', 'dig', 'dig-wide', 'flag-in', 'flag-out', 'boom', 'winner'],
  'sliding-puzzle': ['block-slide', 'winner'],
  'nine-mens-morris': ['peg', 'peg-slide', 'peg-take', 'mill'],
  reversi: ['stone-place', 'stone-flip'],
  'ashta-chamma': ['shells', 'counter-hop', 'ludo-out', 'ludo-hit', 'ludo-six', 'ludo-home'],
  'vamana-guntalu': ['seed', 'seed-lift', 'seed-take'],
  'last-card': ['play-card', 'draw-card', 'shuffle', 'last-call'],
  '8-ball-pool': ['pool-hit', 'pool-rail', 'pool-pocket', 'pool-cue'],
  'one-path': ['path-step', 'path-number', 'winner'],
  'sun-and-moon': ['sun-set', 'moon-set', 'rub', 'winner'],
  crowns: ['pencil', 'crown-set', 'rub', 'winner'],
  'sum-up': ['sum-merge', 'winner'],
  'word-trails': ['card-pair', 'rub', 'winner'],
  quilt: ['cloth-lay', 'rub', 'winner'],
  'hidden-picture': ['ink-fill', 'pencil', 'rub', 'winner'],
  bridges: ['bridge-lay', 'rub', 'winner'],
  diyas: ['lamp-light', 'pencil', 'rub', 'winner'],
  'water-sort': ['tube-lift', 'tube-down', 'cork', 'water-pour', 'winner'],
  'magic-cube': ['cube-turn', 'winner'],
};

export const GAME_SOUNDS: Record<GameId, Array<SfxType | ImpactKind>> = Object.fromEntries(Object.entries(OWN).map(([id, own]) => [id, [...own, ...ENDS]])) as Record<GameId, Array<SfxType | ImpactKind>>;
