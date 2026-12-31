import type { GenericGameStateDto } from '@vinodam/shared-types';

/**
 * The same position reaches a player more than once: as the answer to their own move, and as the news to the whole
 * room. A copy must not look like a new position, or the board would drop the move it is busy showing.
 */
export function newerGame(now: GenericGameStateDto | null, next: GenericGameStateDto | null): GenericGameStateDto | null {
  if (!now || !next || now.gameId !== next.gameId) return next;
  if (next.stateVersion < now.stateVersion) return now;
  return next.stateVersion === now.stateVersion ? { ...next, state: now.state } : next;
}
