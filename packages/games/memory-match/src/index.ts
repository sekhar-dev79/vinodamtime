import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';

export type MemoryTheme = 'festive' | 'fruits' | 'animals' | 'symbols';

const THEME_SETS: Record<MemoryTheme, ReadonlyArray<string>> = {
  festive: ['🪔', '🪷', '🦚', '🎊', '🥁', '🪁', '🌼', '🎶', '⭐', '🏮', '🎁', '🔔'],
  fruits: ['🥭', '🍌', '🍉', '🍇', '🍊', '🍎', '🍍', '🥥', '🍓', '🍒', '🥝', '🍑'],
  animals: ['🐘', '🐯', '🐢', '🦋', '🐬', '🦜', '🦊', '🐼', '🦁', '🐸', '🦒', '🐝'],
  symbols: ['◆', '●', '▲', '■', '★', '♥', '♣', '♠', '✚', '❖', '⬟', '☀'],
};

export interface MemoryCard {
  id: number;
  pairId: string;
  symbol: string;
  matched: boolean;
}

export function createMemoryDeck(pairCount: number, theme: MemoryTheme, rng: RandomSource): MemoryCard[] {
  const pool = THEME_SETS[theme];
  const clamped = Math.max(4, Math.min(pairCount, pool.length));
  const chosen = fisherYatesShuffle(pool.slice(), rng).slice(0, clamped);
  const doubled = chosen.flatMap((symbol, i) => [
    { pairId: `p-${i}`, symbol, matched: false },
    { pairId: `p-${i}`, symbol, matched: false },
  ]);
  return fisherYatesShuffle(doubled, rng).map((c, idx) => ({ ...c, id: idx }));
}
