import crypto from 'node:crypto';
import {
  calculateProportionalRefunds,
  calculateRewardPool,
  computePostpaidSettlements,
  resolveUnclaimedCoins,
  splitRewardDeterministic,
} from '@vinodam/coin-engine';
import {
  computeFairnessCommitments,
  createPublicCommitment,
  FAIRNESS_ALGORITHM_VERSION,
  generateNumberSequence,
} from '@vinodam/fairness';
import { createNodeCsprng, generateSecureNonce } from '@vinodam/fairness/node';
import { assertGameTransition } from '@vinodam/game-engine';
import {
  createDefaultJaldiFiveConfig,
  evaluatePattern,
  generateUniqueTickets,
  JALDI_GAME_VERSION,
  shouldGameComplete,
  ticketSignature,
  validateJaldiClaim,
  validateMarkToggle,
} from '@vinodam/game-jaldi-five';
import type {
  CallingMode,
  CoinAccountDto,
  FairnessRevealDto,
  GameResultDto,
  JaldiFiveConfig,
  JaldiGameStateDto,
  JaldiPendingClaimDto,
  JaldiWinnerDto,
  Locale,
} from '@vinodam/shared-types';
import { jaldiFiveConfigSchema } from '@vinodam/validation';
import type { ClaimRecord, DataStore, GameRecord, TicketRecord } from '../db/store.js';
import { AppError } from '../utils/errors.js';
import type { OnlineResult } from './accountService.js';
import type { RoomService } from './roomService.js';

export interface JaldiEventHooks {
  onNumberCalled?: (payload: {
    roomCode: string;
    spectatorCode: string;
    gameId: string;
    number: number;
    drawIndex: number;
    remainingCount: number;
    drawnAt: string;
    stateVersion: number;
  }) => void;
  onGameStateChanged?: (roomCode: string, spectatorCode: string, gameId: string) => void;
  onWinnersAwarded?: (payload: {
    roomCode: string;
    gameId: string;
    patternId: string;
    winners: JaldiWinnerDto[];
    stateVersion: number;
  }) => void;
  onGameCompleted?: (roomCode: string, spectatorCode: string, result: GameResultDto) => void;
  onCoinsUpdated?: (roomCode: string, accounts: CoinAccountDto[]) => void;
}

/**
 * Authoritative Jaldi Five game service.
 * Guarantees:
 * - Zero client-controlled outcomes or draw selection.
 * - Independent CSPRNG domains for tickets and number permutation.
 * - SHA-256 commitments published strictly before first draw.
 * - Per-game mutex serialization so double-taps, concurrent claims & pause races stay consistent.
 */
export class JaldiService {
  private readonly locks = new Map<string, Promise<unknown>>();
  private readonly timers = new Map<string, ReturnType<typeof setInterval>>();
  private readonly idempotencyCache = new Map<string, unknown>();
  private hooks: JaldiEventHooks = {};
  /** Called once for every game played to its end */
  onFinished: (result: OnlineResult) => void = () => {};

  constructor(
    private readonly store: DataStore,
    private readonly roomService: RoomService,
  ) {}

  setHooks(hooks: JaldiEventHooks): void {
    this.hooks = hooks;
  }

  stopAllTimers(): void {
    for (const timer of this.timers.values()) clearInterval(timer);
    this.timers.clear();
  }

  private async withGameLock<T>(gameId: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.locks.get(gameId) ?? Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((res) => {
      release = res;
    });
    this.locks.set(gameId, prev.then(() => next));
    await prev;
    try {
      return await fn();
    } finally {
      release();
      if (this.locks.get(gameId) === next) {
        this.locks.delete(gameId);
      }
    }
  }

  private clearTimer(gameId: string): void {
    const t = this.timers.get(gameId);
    if (t) {
      clearInterval(t);
      this.timers.delete(gameId);
    }
  }

  private scheduleAutoCall(game: GameRecord): void {
    this.clearTimer(game.gameId);
    if (game.status !== 'IN_PROGRESS' || game.callingMode !== 'automatic') return;
    const gen = game.timerGeneration;
    const ms = Math.max(2000, game.autoIntervalSeconds * 1000);
    const timer = setInterval(() => {
      void this.autoTick(game.gameId, gen);
    }, ms);
    this.timers.set(game.gameId, timer);
  }

  private async autoTick(gameId: string, expectedGeneration: number): Promise<void> {
    try {
      await this.withGameLock(gameId, async () => {
        const game = await this.store.getGame(gameId);
        if (
          !game ||
          game.status !== 'IN_PROGRESS' ||
          game.callingMode !== 'automatic' ||
          game.timerGeneration !== expectedGeneration
        ) {
          this.clearTimer(gameId);
          return;
        }
        await this.performDrawLocked(game);
      });
    } catch {
      this.clearTimer(gameId);
    }
  }

  async startGame(
    roomCode: string,
    hostPlayerId: string,
    idempotencyKey?: string,
  ): Promise<JaldiGameStateDto> {
    const cacheKey = idempotencyKey ? `start:${roomCode}:${idempotencyKey}` : null;
    if (cacheKey && this.idempotencyCache.has(cacheKey)) {
      return this.idempotencyCache.get(cacheKey) as JaldiGameStateDto;
    }

    const room = await this.roomService.assertHost(roomCode, hostPlayerId);
    if (room.status === 'IN_PROGRESS' || room.status === 'PAUSED') {
      throw new AppError('GAME_ACTIVE', 'A game is already running in this room.', 409);
    }

    const members = await this.store.listMemberships(room.roomCode);
    if (members.length < 1) {
      throw new AppError('NOT_ENOUGH_PLAYERS', 'At least one player is required to start.', 400);
    }

    const rawCfg = room.pendingConfig ?? (createDefaultJaldiFiveConfig() as unknown as Record<string, unknown>);
    const normalizedRawCfg = {
      ...(createDefaultJaldiFiveConfig() as unknown as Record<string, unknown>),
      ...rawCfg,
      playerTicketOverrides:
        rawCfg.playerTicketOverrides && typeof rawCfg.playerTicketOverrides === 'object'
          ? rawCfg.playerTicketOverrides
          : {},
    };
    const parsed = jaldiFiveConfigSchema.safeParse(normalizedRawCfg);
    if (!parsed.success) {
      throw new AppError('INVALID_CONFIG', 'Please check your Jaldi Five configuration before starting.', 400, parsed.error.flatten());
    }
    const cfg: JaldiFiveConfig = {
      ...parsed.data,
      coinFree: parsed.data.coinFree || !room.coinConfig.enabled,
      // When host picks "only_play", automatically enable Auto-Call so numbers flow hands-free!
      callingMode: parsed.data.hostMode === 'only_play' ? 'automatic' : parsed.data.callingMode,
    };

    const ticketCounts: Record<string, number> = {};
    let totalTicketCount = 0;
    for (const m of members) {
      let cnt: number;
      if (m.playerId === room.hostPlayerId && cfg.hostMode === 'only_call') {
        cnt = 0;
      } else {
        const fallback = m.requestedTickets && m.requestedTickets >= 1 ? m.requestedTickets : cfg.ticketsPerPlayer;
        const requested = cfg.playerTicketOverrides[m.playerId] ?? fallback;
        cnt = Math.max(m.playerId === room.hostPlayerId && cfg.hostMode === 'only_call' ? 0 : 1, Math.min(5, requested));
      }
      ticketCounts[m.playerId] = cnt;
      totalTicketCount += cnt;
    }

    if (totalTicketCount < 1) {
      throw new AppError(
        'NO_TICKETS_DISTRIBUTED',
        'At least one player must have a ticket before starting. Ask members to select 1–5 tickets or switch Host mode to Play & Call.',
        400,
      );
    }

    const pool = calculateRewardPool(ticketCounts, cfg.coinsPerTicket, cfg.coinFree, cfg.patterns);
    if (!pool.valid) {
      throw new AppError('INVALID_REWARD_POOL', pool.errors[0] ?? 'Invalid reward distribution.', 400, {
        errors: pool.errors,
      });
    }
    if (!cfg.coinFree && pool.remainingPool !== 0 && !cfg.distributionConfirmed) {
      throw new AppError(
        'CONFIRM_DISTRIBUTION',
        `Please allocate or confirm the remaining ${pool.remainingPool} coin(s) before starting.`,
        400,
      );
    }

    // Handle Pre-Paid (exact ticket contribution collected upfront) vs Post-Paid (no upfront balance — settle after game!)
    const paymentMode = cfg.paymentMode ?? 'postpaid';
    const isPrepaid = paymentMode === 'prepaid';
    const startingBalancesByPlayer: Record<string, number> = {};
    const contributionsByPlayer: Record<string, number> = {};
    const gameId = `jf_${crypto.randomBytes(8).toString('hex')}`;
    const nowIso = new Date().toISOString();

    if (!cfg.coinFree && cfg.coinsPerTicket > 0) {
      for (const m of members) {
        const entryCost = (ticketCounts[m.playerId] ?? 0) * cfg.coinsPerTicket;
        contributionsByPlayer[m.playerId] = entryCost;
        let acc = await this.store.getCoinAccount(room.roomCode, m.playerId);
        let bal = acc?.balance ?? 0;

        if (isPrepaid) {
          // If room uses exact ticket-amount funding (startingCoins === 0), allocate EXACT ticket value (no fake 10k!)
          if (room.coinConfig.startingCoins === 0 && bal < entryCost) {
            const shortfall = entryCost - bal;
            const nextBal = bal + shortfall;
            if (!acc) {
              acc = { roomCode: room.roomCode, playerId: m.playerId, balance: 0, reserved: 0, version: 0 };
            }
            const funded = await this.store.addCoinTransaction({
              txId: `tx_${crypto.randomBytes(8).toString('hex')}`,
              roomCode: room.roomCode,
              gameId,
              playerId: m.playerId,
              type: 'INITIAL_ALLOCATION',
              amount: shortfall,
              balanceAfter: nextBal,
              idempotencyKey: `prepaid-fund:${gameId}:${m.playerId}`,
              meta: { reason: 'Exact ticket amount funded (Pre-Paid)', tickets: ticketCounts[m.playerId] },
              createdAt: nowIso,
            });
            if (funded) {
              acc = { ...acc, balance: nextBal, version: acc.version + 1 };
              await this.store.upsertCoinAccount(acc);
              bal = nextBal;
            }
          } else if (bal < entryCost) {
            throw new AppError(
              'INSUFFICIENT_COINS',
              `${m.nickname} has ${bal} pts but needs ${entryCost} pts for ${ticketCounts[m.playerId]} ticket(s). Switch to Post-Paid to settle after the game.`,
              400,
            );
          }
        }
        startingBalancesByPlayer[m.playerId] = isPrepaid ? bal : 0;
      }
    } else {
      for (const m of members) {
        const acc = await this.store.getCoinAccount(room.roomCode, m.playerId);
        startingBalancesByPlayer[m.playerId] = acc?.balance ?? 0;
        contributionsByPlayer[m.playerId] = 0;
      }
    }

    // Reserve entry coins atomically ONLY in Pre-Paid mode (Post-Paid tracks obligations and settles after completion!)
    if (isPrepaid && !cfg.coinFree && cfg.coinsPerTicket > 0) {
      for (const m of members) {
        const entryCost = contributionsByPlayer[m.playerId] ?? 0;
        if (entryCost <= 0) continue;
        const acc = (await this.store.getCoinAccount(room.roomCode, m.playerId))!;
        const nextBalance = acc.balance - entryCost;
        const inserted = await this.store.addCoinTransaction({
          txId: `tx_${crypto.randomBytes(8).toString('hex')}`,
          roomCode: room.roomCode,
          gameId,
          playerId: m.playerId,
          type: 'ENTRY_RESERVATION',
          amount: entryCost,
          balanceAfter: nextBalance,
          idempotencyKey: `entry:${gameId}:${m.playerId}`,
          meta: { tickets: ticketCounts[m.playerId], coinsPerTicket: cfg.coinsPerTicket },
          createdAt: nowIso,
        });
        if (inserted) {
          await this.store.upsertCoinAccount({
            ...acc,
            balance: nextBalance,
            reserved: acc.reserved + entryCost,
            version: acc.version + 1,
          });
        }
      }
    }

    // Domain 1: Independent CSPRNG for unique ticket generation
    const ticketRng = createNodeCsprng();
    const generatedGrids = generateUniqueTickets(totalTicketCount, ticketRng);
    const tickets: TicketRecord[] = [];
    let cursor = 0;
    for (const m of members) {
      const cnt = ticketCounts[m.playerId] ?? 0;
      for (let idx = 0; idx < cnt; idx++) {
        const grid = generatedGrids[cursor++]!;
        tickets.push({
          ticketId: `tkt_${gameId.slice(3)}_${String(cursor).padStart(3, '0')}`,
          gameId,
          roomCode: room.roomCode,
          playerId: m.playerId,
          ticketIndex: cursor - 1,
          grid,
          signature: ticketSignature(grid),
          marks: [],
          issuedAt: nowIso,
        });
      }
    }
    await this.store.createTickets(tickets);

    // Domain 2: Independent CSPRNG for draw sequence & commitment nonce
    const drawRng = createNodeCsprng();
    const sequence = generateNumberSequence(90, drawRng);
    const nonce = generateSecureNonce(32);

    const hashes = await computeFairnessCommitments({
      gameId,
      gameType: 'jaldi-five',
      algorithmVersion: FAIRNESS_ALGORITHM_VERSION,
      config: cfg as unknown as Record<string, unknown>,
      tickets,
      sequence,
      nonce,
    });
    const fairness = createPublicCommitment(gameId, hashes, nowIso, FAIRNESS_ALGORITHM_VERSION);
    await this.store.saveFairness(fairness);

    const game: GameRecord = {
      gameId,
      roomCode: room.roomCode,
      gameType: 'jaldi-five',
      gameVersion: JALDI_GAME_VERSION,
      status: 'IN_PROGRESS',
      config: cfg as unknown as Record<string, unknown>,
      sequence,
      nonce,
      drawnNumbers: [],
      totalPool: pool.totalPool,
      allocatedPool: pool.allocatedPool,
      distributedCoins: 0,
      contributionsByPlayer,
      startingBalancesByPlayer,
      callingMode: cfg.callingMode,
      autoIntervalSeconds: cfg.autoIntervalSeconds,
      voiceEnabled: cfg.voiceEnabled,
      voiceLocale: cfg.voiceLocale,
      timerGeneration: 1,
      duplicateDrawsPrevented: 0,
      stateVersion: 1,
      pausedAt: null,
      startedAt: nowIso,
      completedAt: null,
      playerOrder: members.map((m) => m.playerId),
      currentTurnPlayerId: null,
      winnerPlayerIds: [],
      isDraw: false,
    };
    await this.store.createGame(game);

    await this.store.updateRoom(room.roomCode, {
      status: 'IN_PROGRESS',
      activeGameId: gameId,
      lastGameId: gameId,
      stateVersion: room.stateVersion + 1,
    });

    if (cfg.callingMode === 'automatic') {
      this.scheduleAutoCall(game);
    }

    const dto = await this.getProjectedState(gameId, hostPlayerId);
    if (cacheKey) this.idempotencyCache.set(cacheKey, dto);
    const updatedAccounts = await this.store.listCoinAccounts(room.roomCode);
    this.hooks.onCoinsUpdated?.(room.roomCode, updatedAccounts);
    return dto;
  }

  async drawNext(
    roomCode: string,
    gameId: string,
    hostPlayerId: string,
    idempotencyKey?: string,
  ): Promise<{ number: number; drawIndex: number }> {
    await this.roomService.assertHost(roomCode, hostPlayerId);
    return this.withGameLock(gameId, async () => {
      const cacheKey = idempotencyKey ? `draw:${gameId}:${idempotencyKey}` : null;
      const game = await this.store.getGame(gameId);
      if (!game || game.roomCode !== roomCode.toUpperCase()) {
        throw new AppError('GAME_NOT_FOUND', 'Game not found.', 404);
      }
      if (cacheKey && this.idempotencyCache.has(cacheKey)) {
        await this.store.updateGame(gameId, {
          duplicateDrawsPrevented: game.duplicateDrawsPrevented + 1,
        });
        return this.idempotencyCache.get(cacheKey) as { number: number; drawIndex: number };
      }
      const res = await this.performDrawLocked(game);
      if (cacheKey) this.idempotencyCache.set(cacheKey, res);
      return res;
    });
  }

  private async performDrawLocked(game: GameRecord): Promise<{ number: number; drawIndex: number }> {
    if (game.status === 'PAUSED') {
      throw new AppError('GAME_PAUSED', 'Game is paused. Resume before calling the next number.', 409);
    }
    if (game.status !== 'IN_PROGRESS') {
      throw new AppError('GAME_NOT_ACTIVE', 'This game is no longer accepting draws.', 409);
    }
    const drawIndex = game.drawnNumbers.length;
    if (drawIndex >= game.sequence.length) {
      await this.completeGameLocked(game, 'All 90 numbers have been called.');
      throw new AppError('ALL_NUMBERS_CALLED', 'All 90 numbers have already been called.', 409);
    }

    const nextNum = game.sequence[drawIndex]!;
    const drawnNumbers = [...game.drawnNumbers, nextNum];
    const nowIso = new Date().toISOString();
    const stateVersion = game.stateVersion + 1;

    const updatedGame = (await this.store.updateGame(game.gameId, {
      drawnNumbers,
      stateVersion,
    }))!;

    const cfg = updatedGame.config as unknown as JaldiFiveConfig;
    const tickets = await this.store.listTickets(game.gameId);

    // Auto-mark matching ticket numbers on the server when enabled
    if (cfg.autoMark) {
      for (const t of tickets) {
        const hasNum = t.grid.some((row) => row.includes(nextNum));
        if (hasNum && !t.marks.includes(nextNum)) {
          const nextMarks = [...t.marks, nextNum].sort((a, b) => a - b);
          await this.store.updateTicketMarks(t.ticketId, nextMarks);
          t.marks = nextMarks;
        }
      }
    }

    const room = await this.store.getRoom(game.roomCode);
    const spectatorCode = room?.spectatorCode ?? '';
    this.hooks.onNumberCalled?.({
      roomCode: game.roomCode,
      spectatorCode,
      gameId: game.gameId,
      number: nextNum,
      drawIndex: drawnNumbers.length,
      remainingCount: 90 - drawnNumbers.length,
      drawnAt: nowIso,
      stateVersion,
    });

    // If claim mode is automatic, evaluate all tickets immediately for eligible patterns
    if (cfg.claimMode === 'automatic') {
      await this.evaluateAutomaticClaimsLocked(updatedGame, tickets, cfg);
    }

    const freshGame = (await this.store.getGame(game.gameId))!;
    const claims = await this.store.listClaims(game.gameId);
    const claimedSet = new Set(claims.filter((c) => c.status === 'accepted').map((c) => c.patternId));

    if (
      freshGame.status === 'IN_PROGRESS' &&
      shouldGameComplete(cfg, drawnNumbers.length, claimedSet)
    ) {
      await this.completeGameLocked(freshGame, 'Completion rule reached.');
    } else {
      this.hooks.onGameStateChanged?.(game.roomCode, spectatorCode, game.gameId);
    }

    return { number: nextNum, drawIndex: drawnNumbers.length };
  }

  private async evaluateAutomaticClaimsLocked(
    game: GameRecord,
    tickets: TicketRecord[],
    cfg: JaldiFiveConfig,
  ): Promise<void> {
    const calledSet = new Set(game.drawnNumbers);
    const members = await this.store.listMemberships(game.roomCode);
    const nickMap = new Map(members.map((m) => [m.playerId, m.nickname]));

    for (const pattern of cfg.patterns.filter((p) => p.enabled)) {
      const allClaims = await this.store.listClaims(game.gameId);
      const existingWinners = allClaims.filter((c) => c.status === 'accepted').map((c) => this.toWinnerDto(c));
      const candidates: TicketRecord[] = [];
      for (const t of tickets) {
        const res = evaluatePattern(t.grid, pattern, calledSet);
        if (res.eligible && res.satisfied) {
          const check = validateJaldiClaim({
            config: cfg,
            ticket: t,
            pattern,
            calledNumbers: game.drawnNumbers,
            existingWinners,
            isPaused: false,
          });
          if (check.valid) candidates.push(t);
        }
      }
      for (const t of candidates) {
        await this.processClaimLocked(game, t.playerId, t.ticketId, pattern.id, nickMap.get(t.playerId) ?? 'Player');
      }
    }
  }

  async updateCallingMode(
    roomCode: string,
    gameId: string,
    hostPlayerId: string,
    input: { callingMode: CallingMode; autoIntervalSeconds?: number; voiceEnabled?: boolean; voiceLocale?: Locale },
  ): Promise<JaldiGameStateDto> {
    await this.roomService.assertHost(roomCode, hostPlayerId);
    return this.withGameLock(gameId, async () => {
      const game = await this.store.getGame(gameId);
      if (!game || game.roomCode !== roomCode.toUpperCase()) {
        throw new AppError('GAME_NOT_FOUND', 'Game not found.', 404);
      }
      if (game.status !== 'IN_PROGRESS' && game.status !== 'PAUSED') {
        throw new AppError('GAME_NOT_ACTIVE', 'Cannot change calling mode after game ends.', 409);
      }
      const nextGen = game.timerGeneration + 1;
      const updated = (await this.store.updateGame(gameId, {
        callingMode: input.callingMode,
        autoIntervalSeconds: input.autoIntervalSeconds ?? game.autoIntervalSeconds,
        voiceEnabled: input.voiceEnabled ?? game.voiceEnabled,
        voiceLocale: input.voiceLocale ?? game.voiceLocale,
        timerGeneration: nextGen,
        stateVersion: game.stateVersion + 1,
      }))!;

      if (updated.status === 'IN_PROGRESS' && updated.callingMode === 'automatic') {
        this.scheduleAutoCall(updated);
      } else {
        this.clearTimer(gameId);
      }
      return this.getProjectedState(gameId, hostPlayerId);
    });
  }

  async pauseGame(roomCode: string, gameId: string, hostPlayerId: string): Promise<JaldiGameStateDto> {
    await this.roomService.assertHost(roomCode, hostPlayerId);
    return this.withGameLock(gameId, async () => {
      const game = await this.store.getGame(gameId);
      if (!game || game.roomCode !== roomCode.toUpperCase()) {
        throw new AppError('GAME_NOT_FOUND', 'Game not found.', 404);
      }
      assertGameTransition(game.status, 'PAUSED');
      this.clearTimer(gameId);
      await this.store.updateGame(gameId, {
        status: 'PAUSED',
        pausedAt: new Date().toISOString(),
        timerGeneration: game.timerGeneration + 1,
        stateVersion: game.stateVersion + 1,
      });
      const room = await this.store.getRoom(game.roomCode);
      if (room) {
        await this.store.updateRoom(room.roomCode, { status: 'PAUSED', stateVersion: room.stateVersion + 1 });
        this.hooks.onGameStateChanged?.(room.roomCode, room.spectatorCode, gameId);
      }
      return this.getProjectedState(gameId, hostPlayerId);
    });
  }

  async resumeGame(roomCode: string, gameId: string, hostPlayerId: string): Promise<JaldiGameStateDto> {
    await this.roomService.assertHost(roomCode, hostPlayerId);
    return this.withGameLock(gameId, async () => {
      const game = await this.store.getGame(gameId);
      if (!game || game.roomCode !== roomCode.toUpperCase()) {
        throw new AppError('GAME_NOT_FOUND', 'Game not found.', 404);
      }
      assertGameTransition(game.status, 'IN_PROGRESS');
      const updated = (await this.store.updateGame(gameId, {
        status: 'IN_PROGRESS',
        pausedAt: null,
        timerGeneration: game.timerGeneration + 1,
        stateVersion: game.stateVersion + 1,
      }))!;
      if (updated.callingMode === 'automatic') this.scheduleAutoCall(updated);
      const room = await this.store.getRoom(game.roomCode);
      if (room) {
        await this.store.updateRoom(room.roomCode, { status: 'IN_PROGRESS', stateVersion: room.stateVersion + 1 });
        this.hooks.onGameStateChanged?.(room.roomCode, room.spectatorCode, gameId);
      }
      return this.getProjectedState(gameId, hostPlayerId);
    });
  }

  async toggleMark(
    roomCode: string,
    gameId: string,
    playerId: string,
    ticketId: string,
    number: number,
    marked: boolean,
  ): Promise<{ marks: number[] }> {
    await this.roomService.assertMember(roomCode, playerId);
    const game = await this.store.getGame(gameId);
    if (!game || game.roomCode !== roomCode.toUpperCase()) {
      throw new AppError('GAME_NOT_FOUND', 'Game not found.', 404);
    }
    const ticket = await this.store.getTicket(ticketId);
    if (!ticket || ticket.gameId !== gameId || ticket.playerId !== playerId) {
      throw new AppError('TICKET_NOT_FOUND', 'Ticket does not belong to you.', 403);
    }
    const res = validateMarkToggle(ticket, number, marked, new Set(game.drawnNumbers));
    if (!res.valid) {
      throw new AppError('INVALID_MARK', res.reason ?? 'Cannot mark this number.', 400);
    }
    await this.store.updateTicketMarks(ticketId, res.nextMarks);
    return { marks: res.nextMarks };
  }

  async submitClaim(
    roomCode: string,
    gameId: string,
    playerId: string,
    ticketId: string,
    patternId: string,
    idempotencyKey?: string,
  ): Promise<JaldiPendingClaimDto> {
    const member = await this.store.getMembership(roomCode.toUpperCase(), playerId);
    if (!member || member.removedAt) {
      throw new AppError('NOT_ROOM_MEMBER', 'You must be a member of this room.', 403);
    }
    return this.withGameLock(gameId, async () => {
      const cacheKey = idempotencyKey ? `claim:${gameId}:${idempotencyKey}` : null;
      if (cacheKey && this.idempotencyCache.has(cacheKey)) {
        return this.idempotencyCache.get(cacheKey) as JaldiPendingClaimDto;
      }
      const game = await this.store.getGame(gameId);
      if (!game || game.roomCode !== roomCode.toUpperCase()) {
        throw new AppError('GAME_NOT_FOUND', 'Game not found.', 404);
      }
      const result = await this.processClaimLocked(game, playerId, ticketId, patternId, member.nickname);
      if (cacheKey) this.idempotencyCache.set(cacheKey, result);
      return result;
    });
  }

  private async processClaimLocked(
    game: GameRecord,
    playerId: string,
    ticketId: string,
    patternId: string,
    nickname: string,
  ): Promise<JaldiPendingClaimDto> {
    if (game.status === 'COMPLETED' || game.status === 'CANCELLED') {
      throw new AppError('GAME_ENDED', 'This game has already ended.', 409);
    }
    const ticket = await this.store.getTicket(ticketId);
    if (!ticket || ticket.gameId !== game.gameId || ticket.playerId !== playerId) {
      throw new AppError('TICKET_NOT_FOUND', 'Ticket does not belong to you.', 403);
    }

    const cfg = game.config as unknown as JaldiFiveConfig;
    const pattern = cfg.patterns.find((p) => p.id === patternId);
    if (!pattern) {
      throw new AppError('PATTERN_NOT_FOUND', 'Winning pattern not found.', 404);
    }

    const allClaims = await this.store.listClaims(game.gameId);
    const existingWinners = allClaims.filter((c) => c.status === 'accepted').map((c) => this.toWinnerDto(c));
    const validation = validateJaldiClaim({
      config: cfg,
      ticket,
      pattern,
      calledNumbers: game.drawnNumbers,
      existingWinners,
      isPaused: game.status === 'PAUSED',
      hasBogey: allClaims.some((c) => c.ticketId === ticketId && c.bogey),
    });

    const nowIso = new Date().toISOString();
    const claimId = `clm_${crypto.randomBytes(6).toString('hex')}`;
    const drawIndex = game.drawnNumbers.length;

    if (!validation.valid) {
      const rejected: ClaimRecord = {
        claimId,
        gameId: game.gameId,
        roomCode: game.roomCode,
        patternId: pattern.id,
        patternLabel: pattern.label,
        playerId,
        playerNickname: nickname,
        ticketId,
        drawIndex,
        status: 'rejected',
        reason: validation.reason,
        ...(validation.bogey ? { bogey: true } : {}),
        rewardCoins: 0,
        rank: 0,
        claimedAt: nowIso,
      };
      await this.store.createClaim(rejected);
      return this.toClaimDto(rejected);
    }

    // Valid claim! Compute exact integer coin reward per tie policy
    const samePatternSameDraw = allClaims.filter(
      (c) => c.status === 'accepted' && c.patternId === pattern.id && c.drawIndex === drawIndex,
    );
    const existingPatternCount = allClaims.filter(
      (c) => c.status === 'accepted' && c.patternId === pattern.id,
    ).length;

    let awardedCoins = 0;
    const newClaim: ClaimRecord = {
      claimId,
      gameId: game.gameId,
      roomCode: game.roomCode,
      patternId: pattern.id,
      patternLabel: pattern.label,
      playerId,
      playerNickname: nickname,
      ticketId,
      drawIndex,
      status: 'accepted',
      rewardCoins: 0,
      rank: existingPatternCount + 1,
      claimedAt: nowIso,
      grid: ticket.grid,
    };
    await this.store.createClaim(newClaim);

    if (!cfg.coinFree && pattern.rewardCoins > 0) {
      const isPostpaid = cfg.paymentMode === 'postpaid';
      if (cfg.tiePolicy === 'same_draw_shared') {
        const tieGroup = [...samePatternSameDraw, newClaim];
        const shares = splitRewardDeterministic(
          pattern.rewardCoins,
          tieGroup.map((c) => c.ticketId),
        );
        for (const item of tieGroup) {
          const targetShare = shares[item.ticketId] ?? 0;
          const delta = targetShare - item.rewardCoins;
          if (delta !== 0) {
            if (!isPostpaid) {
              const acc = await this.store.getCoinAccount(game.roomCode, item.playerId);
              if (acc) {
                const nextBal = acc.balance + delta;
                await this.store.upsertCoinAccount({
                  ...acc,
                  balance: nextBal,
                  version: acc.version + 1,
                });
                await this.store.addCoinTransaction({
                  txId: `tx_${crypto.randomBytes(8).toString('hex')}`,
                  roomCode: game.roomCode,
                  gameId: game.gameId,
                  playerId: item.playerId,
                  type: delta > 0 ? 'REWARD' : 'ROOM_RESET',
                  amount: Math.abs(delta),
                  balanceAfter: nextBal,
                  idempotencyKey: `reward:${game.gameId}:${pattern.id}:${item.ticketId}:tie${tieGroup.length}`,
                  meta: {
                    patternId: pattern.id,
                    reason:
                      delta > 0
                        ? `${pattern.label} reward`
                        : `Same-draw shared split adjustment (${item.rewardCoins} -> ${targetShare})`,
                  },
                  createdAt: nowIso,
                });
              }
            }
            await this.store.updateClaim(item.claimId, { rewardCoins: targetShare });
          }
          if (item.claimId === claimId) awardedCoins = targetShare;
        }
      } else {
        // first_valid_claim or multiple_winners
        const rankIdx = existingPatternCount;
        awardedCoins =
          pattern.rankRewards && pattern.rankRewards[rankIdx] !== undefined
            ? pattern.rankRewards[rankIdx]!
            : pattern.maxWinners > 1
              ? Math.floor(pattern.rewardCoins / pattern.maxWinners)
              : pattern.rewardCoins;

        await this.store.updateClaim(claimId, { rewardCoins: awardedCoins });
        if (!isPostpaid && awardedCoins > 0) {
          const acc = await this.store.getCoinAccount(game.roomCode, playerId);
          if (acc) {
            const nextBal = acc.balance + awardedCoins;
            await this.store.upsertCoinAccount({ ...acc, balance: nextBal, version: acc.version + 1 });
            await this.store.addCoinTransaction({
              txId: `tx_${crypto.randomBytes(8).toString('hex')}`,
              roomCode: game.roomCode,
              gameId: game.gameId,
              playerId,
              type: 'REWARD',
              amount: awardedCoins,
              balanceAfter: nextBal,
              idempotencyKey: `reward:${game.gameId}:${pattern.id}:${ticketId}`,
              meta: { patternId: pattern.id, reason: `${pattern.label} reward` },
              createdAt: nowIso,
            });
          }
        }
      }
    }

    const updatedClaims = await this.store.listClaims(game.gameId);
    const accepted = updatedClaims.filter((c) => c.status === 'accepted');
    const distributedCoins = accepted.reduce((sum, c) => sum + c.rewardCoins, 0);
    const stateVersion = game.stateVersion + 1;
    const updatedGame = (await this.store.updateGame(game.gameId, {
      distributedCoins,
      stateVersion,
    }))!;

    const updatedAccounts = await this.store.listCoinAccounts(game.roomCode);
    this.hooks.onCoinsUpdated?.(game.roomCode, updatedAccounts);
    this.hooks.onWinnersAwarded?.({
      roomCode: game.roomCode,
      gameId: game.gameId,
      patternId: pattern.id,
      winners: accepted.filter((c) => c.patternId === pattern.id).map((c) => this.toWinnerDto(c)),
      stateVersion,
    });

    // Check auto-complete when all enabled patterns are won
    const claimedSet = new Set(accepted.map((c) => c.patternId));
    if (shouldGameComplete(cfg, updatedGame.drawnNumbers.length, claimedSet)) {
      await this.completeGameLocked(updatedGame, 'All winning patterns completed.');
    }

    // Hold the caller for a full interval so everyone can see the ticket being checked
    if (updatedGame.callingMode === 'automatic' && this.timers.has(game.gameId)) this.scheduleAutoCall(updatedGame);

    newClaim.rewardCoins = awardedCoins;
    return this.toClaimDto(newClaim);
  }

  async finishGame(
    roomCode: string,
    gameId: string,
    hostPlayerId: string,
    reason = 'Game finished by host.',
  ): Promise<GameResultDto | null> {
    await this.roomService.assertHost(roomCode, hostPlayerId);
    return this.withGameLock(gameId, async () => {
      const game = await this.store.getGame(gameId);
      if (!game || game.roomCode !== roomCode.toUpperCase()) {
        throw new AppError('GAME_NOT_FOUND', 'Game not found.', 404);
      }
      if (game.status === 'COMPLETED' || game.status === 'CANCELLED') {
        return this.store.getResult(gameId);
      }
      await this.completeGameLocked(game, reason);
      return this.store.getResult(gameId);
    });
  }

  async cancelGame(
    roomCode: string,
    gameId: string,
    hostPlayerId: string,
    reason = 'Game cancelled by host.',
  ): Promise<{ refundedCoins: number }> {
    await this.roomService.assertHost(roomCode, hostPlayerId);
    return this.withGameLock(gameId, async () => {
      const game = await this.store.getGame(gameId);
      if (!game || game.roomCode !== roomCode.toUpperCase()) {
        throw new AppError('GAME_NOT_FOUND', 'Game not found.', 404);
      }
      if (game.status === 'COMPLETED' || game.status === 'CANCELLED') {
        return { refundedCoins: 0 };
      }
      this.clearTimer(gameId);
      const cfg = game.config as unknown as JaldiFiveConfig;
      const isPostpaid = cfg.paymentMode === 'postpaid';
      const remainingPool = Math.max(0, game.totalPool - game.distributedCoins);
      const refunds = isPostpaid ? {} : calculateProportionalRefunds(remainingPool, game.contributionsByPlayer);
      let refundedTotal = 0;
      const nowIso = new Date().toISOString();

      for (const [pid, amt] of Object.entries(refunds)) {
        if (amt <= 0) continue;
        const acc = await this.store.getCoinAccount(game.roomCode, pid);
        if (acc) {
          const nextBal = acc.balance + amt;
          await this.store.upsertCoinAccount({
            ...acc,
            balance: nextBal,
            reserved: Math.max(0, acc.reserved - (game.contributionsByPlayer[pid] ?? 0)),
            version: acc.version + 1,
          });
          await this.store.addCoinTransaction({
            txId: `tx_${crypto.randomBytes(8).toString('hex')}`,
            roomCode: game.roomCode,
            gameId: game.gameId,
            playerId: pid,
            type: 'REFUND',
            amount: amt,
            balanceAfter: nextBal,
            idempotencyKey: `refund:${game.gameId}:${pid}`,
            meta: { reason },
            createdAt: nowIso,
          });
          refundedTotal += amt;
        }
      }

      // Release reserved counters for non-refunded participants
      for (const [pid, contrib] of Object.entries(game.contributionsByPlayer)) {
        if (!refunds[pid] && contrib > 0) {
          const acc = await this.store.getCoinAccount(game.roomCode, pid);
          if (acc) {
            await this.store.upsertCoinAccount({
              ...acc,
              reserved: Math.max(0, acc.reserved - contrib),
              version: acc.version + 1,
            });
          }
        }
      }

      await this.store.updateGame(gameId, {
        status: 'CANCELLED',
        completedAt: nowIso,
        timerGeneration: game.timerGeneration + 1,
        stateVersion: game.stateVersion + 1,
      });
      await this.store.markFairnessRevealed(gameId, nowIso);
      await this.saveGameResult(game, 'CANCELLED', refundedTotal, reason, nowIso);

      const room = await this.store.getRoom(game.roomCode);
      if (room) {
        await this.store.updateRoom(room.roomCode, {
          status: 'COMPLETED',
          activeGameId: null,
          lastGameId: gameId,
          stateVersion: room.stateVersion + 1,
        });
      }

      const accounts = await this.store.listCoinAccounts(game.roomCode);
      this.hooks.onCoinsUpdated?.(game.roomCode, accounts);
      const result = await this.store.getResult(gameId);
      if (result && room) this.hooks.onGameCompleted?.(room.roomCode, room.spectatorCode, result);
      return { refundedCoins: refundedTotal };
    });
  }

  private async completeGameLocked(game: GameRecord, completionNote: string): Promise<void> {
    if (game.status === 'COMPLETED' || game.status === 'CANCELLED') return;
    this.clearTimer(game.gameId);
    const nowIso = new Date().toISOString();
    const cfg = game.config as unknown as JaldiFiveConfig;
    const isPostpaid = cfg.paymentMode === 'postpaid';
    const claims = await this.store.listClaims(game.gameId);
    const accepted = claims.filter((c) => c.status === 'accepted');
    const fhWinners = accepted
      .filter((c) => c.patternId === 'full_house')
      .map((c) => c.playerId);

    const distributedSoFar = accepted.reduce((sum, c) => sum + c.rewardCoins, 0);
    const unclaimed = Math.max(0, game.totalPool - distributedSoFar);
    const resolution = resolveUnclaimedCoins(
      unclaimed,
      cfg.unclaimedPolicy,
      game.contributionsByPlayer,
      fhWinners,
    );

    let refundedTotal = 0;
    let bonusTotal = 0;

    if (isPostpaid) {
      // In Post-Paid mode, no coins were deducted upfront — track adjustments in result without mutating CoinAccount.
      refundedTotal = Object.values(resolution.refunds).reduce((sum, v) => sum + (v > 0 ? v : 0), 0);
      bonusTotal = Object.values(resolution.bonuses).reduce((sum, v) => sum + (v > 0 ? v : 0), 0);
    } else {
      for (const [pid, amt] of Object.entries(resolution.refunds)) {
        if (amt <= 0) continue;
        const acc = await this.store.getCoinAccount(game.roomCode, pid);
        if (acc) {
          const nextBal = acc.balance + amt;
          await this.store.upsertCoinAccount({ ...acc, balance: nextBal, version: acc.version + 1 });
          await this.store.addCoinTransaction({
            txId: `tx_${crypto.randomBytes(8).toString('hex')}`,
            roomCode: game.roomCode,
            gameId: game.gameId,
            playerId: pid,
            type: 'REFUND',
            amount: amt,
            balanceAfter: nextBal,
            idempotencyKey: `unclaimed-refund:${game.gameId}:${pid}`,
            meta: { reason: resolution.description },
            createdAt: nowIso,
          });
          refundedTotal += amt;
        }
      }

      for (const [pid, amt] of Object.entries(resolution.bonuses)) {
        if (amt <= 0) continue;
        const acc = await this.store.getCoinAccount(game.roomCode, pid);
        if (acc) {
          const nextBal = acc.balance + amt;
          await this.store.upsertCoinAccount({ ...acc, balance: nextBal, version: acc.version + 1 });
          await this.store.addCoinTransaction({
            txId: `tx_${crypto.randomBytes(8).toString('hex')}`,
            roomCode: game.roomCode,
            gameId: game.gameId,
            playerId: pid,
            type: 'REWARD',
            amount: amt,
            balanceAfter: nextBal,
            idempotencyKey: `unclaimed-bonus:${game.gameId}:${pid}`,
            meta: { reason: resolution.description },
            createdAt: nowIso,
          });
          bonusTotal += amt;
        }
      }

      // Clear reserved counts for all contributors
      for (const [pid, contrib] of Object.entries(game.contributionsByPlayer)) {
        if (contrib <= 0) continue;
        const acc = await this.store.getCoinAccount(game.roomCode, pid);
        if (acc) {
          await this.store.upsertCoinAccount({
            ...acc,
            reserved: Math.max(0, acc.reserved - contrib),
            version: acc.version + 1,
          });
        }
      }
    }

    // Increment partyWins for winners
    const uniqueWinners = new Set(accepted.map((c) => c.playerId));
    for (const pid of uniqueWinners) {
      const m = await this.store.getMembership(game.roomCode, pid);
      if (m) await this.store.updateMembership(game.roomCode, pid, { partyWins: m.partyWins + 1 });
    }

    await this.store.updateGame(game.gameId, {
      status: 'COMPLETED',
      distributedCoins: distributedSoFar + bonusTotal,
      completedAt: nowIso,
      timerGeneration: game.timerGeneration + 1,
      stateVersion: game.stateVersion + 1,
    });
    await this.store.markFairnessRevealed(game.gameId, nowIso);
    const result = await this.saveGameResult(
      { ...game, distributedCoins: distributedSoFar + bonusTotal },
      'COMPLETED',
      refundedTotal,
      `${completionNote} ${resolution.description}`,
      nowIso,
      isPostpaid ? { refunds: resolution.refunds, bonuses: resolution.bonuses } : undefined,
    );
    // Full House wins the game. A smaller prize is a good evening, not a win, and not a loss either.
    const fullHouse = new Set(accepted.filter((c) => c.patternId.startsWith('full_house')).map((c) => c.playerId));
    this.onFinished({
      gameId: game.gameId,
      gameType: 'jaldi-five',
      startedAt: game.startedAt,
      completedAt: nowIso,
      players: result.playerSummaries.map(({ playerId }) => ({
        playerId,
        kind: fullHouse.has(playerId) ? 'win' : fullHouse.size === 0 || uniqueWinners.has(playerId) ? 'done' : 'loss',
      })),
    });

    const room = await this.store.getRoom(game.roomCode);
    if (room) {
      await this.store.updateRoom(room.roomCode, {
        status: 'COMPLETED',
        activeGameId: null,
        lastGameId: game.gameId,
        stateVersion: room.stateVersion + 1,
      });
      const accounts = await this.store.listCoinAccounts(game.roomCode);
      this.hooks.onCoinsUpdated?.(room.roomCode, accounts);
      this.hooks.onGameCompleted?.(room.roomCode, room.spectatorCode, result);
    }
  }

  private async saveGameResult(
    game: GameRecord,
    status: 'COMPLETED' | 'CANCELLED',
    refundedCoins: number,
    unclaimedHandling: string,
    completedAt: string,
    postpaidAdjustments?: { refunds: Record<string, number>; bonuses: Record<string, number> },
  ): Promise<GameResultDto> {
    const cfg = game.config as unknown as JaldiFiveConfig;
    const paymentMode = cfg.paymentMode ?? 'prepaid';
    const isPostpaid = paymentMode === 'postpaid';
    const members = await this.store.listMemberships(game.roomCode, true);
    const tickets = await this.store.listTickets(game.gameId);
    const claims = await this.store.listClaims(game.gameId);
    const accepted = claims.filter((c) => c.status === 'accepted');
    const accounts = await this.store.listCoinAccounts(game.roomCode);
    const accMap = new Map(accounts.map((a) => [a.playerId, a]));
    const fairness = (await this.store.getFairness(game.gameId))!;
    const transactions = await this.store.listCoinTransactions(game.roomCode);
    const gameTxs = transactions.filter((t) => t.gameId === game.gameId);

    const ticketCountMap: Record<string, number> = {};
    for (const t of tickets) ticketCountMap[t.playerId] = (ticketCountMap[t.playerId] ?? 0) + 1;

    const playerSummaries = members
      .filter((m) => (ticketCountMap[m.playerId] ?? 0) > 0)
      .map((m) => {
        const won = accepted
          .filter((c) => c.playerId === m.playerId)
          .reduce((s, c) => s + c.rewardCoins, 0);
        const bonus = isPostpaid
          ? (postpaidAdjustments?.bonuses[m.playerId] ?? 0)
          : gameTxs
              .filter((t) => t.playerId === m.playerId && t.idempotencyKey.startsWith('unclaimed-bonus:'))
              .reduce((s, t) => s + t.amount, 0);
        const entryPaid = game.contributionsByPlayer[m.playerId] ?? 0;
        const refunded = isPostpaid
          ? status === 'CANCELLED'
            ? entryPaid
            : (postpaidAdjustments?.refunds[m.playerId] ?? 0)
          : gameTxs
              .filter((t) => t.playerId === m.playerId && t.type === 'REFUND')
              .reduce((s, t) => s + t.amount, 0);
        const wonTotal = won + bonus;
        const netCoins = wonTotal + refunded - entryPaid;
        return {
          playerId: m.playerId,
          nickname: m.nickname,
          avatarId: m.avatarId,
          ticketCount: ticketCountMap[m.playerId] ?? 0,
          entryPaid,
          wonCoins: wonTotal,
          refundedCoins: refunded,
          netCoins,
          startingBalance: game.startingBalancesByPlayer[m.playerId] ?? 0,
          endingBalance: isPostpaid ? netCoins : (accMap.get(m.playerId)?.balance ?? 0),
        };
      });

    const settlementTransfers =
      isPostpaid && status === 'COMPLETED' && !cfg.coinFree && cfg.coinsPerTicket > 0
        ? computePostpaidSettlements(playerSummaries)
        : [];

    const result: GameResultDto = {
      gameId: game.gameId,
      roomCode: game.roomCode,
      gameType: 'jaldi-five',
      gameName: 'Jaldi Five (Tambola)',
      status,
      durationMs: Math.max(0, Date.parse(completedAt) - Date.parse(game.startedAt)),
      totalPlayers: playerSummaries.length,
      totalTickets: tickets.length,
      entryCoins: cfg.coinFree ? 0 : cfg.coinsPerTicket,
      totalPool: game.totalPool,
      distributedCoins: game.distributedCoins,
      refundedCoins,
      unclaimedHandling,
      duplicateDraws: game.duplicateDrawsPrevented,
      calledNumbers: game.drawnNumbers,
      winners: accepted.map((c) => this.toWinnerDto(c)),
      paymentMode,
      settlementTransfers,
      playerSummaries,
      lockedConfig: game.config,
      fairness,
      completedAt,
    };
    await this.store.saveResult(result);
    return result;
  }

  async getProjectedState(gameId: string, viewerPlayerId: string): Promise<JaldiGameStateDto> {
    const game = await this.store.getGame(gameId);
    if (!game) throw new AppError('GAME_NOT_FOUND', 'Game not found.', 404);
    const cfg = game.config as unknown as JaldiFiveConfig;
    const tickets = await this.store.listTickets(gameId);
    const claims = await this.store.listClaims(gameId);
    const fairness = (await this.store.getFairness(gameId))!;

    const accepted = claims.filter((c) => c.status === 'accepted');
    const claimedPatternIds = Array.from(new Set(accepted.map((c) => c.patternId)));
    const myTickets = tickets
      .filter((t) => t.playerId === viewerPlayerId)
      .map((t) => ({
        ticketId: t.ticketId,
        gameId: t.gameId,
        playerId: t.playerId,
        ticketIndex: t.ticketIndex,
        grid: t.grid,
        marks: t.marks,
        issuedAt: t.issuedAt,
      }));

    const allTicketsCountByPlayer: Record<string, number> = {};
    for (const t of tickets) {
      allTicketsCountByPlayer[t.playerId] = (allTicketsCountByPlayer[t.playerId] ?? 0) + 1;
    }

    const eligiblePatternsForMe: Array<{ ticketId: string; patternId: string; patternLabel: string }> = [];
    const calledSet = new Set(game.drawnNumbers);
    const existingWinners = accepted.map((c) => this.toWinnerDto(c));
    for (const t of myTickets) {
      for (const p of cfg.patterns.filter((pat) => pat.enabled)) {
        const res = evaluatePattern(t.grid, p, calledSet);
        if (
          res.eligible &&
          res.satisfied &&
          validateJaldiClaim({
            config: cfg,
            ticket: t,
            pattern: p,
            calledNumbers: game.drawnNumbers,
            existingWinners,
            isPaused: game.status === 'PAUSED',
          }).valid
        ) {
          eligiblePatternsForMe.push({
            ticketId: t.ticketId,
            patternId: p.id,
            patternLabel: p.label,
          });
        }
      }
    }

    return {
      gameId: game.gameId,
      roomCode: game.roomCode,
      gameType: 'jaldi-five',
      gameVersion: game.gameVersion,
      status: game.status,
      config: cfg,
      drawnNumbers: game.drawnNumbers,
      currentNumber:
        game.drawnNumbers.length > 0 ? game.drawnNumbers[game.drawnNumbers.length - 1]! : null,
      remainingCount: 90 - game.drawnNumbers.length,
      totalPool: game.totalPool,
      allocatedPool: game.allocatedPool,
      distributedCoins: game.distributedCoins,
      callingMode: game.callingMode,
      autoIntervalSeconds: game.autoIntervalSeconds,
      voiceEnabled: game.voiceEnabled,
      voiceLocale: game.voiceLocale,
      totalTickets: tickets.length,
      myTickets,
      allTicketsCountByPlayer,
      winners: accepted.map((c) => this.toWinnerDto(c)),
      recentClaims: claims.slice(-20).reverse().map((c) => this.toClaimDto(c)),
      claimedPatternIds,
      eligiblePatternsForMe,
      fairness,
      pausedAt: game.pausedAt,
      startedAt: game.startedAt,
      completedAt: game.completedAt,
      stateVersion: game.stateVersion,
    };
  }

  /**
   * CRITICAL: NEVER leaks `sequence` or `nonce` while game is active!
   */
  async getFairnessProof(gameId: string): Promise<FairnessRevealDto> {
    const game = await this.store.getGame(gameId);
    const fairness = await this.store.getFairness(gameId);
    if (!game || !fairness) {
      throw new AppError('FAIRNESS_NOT_FOUND', 'Fairness commitment not found for this game.', 404);
    }

    if (!fairness.revealed || (game.status !== 'COMPLETED' && game.status !== 'CANCELLED')) {
      return {
        ...fairness,
        calledNumbers: game.drawnNumbers,
      };
    }

    const tickets = await this.store.listTickets(gameId);
    return {
      ...fairness,
      calledNumbers: game.drawnNumbers,
      sequence: game.sequence,
      nonce: game.nonce,
      tickets: tickets.map((t) => ({
        ticketId: t.ticketId,
        playerId: t.playerId,
        ticketIndex: t.ticketIndex,
        grid: t.grid,
      })),
      lockedConfig: game.config,
    };
  }

  private toWinnerDto(c: ClaimRecord): JaldiWinnerDto {
    return {
      claimId: c.claimId,
      patternId: c.patternId,
      patternLabel: c.patternLabel,
      playerId: c.playerId,
      playerNickname: c.playerNickname,
      ticketId: c.ticketId,
      drawIndex: c.drawIndex,
      rewardCoins: c.rewardCoins,
      rank: c.rank,
      claimedAt: c.claimedAt,
      ...(c.grid ? { grid: c.grid } : {}),
    };
  }

  private toClaimDto(c: ClaimRecord): JaldiPendingClaimDto {
    return {
      claimId: c.claimId,
      patternId: c.patternId,
      patternLabel: c.patternLabel,
      playerId: c.playerId,
      playerNickname: c.playerNickname,
      ticketId: c.ticketId,
      drawIndex: c.drawIndex,
      status: c.status,
      reason: c.reason,
      rewardCoins: c.rewardCoins,
      claimedAt: c.claimedAt,
      ...(c.bogey ? { bogey: true } : {}),
    };
  }
}
