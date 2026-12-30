import { describe, expect, it } from 'vitest';
import { applyDaily, dailyOf, FORM_SIZE, liveDailyStreak, MIND_GAMES, PUZZLE_RANKS, puzzleRank, readDayScore, speedPoints } from '../../packages/config/src/daily.js';
import { applyPlay, emptyStats } from '../../packages/config/src/progress.js';
import type { GameId, PlayDto, PlayerStatsDto } from '../../packages/shared-types/src/index.js';

let n = 0;
const solve = (s: PlayerStatsDto, gameId: GameId, day: string, ms = 60_000, over: Partial<PlayDto> = {}): PlayerStatsDto =>
  applyPlay(s, { id: `d${n++}`, gameId, kind: 'win', mode: 'solo', variant: 'Daily', durationMs: ms, playedAt: `${day}T10:00:00.000Z`, score: { value: ms, label: '', better: 'low' }, ...over }, day).stats;

describe('the puzzles of the day', () => {
  it('keep today’s times, one for each puzzle, and only the first', () => {
    let s = solve(emptyStats(), 'crowns', '2027-01-04', 50_000);
    s = solve(s, 'crowns', '2027-01-04', 20_000);
    s = solve(s, 'quilt', '2027-01-04', 30_000);
    expect(dailyOf(s)).toMatchObject({ solved: 2, clean: 2, current: 1, today: { day: '2027-01-04', times: { crowns: 50_000, quilt: 30_000 } } });
    expect(readDayScore(dailyOf(s).today.score)).toEqual({ count: 2, ms: 80_000 });
    s = solve(s, 'diyas', '2027-01-05', 40_000);
    expect(dailyOf(s).today).toMatchObject({ day: '2027-01-05', times: { diyas: 40_000 } });
  });
  it('count a streak by days, and it ends after a day without one', () => {
    let s = emptyStats();
    for (const day of ['2026-12-30', '2026-12-31', '2027-01-01']) s = solve(s, 'bridges', day);
    s = solve(s, 'quilt', '2027-01-01');
    const d = dailyOf(s);
    expect([d.current, d.best]).toEqual([3, 3]);
    expect([liveDailyStreak(d, '2027-01-01'), liveDailyStreak(d, '2027-01-02'), liveDailyStreak(d, '2027-01-03')]).toEqual([3, 3, 0]);
    expect(dailyOf(solve(s, 'quilt', '2027-01-05'))).toMatchObject({ current: 1, best: 3 });
  });
  it('are not moved by other games, second goes, a shared phone or a day that is over', () => {
    const s = solve(emptyStats(), 'crowns', '2027-01-04');
    const same = [
      solve(s, 'chess', '2027-01-04'), solve(s, 'quilt', '2027-01-04', 9000, { variant: 'Medium' }), solve(s, 'quilt', '2027-01-04', 9000, { variant: 'Daily, again' }),
      solve(s, 'quilt', '2027-01-04', 9000, { mode: 'same_device' }), solve(s, 'quilt', '2027-01-03'),
    ];
    for (const x of same) expect(x.daily).toEqual(s.daily);
  });
  it('give a place only to an honest time without hints', () => {
    const day = '2027-01-04';
    const time = (ms: number, over: Partial<PlayDto> = {}) => dailyOf(solve(emptyStats(), 'quilt', day, ms, over)).today;
    expect(time(20_000).times.quilt).toBe(20_000);
    expect(time(1200).times.quilt).toBe(0);
    expect(time(20_000, { durationMs: 200_000 }).times.quilt).toBe(0);
    // Left and taken up again: the last sitting is shorter than the whole
    expect(time(200_000, { durationMs: 5000 }).times.quilt).toBe(200_000);
    expect(time(20_000, { variant: 'Daily, with hints', kind: 'done' })).toEqual({ day, times: { quilt: 0 }, score: 0 });
    expect(time(20_000, { score: undefined }).times.quilt).toBe(0);
  });
  it('rank more puzzles over less time, and then the quicker one', () => {
    const day = '2027-01-04';
    const of = (list: Array<[GameId, number]>) => dailyOf(list.reduce((s, [g, ms]) => solve(s, g, day, ms), emptyStats())).today.score;
    expect(of([['quilt', 300_000], ['crowns', 300_000]])).toBeGreaterThan(of([['quilt', 5000]]));
    expect(of([['quilt', 5000]])).toBeGreaterThan(of([['quilt', 6000]]));
  });
  it('remember the days on which all ten were done', () => {
    let s = emptyStats();
    MIND_GAMES.forEach((g, i) => { s = solve(s, g, '2027-01-04'); expect(dailyOf(s).fullDays).toBe(i === 9 ? 1 : 0); });
    expect(s.achievements['daily-full']).toBeTruthy();
  });
});

describe('puzzle ranks', () => {
  it('pay more for speed, between 20 and 100 points', () => {
    for (const g of MIND_GAMES) {
      const all = [1000, 20_000, 60_000, 180_000, 3_600_000].map((ms) => speedPoints(g, ms));
      expect(all).toEqual([...all].sort((a, b) => b - a));
      expect([all[0], all[4]]).toEqual([100, 20]);
    }
    expect(speedPoints('crowns', 75_000)).toBe(50);
  });
  it('climb from Beginner to Godlike, and the last ones count', () => {
    expect(PUZZLE_RANKS.map((r) => r.name)).toEqual(['Beginner', 'Thinker', 'Solver', 'Sharp', 'Expert', 'Master', 'Grandmaster', 'Genius', 'Godlike']);
    expect([puzzleRank(0).name, puzzleRank(249).name, puzzleRank(250).name, puzzleRank(5000).name]).toEqual(['Beginner', 'Beginner', 'Thinker', 'Godlike']);
    let s = emptyStats();
    const day = (k: number) => new Date(Date.UTC(2027, 0, 1 + k)).toISOString().slice(0, 10);
    for (let k = 0; k < 6; k++) for (const g of MIND_GAMES) s = solve(s, g, day(k), 8000);
    expect(dailyOf(s).form).toHaveLength(FORM_SIZE);
    expect(puzzleRank(dailyOf(s).rating).name).toBe('Godlike');
    expect(s.achievements['daily-godlike']).toBeTruthy();
    for (let k = 6; k < 11; k++) for (const g of MIND_GAMES) s = solve(s, g, day(k), 3_600_000);
    expect(puzzleRank(dailyOf(s).rating).name).toBe('Solver');
    expect(dailyOf(s).peak).toBe(5000);
  });
  it('start players from before from what their games still show', () => {
    const old = solve(solve(emptyStats(), 'crowns', '2027-01-04', 20_000), 'crowns', '2027-01-05', 25_000);
    delete old.daily;
    expect(dailyOf(old)).toMatchObject({ solved: 2, clean: 2, current: 0, rating: speedPoints('crowns', 20_000) });
    expect(applyDaily(old, { id: 'x', gameId: 'quilt', kind: 'win', mode: 'solo', variant: 'Daily', durationMs: 60_000, playedAt: '', score: { value: 60_000, label: '', better: 'low' } }, '2027-01-06')).toMatchObject({ solved: 3, current: 1 });
  });
});
