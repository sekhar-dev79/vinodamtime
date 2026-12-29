import { describe, expect, it } from 'vitest';
import { battle2048Module } from '../../packages/games/battle-2048/src/index';
import { rebuildTiles, slideTiles, type SlidingTile } from '../../apps/web/src/games/slideTiles';

const AT = '2026-01-01T00:00:00.000Z';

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
