import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';

export type MindLevel = 'easy' | 'medium' | 'hard' | 'expert';
export const MIND_LEVELS: readonly MindLevel[] = ['easy', 'medium', 'hard', 'expert'];

/** What to do next, and why. Taking a hint means moving on to `state`. */
export interface MindHint<S> {
  state: S;
  text: string;
  /** Squares, or whatever the board counts in, that the reason is about */
  look: number[];
  /** Something on the board is wrong and is taken back */
  back?: boolean;
}

export const shuffle = <T>(list: readonly T[], rng: RandomSource): T[] => fisherYatesShuffle(list, rng);
/** One of the list. An empty list gives nothing, and must not reach the random source, which cannot choose from no numbers. */
export const pick = <T>(list: readonly T[], rng: RandomSource): T => (list.length ? list[rng.int(0, list.length)]! : (undefined as T));
export const chance = (rng: RandomSource, share: number): boolean => rng.int(0, 1000) < share * 1000;
export const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/** Squares up, right, down and left of each square */
const around = new Map<number, number[][]>();
export function neighbours(w: number, h: number): number[][] {
  const kept = around.get(w * 100 + h);
  if (kept) return kept;
  const made = range(w * h).map((i) => {
    const x = i % w;
    const y = Math.floor(i / w);
    return [y > 0 ? i - w : -1, x < w - 1 ? i + 1 : -1, y < h - 1 ? i + w : -1, x > 0 ? i - 1 : -1].filter((n) => n >= 0);
  });
  around.set(w * 100 + h, made);
  return made;
}

/** The same number for the same words, for a puzzle that everyone gets on the same day */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function seededSource(seed: number): RandomSource {
  let a = seed >>> 0;
  return {
    int: (min, max) => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return min + Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * (max - min));
    },
  };
}

/** A line through every square of a grid, as tangled as chance makes it */
export function randomPath(w: number, h: number, rng: RandomSource): number[] {
  const near = neighbours(w, h);
  let path = range(h).flatMap((y) => { const row = range(w).map((x) => y * w + x); return y % 2 ? row.reverse() : row; });
  for (let k = 0; k < w * h * 14; k++) {
    if (chance(rng, 0.5)) path.reverse();
    // The end reaches for another neighbour, and the loop that makes is opened on its far side
    const end = path[path.length - 1]!;
    const to = pick(near[end]!, rng);
    const at = path.indexOf(to);
    if (at === path.length - 2) continue;
    path = [...path.slice(0, at + 1), ...path.slice(at + 1).reverse()];
  }
  return path;
}

export const nameOf = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
