import type { GameId } from '@vinodam/shared-types';

export type OutcomeKind = 'win' | 'loss' | 'draw' | 'done';

export interface ScoreEntry {
  value: number;
  /** Human-readable, e.g. "0:42" or "1,280 pts" */
  label: string;
  better: 'high' | 'low';
}

export interface GameRecord {
  plays: number;
  wins: number;
  losses: number;
  streak: number;
  bestStreak: number;
  /** Personal best per variant (difficulty, grid size, ...) so easy runs never beat hard ones */
  best: Record<string, { value: number; label: string }>;
  lastPlayedAt: string;
}

export type GameRecords = Partial<Record<GameId, GameRecord>>;

const KEY = 'vt_game_records_v1';
const EMPTY: GameRecord = { plays: 0, wins: 0, losses: 0, streak: 0, bestStreak: 0, best: {}, lastPlayedAt: '' };

export function applyOutcome(
  prev: GameRecord | undefined,
  kind: OutcomeKind,
  variant: string,
  score: ScoreEntry | undefined,
  playedAt: string,
): { record: GameRecord; isNewBest: boolean } {
  const base = prev ?? EMPTY;
  const streak = kind === 'win' ? base.streak + 1 : kind === 'loss' ? 0 : base.streak;
  const old = base.best[variant];
  const beats = score !== undefined && (!old || (score.better === 'high' ? score.value > old.value : score.value < old.value));
  return {
    record: {
      plays: base.plays + 1,
      wins: base.wins + (kind === 'win' ? 1 : 0),
      losses: base.losses + (kind === 'loss' ? 1 : 0),
      streak,
      bestStreak: Math.max(base.bestStreak, streak),
      best: beats ? { ...base.best, [variant]: { value: score.value, label: score.label } } : base.best,
      lastPlayedAt: playedAt,
    },
    // A first-ever score sets the bar; it only counts as a "new best" once there was one to beat
    isNewBest: beats && old !== undefined,
  };
}

export function loadGameRecords(): GameRecords {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? (parsed as GameRecords) : {};
  } catch {
    return {};
  }
}

export function saveOutcome(
  gameId: GameId,
  kind: OutcomeKind,
  variant: string,
  score?: ScoreEntry,
): { record: GameRecord; isNewBest: boolean } {
  const all = loadGameRecords();
  const next = applyOutcome(all[gameId], kind, variant, score, new Date().toISOString());
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...all, [gameId]: next.record }));
  } catch {
    // Private mode / quota: the match still finishes normally, it just isn't remembered
  }
  return next;
}

/** Most recently played first */
export function recentGameIds(records: GameRecords, limit: number): GameId[] {
  return (Object.entries(records) as Array<[GameId, GameRecord]>)
    .sort((a, b) => b[1].lastPlayedAt.localeCompare(a[1].lastPlayedAt))
    .slice(0, limit)
    .map(([id]) => id);
}
