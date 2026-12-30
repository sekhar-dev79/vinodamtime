import type { GameId } from '@vinodam/shared-types';

const KEY = 'vt_daily_v1';

/** The day on this device's own calendar */
export const today = (): string => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Puzzles of the day that are done, with the time they took. The time is empty when hints were used. */
export function doneToday(): Partial<Record<GameId, string>> {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { day?: string; done?: Partial<Record<GameId, string>> };
    return kept.day === today() ? kept.done ?? {} : {};
  } catch {
    return {};
  }
}

export function keepDaily(id: GameId, time: string): void {
  try {
    // The first time counts, so an earlier one is never written over
    localStorage.setItem(KEY, JSON.stringify({ day: today(), done: { [id]: time, ...doneToday() } }));
  } catch {
    // Storage may be closed, and the game goes on without it
  }
}
