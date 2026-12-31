import crypto from 'node:crypto';
import { createNodeCsprng } from '@vinodam/fairness/node';
import { GameRegistry } from '@vinodam/game-engine';
import { battle2048Module } from '@vinodam/game-battle-2048';
import { carromModule } from '@vinodam/game-carrom';
import { checkersModule } from '@vinodam/game-checkers';
import { chessModule } from '@vinodam/game-chess';
import { connectFourModule } from '@vinodam/game-connect-four';
import { addInk, drawGuessModule, type DrawGuessState, type InkMark, type InkOp } from '@vinodam/game-draw-guess';
import { lastCardModule } from '@vinodam/game-last-card';
import { ludoModule } from '@vinodam/game-ludo';
import { mazeRaceModule } from '@vinodam/game-maze-race';
import { morrisModule } from '@vinodam/game-morris';
import { poolModule } from '@vinodam/game-pool';
import { quizBattleModule } from '@vinodam/game-quiz-battle';
import { reversiModule } from '@vinodam/game-reversi';
import { snakeLadderModule } from '@vinodam/game-snake-and-ladder';
import { ticTacToeModule } from '@vinodam/game-tic-tac-toe';
import { ashtaChammaModule } from '@vinodam/game-ashta-chamma';
import { vamanaModule } from '@vinodam/game-vamana';
import { wordHuntModule } from '@vinodam/game-word-hunt';
import type { GameId, GenericGameStateDto } from '@vinodam/shared-types';
import type { DataStore, GameRecord } from '../db/store.js';
import { AppError } from '../utils/errors.js';
import type { OnlineResult } from './accountService.js';
import type { RoomService } from './roomService.js';

export const turnGameRegistry = new GameRegistry();
turnGameRegistry.register(ticTacToeModule);
turnGameRegistry.register(connectFourModule);
turnGameRegistry.register(ludoModule);
turnGameRegistry.register(ashtaChammaModule);
turnGameRegistry.register(snakeLadderModule);
turnGameRegistry.register(carromModule);
turnGameRegistry.register(wordHuntModule);
turnGameRegistry.register(quizBattleModule);
turnGameRegistry.register(mazeRaceModule);
turnGameRegistry.register(battle2048Module);
turnGameRegistry.register(chessModule);
turnGameRegistry.register(checkersModule);
turnGameRegistry.register(morrisModule);
turnGameRegistry.register(reversiModule);
turnGameRegistry.register(vamanaModule);
turnGameRegistry.register(lastCardModule);
turnGameRegistry.register(poolModule);
turnGameRegistry.register(drawGuessModule);

/** How long a player who drops out is waited for before the computer moves for them */
const AWAY_GRACE_MS = 20_000;
/** Bots move at a human pace, and slowly enough for the last move to be seen */
const BOT_PAUSE_MS: Partial<Record<GameId, number>> = { carrom: 3600, ludo: 1500, 'ashta-chamma': 1700, 'snake-and-ladder': 2300, '8-ball-pool': 5000, 'vamana-guntalu': 3400, 'last-card': 1500, reversi: 1300 };
const turnSecondsOf = (config: Record<string, unknown> | null | undefined): number => {
  const n = Number(config?.turnSeconds);
  return Number.isFinite(n) && n > 0 ? Math.min(180, Math.max(10, Math.round(n))) : 0;
};
const isBot = (playerId: string) => playerId.startsWith('Bot');

export class TurnGameService {
  private readonly locks = new Map<string, Promise<unknown>>();
  private readonly turns = new Map<string, { timer: ReturnType<typeof setTimeout>; why: 'bot' | 'away' | 'clock'; endsAt: number | null }>();
  private readonly standIns = new Map<string, Set<string>>();
  /** What has been drawn on the current sheet of each drawing game. It is worth nothing after the turn, so it is never stored. */
  private readonly sheets = new Map<string, { roomCode: string; turn: number; drawerId: string | null; marks: InkMark[] }>();
  /** Called after a move that no player asked for */
  onAutoMove: (game: GameRecord) => Promise<void> = async () => {};
  /** Called once for every game played to its end */
  onFinished: (result: OnlineResult) => void = () => {};

  constructor(
    private readonly store: DataStore,
    private readonly roomService: RoomService,
  ) {}

  supports(gameId: GameId): boolean {
    return turnGameRegistry.has(gameId);
  }

  needsPerPlayerSanitization(gameId: GameId): boolean {
    return Boolean(turnGameRegistry.get(gameId)?.sanitizeStateForPlayer);
  }

  async startGame(roomCode: string, hostPlayerId: string): Promise<{ raw: GameRecord; dto: GenericGameStateDto }> {
    const room = await this.roomService.assertHost(roomCode, hostPlayerId);
    const mod = turnGameRegistry.get(room.selectedGameId);
    if (!mod) throw new AppError('UNSUPPORTED_GAME', 'This game is not configured for room play.', 400);
    const members = await this.store.listMemberships(room.roomCode);
    if (members.length < mod.minPlayers) {
      throw new AppError('NOT_ENOUGH_PLAYERS', `Need at least ${mod.minPlayers} players to start ${mod.name}.`, 400);
    }

    const parsed = mod.configSchema.safeParse(room.pendingConfig ?? mod.defaultConfig);
    if (!parsed.success) {
      throw new AppError('INVALID_CONFIG', 'Invalid game configuration.', 400, parsed.error.flatten());
    }

    const selectedPlayers = members.slice(0, mod.maxPlayers).map((m) => m.playerId);
    const nowIso = new Date().toISOString();
    const { state, currentTurnPlayerId } = mod.createInitialState(parsed.data, {
      playerIds: selectedPlayers,
      rng: createNodeCsprng(),
      nowIso,
    });

    const gameId = `tg_${crypto.randomBytes(8).toString('hex')}`;
    const stateOrder = (state as { playerOrder?: string[] }).playerOrder;
    const game: GameRecord = {
      gameId,
      roomCode: room.roomCode,
      gameType: room.selectedGameId,
      gameVersion: mod.version,
      status: 'IN_PROGRESS',
      config: { ...(parsed.data as Record<string, unknown>), turnSeconds: turnSecondsOf(room.pendingConfig) },
      genericState: state as Record<string, unknown>,
      sequence: [],
      nonce: '',
      drawnNumbers: [],
      totalPool: 0,
      allocatedPool: 0,
      distributedCoins: 0,
      contributionsByPlayer: {},
      startingBalancesByPlayer: {},
      callingMode: 'manual',
      autoIntervalSeconds: 8,
      voiceEnabled: false,
      voiceLocale: 'en',
      timerGeneration: 0,
      duplicateDrawsPrevented: 0,
      stateVersion: 1,
      pausedAt: null,
      startedAt: nowIso,
      completedAt: null,
      playerOrder: Array.isArray(stateOrder) ? stateOrder : selectedPlayers,
      currentTurnPlayerId,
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

    this.turnSheet(game);
    await this.schedule(game);
    return { raw: game, dto: this.toDto(game, hostPlayerId) };
  }

  async applyAction(
    roomCode: string,
    gameId: string,
    playerId: string,
    action: Record<string, unknown>,
  ): Promise<{ raw: GameRecord; dto: GenericGameStateDto }> {
    await this.roomService.assertMember(roomCode, playerId);
    return this.withGameLock(gameId, () => this.applyLocked(roomCode, gameId, playerId, action));
  }

  private async applyLocked(
    roomCode: string,
    gameId: string,
    playerId: string,
    action: Record<string, unknown>,
  ): Promise<{ raw: GameRecord; dto: GenericGameStateDto }> {
    const game = await this.store.getGame(gameId);
    if (!game || game.roomCode !== roomCode.toUpperCase()) {
      throw new AppError('GAME_NOT_FOUND', 'Game not found.', 404);
    }
    if (game.status !== 'IN_PROGRESS') {
      throw new AppError('GAME_NOT_ACTIVE', 'This game is not active.', 409);
    }
    const mod = turnGameRegistry.get(game.gameType);
    if (!mod) throw new AppError('UNSUPPORTED_GAME', 'Unsupported game type.', 400);

    const check = mod.validateAction(game.genericState ?? {}, playerId, action, game.config);
    if (!check.valid) {
      throw new AppError('INVALID_MOVE', check.reason ?? 'Invalid move.', 400);
    }

    const rng = createNodeCsprng();
    const res = mod.applyAction(game.genericState ?? {}, playerId, action, game.config, rng, Date.now());
    const updated = await this.save(game, res);
    // Talking to the other player (a draw offer, say) while it is someone's move does not restart their clock
    const running = this.turns.get(gameId);
    const aside = running?.why === 'clock' && res.currentTurnPlayerId === game.currentTurnPlayerId && /^(offer|answer)-/.test(String(action.type));
    await this.schedule(updated, aside ? running!.endsAt : null);
    return { raw: updated, dto: this.toDto(updated, playerId) };
  }

  private async save(
    game: GameRecord,
    res: { state: unknown; currentTurnPlayerId: string | null; winnerPlayerIds: string[]; isDraw: boolean; completed: boolean },
  ): Promise<GameRecord> {
    const gameId = game.gameId;
    const nowIso = new Date().toISOString();
    const updated = (await this.store.updateGame(gameId, {
      genericState: res.state as Record<string, unknown>,
      currentTurnPlayerId: res.currentTurnPlayerId,
      winnerPlayerIds: res.winnerPlayerIds,
      isDraw: res.isDraw,
      status: res.completed ? 'COMPLETED' : 'IN_PROGRESS',
      completedAt: res.completed ? nowIso : null,
      stateVersion: game.stateVersion + 1,
    }))!;

    this.turnSheet(updated);
    if (res.completed) {
      const away = this.standIns.get(gameId);
      this.onFinished({
        gameId,
        gameType: game.gameType,
        startedAt: game.startedAt,
        completedAt: nowIso,
        players: game.playerOrder.map((playerId) => {
          const won = res.winnerPlayerIds.includes(playerId);
          // Nobody wins, or draws, a game the computer finished for them
          const kind = away?.has(playerId) ? (won || res.isDraw ? 'done' : 'loss') : res.isDraw ? 'draw' : won ? 'win' : 'loss';
          return { playerId, kind, isBot: isBot(playerId) };
        }),
      });
      this.standIns.delete(gameId);
      for (const pid of res.winnerPlayerIds) {
        const m = await this.store.getMembership(game.roomCode, pid);
        if (m) await this.store.updateMembership(game.roomCode, pid, { partyWins: m.partyWins + 1 });
      }
      const room = await this.store.getRoom(game.roomCode);
      if (room) {
        await this.store.updateRoom(room.roomCode, {
          status: 'COMPLETED',
          activeGameId: null,
          lastGameId: gameId,
          stateVersion: room.stateVersion + 1,
        });
      }
    }

    return updated;
  }

  /** A new drawing starts on a clean sheet, and only while the time runs may its drawer add to it */
  private turnSheet(game: GameRecord): void {
    if (game.gameType !== 'draw-and-guess') return;
    if (game.status !== 'IN_PROGRESS') { this.sheets.delete(game.gameId); return; }
    const s = game.genericState as unknown as DrawGuessState;
    const now = this.sheets.get(game.gameId);
    this.sheets.set(game.gameId, { roomCode: game.roomCode, turn: s.turn, drawerId: s.phase === 'draw' ? s.drawerId : null, marks: now?.turn === s.turn ? now.marks : [] });
  }
  private async sheetOf(roomCode: string, gameId: string) {
    if (!this.sheets.has(gameId)) {
      // The server may have been restarted in the middle of a match
      const game = await this.store.getGame(gameId);
      if (game) this.turnSheet(game);
    }
    const sheet = this.sheets.get(gameId);
    return sheet?.roomCode === roomCode.toUpperCase() ? sheet : null;
  }
  /** Adds ink from the one drawing. False when it is not theirs to draw, or too late. */
  async addInk(roomCode: string, gameId: string, playerId: string, turn: number, ops: InkOp[]): Promise<boolean> {
    const sheet = await this.sheetOf(roomCode, gameId);
    if (!sheet || sheet.turn !== turn || sheet.drawerId !== playerId) return false;
    for (const op of ops) sheet.marks = addInk(sheet.marks, op);
    return true;
  }
  async readSheet(roomCode: string, gameId: string, playerId: string): Promise<{ turn: number; marks: InkMark[] }> {
    await this.roomService.assertMember(roomCode, playerId);
    const sheet = await this.sheetOf(roomCode, gameId);
    return { turn: sheet?.turn ?? 0, marks: sheet?.marks ?? [] };
  }

  /** Who the table is waiting for, and why it will not wait forever */
  private async waitingFor(game: GameRecord): Promise<{ why: 'bot' | 'away' | 'clock'; delay: number } | null> {
    const turn = game.currentTurnPlayerId;
    const mod = turnGameRegistry.get(game.gameType);
    const ends = mod?.deadline?.(game.genericState ?? {}) ?? null;
    if (game.status !== 'IN_PROGRESS' || (ends === null && (!turn || !mod?.getBotAction))) return null;
    const members = await this.store.listMemberships(game.roomCode);
    // Nobody is watching: leave the table exactly as it is
    if (!members.some((m) => m.isConnected && game.playerOrder.includes(m.playerId))) return null;
    if (ends !== null) return { why: 'clock', delay: Math.max(0, ends - Date.now()) };
    if (!turn) return null;
    // A finished round stays up long enough to be seen
    // A carrom shot says how long its discs were moving. Nobody's time runs while they are only watching.
    const rolled = game.gameType === 'carrom' ? (game.genericState?.lastShot as { ms?: number } | null)?.ms : undefined;
    const pause = game.genericState?.roundResult ? 2600 : rolled !== undefined ? rolled + 1700 : BOT_PAUSE_MS[game.gameType] ?? 1000;
    if (isBot(turn)) return { why: 'bot', delay: pause };
    if (!members.find((m) => m.playerId === turn)?.isConnected) {
      // Wait once for someone who drops out, then keep the game moving until they return
      return { why: 'away', delay: this.standIns.get(game.gameId)?.has(turn) ? pause : AWAY_GRACE_MS };
    }
    const seconds = Number(game.config.turnSeconds) || 0;
    return seconds > 0 ? { why: 'clock', delay: seconds * 1000 + (rolled !== undefined ? rolled + 700 : 0) } : null;
  }

  /** Line up the next move that nobody will make by hand: a bot's, or one for a player who is away or out of time */
  async schedule(game: GameRecord, endsAt: number | null = null): Promise<void> {
    const wait = await this.waitingFor(game);
    if (wait && endsAt !== null) wait.delay = Math.max(0, endsAt - Date.now());
    this.clearTurn(game.gameId);
    if (!wait) return;
    const timer = setTimeout(() => void this.standIn(game.gameId, game.stateVersion, game.currentTurnPlayerId).catch(() => {}), wait.delay);
    timer.unref();
    this.turns.set(game.gameId, { timer, why: wait.why, endsAt: wait.why === 'bot' ? null : Date.now() + wait.delay });
  }

  private async standIn(gameId: string, version: number, turn: string | null): Promise<void> {
    await this.withGameLock(gameId, async () => {
      const game = await this.store.getGame(gameId);
      if (!game || game.stateVersion !== version || game.status !== 'IN_PROGRESS' || game.currentTurnPlayerId !== turn) return;
      const mod = turnGameRegistry.get(game.gameType)!;
      if (turn === null) {
        const updated = await this.save(game, mod.onDeadline!(game.genericState ?? {}, game.config, Date.now()));
        await this.schedule(updated);
        await this.onAutoMove(updated);
        return;
      }
      const rng = createNodeCsprng();
      const action = mod.getBotAction!(game.genericState ?? {}, turn, 'medium', game.config, rng);
      if (!action || !mod.validateAction(game.genericState ?? {}, turn, action, game.config).valid) return;
      if (!isBot(turn)) {
        const member = await this.store.getMembership(game.roomCode, turn);
        if (!member?.isConnected) this.standIns.set(gameId, new Set([...(this.standIns.get(gameId) ?? []), turn]));
      }
      const updated = await this.save(game, mod.applyAction(game.genericState ?? {}, turn, action, game.config, rng));
      await this.schedule(updated);
      await this.onAutoMove(updated);
    });
  }

  /** Someone left or came back. Returns the running game when what it waits for has changed. */
  async presenceChanged(roomCode: string, playerId: string, isConnected: boolean): Promise<GameRecord | null> {
    const room = await this.store.getRoom(roomCode);
    const game = room?.activeGameId ? await this.store.getGame(room.activeGameId) : null;
    if (!game || !this.supports(game.gameType)) return null;
    if (isConnected) this.standIns.get(game.gameId)?.delete(playerId);
    // Keep a clock that is already running, so reloading the page never buys extra time
    if ((await this.waitingFor(game))?.why === this.turns.get(game.gameId)?.why) return null;
    await this.schedule(game);
    return game;
  }

  private clearTurn(gameId: string): void {
    const t = this.turns.get(gameId);
    if (t) clearTimeout(t.timer);
    this.turns.delete(gameId);
  }

  dispose(): void {
    for (const id of [...this.turns.keys()]) this.clearTurn(id);
  }

  private async withGameLock<T>(gameId: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.locks.get(gameId) ?? Promise.resolve();
    const run = prev.catch(() => {}).then(fn);
    this.locks.set(gameId, run);
    try {
      return await run;
    } finally {
      if (this.locks.get(gameId) === run) this.locks.delete(gameId);
    }
  }

  toDto(game: GameRecord, viewerPlayerId?: string): GenericGameStateDto {
    const mod = turnGameRegistry.get(game.gameType);
    const projectedState =
      mod?.sanitizeStateForPlayer && viewerPlayerId
        ? (mod.sanitizeStateForPlayer(game.genericState ?? {}, viewerPlayerId) as Record<string, unknown>)
        : (game.genericState ?? {});

    return {
      gameId: game.gameId,
      roomCode: game.roomCode,
      gameType: game.gameType,
      gameVersion: game.gameVersion,
      status: game.status,
      state: projectedState,
      currentTurnPlayerId: game.currentTurnPlayerId,
      playerOrder: game.playerOrder,
      winnerPlayerIds: game.winnerPlayerIds,
      isDraw: game.isDraw,
      stateVersion: game.stateVersion,
      startedAt: game.startedAt,
      completedAt: game.completedAt,
      turnEndsAt: this.turns.get(game.gameId)?.endsAt ?? null,
      awayPlayerIds: [...(this.standIns.get(game.gameId) ?? [])],
      serverNow: Date.now(),
    };
  }
}
