import type { PlayerSessionDto, UserRole } from '@vinodam/shared-types';

export { SESSION_COOKIE_NAME, ADMIN_COOKIE_NAME } from '@vinodam/config';

export function hasRole(session: Pick<PlayerSessionDto, 'role'> | null | undefined, required: UserRole): boolean {
  if (!session) return false;
  if (required === 'guest') return true;
  if (required === 'user') return session.role === 'user' || session.role === 'admin';
  return session.role === 'admin';
}

export function isSessionExpired(expiresAt: string, nowMs: number = Date.now()): boolean {
  const ts = Date.parse(expiresAt);
  return Number.isNaN(ts) || ts <= nowMs;
}

export function isPlayerHost(hostPlayerId: string, playerId: string | null | undefined): boolean {
  return Boolean(playerId && hostPlayerId === playerId);
}
