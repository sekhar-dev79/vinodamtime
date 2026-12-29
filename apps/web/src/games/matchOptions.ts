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
  'tic-tac-toe': [TURN_TIME],
  'connect-four': [TURN_TIME],
  'word-hunt': [
    { key: 'category', label: 'Words about', choices: [{ value: 'mixed', label: 'Everything' }, { value: 'festivals', label: 'Festivals' }, { value: 'family', label: 'Family' }, { value: 'nature', label: 'Nature' }, { value: 'india', label: 'India' }] },
    { key: 'language', label: 'Language', choices: [{ value: 'en', label: 'English' }, { value: 'te', label: 'Telugu' }, { value: 'hi', label: 'Hindi' }] },
  ],
  'quiz-battle': [
    { key: 'category', label: 'Questions about', choices: [{ value: 'all', label: 'Everything' }, { value: 'india', label: 'India' }, { value: 'festivals', label: 'Festivals' }, { value: 'science', label: 'Science' }, { value: 'sports', label: 'Sports' }, { value: 'fun', label: 'Fun' }] },
    { key: 'questionCount', label: 'Questions', choices: [{ value: 6, label: '6' }, { value: 10, label: '10' }, { value: 15, label: '15' }] },
  ],
};
