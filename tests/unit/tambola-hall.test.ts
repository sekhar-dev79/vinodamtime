import { describe, expect, it } from 'vitest';
import {
  callNext, claimInHall, createDefaultJaldiFiveConfig, createHall, evaluatePattern, hallCalled, hallClaimProblem, hallPoints, tickHall,
  numberSaying, validateJaldiClaim, validateTambolaTicket, type HallLevel, type HallPrizeSet,
} from '../../packages/games/jaldi-five/src/index.js';
import { fisherYatesShuffle } from '../../packages/fairness/src/index.js';
import { seededRng } from './helpers/rng.js';

const make = (seed: number, over: Partial<Parameters<typeof createHall>[0]> = {}) => {
  const rng = seededRng(seed);
  const sequence = fisherYatesShuffle(Array.from({ length: 90 }, (_, i) => i + 1), rng);
  return { rng, hall: createHall({ sequence, rivals: 4, ticketsEach: 2, pace: 5000, level: 'medium', prizeSet: 'classic', strict: false, ...over }, rng) };
};

describe('Tambola hall', () => {
  it('deals valid tickets with no number repeated on one player\'s sheet', () => {
    const { hall } = make(1, { ticketsEach: 3 });
    for (const p of hall.players) {
      expect(p.tickets.every((t) => validateTambolaTicket(t.grid).valid)).toBe(true);
      const nums = p.tickets.flatMap((t) => t.grid.flat()).filter((n) => n !== null);
      expect(new Set(nums).size).toBe(45);
    }
  });

  it.each([['lines', 'easy'], ['classic', 'medium'], ['festive', 'hard'], ['festive', 'difficult']] as Array<[HallPrizeSet, HallLevel]>)(
    'always finishes with every prize won honestly (%s, %s)',
    (prizeSet, level) => {
      for (let seed = 1; seed <= 25; seed++) {
        const { rng, hall } = make(seed, { prizeSet, level });
        let s = hall;
        for (let i = 0; i < 20000 && !s.over; i++) s = tickHall(s, 200, rng);
        expect(s.over).toBe(true);
        for (const w of s.wins) {
          const grid = s.players.find((p) => p.id === w.playerId)!.tickets.find((t) => t.id === w.ticketId)!.grid;
          expect(evaluatePattern(grid, s.prizes.find((p) => p.id === w.patternId)!, new Set(s.sequence.slice(0, w.drawIndex))).satisfied).toBe(true);
        }
        for (const p of s.prizes.filter((x) => x.id !== 'second_full_house')) {
          const w = s.wins.filter((x) => x.patternId === p.id);
          if (p.id !== 'full_house' && s.called < 60) continue;
          expect(new Set(w.map((x) => x.drawIndex)).size).toBeLessThanOrEqual(1);
        }
        const total = s.players.reduce((n, p) => n + hallPoints(s, p.id), 0);
        expect(total).toBeLessThanOrEqual(s.prizes.reduce((n, p) => n + p.rewardCoins, 0) + s.prizes.length);
      }
    },
  );

  it('checks a claim, pays a right one once, and stops calling meanwhile', () => {
    const { rng, hall } = make(3, { rivals: 1, pace: 0 });
    let s = hall;
    const mine = s.players[0]!.tickets[0]!.id;
    const early = claimInHall(s, 'you', mine, 'early_five');
    expect(early.check).toMatchObject({ valid: false });
    expect(early.outTickets).toEqual([]);
    expect(callNext(early, rng)).toBe(early);
    s = { ...s, shouts: [] };
    while (hallClaimProblem(s, mine, 'early_five')) s = { ...callNext(s, rng), shouts: [] };
    s = claimInHall(s, 'you', mine, 'early_five');
    expect(s.check?.valid).toBe(true);
    expect(hallPoints(s, 'you')).toBe(10);
    s = tickHall(s, 5000, rng);
    expect(hallClaimProblem(s, mine, 'early_five')).toMatch(/already/);
  });

  it('puts a ticket out after a wrong claim when the hall is strict', () => {
    const { rng, hall } = make(4, { strict: true });
    let s = claimInHall(hall, 'you', 'you-1', 'full_house');
    expect(s.outTickets).toEqual(['you-1']);
    s = tickHall(s, 5000, rng);
    expect(hallClaimProblem(s, 'you-1', 'top_line')).toMatch(/out/);
    expect(hallClaimProblem(s, 'you-2', 'top_line')).toMatch(/Only/);
  });

  it('applies the same rule to online claims', () => {
    const { hall } = make(5);
    const cfg = { ...createDefaultJaldiFiveConfig(), bogeyRule: 'ticket_out' as const };
    const base = {
      config: cfg, pattern: cfg.patterns[0]!, calledNumbers: [], existingWinners: [], isPaused: false,
      ticket: { ticketId: 't', gameId: 'g', playerId: 'p', ticketIndex: 0, grid: hall.players[0]!.tickets[0]!.grid, marks: [], issuedAt: '' },
    };
    expect(validateJaldiClaim(base)).toMatchObject({ valid: false, bogey: true });
    expect(validateJaldiClaim({ ...base, calledNumbers: hall.sequence, hasBogey: true }).reason).toMatch(/out/);
    expect(validateJaldiClaim({ ...base, calledNumbers: hall.sequence, hasBogey: true, config: { ...cfg, bogeyRule: 'warn' } }).valid).toBe(true);
    expect(hallCalled(hall)).toEqual([]);
  });

  it('has something to say for every number', () => {
    for (let n = 1; n <= 90; n++) expect(numberSaying(n).length).toBeGreaterThan(3);
  });
});
