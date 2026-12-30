import type { RandomSource } from '@vinodam/fairness';
import { makeBridges, makeCrowns, makeDiyas, makePath, makePicture, makeQuilt, makeSky, makeSum, makeWater, makeWords, type MindLevel } from '@vinodam/game-mind';
import type { GameId } from '@vinodam/shared-types';

/** Everything that thinks up a puzzle. The background worker and the page share it. */
export const MAKERS: Partial<Record<GameId, (level: MindLevel, rng: RandomSource, seen: string[]) => unknown>> = {
  'one-path': makePath,
  'sun-and-moon': makeSky,
  crowns: makeCrowns,
  'sum-up': makeSum,
  'word-trails': makeWords,
  quilt: makeQuilt,
  'hidden-picture': makePicture,
  bridges: makeBridges,
  diyas: makeDiyas,
  'water-sort': makeWater,
};
export interface MakeOrder { no: number; id: GameId; level: MindLevel; seed: number; seen: string[] }
