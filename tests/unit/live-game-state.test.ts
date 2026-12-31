import { describe, expect, it } from 'vitest';
import { newerGame } from '../../apps/web/src/state/newerGame.js';
import type { GenericGameStateDto } from '../../packages/shared-types/src/index.js';

const dto = (stateVersion: number, over: Partial<GenericGameStateDto> = {}) => ({ gameId: 'g1', stateVersion, state: { shots: stateVersion }, turnEndsAt: null, ...over }) as GenericGameStateDto;

describe('positions arriving from the server', () => {
  it('sees the answer to a move and the news of it as one position', () => {
    const news = dto(4);
    const answer = newerGame(news, dto(4, { turnEndsAt: 99 }))!;
    // Boards start a move over when this object changes
    expect(answer.state).toBe(news.state);
    expect(answer.turnEndsAt).toBe(99);
  });
  it('moves on to a newer one, never back to an older one', () => {
    const now = dto(4);
    expect(newerGame(now, dto(5))!.state).toEqual({ shots: 5 });
    expect(newerGame(now, dto(3))).toBe(now);
  });
  it('always takes another match, or none', () => {
    const next = dto(0, { gameId: 'g2' });
    expect(newerGame(dto(9), next)).toBe(next);
    expect(newerGame(dto(9), null)).toBeNull();
    expect(newerGame(null, next)).toBe(next);
  });
});
