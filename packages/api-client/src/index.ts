import type {
  AccountDto,
  ApiResponse,
  CoinAccountDto,
  CoinTransactionDto,
  FairnessRevealDto,
  GameCatalogItem,
  GameId,
  GameResultDto,
  LeaderboardDto,
  PlayDto,
  PlayerSessionDto,
  ProfileDto,
  PublicProfileDto,
  RankMetric,
  RankPeriod,
  SiteStatsDto,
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

export interface SignedIn {
  session: PlayerSessionDto;
  token: string;
  profile: ProfileDto;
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

    let res: Response | null = null;
    let lastError: unknown = null;
    const method = (init.method ?? 'GET').toUpperCase();
    // Retry once on transient network / free-tier cold-start failures for idempotent or guest bootstrap calls
    const maxAttempts = method === 'GET' || path === '/auth/guest' ? 2 : 1;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 35_000);
        try {
          res = await fetch(`${this.baseUrl}${path}`, {
            ...init,
            headers,
            credentials: 'include',
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timer);
        }
        break;
      } catch (err) {
        lastError = err;
        if (attempt < maxAttempts) {
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
    }

    if (!res) {
      throw new ApiClientError(
        'BACKEND_UNAVAILABLE',
        'Cannot reach the live multiplayer server right now. If using free hosting, it may be waking up (~30s) — please try again in a moment.',
        0,
        lastError instanceof Error ? lastError.message : undefined,
      );
    }

    const contentType = res.headers.get('content-type') ?? '';
    const json = contentType.includes('application/json')
      ? ((await res.json().catch(() => null)) as ApiResponse<T> | null)
      : null;
    if (!json && !contentType.includes('application/json')) {
      throw new ApiClientError(
        'BACKEND_UNAVAILABLE',
        'Live multiplayer backend is not connected on this deployment yet. Solo & Offline games work right now — connect apps/server (VITE_API_URL / VITE_SOCKET_URL) to enable online rooms.',
        res.status,
      );
    }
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

  register(input: {
    username: string;
    password: string;
    displayName: string;
    avatarId: string;
    showOnRanks: boolean;
    preferences?: Partial<UserPreferences>;
  }): Promise<SignedIn & { recoveryCode: string }> {
    return this.request('/auth/register', { method: 'POST', body: JSON.stringify(input) });
  }

  login(username: string, password: string): Promise<SignedIn> {
    return this.request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
  }

  recover(username: string, recoveryCode: string, newPassword: string): Promise<SignedIn & { recoveryCode: string }> {
    return this.request('/auth/recover', { method: 'POST', body: JSON.stringify({ username, recoveryCode, newPassword }) });
  }

  getProfile(): Promise<ProfileDto> {
    return this.request('/me');
  }

  updateAccount(patch: Partial<Pick<AccountDto, 'displayName' | 'avatarId' | 'banner' | 'title' | 'favoriteGameId' | 'favoriteGames' | 'showOnRanks'>>): Promise<ProfileDto> {
    return this.request('/me', { method: 'PATCH', body: JSON.stringify(patch) });
  }

  listPlays(before?: string): Promise<PlayDto[]> {
    return this.request(`/me/plays${before ? `?before=${encodeURIComponent(before)}` : ''}`);
  }

  sendPlays(plays: PlayDto[]): Promise<{ profile: ProfileDto; counted: string[] }> {
    return this.request('/me/plays', {
      method: 'POST',
      body: JSON.stringify({ plays, tzOffset: new Date().getTimezoneOffset(), sentAt: new Date().toISOString() }),
    });
  }

  changePassword(current: string, next: string): Promise<{ changed: boolean }> {
    return this.request('/me/password', { method: 'POST', body: JSON.stringify({ current, next }) });
  }

  newRecoveryCode(password: string): Promise<{ recoveryCode: string }> {
    return this.request('/me/recovery-code', { method: 'POST', body: JSON.stringify({ password }) });
  }

  signOutOthers(): Promise<{ signedOut: boolean }> {
    return this.request('/me/sign-out-others', { method: 'POST' });
  }

  deleteAccount(password: string): Promise<{ deleted: boolean }> {
    return this.request('/me/delete', { method: 'POST', body: JSON.stringify({ password }) });
  }

  getLeaderboard(q: { metric: RankMetric; period: RankPeriod; game?: GameId; variant?: string; day?: string }): Promise<LeaderboardDto> {
    return this.request(`/leaderboards?metric=${q.metric}&period=${q.period}${q.game ? `&game=${q.game}` : ''}${q.variant ? `&variant=${encodeURIComponent(q.variant)}` : ''}${q.day ? `&day=${q.day}` : ''}`);
  }

  getSiteStats(days = 30): Promise<SiteStatsDto> {
    return this.request(`/stats/site?days=${days}`);
  }

  /** The admin page. The key comes from typing the password again and opens it for a few hours. */
  enterAdmin(password: string): Promise<{ key: string; expiresAt: string }> {
    return this.request('/admin/enter', { method: 'POST', body: JSON.stringify({ password }) });
  }

  admin<T>(key: string, path: string, change?: { method: 'POST' | 'PATCH'; body?: unknown }): Promise<T> {
    return this.request(`/admin${path}`, { headers: { 'X-Admin-Key': key }, ...(change ? { method: change.method, body: JSON.stringify(change.body ?? {}) } : {}) });
  }

  getPlayer(username: string): Promise<PublicProfileDto> {
    return this.request(`/players/${encodeURIComponent(username)}`);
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
