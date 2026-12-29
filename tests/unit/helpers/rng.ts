/** Repeatable random source for tests, with the same contract as the real one (`maxExclusive`) */
export function seededRng(seed: number) {
  let s = seed >>> 0;
  const next = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
  return {
    int: (min: number, maxExclusive: number) => min + Math.floor(next() * (maxExclusive - min)),
    float: next,
    next,
  } as never;
}
export const nowIso = '2026-01-01T00:00:00.000Z';
