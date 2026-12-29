import type { RandomSource } from '@vinodam/fairness';

/** Local browser CSPRNG implementing RandomSource via crypto.getRandomValues (rejection-sampled, unbiased) */
export const browserRng: RandomSource = {
  int(min: number, maxExclusive: number): number {
    const span = maxExclusive - min;
    const limit = Math.floor(0x100000000 / span) * span;
    const buf = new Uint32Array(1);
    while (true) {
      globalThis.crypto.getRandomValues(buf);
      const val = buf[0]!;
      if (val < limit) return min + (val % span);
    }
  },
};
