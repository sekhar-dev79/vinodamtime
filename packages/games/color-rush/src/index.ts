import type { RandomSource } from '@vinodam/fairness';

export interface ColorOption {
  id: 'red' | 'blue' | 'green' | 'amber' | 'purple';
  label: string;
  hex: string;
  /** Accessible distinct shape glyph so colorblind players can play accurately. */
  shape: '●' | '■' | '▲' | '◆' | '★';
}

export const COLOR_OPTIONS: ReadonlyArray<ColorOption> = [
  { id: 'red', label: 'Crimson', hex: '#DC2626', shape: '●' },
  { id: 'blue', label: 'Ocean', hex: '#2563EB', shape: '■' },
  { id: 'green', label: 'Forest', hex: '#16A34A', shape: '▲' },
  { id: 'amber', label: 'Marigold', hex: '#D97706', shape: '◆' },
  { id: 'purple', label: 'Lotus', hex: '#7C3AED', shape: '★' },
];

export interface ColorRushPrompt {
  word: ColorOption;
  ink: ColorOption;
  matchMode: 'ink' | 'word';
  correctOptionId: ColorOption['id'];
}

export function createColorRushPrompt(
  difficulty: 'easy' | 'medium' | 'hard',
  rng: RandomSource,
): ColorRushPrompt {
  const poolSize = difficulty === 'easy' ? 4 : 5;
  const pool = COLOR_OPTIONS.slice(0, poolSize);
  const word = pool[rng.int(0, pool.length)]!;
  const ink =
    difficulty === 'easy' && rng.int(0, 10) < 4
      ? word
      : pool[rng.int(0, pool.length)]!;
  const matchMode: 'ink' | 'word' =
    difficulty === 'hard' && rng.int(0, 2) === 1 ? 'word' : 'ink';
  return {
    word,
    ink,
    matchMode,
    correctOptionId: matchMode === 'ink' ? ink.id : word.id,
  };
}
