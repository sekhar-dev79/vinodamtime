import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import {
  canonicalJson,
  computeFairnessCommitments,
  FAIRNESS_ALGORITHM_VERSION,
  generateNumberSequence,
  isValidPermutation,
  verifyFairnessReveal,
} from '../../packages/fairness/src/index.js';
import {
  createNodeCsprng,
  generateSecureNonce,
  hashPasswordScrypt,
  verifyPasswordScrypt,
} from '../../packages/fairness/src/node.js';
import {
  evaluatePattern,
  generateSixTicketStrip,
  generateTambolaTicket,
  generateUniqueTickets,
  PATTERN_LIBRARY,
  ticketSignature,
  validateJaldiClaim,
  validateMarkToggle,
  validateTambolaTicket,
  createDefaultJaldiFiveConfig,
} from '../../packages/games/jaldi-five/src/index.js';
import {
  applyRecommendedPreset,
  calculateProportionalRefunds,
  calculateRewardPool,
  computePostpaidSettlements,
  distributePoolEqually,
  splitRewardDeterministic,
  verifyLedgerConsistency,
} from '../../packages/coin-engine/src/index.js';
import { assertRoomTransition, canTransitionGame, canTransitionRoom } from '../../packages/game-engine/src/index.js';
import { ticTacToeModule } from '../../packages/games/tic-tac-toe/src/index.js';
import { connectFourModule } from '../../packages/games/connect-four/src/index.js';
import { translate, getNumberAnnouncementText, getSpeechLangTag } from '../../packages/localization/src/index.js';
import { THEME_DEFINITIONS, buildThemeCssVars, SUPPORTED_LOCALES_META } from '../../packages/config/src/themes.js';

describe('@vinodam/fairness', () => {
  it('generates valid permutations of 1..90 (property-based)', () => {
    const rng = createNodeCsprng();
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 50 }), () => {
        const seq = generateNumberSequence(90, rng);
        expect(isValidPermutation(seq, 90)).toBe(true);
      }),
      { numRuns: 50 },
    );
  });

  it('produces deterministic canonical JSON regardless of key order', () => {
    expect(canonicalJson({ b: 2, a: 1, c: { z: true, y: null } })).toBe(
      canonicalJson({ c: { y: null, z: true }, a: 1, b: 2 }),
    );
  });

  it('verifies valid SHA-256 commitments and catches tampering', async () => {
    const rng = createNodeCsprng();
    const grid = generateTambolaTicket(rng);
    const sequence = generateNumberSequence(90, rng);
    const nonce = generateSecureNonce(32);
    const tickets = [{ ticketId: 't1', playerId: 'p1', ticketIndex: 0, grid }];
    const config = { coinsPerTicket: 10, ticketsPerPlayer: 1 };
    const hashes = await computeFairnessCommitments({
      gameId: 'jf_test1',
      gameType: 'jaldi-five',
      algorithmVersion: FAIRNESS_ALGORITHM_VERSION,
      config,
      tickets,
      sequence,
      nonce,
    });

    const validReport = await verifyFairnessReveal({
      gameId: 'jf_test1',
      algorithmVersion: FAIRNESS_ALGORITHM_VERSION,
      ...hashes,
      publishedAt: new Date().toISOString(),
      revealed: true,
      sequence,
      nonce,
      calledNumbers: sequence.slice(0, 20),
      tickets,
      lockedConfig: config,
    });
    expect(validReport.verified).toBe(true);

    // Tamper with one element of sequence
    const tampered = sequence.slice();
    [tampered[0], tampered[1]] = [tampered[1]!, tampered[0]!];
    const tamperedReport = await verifyFairnessReveal({
      gameId: 'jf_test1',
      algorithmVersion: FAIRNESS_ALGORITHM_VERSION,
      ...hashes,
      publishedAt: new Date().toISOString(),
      revealed: true,
      sequence: tampered,
      nonce,
      calledNumbers: sequence.slice(0, 20),
      tickets,
      lockedConfig: config,
    });
    expect(tamperedReport.verified).toBe(false);
    expect(tamperedReport.checks.sequenceCommitmentMatches).toBe(false);
  });

  it('hashes and verifies passwords via scrypt timing-safe check', () => {
    const hash = hashPasswordScrypt('FamilyFun2026!');
    expect(verifyPasswordScrypt('FamilyFun2026!', hash)).toBe(true);
    expect(verifyPasswordScrypt('WrongPass', hash)).toBe(false);
  });
});

describe('@vinodam/game-jaldi-five', () => {
  it('always satisfies all 90-ball Tambola ticket invariants (500 generated tickets)', () => {
    const rng = createNodeCsprng();
    for (let i = 0; i < 500; i++) {
      const ticket = generateTambolaTicket(rng);
      const res = validateTambolaTicket(ticket);
      expect(res.valid, res.errors.join('; ')).toBe(true);
    }
  });

  it('prevents duplicate tickets within the same game', () => {
    const rng = createNodeCsprng();
    const tickets = generateUniqueTickets(100, rng);
    const sigs = new Set(tickets.map(ticketSignature));
    expect(sigs.size).toBe(100);
  });

  it('generates valid traditional 6-ticket strips covering 1..90 exactly once', () => {
    const rng = createNodeCsprng();
    for (let run = 0; run < 20; run++) {
      const strip = generateSixTicketStrip(rng);
      expect(strip).toHaveLength(6);
      const seen = new Set<number>();
      for (const t of strip) {
        expect(validateTambolaTicket(t).valid).toBe(true);
        for (const cell of t.flat()) {
          if (cell !== null) {
            expect(seen.has(cell)).toBe(false);
            seen.add(cell);
          }
        }
      }
      expect(seen.size).toBe(90);
    }
  });

  it('evaluates patterns accurately and prevents empty-set auto-wins', () => {
    const rng = createNodeCsprng();
    const grid = generateTambolaTicket(rng);
    const allNums = grid.flat().filter((n): n is number => n !== null);
    const fullSet = new Set(allNums);

    const earlyFive = PATTERN_LIBRARY.find((p) => p.type === 'early_five')!;
    expect(evaluatePattern(grid, earlyFive, new Set(allNums.slice(0, 4))).satisfied).toBe(false);
    expect(evaluatePattern(grid, earlyFive, new Set(allNums.slice(0, 5))).satisfied).toBe(true);

    const fh = PATTERN_LIBRARY.find((p) => p.type === 'full_house')!;
    expect(evaluatePattern(grid, fh, fullSet).satisfied).toBe(true);

    // Custom range guaranteed empty on ticket (use an absent number)
    let absent = 1;
    while (fullSet.has(absent) && absent < 90) absent++;
    const emptyCustom = {
      id: 'c_empty',
      type: 'custom' as const,
      label: 'Empty Range Test',
      description: 'Test empty guard',
      enabled: true,
      rewardCoins: 5,
      order: 99,
      maxWinners: 1,
      customRule: { kind: 'range' as const, rangeMin: absent, rangeMax: absent, minEligibleCells: 1 },
    };
    const ev = evaluatePattern(grid, emptyCustom, fullSet);
    expect(ev.eligible).toBe(false);
    expect(ev.satisfied).toBe(false);
  });

  it('rejects marking uncalled numbers and claims during pause', () => {
    const rng = createNodeCsprng();
    const grid = generateTambolaTicket(rng);
    const firstNum = grid.flat().find((n): n is number => n !== null)!;
    const t = { ticketId: 't1', gameId: 'g1', playerId: 'p1', ticketIndex: 0, grid, marks: [], issuedAt: '' };
    expect(validateMarkToggle(t, firstNum, true, new Set()).valid).toBe(false);
    expect(validateMarkToggle(t, firstNum, true, new Set([firstNum])).valid).toBe(true);

    const cfg = createDefaultJaldiFiveConfig();
    const allNums = grid.flat().filter((n): n is number => n !== null);
    const earlyFive = cfg.patterns.find((p) => p.id === 'early_five')!;
    expect(
      validateJaldiClaim({
        config: cfg,
        ticket: t,
        pattern: earlyFive,
        calledNumbers: allNums.slice(0, 5),
        existingWinners: [],
        isPaused: true,
      }).valid,
    ).toBe(false);
  });
});

describe('@vinodam/coin-engine', () => {
  it('conserves exact integer pool across equal distribution and deterministic remainder split', () => {
    fc.assert(
      fc.property(fc.integer({ min: 10, max: 5000 }), fc.integer({ min: 2, max: 6 }), (pool, winnersCount) => {
        const patterns = createDefaultJaldiFiveConfig().patterns.slice(0, 5).map((p) => ({ ...p, enabled: true }));
        const eq = distributePoolEqually(pool, patterns);
        expect(eq.reduce((s, p) => s + p.rewardCoins, 0)).toBe(pool);

        const ids = Array.from({ length: winnersCount }, (_, i) => `tkt_${i}`);
        const split = splitRewardDeterministic(pool, ids);
        expect(Object.values(split).reduce((s, v) => s + v, 0)).toBe(pool);
      }),
      { numRuns: 100 },
    );
  });

  it('rejects over-allocated reward pools and computes exact proportional refunds', () => {
    const patterns = createDefaultJaldiFiveConfig().patterns.map((p) =>
      p.id === 'full_house' ? { ...p, enabled: true, rewardCoins: 999 } : { ...p, enabled: false },
    );
    const res = calculateRewardPool({ p1: 1, p2: 1 }, 10, false, patterns);
    expect(res.valid).toBe(false);

    const refunds = calculateProportionalRefunds(100, { a: 10, b: 20, c: 30 });
    expect(Object.values(refunds).reduce((s, v) => s + v, 0)).toBe(100);
  });

  it('verifies ledger consistency and catches mismatches', () => {
    const accounts = [{ roomCode: 'ABCDEF', playerId: 'p1', balance: 110, reserved: 0, version: 1 }];
    const txs = [
      { txId: '1', roomCode: 'ABCDEF', gameId: null, playerId: 'p1', type: 'INITIAL_ALLOCATION' as const, amount: 100, balanceAfter: 100, idempotencyKey: 'k1', meta: {}, createdAt: '' },
      { txId: '2', roomCode: 'ABCDEF', gameId: 'g1', playerId: 'p1', type: 'ENTRY_RESERVATION' as const, amount: 10, balanceAfter: 90, idempotencyKey: 'k2', meta: {}, createdAt: '' },
      { txId: '3', roomCode: 'ABCDEF', gameId: 'g1', playerId: 'p1', type: 'REWARD' as const, amount: 20, balanceAfter: 110, idempotencyKey: 'k3', meta: {}, createdAt: '' },
    ];
    expect(verifyLedgerConsistency(accounts, txs).consistent).toBe(true);
    expect(verifyLedgerConsistency([{ ...accounts[0]!, balance: 999 }], txs).consistent).toBe(false);
  });

  it('calculates smart priority rewards (Full House highest > Early Five > equal lines)', () => {
    const basePatterns = createDefaultJaldiFiveConfig().patterns;
    const for120 = applyRecommendedPreset(120, basePatterns);
    const get = (id: string) => for120.find((p) => p.id === id)!.rewardCoins;
    expect(get('full_house')).toBe(42);
    expect(get('early_five')).toBe(24);
    expect(get('top_line')).toBe(18);
    expect(get('middle_line')).toBe(18);
    expect(get('bottom_line')).toBe(18);
    expect(for120.reduce((s, p) => s + p.rewardCoins, 0)).toBe(120);

    for (const pool of [50, 60, 100, 120, 175, 200]) {
      const alloc = applyRecommendedPreset(pool, basePatterns);
      const fh = alloc.find((p) => p.id === 'full_house')!.rewardCoins;
      const e5 = alloc.find((p) => p.id === 'early_five')!.rewardCoins;
      const tl = alloc.find((p) => p.id === 'top_line')!.rewardCoins;
      const ml = alloc.find((p) => p.id === 'middle_line')!.rewardCoins;
      const bl = alloc.find((p) => p.id === 'bottom_line')!.rewardCoins;
      expect(fh).toBeGreaterThan(e5);
      expect(e5).toBeGreaterThan(tl);
      expect(tl).toBe(ml);
      expect(ml).toBe(bl);
      expect(alloc.reduce((s, p) => s + p.rewardCoins, 0)).toBe(pool);
    }
  });

  it('computes exact minimal post-paid settlement transfers (who gives to whom)', () => {
    // Classic multi-debtor / multi-creditor scenario: [-30, -20, +40, +10]
    const transfers = computePostpaidSettlements([
      { playerId: 'p1', nickname: 'Asha', netCoins: -30 },
      { playerId: 'p2', nickname: 'Bala', netCoins: -20 },
      { playerId: 'p3', nickname: 'Charan', netCoins: 40 },
      { playerId: 'p4', nickname: 'Divya', netCoins: 10 },
    ]);
    expect(transfers.length).toBeLessThanOrEqual(3);
    for (const tr of transfers) {
      expect(tr.fromPlayerId).not.toBe(tr.toPlayerId);
      expect(tr.amount).toBeGreaterThan(0);
    }
    const totalTransferred = transfers.reduce((s, t) => s + t.amount, 0);
    expect(totalTransferred).toBe(50);

    // Exact per-player net conservation
    const delta: Record<string, number> = { p1: 0, p2: 0, p3: 0, p4: 0 };
    for (const tr of transfers) {
      delta[tr.fromPlayerId] = (delta[tr.fromPlayerId] ?? 0) - tr.amount;
      delta[tr.toPlayerId] = (delta[tr.toPlayerId] ?? 0) + tr.amount;
    }
    expect(delta).toEqual({ p1: -30, p2: -20, p3: 40, p4: 10 });

    // All break-even produces zero transfers
    expect(
      computePostpaidSettlements([
        { playerId: 'p1', nickname: 'Asha', netCoins: 0 },
        { playerId: 'p2', nickname: 'Bala', netCoins: 0 },
      ]),
    ).toEqual([]);

    // Property-based: arbitrary zero-sum groups always conserve cleanly in <= N - 1 transfers
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: -200, max: 200 }), { minLength: 2, maxLength: 10 }),
        (rawNets) => {
          const sum = rawNets.reduce((s, n) => s + n, 0);
          const nets = rawNets.slice();
          nets[0] = nets[0]! - sum; // force exact zero-sum pool
          const input = nets.map((netCoins, i) => ({
            playerId: `p${i}`,
            nickname: `P${i}`,
            netCoins,
          }));
          const plan = computePostpaidSettlements(input);
          expect(plan.length).toBeLessThanOrEqual(input.length - 1);
          const acc = Object.fromEntries(input.map((x) => [x.playerId, 0]));
          for (const tr of plan) {
            expect(tr.fromPlayerId).not.toBe(tr.toPlayerId);
            expect(Number.isSafeInteger(tr.amount) && tr.amount > 0).toBe(true);
            acc[tr.fromPlayerId] -= tr.amount;
            acc[tr.toPlayerId] += tr.amount;
          }
          for (const x of input) {
            expect(acc[x.playerId]).toBe(x.netCoins);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe('@vinodam/game-engine & secondary games', () => {
  it('enforces explicit state machine transitions', () => {
    expect(canTransitionRoom('LOBBY', 'CONFIGURING')).toBe(true);
    expect(canTransitionRoom('CLOSED', 'LOBBY')).toBe(false);
    expect(() => assertRoomTransition('CLOSED', 'IN_PROGRESS')).toThrow();
    expect(canTransitionGame('IN_PROGRESS', 'PAUSED')).toBe(true);
    expect(canTransitionGame('COMPLETED', 'IN_PROGRESS')).toBe(false);
  });

  it('runs Tic-Tac-Toe & Connect Four win detection properly', () => {
    const rng = createNodeCsprng();
    const tttCfg = ticTacToeModule.defaultConfig;
    let s = ticTacToeModule.createInitialState(tttCfg, { playerIds: ['A', 'B'], rng, nowIso: '' }).state;
    s = ticTacToeModule.applyAction(s, 'A', { cellIndex: 0 }, tttCfg).state;
    s = ticTacToeModule.applyAction(s, 'B', { cellIndex: 3 }, tttCfg).state;
    s = ticTacToeModule.applyAction(s, 'A', { cellIndex: 1 }, tttCfg).state;
    s = ticTacToeModule.applyAction(s, 'B', { cellIndex: 4 }, tttCfg).state;
    const end = ticTacToeModule.applyAction(s, 'A', { cellIndex: 2 }, tttCfg);
    expect(end.completed).toBe(true);
    expect(end.winnerPlayerIds).toEqual(['A']);

    const c4Cfg = connectFourModule.defaultConfig;
    let c4 = connectFourModule.createInitialState(c4Cfg, { playerIds: ['A', 'B'], rng, nowIso: '' }).state;
    for (let i = 0; i < 3; i++) {
      c4 = connectFourModule.applyAction(c4, 'A', { col: i }, c4Cfg).state;
      c4 = connectFourModule.applyAction(c4, 'B', { col: i }, c4Cfg).state;
    }
    const c4End = connectFourModule.applyAction(c4, 'A', { col: 3 }, c4Cfg);
    expect(c4End.completed).toBe(true);
    expect(c4End.winnerPlayerIds).toEqual(['A']);
  });

  it('provides Telugu, Hindi, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi & Odia localization', () => {
    expect(SUPPORTED_LOCALES_META).toHaveLength(11);
    expect(translate('te', 'brand.name')).toBe('వినోదం టైమ్');
    expect(translate('hi', 'brand.name')).toBe('विनोदम टाइम');
    expect(translate('ta', 'brand.name')).toBe('வினோதம் டைம்');
    expect(translate('kn', 'brand.name')).toBe('ವಿನೋದಂ ಟೈಮ್');
    expect(translate('ml', 'brand.name')).toBe('വിനോദം ടൈം');
    expect(translate('bn', 'brand.name')).toBe('বিনোদন টাইম');
    expect(translate('gu', 'brand.name')).toBe('વિનોદમ ટાઈમ');
    expect(translate('pa', 'brand.name')).toBe('ਵਿਨੋਦਮ ਟਾਈਮ');
    expect(translate('or', 'brand.name')).toBe('ବିନୋଦମ ଟାଇମ୍');
    expect(getNumberAnnouncementText(42, 'ta')).toBe('எண் 42');
    expect(getSpeechLangTag('ml')).toBe('ml-IN');
    expect(translate('te', 'nonexistent.key')).toBe('nonexistent.key');
  });

  it('defines 26 complete themes with dedicated light and dark palettes', () => {
    expect(THEME_DEFINITIONS.length).toBeGreaterThanOrEqual(25);
    for (const def of THEME_DEFINITIONS) {
      const lightVars = buildThemeCssVars(def.id, 'light');
      const darkVars = buildThemeCssVars(def.id, 'dark');
      expect(lightVars['--vt-bg']).not.toBe(darkVars['--vt-bg']);
      expect(lightVars['--vt-font-heading']).toBeTruthy();
      expect(darkVars['--vt-primary']).toBeTruthy();
    }
  });
});
