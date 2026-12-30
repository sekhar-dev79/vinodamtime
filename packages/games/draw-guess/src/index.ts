import { z } from 'zod';
import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';
import type { GameActionResult, GameModule } from '@vinodam/game-engine';
import { DRAW_WORDS, type DrawWord } from './words.js';

export * from './ink.js';
export * from './words.js';
export * from './sketches.js';

export type DrawLanguage = 'en' | 'te';
export const drawGuessConfigSchema = z.object({
  rounds: z.number().int().min(1).max(5).default(2),
  drawSeconds: z.number().int().min(30).max(150).default(80),
  words: z.enum(['easy', 'mixed', 'hard']).default('mixed'),
  language: z.enum(['en', 'te']).default('en'),
  hints: z.boolean().default(true),
});
export type DrawGuessConfig = z.infer<typeof drawGuessConfigSchema>;

export interface DrawTalk {
  n: number;
  id: string;
  text: string;
  /** `close` is told only to the one who said it */
  kind: 'guess' | 'close' | 'right';
}
export interface DrawGuessState {
  playerOrder: string[];
  phase: 'choose' | 'draw' | 'reveal' | 'finished';
  /** Counts the drawings from 1, so everybody knows which sheet a stroke belongs to */
  turn: number;
  turns: number;
  drawerId: string;
  language: DrawLanguage;
  drawSeconds: number;
  hints: boolean;
  /** Places in the word list. Only the one drawing gets to see them. */
  choices: number[];
  word: number | null;
  /** The letters of the word as boxes: a letter once it is known, null before, a space where words part */
  boxes: Array<string | null>;
  startedAt: number;
  endsAt: number;
  scores: Record<string, number>;
  /** What this drawing has brought so far */
  gains: Record<string, number>;
  guessed: string[];
  skips: string[];
  talk: DrawTalk[];
  said: number;
  used: number[];
  winnerPlayerIds: string[];
}
export type DrawGuessAction = { type: 'choose'; index: number } | { type: 'guess'; text: string } | { type: 'skip' };

export const CHOOSE_MS = 15_000;
export const REVEAL_MS = 6_000;
/** When a letter is given away, as a part of the time */
const HINT_AT = [0.45, 0.7, 0.86];

/* Words and how they are compared */

export const wordText = (w: DrawWord, language: DrawLanguage): string => (language === 'te' && w.te ? w.te : w.en);
type Segments = { segment: (s: string) => Iterable<{ segment: string }> };
const Splitter = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: 'grapheme' }) => Segments }).Segmenter;
/** Letters as a reader counts them: a Telugu letter and its vowel sign are one */
export const lettersOf = (text: string): string[] => (Splitter ? [...new Splitter('te', { granularity: 'grapheme' }).segment(text)].map((s) => s.segment) : text.match(/\P{M}(?:\u0C4D\P{M}|\p{M})*/gu) ?? []);

const plain = (s: string) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
/** People spell Telugu in English letters in many ways: kothi, koti and kothee are one word */
const soft = (s: string) =>
  plain(s).replace(/ksh/g, 'ks').replace(/aa/g, 'a').replace(/ee|ii|ie/g, 'i').replace(/oo|uu/g, 'u').replace(/([tdbkgpcs])h/g, '$1').replace(/w/g, 'v').replace(/y(?=e)/g, '').replace(/(.)\1+/g, '$1');
const single = (s: string) => (s.length > 3 ? s.replace(/(?:es|s)$/, '') : s);
const apart = (a: string, b: string): number => {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
};
/** Right in either language, close, or neither */
export function judgeGuess(w: DrawWord, text: string): 'right' | 'close' | 'no' {
  const said = plain(text);
  if (!said) return 'no';
  const names = [w.en, ...w.also].map(plain);
  if (names.some((n) => n === said || single(n) === single(said)) || (w.te && plain(w.te) === said) || w.roman?.some((r) => soft(r) === soft(said))) return 'right';
  const near = [...names, ...(w.te ? [plain(w.te)] : [])].some((n) => n.length > 3 && apart(n, said) === 1) || (w.roman?.some((r) => soft(r).length > 3 && apart(soft(r), soft(said)) === 1) ?? false);
  return near ? 'close' : 'no';
}
export const boxesOf = (text: string): Array<string | null> => lettersOf(text).map((c) => (/\s/.test(c) ? ' ' : null));

/** Quick guesses are worth more: 100 at once, 40 at the last moment */
export const guessPoints = (left: number, whole: number): number => 40 + Math.round(60 * Math.max(0, Math.min(1, left / whole)));

/** Three words to choose from, one of them easy, none seen before in this game while there are others */
export function offerWords(level: DrawGuessConfig['words'], language: DrawLanguage, used: readonly number[], rng: RandomSource): number[] {
  const all = DRAW_WORDS.map((_, i) => i).filter((i) => language === 'en' || DRAW_WORDS[i]!.te);
  const fresh = all.filter((i) => !used.includes(i));
  const pool = fisherYatesShuffle(fresh.length > 40 ? fresh : all, rng);
  const wanted: Array<DrawWord['level'][]> = level === 'easy' ? [['easy'], ['easy'], ['easy']] : level === 'hard' ? [['medium'], ['hard', 'medium'], ['hard']] : [['easy'], ['easy', 'medium'], ['medium', 'hard']];
  const out: number[] = [];
  for (const kinds of wanted) out.push(pool.find((i) => kinds.includes(DRAW_WORDS[i]!.level) && !out.includes(i)) ?? pool.find((i) => !out.includes(i))!);
  return out;
}

/* The match */

const going = (state: DrawGuessState): GameActionResult<DrawGuessState> => ({
  state,
  currentTurnPlayerId: null,
  winnerPlayerIds: state.winnerPlayerIds,
  isDraw: state.phase === 'finished' && state.winnerPlayerIds.length === state.playerOrder.length,
  completed: state.phase === 'finished',
});
const guessers = (s: DrawGuessState) => s.playerOrder.filter((p) => p !== s.drawerId);

function pickWord(s: DrawGuessState, index: number, now: number): DrawGuessState {
  const word = s.choices[index]!;
  return { ...s, phase: 'draw', word, boxes: boxesOf(wordText(DRAW_WORDS[word]!, s.language)), used: [...s.used, ...s.choices], startedAt: now, endsAt: now + s.drawSeconds * 1000 };
}
function reveal(s: DrawGuessState, now: number): DrawGuessState {
  const right = s.guessed.length;
  const gains = { ...s.gains, ...(right ? { [s.drawerId]: Math.round((90 * right) / guessers(s).length) } : {}) };
  return {
    ...s,
    phase: 'reveal',
    boxes: s.word === null ? s.boxes : lettersOf(wordText(DRAW_WORDS[s.word]!, s.language)),
    gains,
    scores: Object.fromEntries(s.playerOrder.map((p) => [p, s.scores[p]! + (gains[p] ?? 0)])),
    endsAt: now + REVEAL_MS,
  };
}
function nextDrawer(s: DrawGuessState, now: number, config: DrawGuessConfig, rng: RandomSource): DrawGuessState {
  if (s.turn >= s.turns) {
    const best = Math.max(...Object.values(s.scores));
    return { ...s, phase: 'finished', winnerPlayerIds: s.playerOrder.filter((p) => s.scores[p] === best) };
  }
  return {
    ...s, phase: 'choose', turn: s.turn + 1, drawerId: s.playerOrder[s.turn % s.playerOrder.length]!, choices: offerWords(config.words, s.language, s.used, rng), word: null, boxes: [],
    startedAt: now, endsAt: now + CHOOSE_MS, gains: {}, guessed: [], skips: [], talk: [],
  };
}
/** Letters given away so far, and when the next one comes */
const hintTimes = (s: DrawGuessState): number[] => {
  const letters = s.boxes.filter((b) => b !== ' ').length;
  const count = !s.hints || letters < 3 ? 0 : letters < 5 ? 1 : letters < 8 ? 2 : 3;
  return HINT_AT.slice(0, count).map((f) => s.startedAt + Math.round(f * s.drawSeconds * 1000));
};
const known = (s: DrawGuessState) => s.boxes.filter((b) => b !== null && b !== ' ').length;
/** The clock itself has no source of chance, so it makes one out of what has happened so far */
const chanceFrom = (s: DrawGuessState, now: number): RandomSource => {
  let a = (now ^ (s.turn * 7919) ^ (s.said * 104729)) >>> 0;
  return { int: (lo, hi) => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return lo + Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * (hi - lo)); } };
};

export const drawGuessModule: GameModule<DrawGuessConfig, DrawGuessState, DrawGuessAction> = {
  id: 'draw-and-guess',
  name: 'Draw and Guess',
  description: 'One player draws a secret word, and the others race to guess it.',
  version: '1.0.0',
  supportedModes: ['online_private', 'solo', 'offline'],
  minPlayers: 2,
  maxPlayers: 12,
  offlineCapable: true,
  instructions: [
    'Players take turns to draw. The one drawing picks one of three secret words.',
    'Everybody else types what they think it is. The quicker you get it, the more points.',
    'The one drawing earns points for every player who gets it. No letters or numbers in the drawing.',
  ],
  defaultConfig: { rounds: 2, drawSeconds: 80, words: 'mixed', language: 'en', hints: true },
  configSchema: drawGuessConfigSchema,
  createInitialState(config, ctx) {
    const order = fisherYatesShuffle([...ctx.playerIds], ctx.rng);
    const now = Date.parse(ctx.nowIso);
    return {
      state: {
        playerOrder: order, phase: 'choose', turn: 1, turns: config.rounds * order.length, drawerId: order[0]!, language: config.language, drawSeconds: config.drawSeconds, hints: config.hints,
        choices: offerWords(config.words, config.language, [], ctx.rng), word: null, boxes: [], startedAt: now, endsAt: now + CHOOSE_MS,
        scores: Object.fromEntries(order.map((p) => [p, 0])), gains: {}, guessed: [], skips: [], talk: [], said: 0, used: [], winnerPlayerIds: [],
      },
      currentTurnPlayerId: null,
    };
  },
  validateAction(s, playerId, action) {
    const no = (reason: string) => ({ valid: false, reason });
    if (!s.playerOrder.includes(playerId)) return no('You are watching this one.');
    if (action.type === 'choose') {
      if (s.phase !== 'choose' || playerId !== s.drawerId) return no('It is not your turn to draw.');
      return [0, 1, 2].includes(action.index) ? { valid: true } : no('Pick one of the three words.');
    }
    if (s.phase !== 'draw') return no('Wait for the next drawing.');
    if (action.type === 'skip') return s.skips.includes(playerId) ? no('You have asked for that already.') : { valid: true };
    if (action.type !== 'guess') return no('Unknown action.');
    if (playerId === s.drawerId) return no('You are the one drawing.');
    if (s.guessed.includes(playerId)) return no('You have it already.');
    return typeof action.text === 'string' && action.text.trim().length > 0 && action.text.length <= 40 ? { valid: true } : no('Type a short guess.');
  },
  applyAction(s, playerId, action, _config, _rng, now = Date.now()) {
    if (action.type === 'choose') return going(pickWord(s, action.index, now));
    if (action.type === 'skip') {
      const skips = [...s.skips, playerId];
      const others = guessers(s).filter((p) => !s.guessed.includes(p));
      // The one drawing may give up. Otherwise more than half of those still guessing have to agree.
      const enough = playerId === s.drawerId || skips.filter((p) => others.includes(p)).length * 2 > others.length;
      return going(enough ? reveal({ ...s, skips }, now) : { ...s, skips });
    }
    const verdict = judgeGuess(DRAW_WORDS[s.word!]!, action.text);
    const said = s.said + 1;
    const talk: DrawTalk[] = [...s.talk, { n: said, id: playerId, text: verdict === 'right' ? '' : action.text.trim(), kind: verdict === 'no' ? 'guess' as const : verdict }].slice(-40);
    if (verdict !== 'right') return going({ ...s, talk, said });
    const next = { ...s, talk, said, guessed: [...s.guessed, playerId], gains: { ...s.gains, [playerId]: guessPoints(s.endsAt - now, s.drawSeconds * 1000) } };
    return going(next.guessed.length >= guessers(s).length ? reveal(next, now) : next);
  },
  deadline(s) {
    if (s.phase === 'finished') return null;
    return s.phase === 'draw' ? hintTimes(s)[known(s)] ?? s.endsAt : s.endsAt;
  },
  onDeadline(s, config, now) {
    const rng = chanceFrom(s, now);
    // Nobody waits for a drawer who does not choose
    if (s.phase === 'choose') return going(pickWord(s, 0, now));
    if (s.phase === 'reveal') return going(nextDrawer(s, now, config, rng));
    if (now >= s.endsAt - 30 || hintTimes(s)[known(s)] === undefined) return going(reveal(s, now));
    const letters = lettersOf(wordText(DRAW_WORDS[s.word!]!, s.language));
    const hidden = s.boxes.flatMap((b, i) => (b === null ? [i] : []));
    const at = hidden[rng.int(0, hidden.length)]!;
    return going({ ...s, boxes: s.boxes.map((b, i) => (i === at ? letters[i]! : b)) });
  },
  /** The word goes only to those who may know it */
  sanitizeStateForPlayer(s, playerId) {
    const open = s.phase === 'reveal' || s.phase === 'finished' || playerId === s.drawerId || s.guessed.includes(playerId);
    return {
      ...s,
      choices: s.phase === 'choose' && playerId === s.drawerId ? s.choices : [],
      word: open ? s.word : null,
      used: [],
      talk: s.talk.map((t) => (t.kind === 'close' && t.id !== playerId ? { ...t, kind: 'guess' } : t)),
    };
  },
  getBotAction: () => null,
};
