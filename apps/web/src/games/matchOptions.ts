import { QUIZ_CATEGORIES, QUIZ_CATEGORY_NAMES } from '@vinodam/game-quiz-battle';
import type { GameId } from '@vinodam/shared-types';

export interface MatchOption {
  key: string;
  label: string;
  /** The first choice is what a room starts with */
  choices: ReadonlyArray<{ value: string | number | boolean; label: string }>;
}

const YES_NO = (yes: string, no: string) => [{ value: true, label: yes }, { value: false, label: no }] as const;

export const TURN_TIME: MatchOption = {
  key: 'turnSeconds',
  label: 'Time for each turn',
  choices: [{ value: 0, label: 'No limit' }, { value: 20, label: '20 seconds' }, { value: 45, label: '45 seconds' }, { value: 90, label: '90 seconds' }],
};

const ROUNDS: MatchOption = {
  key: 'rounds', label: 'Match', choices: [{ value: 3, label: 'Best of three' }, { value: 1, label: 'One round' }, { value: 5, label: 'Best of five' }],
};

/** What a host can change in the lobby, game by game */
export const MATCH_OPTIONS: Partial<Record<GameId, ReadonlyArray<MatchOption>>> = {
  ludo: [
    { key: 'mode', label: 'Rules', choices: [{ value: 'classic', label: 'Classic' }, { value: 'quick', label: 'Quick' }, { value: 'master', label: 'Master' }, { value: 'team', label: '2 against 2' }] },
    { key: 'exitOn', label: 'Leave the yard on', choices: [{ value: 'six', label: 'A six' }, { value: 'one-or-six', label: 'A one or a six' }] },
    { key: 'finish', label: 'Match ends', choices: [{ value: 'first', label: 'At the first winner' }, { value: 'places', label: 'When every place is settled' }] },
    TURN_TIME,
  ],
  carrom: [
    { key: 'gameStyle', label: 'Rules', choices: [{ value: 'classic', label: 'Classic' }, { value: 'freestyle', label: 'Free style' }, { value: 'disc-pool', label: 'Disc pool' }] },
    { key: 'boardSpeed', label: 'Board speed', choices: [{ value: 'normal', label: 'Normal' }, { value: 'slow', label: 'Slow' }, { value: 'fast', label: 'Fast' }] },
    TURN_TIME,
  ],
  'snake-and-ladder': [
    { key: 'board', label: 'Board', choices: [{ value: 'classic', label: 'Classic' }, { value: 'towers', label: 'Long climbs, long falls' }, { value: 'surprise', label: 'New every match' }] },
    { key: 'overshoot', label: 'Rolling past 100', choices: [{ value: 'stay', label: 'Stay where you are' }, { value: 'bounce', label: 'Count back' }, { value: 'finish', label: 'Still finishes' }] },
    { key: 'startOn', label: 'Start on', choices: [{ value: 'any', label: 'Any roll' }, { value: 'six', label: 'A six' }] },
    { key: 'bonusOnSix', label: 'A six', choices: YES_NO('Rolls again', 'Is just a six') },
    TURN_TIME,
  ],
  checkers: [
    { key: 'variant', label: 'Rules', choices: [{ value: 'american', label: 'American' }, { value: 'russian', label: 'Russian' }] },
    { key: 'mandatoryCapture', label: 'Captures', choices: YES_NO('Must be taken', 'Are optional') },
    TURN_TIME,
  ],
  chess: [TURN_TIME],
  'nine-mens-morris': [
    { key: 'board', label: 'Board', choices: [{ value: 'nine', label: 'Nine men' }, { value: 'three', label: 'Three men' }, { value: 'six', label: 'Six men' }, { value: 'twelve', label: 'Twelve men' }] },
    { key: 'flying', label: 'With three men left', choices: YES_NO('Fly to any point', 'Still slide along the lines') },
    TURN_TIME,
  ],
  reversi: [{ key: 'size', label: 'Board', choices: [{ value: 8, label: '8×8' }, { value: 6, label: '6×6, quick' }, { value: 10, label: '10×10, long' }] }, TURN_TIME],
  'ashta-chamma': [
    { key: 'size', label: 'Board', choices: [{ value: 5, label: '5×5, four shells' }, { value: 7, label: '7×7, six shells' }] },
    { key: 'pawns', label: 'Pawns each', choices: [{ value: 4, label: '4' }, { value: 2, label: '2, quick' }, { value: 3, label: '3' }, { value: 6, label: '6, long' }] },
    { key: 'start', label: 'At the start', choices: [{ value: 'ready', label: 'All pawns are ready' }, { value: 'called', label: 'Chamma or ashta calls them in' }] },
    { key: 'inner', label: 'Into the inner squares', choices: [{ value: 'after-hit', label: 'After your first hit' }, { value: 'open', label: 'Always open' }] },
    { key: 'pairs', label: 'Two pawns together', choices: [{ value: false, label: 'Can be hit' }, { value: true, label: 'Are safe from one' }] },
    TURN_TIME,
  ],
  'vamana-guntalu': [
    { key: 'rules', label: 'Rules', choices: [{ value: 'vamana', label: 'Vamana Guntalu' }, { value: 'kalah', label: 'Kalah, with stores' }] },
    { key: 'seeds', label: 'Seeds in each pit', choices: [{ value: 5, label: '5' }, { value: 4, label: '4' }, { value: 6, label: '6' }] },
    { key: 'rounds', label: 'Vamana rounds', choices: [{ value: 1, label: 'One' }, { value: 3, label: 'Up to three' }] },
    { key: 'fours', label: 'A pit that reaches four', choices: YES_NO('Goes to its owner', 'Stays') },
    TURN_TIME,
  ],
  'last-card': [
    { key: 'target', label: 'Match', choices: [{ value: 0, label: 'One round' }, { value: 200, label: 'First to 200 points' }, { value: 500, label: 'First to 500 points' }] },
    { key: 'stacking', label: 'Plus cards', choices: [{ value: false, label: 'Are drawn at once' }, { value: true, label: 'Can be answered and passed on' }] },
    { key: 'sevenZero', label: 'Sevens and zeros', choices: [{ value: false, label: 'Are plain numbers' }, { value: true, label: 'Swap hands' }] },
    { key: 'callRule', label: 'Calling \u201cLast card!\u201d', choices: YES_NO('Or draw two', 'Not needed') },
    TURN_TIME,
  ],
  '8-ball-pool': [
    { key: 'rules', label: 'Rules', choices: [{ value: 'eight', label: 'Eight ball' }, { value: 'nine', label: 'Nine ball' }] },
    { key: 'callEight', label: 'The eight', choices: [{ value: false, label: 'Any pocket' }, { value: true, label: 'Name the pocket first' }] },
    TURN_TIME,
  ],
  'tic-tac-toe': [
    { key: 'variant', label: 'Rules', choices: [{ value: 'classic', label: 'Classic' }, { value: 'vanishing', label: 'Vanishing, you keep three marks' }, { value: 'ultimate', label: 'Ultimate, nine boards' }] },
    { key: 'boardSize', label: 'Classic board', choices: [{ value: 3, label: '3×3' }, { value: 4, label: '4×4, four in a row' }, { value: 5, label: '5×5, four in a row' }] },
    ROUNDS,
    TURN_TIME,
  ],
  'connect-four': [
    { key: 'variant', label: 'Rules', choices: [{ value: 'classic', label: 'Classic' }, { value: 'popout', label: 'Pop out' }] },
    { key: 'connectLength', label: 'Line up', choices: [{ value: 4, label: 'Four' }, { value: 5, label: 'Five, on a wider board' }] },
    ROUNDS,
    TURN_TIME,
  ],
  'word-hunt': [
    { key: 'category', label: 'Words about', choices: [{ value: 'mixed', label: 'Everything' }, { value: 'festivals', label: 'Festivals' }, { value: 'family', label: 'Family' }, { value: 'nature', label: 'Nature' }, { value: 'india', label: 'India' }, { value: 'food', label: 'Food' }, { value: 'animals', label: 'Animals' }] },
    { key: 'gridSize', label: 'Grid', choices: [{ value: 10, label: '10×10, 9 words' }, { value: 8, label: '8×8, 6 words' }, { value: 12, label: '12×12, 12 words' }] },
    { key: 'level', label: 'Words run', choices: [{ value: 'normal', label: 'Across, down, diagonally' }, { value: 'easy', label: 'Across and down' }, { value: 'hard', label: 'Backwards too' }] },
    { key: 'language', label: 'Language', choices: [{ value: 'en', label: 'English' }, { value: 'te', label: 'Telugu' }, { value: 'hi', label: 'Hindi' }] },
    { key: 'timeLimit', label: 'Time limit', choices: [{ value: 300, label: '5 minutes' }, { value: 180, label: '3 minutes' }, { value: 600, label: '10 minutes' }] },
  ],
  'quiz-battle': [
    { key: 'category', label: 'Questions about', choices: QUIZ_CATEGORIES.map((value) => ({ value, label: QUIZ_CATEGORY_NAMES[value] })) },
    { key: 'level', label: 'How hard?', choices: [{ value: 'mixed', label: 'Getting harder' }, { value: 'easy', label: 'Easy' }, { value: 'medium', label: 'Medium' }, { value: 'hard', label: 'Hard' }, { value: 'master', label: 'Master' }] },
    { key: 'questionCount', label: 'Questions', choices: [{ value: 6, label: '6' }, { value: 10, label: '10' }, { value: 15, label: '15' }] },
    { key: 'answerSeconds', label: 'Time to answer', choices: [{ value: 20, label: '20 seconds' }, { value: 10, label: '10 seconds' }, { value: 30, label: '30 seconds' }] },
  ],
  'draw-and-guess': [
    { key: 'rounds', label: 'Everybody draws', choices: [{ value: 2, label: 'Twice' }, { value: 1, label: 'Once' }, { value: 3, label: 'Three times' }] },
    { key: 'drawSeconds', label: 'Time to draw', choices: [{ value: 80, label: '80 seconds' }, { value: 50, label: '50 seconds' }, { value: 120, label: '2 minutes' }] },
    { key: 'words', label: 'Words', choices: [{ value: 'mixed', label: 'Mixed' }, { value: 'easy', label: 'Easy' }, { value: 'hard', label: 'Hard' }] },
    { key: 'language', label: 'Language', choices: [{ value: 'en', label: 'English' }, { value: 'te', label: 'Telugu' }] },
    { key: 'hints', label: 'Letters', choices: YES_NO('Appear one by one', 'Stay hidden') },
  ],
  'maze-race': [
    { key: 'size', label: 'Maze', choices: [{ value: 13, label: 'Medium' }, { value: 9, label: 'Small' }, { value: 17, label: 'Large' }, { value: 21, label: 'Huge' }] },
    { key: 'loops', label: 'Ways to the flag', choices: YES_NO('More than one', 'Only one') },
    { key: 'torch', label: 'Light', choices: [{ value: false, label: 'Whole maze' }, { value: true, label: 'Torch only' }] },
  ],
  'battle-2048': [
    { key: 'timeLimit', label: 'Time limit', choices: [{ value: 180, label: '3 minutes' }, { value: 300, label: '5 minutes' }, { value: 600, label: '10 minutes' }] },
    { key: 'targetTile', label: 'First to make', choices: [{ value: 1024, label: '1024' }, { value: 512, label: '512' }, { value: 2048, label: '2048' }, { value: 0, label: 'Nothing, the best score wins' }] },
    { key: 'size', label: 'Board', choices: [{ value: 4, label: '4×4' }, { value: 5, label: '5×5' }] },
  ],
};
