import type { GameId, GameTallyDto, PlayerStatsDto, PlayScore } from '@vinodam/shared-types';

/** What a title screen or a poster shows about one game */
export type GameRecord = Pick<GameTallyDto, 'plays' | 'wins' | 'losses' | 'streak' | 'bestStreak' | 'lastPlayedAt'> & {
  /** Personal best per variant (difficulty, grid size, ...) so easy runs never beat hard ones */
  best: Record<string, Omit<PlayScore, 'better'> & { better?: PlayScore['better'] }>;
};

export type GameRecords = Partial<Record<GameId, GameRecord>>;

const OLD_KEY = 'vt_game_records_v1';
const OLD_OWNER_KEY = 'vt_game_records_owner';

/** Results from before progress was kept, which only this browser knows. They belong to whoever signed up here. */
export function oldRecords(username: string | null): GameRecords {
  try {
    if (localStorage.getItem(OLD_OWNER_KEY) !== username) return {};
    const parsed: unknown = JSON.parse(localStorage.getItem(OLD_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? (parsed as GameRecords) : {};
  } catch {
    return {};
  }
}

export function claimOldRecords(username: string): void {
  try {
    if (localStorage.getItem(OLD_OWNER_KEY) === null) localStorage.setItem(OLD_OWNER_KEY, username);
  } catch {
    // Private mode: nothing was kept to begin with
  }
}

export const beats = (score: PlayScore, old: { value: number } | undefined): boolean =>
  !old || (score.better === 'high' ? score.value > old.value : score.value < old.value);

/** Older results plus everything since */
export function mergeRecords(old: GameRecords, games: PlayerStatsDto['games']): GameRecords {
  const all: GameRecords = { ...old };
  for (const [id, now] of Object.entries(games) as Array<[GameId, GameTallyDto]>) {
    const was = old[id];
    if (!was) {
      all[id] = now;
      continue;
    }
    const best: GameRecord['best'] = { ...was.best };
    for (const [variant, score] of Object.entries(now.best)) if (beats(score, best[variant])) best[variant] = score;
    all[id] = {
      plays: was.plays + now.plays,
      wins: was.wins + now.wins,
      losses: was.losses + now.losses,
      streak: now.streak,
      bestStreak: Math.max(was.bestStreak, now.bestStreak),
      lastPlayedAt: now.lastPlayedAt > was.lastPlayedAt ? now.lastPlayedAt : was.lastPlayedAt,
      best,
    };
  }
  return all;
}

/** Most recently played first */
export function recentGameIds(records: GameRecords, limit: number): GameId[] {
  return (Object.entries(records) as Array<[GameId, GameRecord]>)
    .sort((a, b) => b[1].lastPlayedAt.localeCompare(a[1].lastPlayedAt))
    .slice(0, limit)
    .map(([id]) => id);
}
