import crypto from 'node:crypto';
import { createNodeCsprng } from '@vinodam/fairness/node';
import { GameRegistry } from '@vinodam/game-engine';
import { battle2048Module } from '@vinodam/game-battle-2048';
import { carromModule } from '@vinodam/game-carrom';
import { checkersModule } from '@vinodam/game-checkers';
import { chessModule } from '@vinodam/game-chess';
import { connectFourModule } from '@vinodam/game-connect-four';
import { ludoModule } from '@vinodam/game-ludo';
import { mazeRaceModule } from '@vinodam/game-maze-race';
import { quizBattleModule } from '@vinodam/game-quiz-battle';
import { snakeLadderModule } from '@vinodam/game-snake-and-ladder';
import { ticTacToeModule } from '@vinodam/game-tic-tac-toe';
import { wordHuntModule } from '@vinodam/game-word-hunt';
import type { GameId, GenericGameStateDto } from '@vinodam/shared-types';
import type { DataStore, GameRecord } from '../db/store.js';
import { AppError } from '../utils/errors.js';
import type { RoomService } from './roomService.js';

export const turnGameRegistry = new GameRegistry();
turnGameRegistry.register(ticTacToeModule);
turnGameRegistry.register(connectFourModule);
turnGameRegistry.register(ludoModule);
turnGameRegistry.register(snakeLadderModule);
turnGameRegistry.register(carromModule);
turnGameRegistry.register(wordHuntModule);
turnGameRegistry.register(quizBattleModule);
turnGameRegistry.register(mazeRaceModule);
turnGameRegistry.register(battle2048Module);
turnGameRegistry.register(chessModule);
turnGameRegistry.register(checkersModule);

export class TurnGameService {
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
      config: parsed.data as Record<string, unknown>,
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

    return { raw: game, dto: this.toDto(game, hostPlayerId) };
  }

  async applyAction(
    roomCode: string,
    gameId: string,
    playerId: string,
    action: Record<string, unknown>,
  ): Promise<{ raw: GameRecord; dto: GenericGameStateDto }> {
    await this.roomService.assertMember(roomCode, playerId);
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
    let res = mod.applyAction(game.genericState ?? {}, playerId, action, game.config, rng);

    // If a solo room player is playing against a Bot opponent (e.g., Ludo, Snake & Ladder, Carrom), auto-play Bot turns
    let safety = 0;
    while (
      !res.completed &&
      mod.getBotAction &&
      res.currentTurnPlayerId &&
      res.currentTurnPlayerId.startsWith('Bot') &&
      safety < 12
    ) {
      safety++;
      const botId = res.currentTurnPlayerId;
      const botAct = mod.getBotAction(res.state, botId, 'medium', game.config, rng);
      if (!botAct) break;
      const botCheck = mod.validateAction(res.state, botId, botAct, game.config);
      if (!botCheck.valid) break;
      res = mod.applyAction(res.state, botId, botAct, game.config, rng);
    }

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

    if (res.completed) {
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

    return { raw: updated, dto: this.toDto(updated, playerId) };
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
    };
  }
}
