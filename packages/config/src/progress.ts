import { applyDaily, dailyOf, MIND_GAMES } from './daily.js';
import type { GameId, GameTallyDto, PlayDto, PlayerStatsDto } from '@vinodam/shared-types';

/* Everything about progress that must be the same on the server, which keeps score, and in the app, which shows it. */

export const PROFILE_BANNERS = ['sky', 'coral', 'lemon', 'pink', 'violet', 'mint', 'night', 'sunset'] as const;

const EMPTY_TALLY: GameTallyDto = {
  plays: 0, wins: 0, losses: 0, draws: 0, timeMs: 0, streak: 0, bestStreak: 0, lastPlayedAt: '', best: {}, variants: {},
};

export const emptyStats = (): PlayerStatsDto => ({
  plays: 0, wins: 0, losses: 0, draws: 0, timeMs: 0, onlinePlays: 0, onlineWins: 0, streak: 0, bestStreak: 0, xp: 0,
  days: { current: 0, best: 0, last: '' },
  week: { key: '', xp: 0, plays: 0, wins: 0, timeMs: 0 },
  games: {},
  achievements: {},
});

/* Levels */

/** Total XP needed to reach a level: 0, 100, 300, 600, 1000, ... */
export const xpForLevel = (level: number): number => 50 * level * (level - 1);

export const levelForXp = (xp: number): number => Math.floor((1 + Math.sqrt(1 + (4 * Math.max(0, xp)) / 50)) / 2);

const RANK_TITLES: ReadonlyArray<[number, string]> = [
  [1, 'Newcomer'], [3, 'Player'], [6, 'Challenger'], [10, 'Expert'], [15, 'Master'], [22, 'Grandmaster'], [30, 'Legend'],
];

export interface LevelInfo {
  level: number;
  rank: string;
  /** XP collected inside this level, and what the level asks for */
  into: number;
  span: number;
}

export function levelInfo(xp: number): LevelInfo {
  const level = levelForXp(xp);
  const from = xpForLevel(level);
  const rank = [...RANK_TITLES].reverse().find(([at]) => level >= at)![1];
  return { level, rank, into: xp - from, span: xpForLevel(level + 1) - from };
}

/* Achievements */

export type AchievementTier = 'bronze' | 'silver' | 'gold';
export type AchievementGroup = 'start' | 'habit' | 'winner' | 'friends' | 'master';

export interface AchievementDef {
  id: string;
  name: string;
  how: string;
  tier: AchievementTier;
  group: AchievementGroup;
  /** Name of a lucide icon the app draws on the badge */
  icon: string;
  /** How far along, and how far there is to go */
  progress: (s: PlayerStatsDto) => [number, number];
}

export const ACHIEVEMENT_XP: Record<AchievementTier, number> = { bronze: 40, silver: 120, gold: 300 };

const HOUR = 3_600_000;
const tally = (s: PlayerStatsDto, id: GameId): GameTallyDto => s.games[id] ?? EMPTY_TALLY;
/** Wins with settings that match, e.g. against the hardest bot */
const winsWith = (s: PlayerStatsDto, id: GameId, match: RegExp): number =>
  Object.entries(tally(s, id).variants).reduce((n, [name, v]) => n + (match.test(name) ? v.wins : 0), 0);
const playsWith = (s: PlayerStatsDto, id: GameId, match: RegExp): number =>
  Object.entries(tally(s, id).variants).reduce((n, [name, v]) => n + (match.test(name) ? v.plays : 0), 0);
const lowest = (s: PlayerStatsDto, id: GameId): number =>
  Math.min(Infinity, ...Object.values(tally(s, id).best).filter((b) => b.better === 'low').map((b) => b.value));
const highest = (s: PlayerStatsDto, id: GameId): number =>
  Math.max(0, ...Object.values(tally(s, id).best).filter((b) => b.better === 'high').map((b) => b.value));
const once = (done: boolean): [number, number] => [done ? 1 : 0, 1];
const most = (s: PlayerStatsDto, pick: (t: GameTallyDto) => number): number => Math.max(0, ...Object.values(s.games).map((t) => pick(t!)));

export const ACHIEVEMENTS: ReadonlyArray<AchievementDef> = [
  { id: 'first-game', name: 'Pieces on the Board', how: 'Finish your first game.', tier: 'bronze', group: 'start', icon: 'Dices', progress: (s) => [s.plays, 1] },
  { id: 'first-win', name: 'Winner Winner', how: 'Win a game.', tier: 'bronze', group: 'start', icon: 'Trophy', progress: (s) => [s.wins, 1] },
  { id: 'explore-5', name: 'Taste Tester', how: 'Play 5 different games.', tier: 'bronze', group: 'start', icon: 'Compass', progress: (s) => [Object.keys(s.games).length, 5] },
  { id: 'explore-12', name: 'Box Opener', how: 'Play 12 different games.', tier: 'silver', group: 'start', icon: 'Package', progress: (s) => [Object.keys(s.games).length, 12] },
  { id: 'explore-20', name: 'Whole Cupboard', how: 'Play 20 different games.', tier: 'gold', group: 'start', icon: 'LayoutGrid', progress: (s) => [Object.keys(s.games).length, 20] },

  { id: 'plays-25', name: 'Regular', how: 'Finish 25 games.', tier: 'bronze', group: 'habit', icon: 'Gamepad2', progress: (s) => [s.plays, 25] },
  { id: 'plays-150', name: 'Never Bored', how: 'Finish 150 games.', tier: 'silver', group: 'habit', icon: 'Gamepad2', progress: (s) => [s.plays, 150] },
  { id: 'plays-750', name: 'Iron Thumbs', how: 'Finish 750 games.', tier: 'gold', group: 'habit', icon: 'Gamepad2', progress: (s) => [s.plays, 750] },
  { id: 'time-2', name: 'Tea Break', how: 'Play for 2 hours in all.', tier: 'bronze', group: 'habit', icon: 'Clock', progress: (s) => [Math.floor(s.timeMs / HOUR), 2] },
  { id: 'time-20', name: 'Long Weekend', how: 'Play for 20 hours in all.', tier: 'silver', group: 'habit', icon: 'Hourglass', progress: (s) => [Math.floor(s.timeMs / HOUR), 20] },
  { id: 'days-3', name: 'Back Again', how: 'Play 3 days in a row.', tier: 'bronze', group: 'habit', icon: 'CalendarDays', progress: (s) => [s.days.best, 3] },
  { id: 'days-7', name: 'Full Week', how: 'Play 7 days in a row.', tier: 'silver', group: 'habit', icon: 'CalendarDays', progress: (s) => [s.days.best, 7] },
  { id: 'days-30', name: 'Moon Cycle', how: 'Play 30 days in a row.', tier: 'gold', group: 'habit', icon: 'Moon', progress: (s) => [s.days.best, 30] },

  { id: 'wins-20', name: 'Getting Good', how: 'Win 20 games.', tier: 'bronze', group: 'winner', icon: 'Medal', progress: (s) => [s.wins, 20] },
  { id: 'wins-100', name: 'Century', how: 'Win 100 games.', tier: 'silver', group: 'winner', icon: 'Medal', progress: (s) => [s.wins, 100] },
  { id: 'wins-400', name: 'Hall of Fame', how: 'Win 400 games.', tier: 'gold', group: 'winner', icon: 'Crown', progress: (s) => [s.wins, 400] },
  { id: 'streak-3', name: 'Hot Hand', how: 'Win 3 games in a row.', tier: 'bronze', group: 'winner', icon: 'Flame', progress: (s) => [s.bestStreak, 3] },
  { id: 'streak-7', name: 'On Fire', how: 'Win 7 games in a row.', tier: 'silver', group: 'winner', icon: 'Flame', progress: (s) => [s.bestStreak, 7] },
  { id: 'streak-15', name: 'Untouchable', how: 'Win 15 games in a row.', tier: 'gold', group: 'winner', icon: 'Flame', progress: (s) => [s.bestStreak, 15] },
  { id: 'one-game-15', name: 'Specialist', how: 'Win the same game 15 times.', tier: 'silver', group: 'winner', icon: 'Target', progress: (s) => [most(s, (t) => t.wins), 15] },
  { id: 'one-game-60', name: 'House Champion', how: 'Win the same game 60 times.', tier: 'gold', group: 'winner', icon: 'Target', progress: (s) => [most(s, (t) => t.wins), 60] },

  { id: 'mind-5', name: 'Clear Head', how: 'Solve 5 different mind games.', tier: 'bronze', group: 'master', icon: 'Brain', progress: (s) => [MIND_GAMES.filter((id) => tally(s, id).plays > 0).length, 5] },
  { id: 'mind-all', name: 'Sharp as a Needle', how: 'Solve all ten mind games without a hint.', tier: 'gold', group: 'master', icon: 'Brain', progress: (s) => [MIND_GAMES.filter((id) => tally(s, id).wins > 0).length, MIND_GAMES.length] },
  { id: 'daily-10', name: 'Morning Ritual', how: "Solve today's puzzle 10 times.", tier: 'silver', group: 'habit', icon: 'CalendarCheck', progress: (s) => [dailyOf(s).solved, 10] },
  { id: 'daily-week', name: 'Never Miss a Day', how: "Solve a puzzle of the day 7 days in a row.", tier: 'silver', group: 'habit', icon: 'Flame', progress: (s) => [dailyOf(s).best, 7] },
  { id: 'daily-month', name: 'Part of the Day', how: "Solve a puzzle of the day 30 days in a row.", tier: 'gold', group: 'habit', icon: 'Flame', progress: (s) => [dailyOf(s).best, 30] },
  { id: 'daily-full', name: 'Clean Sweep', how: 'Solve all ten puzzles of one day.', tier: 'silver', group: 'master', icon: 'LayoutGrid', progress: (s) => [dailyOf(s).fullDays, 1] },
  { id: 'daily-master', name: 'Puzzle Master', how: 'Reach the puzzle rank Master.', tier: 'silver', group: 'master', icon: 'Brain', progress: (s) => [dailyOf(s).peak, 2500] },
  { id: 'daily-godlike', name: 'Godlike', how: 'Reach the puzzle rank Godlike.', tier: 'gold', group: 'master', icon: 'Zap', progress: (s) => [dailyOf(s).peak, 4600] },
  { id: 'online-1', name: 'Hello Friends', how: 'Finish a game in an online room.', tier: 'bronze', group: 'friends', icon: 'Users', progress: (s) => [s.onlinePlays, 1] },
  { id: 'online-win', name: 'Bragging Rights', how: 'Win against a friend online.', tier: 'bronze', group: 'friends', icon: 'PartyPopper', progress: (s) => [s.onlineWins, 1] },
  { id: 'online-25', name: 'Game Night Host', how: 'Finish 25 online games.', tier: 'silver', group: 'friends', icon: 'Users', progress: (s) => [s.onlinePlays, 25] },
  { id: 'online-win-30', name: 'Nobody Is Safe', how: 'Win 30 online games.', tier: 'gold', group: 'friends', icon: 'Swords', progress: (s) => [s.onlineWins, 30] },

  { id: 'chess-hard', name: 'Checkmate', how: 'Beat the Hard or Master bot at Chess.', tier: 'gold', group: 'master', icon: 'Crown', progress: (s) => [winsWith(s, 'chess', /^(Hard|Master)/), 1] },
  { id: 'carrom-hard', name: 'Red Queen', how: 'Beat the Hard or Master bot at Carrom.', tier: 'silver', group: 'master', icon: 'CircleDot', progress: (s) => [winsWith(s, 'carrom', /, (Hard|Master)$/), 1] },
  { id: 'ashta-5', name: 'Eight Up', how: 'Win Ashta Chamma 5 times.', tier: 'bronze', group: 'master', icon: 'Dices', progress: (s) => [tally(s, 'ashta-chamma').wins, 5] },
  { id: 'ludo-5', name: 'All Home', how: 'Win Ludo 5 times.', tier: 'bronze', group: 'master', icon: 'Home', progress: (s) => [tally(s, 'ludo').wins, 5] },
  { id: 'tambola-5', name: 'Full House', how: 'Win Jaldi Five 5 times.', tier: 'silver', group: 'master', icon: 'Ticket', progress: (s) => [tally(s, 'jaldi-five').wins, 5] },
  { id: 'sudoku-hard', name: 'Pencil Down', how: 'Solve a Hard or Expert Sudoku.', tier: 'silver', group: 'master', icon: 'Grid3x3', progress: (s) => [winsWith(s, 'sudoku', /Hard|Expert/), 1] },
  { id: 'mines-expert', name: 'Steady Hands', how: 'Clear an Expert Minesweeper field without hints.', tier: 'gold', group: 'master', icon: 'Bomb', progress: (s) => [winsWith(s, 'minesweeper', /^Expert$/), 1] },
  { id: 'reaction-280', name: 'Lightning', how: 'Average 280 ms or faster in Reaction Battle.', tier: 'silver', group: 'master', icon: 'Zap', progress: (s) => once(lowest(s, 'reaction-battle') <= 280) },
  { id: 'score-2048', name: 'Doubling Up', how: 'Score 20,000 points in 2048.', tier: 'silver', group: 'master', icon: 'Layers', progress: (s) => [highest(s, 'battle-2048'), 20_000] },
  { id: 'brainvita-1', name: 'Last Marble', how: 'Finish Brainvita with one marble left.', tier: 'gold', group: 'master', icon: 'Circle', progress: (s) => once(lowest(s, 'brainvita') <= 1) },
  { id: 'slide-20', name: 'Smooth Slider', how: 'Solve the Sliding Puzzle 20 times.', tier: 'bronze', group: 'master', icon: 'Move', progress: (s) => [playsWith(s, 'sliding-puzzle', /./), 20] },
];

/* Keeping score */

/** These end only when the puzzle is solved, so finishing one alone is a win */
const SOLVED_IS_WON: ReadonlySet<GameId> = new Set<GameId>(['sudoku', 'sliding-puzzle', 'word-hunt', 'maze-race']);
const MAX_VARIANTS = 60;

const dayBefore = (day: string): string => new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/** Calendar day where the player is, from their clock's offset (as `Date#getTimezoneOffset` gives it) */
export const localDay = (iso: string, tzOffsetMinutes: number): string =>
  new Date(Date.parse(iso) - tzOffsetMinutes * 60_000).toISOString().slice(0, 10);

/** The Monday that starts a day's week */
export const weekKey = (day: string): string => {
  const at = Date.parse(`${day}T00:00:00Z`);
  return new Date(at - ((new Date(at).getUTCDay() + 6) % 7) * 86_400_000).toISOString().slice(0, 10);
};

/** What a finished game is worth. Very short games earn nothing, so tapping through them gets nobody up the ranks. */
export function xpForPlay(kind: PlayDto['kind'], mode: PlayDto['mode'], durationMs: number, firstToday: boolean): number {
  if (durationMs < 5_000) return 0;
  const online = mode === 'online';
  return 10 + (online ? 10 : 0) + (kind === 'win' ? (online ? 40 : 20) : 0) + Math.min(20, Math.floor(durationMs / 60_000)) + (firstToday ? 25 : 0);
}

/** The name a play's settings are kept under. Dots and dollar signs mean something else to the database. */
export const variantKey = (variant: string): string => variant.replace(/[.$]/g, ' ').trim().slice(0, 60) || 'Standard';

/** Adds one finished game to a player's record. Pure: the same play on the same record always gives the same result. */
export function applyPlay(prev: PlayerStatsDto, play: PlayDto, day: string): { stats: PlayerStatsDto; xp: number; earned: string[] } {
  let kind = play.kind;
  // On one shared phone nobody knows which of the players is the one signed in
  if (play.mode === 'same_device') kind = 'done';
  else if (play.mode === 'solo' && kind === 'done' && SOLVED_IS_WON.has(play.gameId)) kind = 'win';

  const won = kind === 'win' ? 1 : 0;
  const lost = kind === 'loss' ? 1 : 0;
  const drew = kind === 'draw' ? 1 : 0;
  const online = play.mode === 'online' ? 1 : 0;
  const next = (streak: number) => (won ? streak + 1 : lost ? 0 : streak);

  const newDay = day > prev.days.last;
  const run = newDay ? (dayBefore(day) === prev.days.last ? prev.days.current + 1 : 1) : prev.days.current;
  const xp = xpForPlay(kind, play.mode, play.durationMs, newDay);

  const old = prev.games[play.gameId] ?? EMPTY_TALLY;
  const variant = variantKey(play.variant);
  const was = old.variants[variant];
  const keepVariant = was !== undefined || Object.keys(old.variants).length < MAX_VARIANTS;
  const bar = old.best[variant];
  const beats = play.score && keepVariant && (!bar || (play.score.better === 'high' ? play.score.value > bar.value : play.score.value < bar.value));
  const game: GameTallyDto = {
    plays: old.plays + 1,
    wins: old.wins + won,
    losses: old.losses + lost,
    draws: old.draws + drew,
    timeMs: old.timeMs + play.durationMs,
    streak: next(old.streak),
    bestStreak: Math.max(old.bestStreak, next(old.streak)),
    lastPlayedAt: play.playedAt > old.lastPlayedAt ? play.playedAt : old.lastPlayedAt,
    best: beats ? { ...old.best, [variant]: play.score! } : old.best,
    variants: keepVariant ? { ...old.variants, [variant]: { plays: (was?.plays ?? 0) + 1, wins: (was?.wins ?? 0) + won } } : old.variants,
  };

  const key = weekKey(day);
  const week = prev.week.key === key ? prev.week : { key, xp: 0, plays: 0, wins: 0, timeMs: 0 };
  // A game that arrives late, from a week that is already over, leaves this week's race alone
  const counts = key >= prev.week.key;

  const daily = applyDaily(prev, play, day);
  const stats: PlayerStatsDto = {
    ...(daily ? { daily } : {}),
    plays: prev.plays + 1,
    wins: prev.wins + won,
    losses: prev.losses + lost,
    draws: prev.draws + drew,
    timeMs: prev.timeMs + play.durationMs,
    onlinePlays: prev.onlinePlays + online,
    onlineWins: prev.onlineWins + (online && won),
    streak: next(prev.streak),
    bestStreak: Math.max(prev.bestStreak, next(prev.streak)),
    xp: prev.xp + xp,
    days: { current: run, best: Math.max(prev.days.best, run), last: newDay ? day : prev.days.last },
    week: counts ? { key, xp: week.xp + xp, plays: week.plays + 1, wins: week.wins + won, timeMs: week.timeMs + play.durationMs } : prev.week,
    games: { ...prev.games, [play.gameId]: game },
    achievements: { ...prev.achievements },
  };

  const earned = ACHIEVEMENTS.filter((a) => {
    if (stats.achievements[a.id]) return false;
    const [have, need] = a.progress(stats);
    return have >= need;
  });
  for (const a of earned) {
    stats.achievements[a.id] = play.playedAt;
    stats.xp += ACHIEVEMENT_XP[a.tier];
    if (counts) stats.week.xp += ACHIEVEMENT_XP[a.tier];
  }
  return { stats, xp: stats.xp - prev.xp, earned: earned.map((a) => a.id) };
}

/** Titles a player may wear under their name: the rank they reached, and every gold badge */
export const titlesFor = (stats: PlayerStatsDto): string[] => [
  ...RANK_TITLES.filter(([at]) => levelForXp(stats.xp) >= at).map(([, t]) => t),
  ...ACHIEVEMENTS.filter((a) => a.tier === 'gold' && stats.achievements[a.id]).map((a) => a.name),
];
