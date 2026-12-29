import { describe, expect, it } from 'vitest';
import { battle2048Module } from '../../packages/games/battle-2048/src/index';
import { rebuildTiles, slideTiles, type SlidingTile } from '../../apps/web/src/games/slideTiles';
import { applyOutcome, recentGameIds, type GameRecord } from '../../apps/web/src/stage/records';

const AT = '2026-01-01T00:00:00.000Z';

describe('personal records', () => {
  it('extends a streak on wins, ignores draws and resets on a loss', () => {
    let record: GameRecord | undefined;
    const play = (kind: 'win' | 'loss' | 'draw') => {
      record = applyOutcome(record, kind, 'Hard', undefined, AT).record;
      return record.streak;
    };
    expect([play('win'), play('win'), play('draw'), play('loss'), play('win')]).toEqual([1, 2, 2, 0, 1]);
    expect(record).toMatchObject({ plays: 5, wins: 3, losses: 1, bestStreak: 2 });
  });

  it('keeps bests apart per variant and respects the scoring direction', () => {
    const time = (value: number) => ({ value, label: `${value}ms`, better: 'low' as const });
    const first = applyOutcome(undefined, 'done', 'Easy', time(900), AT);
    expect(first.isNewBest).toBe(false); // nothing to beat yet
    const slower = applyOutcome(first.record, 'done', 'Easy', time(1200), AT);
    expect(slower.isNewBest).toBe(false);
    expect(slower.record.best.Easy?.value).toBe(900);
    const faster = applyOutcome(slower.record, 'done', 'Easy', time(700), AT);
    expect(faster.isNewBest).toBe(true);
    const otherVariant = applyOutcome(faster.record, 'done', 'Hard', time(5000), AT);
    expect(otherVariant.record.best).toEqual({
      Easy: { value: 700, label: '700ms' },
      Hard: { value: 5000, label: '5000ms' },
    });
  });

  it('lists the most recently played games first', () => {
    const at = (lastPlayedAt: string) => applyOutcome(undefined, 'done', 'x', undefined, lastPlayedAt).record;
    expect(recentGameIds({ chess: at('2026-01-01'), ludo: at('2026-01-03'), carrom: at('2026-01-02') }, 2)).toEqual(['ludo', 'carrom']);
  });
});

describe('2048 tile tracking', () => {
  const visible = (tiles: ReadonlyArray<SlidingTile>) => {
    const grid = Array<number>(16).fill(0);
    for (const t of tiles) if (!t.ghost) grid[t.idx] = t.val;
    return grid;
  };

  it('follows the engine exactly through whole games without losing tile identity', () => {
    let seed = 7;
    const rng = {
      int: (min: number, max: number) => {
        seed = (seed * 48271) % 2147483647;
        return min + (seed % (max - min));
      },
    };
    const cfg = battle2048Module.defaultConfig;
    for (let game = 0; game < 5; game++) {
      let state = battle2048Module.createInitialState(cfg, { playerIds: ['p'], rng, nowIso: AT }).state;
      let tiles = rebuildTiles(state.boards.p!.grid);
      while (!state.boards.p!.done) {
        const dir = (['U', 'D', 'L', 'R'] as const)[rng.int(0, 4)]!;
        const action = { type: 'move' as const, dir };
        if (!battle2048Module.validateAction(state, 'p', action, cfg).valid) continue;
        const before = state.boards.p!;
        state = battle2048Module.applyAction(state, 'p', action, cfg, rng).state;
        if (state.boards.p!.moves === before.moves) continue;
        const known = new Set(tiles.map((t) => t.id));
        tiles = slideTiles(tiles, state.boards.p!.grid);
        expect(visible(tiles)).toEqual(state.boards.p!.grid);
        expect(tiles.filter((t) => !known.has(t.id))).toHaveLength(1); // only the spawned tile is new
      }
    }
  });
});
