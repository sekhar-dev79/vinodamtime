import crypto from 'node:crypto';
import {
  DEFAULT_USER_PREFERENCES,
  EMOJI_REACTIONS,
  GAME_CATALOG,
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
  SPECTATOR_CODE_LENGTH,
} from '@vinodam/config';
import {
  generateOpaqueToken,
  generateSecureCode,
  hashOpaqueToken,
  hashPasswordScrypt,
  verifyPasswordScrypt,
} from '@vinodam/fairness/node';
import { assertRoomTransition } from '@vinodam/game-engine';
import { calculateRewardPool } from '@vinodam/coin-engine';
import { createDefaultJaldiFiveConfig } from '@vinodam/game-jaldi-five';
import type {
  CoinAccountDto,
  CoinTransactionDto,
  GameId,
  JaldiFiveConfig,
  PlayerSessionDto,
  RoomCoinConfig,
  RoomDto,
  RoomMode,
  SpectatorSnapshotDto,
  UserPreferences,
} from '@vinodam/shared-types';
import { jaldiFiveConfigSchema } from '@vinodam/validation';
import type { AppEnv } from '../config/env.js';
import type { DataStore, RoomRecord, SessionRecord } from '../db/store.js';
import { AppError } from '../utils/errors.js';

export class RoomService {
  constructor(
    private readonly store: DataStore,
    private readonly env: AppEnv,
  ) {}

  async createGuestSession(input: {
    nickname: string;
    avatarId: string;
    preferences?: Partial<UserPreferences>;
  }): Promise<{ session: PlayerSessionDto; token: string }> {
    const token = generateOpaqueToken(32);
    const tokenHash = hashOpaqueToken(token);
    const playerId = `ply_${crypto.randomBytes(10).toString('hex')}`;
    const expiresAt = new Date(Date.now() + this.env.SESSION_TTL_HOURS * 3600_000).toISOString();
    const prefs: UserPreferences = { ...DEFAULT_USER_PREFERENCES, ...input.preferences };

    const rec: SessionRecord = {
      playerId,
      tokenHash,
      nickname: input.nickname.trim(),
      avatarId: input.avatarId,
      role: 'guest',
      preferences: prefs,
      expiresAt,
      revokedAt: null,
    };
    await this.store.createSession(rec);
    return { session: this.toSessionDto(rec), token };
  }

  async resolveSessionToken(token: string | undefined | null): Promise<SessionRecord | null> {
    if (!token || token.length < 16) return null;
    const hash = hashOpaqueToken(token);
    const rec = await this.store.getSessionByTokenHash(hash);
    if (!rec || rec.revokedAt) return null;
    if (Date.parse(rec.expiresAt) <= Date.now()) return null;
    return rec;
  }

  toSessionDto(rec: SessionRecord): PlayerSessionDto {
    return {
      playerId: rec.playerId,
      nickname: rec.nickname,
      avatarId: rec.avatarId,
      role: rec.role,
      isGuest: rec.role === 'guest',
      linkedUserId: rec.linkedUserId,
      preferences: rec.preferences,
      expiresAt: rec.expiresAt,
    };
  }

  async updateProfile(
    session: SessionRecord,
    patch: { nickname?: string; avatarId?: string; preferences?: Partial<UserPreferences> },
  ): Promise<PlayerSessionDto> {
    const nextPrefs = patch.preferences
      ? { ...DEFAULT_USER_PREFERENCES, ...session.preferences, ...patch.preferences }
      : session.preferences;
    const updated = await this.store.updateSession(session.playerId, {
      ...(patch.nickname ? { nickname: patch.nickname.trim() } : {}),
      ...(patch.avatarId ? { avatarId: patch.avatarId } : {}),
      preferences: nextPrefs,
    });
    if (!updated) throw new AppError('NOT_FOUND', 'Session not found.', 404);
    return this.toSessionDto(updated);
  }

  private async generateUniqueRoomCode(): Promise<string> {
    for (let i = 0; i < 20; i++) {
      const code = generateSecureCode(ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH);
      if (!(await this.store.getRoom(code))) return code;
    }
    throw new AppError('INTERNAL_ERROR', 'Unable to allocate room code.', 500);
  }

  private async generateUniqueSpectatorCode(): Promise<string> {
    for (let i = 0; i < 20; i++) {
      const code = generateSecureCode(ROOM_CODE_ALPHABET, SPECTATOR_CODE_LENGTH);
      if (!(await this.store.getRoomBySpectatorCode(code))) return code;
    }
    throw new AppError('INTERNAL_ERROR', 'Unable to allocate spectator code.', 500);
  }

  private async ensureGameEnabled(gameId: GameId): Promise<void> {
    const catalog = GAME_CATALOG.find((g) => g.id === gameId);
    if (!catalog || catalog.status !== 'available') {
      throw new AppError('GAME_UNAVAILABLE', 'This game is coming soon and not yet playable.', 400);
    }
    const availability = await this.store.getGameAvailabilityMap();
    if (availability[gameId] === false) {
      throw new AppError('GAME_DISABLED', 'This game is temporarily disabled by an administrator.', 403);
    }
  }

  async createRoom(
    session: SessionRecord,
    input: {
      name: string;
      mode: RoomMode;
      password?: string;
      maxPlayers: number;
      selectedGameId: GameId;
      coinConfig?: RoomCoinConfig;
    },
  ): Promise<RoomDto> {
    await this.ensureGameEnabled(input.selectedGameId);
    const roomCode = await this.generateUniqueRoomCode();
    const spectatorCode = await this.generateUniqueSpectatorCode();
    const nowIso = new Date().toISOString();
    const expiresAt = new Date(Date.now() + this.env.ROOM_TTL_HOURS * 3600_000).toISOString();
    const coinConfig: RoomCoinConfig = input.coinConfig ?? {
      enabled: true,
      startingCoins: 0,
      resetBetweenRounds: false,
      persistAcrossGames: true,
    };

    const room: RoomRecord = {
      roomCode,
      spectatorCode,
      name: input.name.trim(),
      mode: input.mode,
      hostPlayerId: session.playerId,
      passwordHash: input.password && input.password.length > 0 ? hashPasswordScrypt(input.password) : null,
      status: 'LOBBY',
      locked: false,
      maxPlayers: input.maxPlayers,
      selectedGameId: input.selectedGameId,
      coinConfig,
      pendingConfig:
        input.selectedGameId === 'jaldi-five'
          ? (createDefaultJaldiFiveConfig() as unknown as Record<string, unknown>)
          : null,
      activeGameId: null,
      lastGameId: null,
      stateVersion: 1,
      expiresAt,
      createdAt: nowIso,
    };
    await this.store.createRoom(room);

    await this.store.upsertMembership({
      roomCode,
      playerId: session.playerId,
      nickname: session.nickname,
      avatarId: session.avatarId,
      isReady: true,
      isConnected: true,
      requestedTickets: 1,
      partyWins: 0,
      joinedAt: nowIso,
      removedAt: null,
    });

    await this.allocateInitialCoins(roomCode, session.playerId, coinConfig.enabled ? coinConfig.startingCoins : 0);
    return this.buildRoomDto(roomCode);
  }

  async allocateInitialCoins(roomCode: string, playerId: string, startingCoins: number): Promise<void> {
    const existing = await this.store.getCoinAccount(roomCode, playerId);
    if (existing) return;
    await this.store.upsertCoinAccount({
      roomCode,
      playerId,
      balance: startingCoins,
      reserved: 0,
      version: 1,
    });
    if (startingCoins > 0) {
      await this.store.addCoinTransaction({
        txId: `tx_${crypto.randomBytes(8).toString('hex')}`,
        roomCode,
        gameId: null,
        playerId,
        type: 'INITIAL_ALLOCATION',
        amount: startingCoins,
        balanceAfter: startingCoins,
        idempotencyKey: `init:${roomCode}:${playerId}`,
        meta: { reason: 'Initial room virtual coins' },
        createdAt: new Date().toISOString(),
      });
    }
  }

  async getPublicRoomPreview(roomCode: string) {
    const room = await this.store.getRoom(roomCode);
    if (!room || room.status === 'CLOSED' || Date.parse(room.expiresAt) <= Date.now()) {
      throw new AppError('ROOM_NOT_FOUND', 'Room not found or has expired.', 404);
    }
    const members = await this.store.listMemberships(room.roomCode);
    return {
      roomCode: room.roomCode,
      name: room.name,
      hasPassword: Boolean(room.passwordHash),
      locked: room.locked,
      status: room.status,
      playerCount: members.length,
      maxPlayers: room.maxPlayers,
      isMember: false as const,
    };
  }

  async joinRoom(session: SessionRecord, roomCodeRaw: string, password?: string): Promise<RoomDto> {
    const roomCode = roomCodeRaw.trim().toUpperCase();
    const room = await this.store.getRoom(roomCode);
    if (!room || room.status === 'CLOSED' || Date.parse(room.expiresAt) <= Date.now()) {
      throw new AppError('ROOM_NOT_FOUND', 'Room not found or has expired.', 404);
    }

    const existing = await this.store.getMembership(roomCode, session.playerId);
    if (existing && !existing.removedAt) {
      await this.store.updateMembership(roomCode, session.playerId, {
        nickname: session.nickname,
        avatarId: session.avatarId,
        isConnected: true,
      });
      return this.buildRoomDto(roomCode);
    }

    if (room.locked) {
      throw new AppError('ROOM_LOCKED', 'The host has locked this room.', 403);
    }

    if (room.passwordHash) {
      if (!password || !verifyPasswordScrypt(password, room.passwordHash)) {
        throw new AppError('INVALID_PASSWORD', 'Incorrect room password.', 401);
      }
    }

    const members = await this.store.listMemberships(roomCode);
    if (members.length >= room.maxPlayers) {
      throw new AppError('ROOM_FULL', 'This room is already full.', 409);
    }

    const duplicateNick = members.some(
      (m) => m.nickname.toLowerCase() === session.nickname.trim().toLowerCase(),
    );
    const displayNick = duplicateNick
      ? `${session.nickname.trim().slice(0, 19)}-${crypto.randomInt(10, 99)}`
      : session.nickname.trim();

    await this.store.upsertMembership({
      roomCode,
      playerId: session.playerId,
      nickname: displayNick,
      avatarId: session.avatarId,
      isReady: false,
      isConnected: true,
      requestedTickets: 1,
      partyWins: existing?.partyWins ?? 0,
      joinedAt: new Date().toISOString(),
      removedAt: null,
    });

    await this.allocateInitialCoins(
      roomCode,
      session.playerId,
      room.coinConfig.enabled ? room.coinConfig.startingCoins : 0,
    );

    await this.store.updateRoom(roomCode, { stateVersion: room.stateVersion + 1 });
    return this.buildRoomDto(roomCode);
  }

  async leaveRoom(session: SessionRecord, roomCodeRaw: string): Promise<{ newHostPlayerId: string | null }> {
    const roomCode = roomCodeRaw.trim().toUpperCase();
    const room = await this.store.getRoom(roomCode);
    if (!room) throw new AppError('ROOM_NOT_FOUND', 'Room not found.', 404);

    await this.store.updateMembership(roomCode, session.playerId, {
      removedAt: new Date().toISOString(),
      isConnected: false,
      isReady: false,
    });

    const remaining = await this.store.listMemberships(roomCode);
    let newHostPlayerId: string | null = null;
    if (remaining.length === 0) {
      await this.store.updateRoom(roomCode, { status: 'CLOSED', stateVersion: room.stateVersion + 1 });
    } else if (room.hostPlayerId === session.playerId) {
      newHostPlayerId = remaining[0]!.playerId;
      await this.store.updateRoom(roomCode, {
        hostPlayerId: newHostPlayerId,
        stateVersion: room.stateVersion + 1,
      });
    } else {
      await this.store.updateRoom(roomCode, { stateVersion: room.stateVersion + 1 });
    }
    return { newHostPlayerId };
  }

  async assertMember(roomCodeRaw: string, playerId: string): Promise<RoomRecord> {
    const roomCode = roomCodeRaw.trim().toUpperCase();
    const room = await this.store.getRoom(roomCode);
    if (!room || room.status === 'CLOSED') {
      throw new AppError('ROOM_NOT_FOUND', 'Room not found or closed.', 404);
    }
    const mem = await this.store.getMembership(roomCode, playerId);
    if (!mem || mem.removedAt) {
      throw new AppError('NOT_ROOM_MEMBER', 'You must join this room first.', 403);
    }
    return room;
  }

  async assertHost(roomCodeRaw: string, playerId: string): Promise<RoomRecord> {
    const room = await this.assertMember(roomCodeRaw, playerId);
    if (room.hostPlayerId !== playerId) {
      throw new AppError('HOST_ONLY', 'Only the room host can perform this action.', 403);
    }
    return room;
  }

  async setReady(roomCode: string, playerId: string, isReady: boolean): Promise<RoomDto> {
    const room = await this.assertMember(roomCode, playerId);
    await this.store.updateMembership(room.roomCode, playerId, { isReady });
    await this.store.updateRoom(room.roomCode, { stateVersion: room.stateVersion + 1 });
    return this.buildRoomDto(room.roomCode);
  }

  async setTicketRequest(
    roomCode: string,
    actorPlayerId: string,
    ticketCount: number,
    targetPlayerId?: string,
  ): Promise<RoomDto> {
    const room = await this.assertMember(roomCode, actorPlayerId);
    const targetId = targetPlayerId ?? actorPlayerId;
    if (targetId !== actorPlayerId && room.hostPlayerId !== actorPlayerId) {
      throw new AppError('HOST_ONLY', 'Only the host can adjust another player’s tickets.', 403);
    }
    const targetMember = await this.store.getMembership(room.roomCode, targetId);
    if (!targetMember || targetMember.removedAt) {
      throw new AppError('PLAYER_NOT_FOUND', 'Player is not in this room.', 404);
    }
    const isTargetHost = targetId === room.hostPlayerId;
    const clamped = Math.max(isTargetHost ? 0 : 1, Math.min(5, Math.floor(ticketCount)));
    await this.store.updateMembership(room.roomCode, targetId, { requestedTickets: clamped });

    // Keep pendingConfig.playerTicketOverrides in sync when configuring Jaldi Five
    if (room.selectedGameId === 'jaldi-five' && room.pendingConfig) {
      const prevOverrides =
        room.pendingConfig.playerTicketOverrides &&
        typeof room.pendingConfig.playerTicketOverrides === 'object'
          ? (room.pendingConfig.playerTicketOverrides as Record<string, number>)
          : {};
      await this.store.updateRoom(room.roomCode, {
        pendingConfig: {
          ...room.pendingConfig,
          playerTicketOverrides: { ...prevOverrides, [targetId]: clamped },
        },
        stateVersion: room.stateVersion + 1,
      });
    } else {
      await this.store.updateRoom(room.roomCode, { stateVersion: room.stateVersion + 1 });
    }
    return this.buildRoomDto(room.roomCode);
  }

  async setConnected(roomCode: string, playerId: string, isConnected: boolean): Promise<void> {
    await this.store.updateMembership(roomCode, playerId, { isConnected });
  }

  async kickPlayer(roomCode: string, hostId: string, targetPlayerId: string): Promise<RoomDto> {
    const room = await this.assertHost(roomCode, hostId);
    if (targetPlayerId === hostId) {
      throw new AppError('INVALID_ACTION', 'Host cannot kick themselves.', 400);
    }
    await this.store.updateMembership(room.roomCode, targetPlayerId, {
      removedAt: new Date().toISOString(),
      isConnected: false,
      isReady: false,
    });
    await this.store.updateRoom(room.roomCode, { stateVersion: room.stateVersion + 1 });
    return this.buildRoomDto(room.roomCode);
  }

  async transferHost(roomCode: string, hostId: string, targetPlayerId: string): Promise<RoomDto> {
    const room = await this.assertHost(roomCode, hostId);
    const target = await this.store.getMembership(room.roomCode, targetPlayerId);
    if (!target || target.removedAt) {
      throw new AppError('PLAYER_NOT_FOUND', 'Target player is not in this room.', 404);
    }
    await this.store.updateRoom(room.roomCode, {
      hostPlayerId: targetPlayerId,
      stateVersion: room.stateVersion + 1,
    });
    return this.buildRoomDto(room.roomCode);
  }

  async setRoomLocked(roomCode: string, hostId: string, locked: boolean): Promise<RoomDto> {
    const room = await this.assertHost(roomCode, hostId);
    await this.store.updateRoom(room.roomCode, { locked, stateVersion: room.stateVersion + 1 });
    return this.buildRoomDto(room.roomCode);
  }

  async selectGame(roomCode: string, hostId: string, gameId: GameId): Promise<RoomDto> {
    const room = await this.assertHost(roomCode, hostId);
    if (room.status === 'IN_PROGRESS' || room.status === 'PAUSED') {
      throw new AppError('GAME_ACTIVE', 'Cannot switch games while a game is in progress.', 409);
    }
    await this.ensureGameEnabled(gameId);
    const pendingConfig =
      gameId === 'jaldi-five'
        ? (createDefaultJaldiFiveConfig() as unknown as Record<string, unknown>)
        : {};
    await this.store.updateRoom(room.roomCode, {
      selectedGameId: gameId,
      pendingConfig,
      status: room.status === 'LOBBY' ? 'CONFIGURING' : room.status,
      stateVersion: room.stateVersion + 1,
    });
    return this.buildRoomDto(room.roomCode);
  }

  async configureGame(
    roomCode: string,
    hostId: string,
    gameId: GameId,
    rawConfig: Record<string, unknown>,
  ): Promise<RoomDto> {
    const room = await this.assertHost(roomCode, hostId);
    if (room.status === 'IN_PROGRESS' || room.status === 'PAUSED') {
      throw new AppError('GAME_ACTIVE', 'Rules are locked once the game begins.', 409);
    }
    await this.ensureGameEnabled(gameId);

    let validatedConfig: Record<string, unknown> = rawConfig;
    if (gameId === 'jaldi-five') {
      const parsed = jaldiFiveConfigSchema.safeParse(rawConfig);
      if (!parsed.success) {
        throw new AppError('INVALID_CONFIG', 'Invalid Jaldi Five configuration.', 400, parsed.error.flatten());
      }
      const cfg: JaldiFiveConfig = parsed.data;
      const members = await this.store.listMemberships(room.roomCode);
      const ticketCounts: Record<string, number> = {};
      for (const m of members) {
        if (m.playerId === room.hostPlayerId && cfg.hostMode === 'only_call') {
          ticketCounts[m.playerId] = 0;
        } else {
          const fallback = m.requestedTickets && m.requestedTickets >= 1 ? m.requestedTickets : cfg.ticketsPerPlayer;
          ticketCounts[m.playerId] = cfg.playerTicketOverrides[m.playerId] ?? fallback;
        }
      }
      const effectiveCoinFree = cfg.coinFree || !room.coinConfig.enabled;
      const poolCheck = calculateRewardPool(
        ticketCounts,
        cfg.coinsPerTicket,
        effectiveCoinFree,
        cfg.patterns,
      );
      if (!poolCheck.valid) {
        throw new AppError('INVALID_REWARD_POOL', poolCheck.errors[0] ?? 'Invalid reward distribution.', 400, {
          errors: poolCheck.errors,
          summary: poolCheck,
        });
      }
      validatedConfig = { ...cfg, coinFree: effectiveCoinFree } as unknown as Record<string, unknown>;
    }

    const nextStatus =
      room.status === 'LOBBY' || room.status === 'COMPLETED' ? 'CONFIGURING' : room.status;
    // Changing a second rule while already configuring is not a change of state
    if (nextStatus !== room.status) assertRoomTransition(room.status, nextStatus);
    await this.store.updateRoom(room.roomCode, {
      selectedGameId: gameId,
      pendingConfig: validatedConfig,
      status: nextStatus,
      stateVersion: room.stateVersion + 1,
    });
    return this.buildRoomDto(room.roomCode);
  }

  async prepareRematch(roomCode: string, hostId: string, resetCoins = false): Promise<RoomDto> {
    const room = await this.assertHost(roomCode, hostId);
    if (room.status === 'IN_PROGRESS' || room.status === 'PAUSED') {
      throw new AppError('GAME_ACTIVE', 'End or pause the active game first.', 409);
    }
    const members = await this.store.listMemberships(room.roomCode);
    if (resetCoins && room.coinConfig.enabled) {
      for (const m of members) {
        const startAmt = room.coinConfig.startingCoins;
        await this.store.upsertCoinAccount({
          roomCode: room.roomCode,
          playerId: m.playerId,
          balance: startAmt,
          reserved: 0,
          version: Date.now(),
        });
        await this.store.addCoinTransaction({
          txId: `tx_${crypto.randomBytes(8).toString('hex')}`,
          roomCode: room.roomCode,
          gameId: null,
          playerId: m.playerId,
          type: 'ROOM_RESET',
          amount: 0,
          balanceAfter: startAmt,
          idempotencyKey: `reset:${room.roomCode}:${m.playerId}:${Date.now()}`,
          meta: { reason: 'Host reset room coin balances equally' },
          createdAt: new Date().toISOString(),
        });
      }
    }
    const pendingConfig = room.pendingConfig
      ? { ...room.pendingConfig, distributionConfirmed: false }
      : null;
    await this.store.updateRoom(room.roomCode, {
      status: 'CONFIGURING',
      activeGameId: null,
      pendingConfig,
      stateVersion: room.stateVersion + 1,
    });
    return this.buildRoomDto(room.roomCode);
  }

  getReaction(emojiId: string): { emojiId: string; emoji: string } {
    const found = EMOJI_REACTIONS.find((r) => r.id === emojiId);
    if (!found) throw new AppError('INVALID_EMOJI', 'Unsupported reaction.', 400);
    return { emojiId: found.id, emoji: found.emoji };
  }

  async buildRoomDto(roomCode: string): Promise<RoomDto> {
    const room = await this.store.getRoom(roomCode);
    if (!room) throw new AppError('ROOM_NOT_FOUND', 'Room not found.', 404);
    const members = await this.store.listMemberships(room.roomCode);
    const accounts = await this.store.listCoinAccounts(room.roomCode);
    const accMap = new Map<string, CoinAccountDto>(accounts.map((a) => [a.playerId, a]));

    return {
      roomCode: room.roomCode,
      spectatorCode: room.spectatorCode,
      name: room.name,
      mode: room.mode,
      status: room.status,
      hostPlayerId: room.hostPlayerId,
      locked: room.locked,
      hasPassword: Boolean(room.passwordHash),
      maxPlayers: room.maxPlayers,
      selectedGameId: room.selectedGameId,
      coinConfig: room.coinConfig,
      pendingConfig:
        room.selectedGameId === 'jaldi-five' && room.pendingConfig
          ? {
              ...(createDefaultJaldiFiveConfig() as unknown as Record<string, unknown>),
              ...room.pendingConfig,
              playerTicketOverrides:
                room.pendingConfig.playerTicketOverrides &&
                typeof room.pendingConfig.playerTicketOverrides === 'object'
                  ? room.pendingConfig.playerTicketOverrides
                  : {},
            }
          : room.pendingConfig,
      activeGameId: room.activeGameId,
      lastGameId: room.lastGameId,
      stateVersion: room.stateVersion,
      expiresAt: room.expiresAt,
      createdAt: room.createdAt,
      players: members.map((m) => {
        const acc = accMap.get(m.playerId);
        return {
          playerId: m.playerId,
          nickname: m.nickname,
          avatarId: m.avatarId,
          isHost: m.playerId === room.hostPlayerId,
          isReady: m.isReady,
          isConnected: m.isConnected,
          requestedTickets:
            typeof m.requestedTickets === 'number' && m.requestedTickets >= 0
              ? m.requestedTickets
              : 1,
          coinBalance: acc?.balance ?? 0,
          reservedCoins: acc?.reserved ?? 0,
          partyWins: m.partyWins,
          joinedAt: m.joinedAt,
        };
      }),
    };
  }

  async buildSpectatorSnapshot(spectatorCode: string): Promise<SpectatorSnapshotDto> {
    const room = await this.store.getRoomBySpectatorCode(spectatorCode);
    if (!room || room.status === 'CLOSED') {
      throw new AppError('SPECTATE_NOT_FOUND', 'Spectator display code not found.', 404);
    }
    const members = await this.store.listMemberships(room.roomCode);
    const gameId = room.activeGameId ?? room.lastGameId;
    const game = gameId ? await this.store.getGame(gameId) : null;

    if (!game || game.gameType !== 'jaldi-five') {
      return {
        roomCode: room.roomCode,
        roomName: room.name,
        status: room.status,
        gameType: room.selectedGameId,
        playerCount: members.length,
        totalTickets: 0,
        currentNumber: null,
        drawnNumbers: [],
        remainingCount: 90,
        totalPool: 0,
        patterns: [],
        winners: [],
        fairnessMasterCommitment: null,
        stateVersion: room.stateVersion,
      };
    }

    const cfg = game.config as unknown as JaldiFiveConfig;
    const claims = await this.store.listClaims(game.gameId);
    const accepted = claims.filter((c) => c.status === 'accepted');
    const claimedSet = new Set(accepted.map((c) => c.patternId));
    const tickets = await this.store.listTickets(game.gameId);
    const fairness = await this.store.getFairness(game.gameId);

    return {
      roomCode: room.roomCode,
      roomName: room.name,
      status: room.status,
      gameType: game.gameType,
      playerCount: members.length,
      totalTickets: tickets.length,
      currentNumber:
        game.drawnNumbers.length > 0 ? game.drawnNumbers[game.drawnNumbers.length - 1]! : null,
      drawnNumbers: game.drawnNumbers,
      remainingCount: 90 - game.drawnNumbers.length,
      totalPool: game.totalPool,
      patterns: cfg.patterns
        .filter((p) => p.enabled)
        .map((p) => ({
          id: p.id,
          label: p.label,
          rewardCoins: p.rewardCoins,
          claimed: claimedSet.has(p.id),
        })),
      winners: accepted.map((c) => ({
        patternLabel: c.patternLabel,
        playerNickname: c.playerNickname,
        rewardCoins: c.rewardCoins,
        drawIndex: c.drawIndex,
      })),
      fairnessMasterCommitment: fairness?.masterCommitment ?? null,
      stateVersion: game.stateVersion,
    };
  }

  async getRoomLedger(
    roomCode: string,
    playerId: string,
  ): Promise<{ accounts: CoinAccountDto[]; transactions: CoinTransactionDto[] }> {
    const room = await this.assertMember(roomCode, playerId);
    const accounts = await this.store.listCoinAccounts(room.roomCode);
    const transactions = await this.store.listCoinTransactions(room.roomCode);
    return { accounts, transactions };
  }
}
