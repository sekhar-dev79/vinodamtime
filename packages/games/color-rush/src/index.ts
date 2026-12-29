import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';

export interface ColorOption {
  id: 'red' | 'blue' | 'green' | 'orange' | 'purple';
  label: string;
  hex: string;
  /** A shape for each colour, for players who cannot tell them apart */
  shape: '●' | '■' | '▲' | '◆' | '★';
}

export const COLOR_OPTIONS: ReadonlyArray<ColorOption> = [
  { id: 'red', label: 'Red', hex: '#DC2626', shape: '●' },
  { id: 'blue', label: 'Blue', hex: '#1D4ED8', shape: '■' },
  { id: 'green', label: 'Green', hex: '#15803D', shape: '▲' },
  { id: 'orange', label: 'Orange', hex: '#EA7A0C', shape: '◆' },
  { id: 'purple', label: 'Purple', hex: '#9333EA', shape: '★' },
];

export type ColorRushLevel = 'easy' | 'medium' | 'hard';

export interface ColorRushPrompt {
  word: ColorOption;
  ink: ColorOption;
  /** What the player has to answer: the colour of the ink, or what the word says */
  rule: 'ink' | 'word';
  answer: ColorOption['id'];
  /** The answer buttons in the order they are shown */
  options: ReadonlyArray<ColorOption>;
}

/** Word and ink agree this often, out of a hundred. Too rare and there is nothing to be fooled by. */
const AGREE: Record<ColorRushLevel, number> = { easy: 35, medium: 20, hard: 15 };

export function createColorRushPrompt(level: ColorRushLevel, rng: RandomSource, last?: ColorRushPrompt): ColorRushPrompt {
  const pool = level === 'easy' ? COLOR_OPTIONS.slice(0, 4) : COLOR_OPTIONS;
  const other = (not: ReadonlyArray<string | undefined>) => {
    const from = pool.filter((c) => !not.includes(c.id));
    return from[rng.int(0, from.length)]!;
  };
  // Never the same ink twice running, so every sign needs a fresh look
  const ink = other([last?.ink.id]);
  const word = rng.int(0, 100) < AGREE[level] ? ink : other([ink.id]);
  const rule = level === 'hard' && rng.int(0, 100) < 45 ? 'word' : 'ink';
  return { word, ink, rule, answer: rule === 'ink' ? ink.id : word.id, options: level === 'hard' ? fisherYatesShuffle(pool.slice(), rng) : pool };
}

/** Points grow with the streak: 10 each, then 20 from five in a row, up to 50 */
export const streakMultiplier = (streak: number): number => Math.min(5, 1 + Math.floor(streak / 5));
export const pointsFor = (streakBefore: number): number => 10 * streakMultiplier(streakBefore);
export const COLOR_RUSH_MS = 45_000;
/** A wrong answer takes this much off the clock */
export const COLOR_MISS_MS = 2_000;
