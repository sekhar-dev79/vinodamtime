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
        const live = tiles.filter((t) => !t.ghost);
        tiles = slideTiles(tiles, state.boards.p!.grid);
        expect(visible(tiles)).toEqual(state.boards.p!.grid);
        // Every tile that was there is still there and walks to its place under its own number
        for (const t of live) expect(tiles.find((x) => x.id === t.id)?.val).toBe(t.val);
        const fresh = tiles.filter((t) => !live.some((x) => x.id === t.id));
        expect(fresh.filter((t) => t.born === 'spawn')).toHaveLength(1);
        // Anything else that is new came out of two equal tiles that meet on its square
        const merged = fresh.filter((t) => t.born === 'merge');
        expect(fresh).toHaveLength(merged.length + 1);
        expect(tiles.filter((t) => t.ghost)).toHaveLength(merged.length * 2);
        for (const m of merged) expect(tiles.filter((t) => t.ghost && t.idx === m.idx).map((t) => t.val * 2)).toEqual([m.val, m.val]);
      }
    }
  });
});
