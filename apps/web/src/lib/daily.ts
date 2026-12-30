import { useMemo } from 'react';
import { dailyOf, liveDailyStreak, MIND_GAMES } from '@vinodam/config';
import type { DailyStatsDto, GameId, PlayerStatsDto } from '@vinodam/shared-types';
import { formatTenths } from '../stage/StageTimer';
import { statsOf, useProgress, useStats } from '../state/useProgress';

/** The day on this device's own calendar */
export const today = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export type DoneToday = Partial<Record<GameId, string>>;
const readDone = (d: DailyStatsDto): DoneToday =>
  d.today.day === today() ? Object.fromEntries(Object.entries(d.today.times).map(([id, ms]) => [id, ms ? formatTenths(ms) : ''])) : {};

/** Puzzles of the day that are done, with the time they took. The time is empty when it has no place in the ranks. */
export const doneToday = (): DoneToday => readDone(dailyOf(statsOf(useProgress.getState())));

export interface DailyState { stats: PlayerStatsDto; daily: DailyStatsDto; done: DoneToday; left: GameId[]; streak: number }
export function useDaily(): DailyState {
  const stats = useStats();
  return useMemo(() => {
    const daily = dailyOf(stats);
    const done = readDone(daily);
    return { stats, daily, done, left: MIND_GAMES.filter((id) => done[id] === undefined), streak: liveDailyStreak(daily, today()) };
  }, [stats]);
}

/** Straight into today's puzzle, without its title screen */
export const dailyLink = (id: GameId): string => `/solo/${id}?daily&go`;
/** The puzzle to offer after one is done: the next in line that is still open */
export const nextOpen = (left: readonly GameId[], after?: GameId): GameId | undefined => {
  const at = after ? MIND_GAMES.indexOf(after) : -1;
  return left.find((id) => MIND_GAMES.indexOf(id) > at) ?? left[0];
};

/* A puzzle that was left half way waits for the rest of the day, with its clock where it stopped */

export interface DailyRun { s: unknown; ms: number; hints: number }
const RUNS = 'vt_daily_runs_v1';
const readRuns = (): Partial<Record<GameId, DailyRun>> => {
  try {
    const kept = JSON.parse(localStorage.getItem(RUNS) ?? '{}') as { day?: string; runs?: Partial<Record<GameId, DailyRun>> };
    return kept.day === today() ? kept.runs ?? {} : {};
  } catch {
    return {};
  }
};
export const loadRun = (id: GameId): DailyRun | undefined => readRuns()[id];
export function saveRun(id: GameId, run: DailyRun | null): void {
  const runs = readRuns();
  if (run) runs[id] = run; else delete runs[id];
  try { localStorage.setItem(RUNS, JSON.stringify({ day: today(), runs })); } catch { /* storage may be closed */ }
}
