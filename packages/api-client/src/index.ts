import type {
  ApiResponse,
  CoinAccountDto,
  CoinTransactionDto,
  FairnessRevealDto,
  GameCatalogItem,
  GameId,
  GameResultDto,
  PlayerSessionDto,
  RoomCoinConfig,
  RoomDto,
  RoomMode,
  SpectatorSnapshotDto,
  UserPreferences,
} from '@vinodam/shared-types';

export class ApiClientError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiClientError';
  }
}

export class VinodamApiClient {
  private bearerToken: string | null = null;

  constructor(private readonly baseUrl: string) {}

  setToken(token: string | null): void {
    this.bearerToken = token;
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(init.headers as Record<string, string> | undefined),
    };
    if (this.bearerToken) {
      headers.Authorization = `Bearer ${this.bearerToken}`;
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
      credentials: 'include',
    });

    const json = (await res.json().catch(() => null)) as ApiResponse<T> | null;
    if (!res.ok || !json || !json.ok) {
      const err = json && !json.ok ? json.error : { code: 'NETWORK_ERROR', message: 'Request failed.' };
      throw new ApiClientError(err.code, err.message, res.status, err.details);
    }
    return json.data;
  }

  getHealth(): Promise<{ status: string; storageMode: string; uptimeSec: number; gamesCount: number }> {
    return this.request('/health');
  }

  listGames(): Promise<GameCatalogItem[]> {
    return this.request('/games');
  }

  createGuestSession(input: {
    nickname: string;
    avatarId: string;
    preferences?: Partial<UserPreferences>;
  }): Promise<{ session: PlayerSessionDto; token: string }> {
    return this.request('/auth/guest', { method: 'POST', body: JSON.stringify(input) });
  }

  getSession(): Promise<PlayerSessionDto> {
    return this.request('/auth/session');
  }

  updateProfile(input: {
    nickname?: string;
    avatarId?: string;
    preferences?: Partial<UserPreferences>;
  }): Promise<PlayerSessionDto> {
    return this.request('/auth/profile', { method: 'PATCH', body: JSON.stringify(input) });
  }

  logout(): Promise<{ loggedOut: boolean }> {
    return this.request('/auth/logout', { method: 'POST' });
  }

  createRoom(input: {
    name: string;
    mode: RoomMode;
    password?: string;
    maxPlayers: number;
    selectedGameId: GameId;
    coinConfig?: RoomCoinConfig;
  }): Promise<RoomDto> {
    return this.request('/rooms', { method: 'POST', body: JSON.stringify(input) });
  }

  getRoom(roomCode: string): Promise<RoomDto | { roomCode: string; name: string; hasPassword: boolean; status: string; playerCount: number; maxPlayers: number; isMember: false }> {
    return this.request(`/rooms/${encodeURIComponent(roomCode)}`);
  }

  joinRoom(roomCode: string, password?: string): Promise<RoomDto> {
    return this.request(`/rooms/${encodeURIComponent(roomCode)}/join`, {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
  }

  leaveRoom(roomCode: string): Promise<{ left: boolean }> {
    return this.request(`/rooms/${encodeURIComponent(roomCode)}/leave`, { method: 'POST' });
  }

  getSpectatorSnapshot(spectatorCode: string): Promise<SpectatorSnapshotDto> {
    return this.request(`/spectate/${encodeURIComponent(spectatorCode)}`);
  }

  getGameResults(gameId: string): Promise<GameResultDto> {
    return this.request(`/results/${encodeURIComponent(gameId)}`);
  }

  getFairnessProof(gameId: string): Promise<FairnessRevealDto> {
    return this.request(`/fairness/${encodeURIComponent(gameId)}`);
  }

  getRoomLedger(roomCode: string): Promise<{ accounts: CoinAccountDto[]; transactions: CoinTransactionDto[] }> {
    return this.request(`/ledger/${encodeURIComponent(roomCode)}`);
  }

  submitFeedback(input: {
    category: 'bug' | 'suggestion' | 'fairness' | 'accessibility' | 'other';
    message: string;
    contactEmail?: string;
  }): Promise<{ reportId: string }> {
    return this.request('/feedback', { method: 'POST', body: JSON.stringify(input) });
  }
}
