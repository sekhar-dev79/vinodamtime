import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, applyPlay, emptyStats, levelForXp, levelInfo, titlesFor, weekKey, xpForLevel, xpForPlay } from '../../packages/config/src/progress.js';
import type { PlayDto, PlayerStatsDto } from '../../packages/shared-types/src/index.js';
import { mergeRecords, recentGameIds, type GameRecord } from '../../apps/web/src/stage/records';

let n = 0;
const play = (over: Partial<PlayDto> = {}): PlayDto => ({
  id: `p${n++}`, gameId: 'chess', kind: 'win', mode: 'solo', variant: 'Hard', durationMs: 120_000, playedAt: '2026-03-04T12:00:00.000Z', ...over,
});
const run = (plays: Array<[Partial<PlayDto>, string?]>, from = emptyStats()): PlayerStatsDto =>
  plays.reduce((s, [p, day = '2026-03-04']) => applyPlay(s, play(p), day).stats, from);

describe('keeping score', () => {
  it('extends a streak on wins, ignores draws and resets on a loss', () => {
    const s = run([[{}], [{}], [{ kind: 'draw' }], [{ kind: 'loss' }], [{}]]);
    expect(s).toMatchObject({ plays: 5, wins: 3, losses: 1, draws: 1, streak: 1, bestStreak: 2 });
    expect(s.games.chess).toMatchObject({ plays: 5, wins: 3, streak: 1, bestStreak: 2, variants: { Hard: { plays: 5, wins: 3 } } });
  });

  it('keeps bests apart per variant and respects the scoring direction', () => {
    const time = (value: number, variant: string): [Partial<PlayDto>] => [{ variant, score: { value, label: `${value}`, better: 'low' } }];
    const s = run([time(900, 'Easy'), time(1200, 'Easy'), time(700, 'Easy'), time(5000, 'Hard')]);
    expect(Object.fromEntries(Object.entries(s.games.chess!.best).map(([k, v]) => [k, v.value]))).toEqual({ Easy: 700, Hard: 5000 });
  });

  it('gives nobody a win on a shared phone, and gives one for a solved puzzle', () => {
    expect(run([[{ mode: 'same_device', kind: 'win' }]])).toMatchObject({ plays: 1, wins: 0, losses: 0 });
    expect(run([[{ gameId: 'sudoku', kind: 'done' }]]).wins).toBe(1);
    expect(run([[{ gameId: 'reaction-battle', kind: 'done' }]]).wins).toBe(0);
  });

  it('counts days in a row, across months, and starts again after a gap', () => {
    const s = run([[{}, '2026-02-27'], [{}, '2026-02-28'], [{}, '2026-02-28'], [{}, '2026-03-01']]);
    expect(s.days).toEqual({ current: 3, best: 3, last: '2026-03-01' });
    expect(run([[{}, '2026-03-05']], s).days).toEqual({ current: 1, best: 3, last: '2026-03-05' });
    // A game that arrives late does not break the run
    expect(run([[{}, '2026-02-20']], s).days).toEqual(s.days);
  });

  it('starts the week on Monday and leaves this week alone when an old game arrives', () => {
    expect([weekKey('2026-03-01'), weekKey('2026-03-02'), weekKey('2026-03-08')]).toEqual(['2026-02-23', '2026-03-02', '2026-03-02']);
    const s = run([[{}, '2026-03-03'], [{}, '2026-02-26']]);
    expect(s.week).toMatchObject({ key: '2026-03-02', plays: 1 });
    expect(run([[{}, '2026-03-09']], s).week).toMatchObject({ key: '2026-03-09', plays: 1 });
  });

  it('never changes the record it was given', () => {
    const s = run([[{}]]);
    const copy = structuredClone(s);
    applyPlay(s, play(), '2026-03-05');
    expect(s).toEqual(copy);
  });

  it('keeps names the database would misread out of the keys', () => {
    expect(Object.keys(run([[{ variant: 'v1.5 $mart' }]]).games.chess!.variants)).toEqual(['v1 5  mart']);
  });
});

describe('levels and badges', () => {
  it('has levels that start exactly where the table says', () => {
    for (let l = 1; l <= 60; l++) {
      expect(levelForXp(xpForLevel(l))).toBe(l);
      if (l > 1) expect(levelForXp(xpForLevel(l) - 1)).toBe(l - 1);
    }
    expect(levelInfo(150)).toMatchObject({ level: 2, into: 50, span: 200 });
  });

  it('pays nothing for tapping through a game', () => {
    expect(xpForPlay('win', 'solo', 1000, true)).toBe(0);
    expect(xpForPlay('win', 'online', 60_000, false)).toBeGreaterThan(xpForPlay('win', 'solo', 60_000, false));
  });

  it('gives every badge once, can reach every badge, and none on an empty record', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) expect(a.progress(emptyStats())[0], a.id).toBeLessThan(a.progress(emptyStats())[1]);
    const first = applyPlay(emptyStats(), play(), '2026-03-04');
    expect(first.earned).toEqual(expect.arrayContaining(['first-game', 'first-win', 'chess-hard']));
    expect(applyPlay(first.stats, play(), '2026-03-04').earned).not.toContain('first-game');
    expect(titlesFor(first.stats)).toContain('Checkmate');
  });

  it('knows the names the games give their hardest settings', () => {
    const won = (gameId: PlayDto['gameId'], variant: string, over: Partial<PlayDto> = {}) => Object.keys(run([[{ gameId, variant, ...over }]]).achievements);
    expect(won('carrom', 'Classic, Hard')).toContain('carrom-hard');
    expect(won('sudoku', 'Classic, Expert', { kind: 'done' })).toContain('sudoku-hard');
    expect(won('minesweeper', 'Expert')).toContain('mines-expert');
    expect(won('minesweeper', 'Beginner')).not.toContain('mines-expert');
    expect(won('reaction-battle', '5 rounds', { score: { value: 250, label: '250 ms', better: 'low' } })).toContain('reaction-280');
  });
});

describe('results from before progress was kept', () => {
  const old: GameRecord = { plays: 4, wins: 2, losses: 2, streak: 0, bestStreak: 2, best: { Easy: { value: 500, label: '0:05' } }, lastPlayedAt: '2026-01-01' };

  it('adds them to the new ones, best of both', () => {
    const { games } = run([[{ variant: 'Easy', score: { value: 800, label: '0:08', better: 'low' } }], [{ gameId: 'ludo' }]]);
    const all = mergeRecords({ chess: old }, games);
    expect(all.chess).toMatchObject({ plays: 5, wins: 3, bestStreak: 2, best: { Easy: { value: 500 } } });
    expect(all.ludo!.plays).toBe(1);
  });

  it('lists the most recently played games first', () => {
    const at = (lastPlayedAt: string) => ({ ...old, lastPlayedAt });
    expect(recentGameIds({ chess: at('2026-01-01'), ludo: at('2026-01-03'), carrom: at('2026-01-02') }, 2)).toEqual(['ludo', 'carrom']);
  });
});
