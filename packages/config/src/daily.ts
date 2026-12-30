import type { DailyStatsDto, GameId, PlayDto, PlayerStatsDto } from '@vinodam/shared-types';

/* The puzzles of the day: what a solve is worth, and the ranks it leads to. The server and the app share all of it. */

/** The puzzles with one for every day */
export const MIND_GAMES: ReadonlyArray<GameId> = ['one-path', 'sun-and-moon', 'crowns', 'sum-up', 'word-trails', 'quilt', 'hidden-picture', 'bridges', 'diyas', 'water-sort'];

/** A good time for each in seconds. Matching it is worth 50 points. */
const PAR: Partial<Record<GameId, number>> = {
  'one-path': 45, 'sun-and-moon': 100, crowns: 75, 'sum-up': 60, 'word-trails': 100, quilt: 60, 'hidden-picture': 150, bridges: 90, diyas: 75, 'water-sort': 100,
};
/** Nobody reads and solves one faster than this, so such a time gets no place */
export const FASTEST_MS = 3000;
export const HINT_POINTS = 10;
/** The latest solves that make up the rating */
export const FORM_SIZE = 50;

/** 100 at about a third of a good time, 50 at a good time, and never less than 20 */
export const speedPoints = (game: GameId, ms: number): number => {
  const par = (PAR[game] ?? 90) * 1000;
  return Math.max(20, Math.min(100, Math.round(100 * ((0.35 * par) / Math.max(1, ms)) ** 0.66)));
};

export interface PuzzleRank { name: string; from: number; face: string; rim: string }
export const PUZZLE_RANKS: ReadonlyArray<PuzzleRank> = [
  { name: 'Beginner', from: 0, face: '#E3E8F5', rim: '#8E9CB8' },
  { name: 'Thinker', from: 250, face: '#9ADCFF', rim: '#2E8FC7' },
  { name: 'Solver', from: 700, face: '#7FE0A4', rim: '#1F9D57' },
  { name: 'Sharp', from: 1200, face: '#FFD98A', rim: '#D08A12' },
  { name: 'Expert', from: 1800, face: '#FFA974', rim: '#D65A1C' },
  { name: 'Master', from: 2500, face: '#FF8FA0', rim: '#C92A4B' },
  { name: 'Grandmaster', from: 3200, face: '#F59BE8', rim: '#A928A0' },
  { name: 'Genius', from: 3900, face: '#BBA2FF', rim: '#5F35D6' },
  { name: 'Godlike', from: 4600, face: '#FFE45C', rim: '#E08600' },
];
export interface PuzzleRankInfo extends PuzzleRank { index: number; next: PuzzleRank | null; into: number; span: number }
export function puzzleRank(rating: number): PuzzleRankInfo {
  let index = 0;
  while (index + 1 < PUZZLE_RANKS.length && rating >= PUZZLE_RANKS[index + 1]!.from) index++;
  const at = PUZZLE_RANKS[index]!;
  const next = PUZZLE_RANKS[index + 1] ?? null;
  return { ...at, index, next, into: rating - at.from, span: (next?.from ?? FORM_SIZE * 100) - at.from };
}
/** How fast one solve was, in a word */
export const speedWord = (points: number): string => (points >= 95 ? 'Godlike' : points >= 80 ? 'Genius' : points >= 65 ? 'Master' : points >= 50 ? 'Expert' : points >= 35 ? 'Sharp' : 'Steady');

const NO_DAY: DailyStatsDto['today'] = { day: '', times: {}, score: 0 };
/** Players from before these numbers were kept start with what their games still show */
export function dailyOf(stats: Pick<PlayerStatsDto, 'daily' | 'games'>): DailyStatsDto {
  if (stats.daily) return stats.daily;
  const kept = MIND_GAMES.map((id) => ({ id, g: stats.games[id] })).filter((x) => x.g);
  const count = (name: string) => kept.reduce((n, { g }) => n + (g!.variants[name]?.plays ?? 0), 0);
  const form = kept.flatMap(({ id, g }) => (g!.best.Daily ? [speedPoints(id, g!.best.Daily.value)] : []));
  const rating = form.reduce((a, b) => a + b, 0);
  return { solved: count('Daily') + count('Daily, with hints'), clean: count('Daily'), fullDays: 0, current: 0, best: 0, last: '', form, rating, peak: rating, today: NO_DAY };
}

/** Everybody's place over all ten: more solved comes first, then less time. Read it back with `readDayScore`. */
const COUNT = 1e9;
const dayScore = (times: DailyStatsDto['today']['times']): number => {
  const clean = Object.values(times).filter((t) => t > 0);
  return clean.length ? clean.length * COUNT - clean.reduce((a, b) => a + b, 0) : 0;
};
export const readDayScore = (score: number): { count: number; ms: number } => { const count = Math.ceil(score / COUNT); return { count, ms: count * COUNT - score }; };

const before = (day: string): string => new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/** A run counts until a whole day has gone by without a puzzle */
export const liveDailyStreak = (d: DailyStatsDto, today: string): number => (d.last === today || d.last === before(today) ? d.current : 0);

/** The record after one finished puzzle of the day. Only the first solve of each puzzle counts, and only in the order they were played. */
export function applyDaily(stats: PlayerStatsDto, play: PlayDto, day: string): DailyStatsDto | undefined {
  const helped = play.variant === 'Daily, with hints';
  if (play.mode !== 'solo' || !(helped || play.variant === 'Daily') || !MIND_GAMES.includes(play.gameId)) return stats.daily;
  const was = dailyOf(stats);
  const today = was.today.day === day ? was.today : { ...NO_DAY, day };
  if (day < was.today.day || today.times[play.gameId] !== undefined) return stats.daily;
  const ms = play.score?.value ?? 0;
  // `durationMs` is the last sitting. A puzzle may take several, but never less time than one of them.
  const honest = !helped && ms >= FASTEST_MS && ms >= play.durationMs - 3000;
  const times = { ...today.times, [play.gameId]: honest ? Math.round(ms) : 0 };
  const form = [...was.form, honest ? speedPoints(play.gameId, ms) : HINT_POINTS].slice(-FORM_SIZE);
  const rating = form.reduce((a, b) => a + b, 0);
  const run = day === was.last ? was.current : before(day) === was.last ? was.current + 1 : 1;
  return {
    solved: was.solved + 1,
    clean: was.clean + (helped ? 0 : 1),
    fullDays: was.fullDays + (Object.keys(times).length === MIND_GAMES.length ? 1 : 0),
    current: run,
    best: Math.max(was.best, run),
    last: day,
    form,
    rating,
    peak: Math.max(was.peak, rating),
    today: { day, times, score: dayScore(times) },
  };
}
