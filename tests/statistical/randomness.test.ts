import { describe, expect, it } from 'vitest';
import { chiSquareUniform, generateNumberSequence } from '../../packages/fairness/src/index.js';
import { createNodeCsprng } from '../../packages/fairness/src/node.js';
import { extractTicketNumbers, generateTambolaTicket } from '../../packages/games/jaldi-five/src/index.js';

/**
 * Empirical Statistical Randomness Sanity Checks.
 *
 * IMPORTANT CAVEAT:
 * Passing chi-square goodness-of-fit tests does NOT mathematically prove perfect
 * cryptographic randomness — it detects gross implementation biases (like modulo
 * bias, off-by-one Fisher-Yates bugs, or skewed column sampling).
 */
describe('Statistical randomness checks (CSPRNG + Fisher-Yates + ticket sampling)', () => {
  it('draws first number uniformly over 1..90 (N=9,000, df=89, threshold chiSq < 155)', () => {
    const rng = createNodeCsprng();
    const counts = Array<number>(90).fill(0);
    const N = 9000;
    for (let i = 0; i < N; i++) {
      const seq = generateNumberSequence(90, rng);
      counts[seq[0]! - 1]! += 1;
    }
    const { chiSquare, degreesOfFreedom } = chiSquareUniform(counts);
    expect(degreesOfFreedom).toBe(89);
    // Critical value for df=89 at alpha=0.0001 is ~142; 155 catches real bias with tiny false-positive risk
    expect(chiSquare).toBeLessThan(155);
  });

  it('populates Tambola ticket row counts uniformly (no top/bottom bias, N=3,000 tickets)', () => {
    const rng = createNodeCsprng();
    const N = 3000;
    const freq = Array<number>(91).fill(0);
    for (let i = 0; i < N; i++) {
      const grid = generateTambolaTicket(rng);
      for (const n of extractTicketNumbers(grid)) {
        freq[n]! += 1;
      }
    }
    // Every number 1..90 must appear reliably inside 3,000 generated tickets
    for (let n = 1; n <= 90; n++) {
      expect(freq[n]!).toBeGreaterThan(250);
      expect(freq[n]!).toBeLessThan(750);
    }
  });
});
