import { z } from 'zod';
import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';
import type { GameActionResult, GameModule } from '@vinodam/game-engine';

export type WordHuntLanguage = 'en' | 'te' | 'hi';
export type WordHuntCategory = 'mixed' | 'festivals' | 'family' | 'nature' | 'india' | 'food' | 'animals';
/** Easy words only run right and down, normal adds the diagonals, hard also hides them backwards */
export type WordHuntLevel = 'easy' | 'normal' | 'hard';

export interface WordPlacement {
  word: string;
  /** Where the word runs, first letter first. Players only learn this once it is found. */
  cells: number[];
  foundBy: string | null;
}

export const WORD_BANKS: Record<WordHuntLanguage, Record<Exclude<WordHuntCategory, 'mixed'>, ReadonlyArray<string>>> = {
  en: {
    festivals: ['DIWALI', 'SANKRANTI', 'HOLI', 'UGADI', 'PONGAL', 'ONAM', 'LAMPS', 'SWEETS', 'RANGOLI', 'DANCE', 'KITES', 'BONFIRE', 'NAVRATRI', 'BAISAKHI', 'GARLAND', 'DRUMS'],
    family: ['SMILE', 'LAUGH', 'TOGETHER', 'COUSIN', 'STORY', 'DINNER', 'GAMES', 'MUSIC', 'HOME', 'LOVE', 'GRANDMA', 'BROTHER', 'SISTER', 'PICNIC', 'PHOTO', 'WEDDING'],
    nature: ['LOTUS', 'RIVER', 'OCEAN', 'MANGO', 'BANYAN', 'BREEZE', 'RAIN', 'CLOUD', 'PEACOCK', 'FOREST', 'JASMINE', 'MONSOON', 'SUNRISE', 'VALLEY', 'COCONUT'],
    india: ['INDIA', 'DECCAN', 'MUMBAI', 'CHENNAI', 'DELHI', 'KERALA', 'JAIPUR', 'GANGA', 'SPICE', 'KOLKATA', 'MYSURU', 'CRICKET', 'HAMPI', 'NILGIRI', 'GOA'],
    food: ['DOSA', 'IDLI', 'BIRYANI', 'SAMOSA', 'PANEER', 'CHUTNEY', 'PICKLE', 'LADDU', 'JALEBI', 'PAKORA', 'SAMBAR', 'LASSI', 'PAPAD', 'HALWA', 'TAMARIND'],
    animals: ['TIGER', 'ELEPHANT', 'MONKEY', 'PARROT', 'COBRA', 'CAMEL', 'LEOPARD', 'BUFFALO', 'RABBIT', 'TORTOISE', 'SQUIRREL', 'LION', 'HORSE', 'DEER'],
  },
  te: {
    festivals: ['ఉగాది', 'దీపావళి', 'సంక్రాంతి', 'పండగ', 'రంగు', 'ముగ్గు', 'దీపం', 'పాట'],
    family: ['కుటుంబం', 'అమ్మ', 'నాన్న', 'తాత', 'బామ్మ', 'ఇల్లు', 'నవ్వు', 'కథ'],
    nature: ['నది', 'చెట్టు', 'పువ్వు', 'మబ్బు', 'వాన', 'పక్షి', 'సూర్యుడు', 'నెమలి'],
    india: ['భారతం', 'తెలుగు', 'తిరుపతి', 'విజయవాడ', 'కాకినాడ', 'మధుర', 'కవిత', 'హైదరాబాద్'],
    food: ['ఇడ్లీ', 'దోశ', 'పులిహోర', 'అన్నం', 'పప్పు', 'పెరుగు', 'లడ్డు', 'ఆవకాయ', 'సాంబారు', 'పాయసం'],
    animals: ['ఏనుగు', 'సింహం', 'కుక్క', 'పిల్లి', 'కోతి', 'గుర్రం', 'నక్క', 'జింక', 'కుందేలు', 'తాబేలు'],
  },
  hi: {
    festivals: ['दिवाली', 'होली', 'पोंगल', 'रंगोली', 'दीपक', 'मिठाई', 'खुशी', 'गाना'],
    family: ['परिवार', 'माता', 'पिता', 'दादा', 'दादी', 'घर', 'हंसी', 'कहानी'],
    nature: ['कमल', 'नदी', 'बारिश', 'बादल', 'आम', 'मोर', 'सूरज', 'फूल'],
    india: ['भारत', 'हिंदी', 'जयपुर', 'मुंबई', 'दिल्ली', 'केरल', 'कोलकाता', 'हिमालय'],
    food: ['रोटी', 'चावल', 'समोसा', 'जलेबी', 'लड्डू', 'पनीर', 'पराठा', 'कचौड़ी', 'अचार', 'हलवा'],
    animals: ['हाथी', 'कुत्ता', 'बिल्ली', 'बंदर', 'घोड़ा', 'हिरण', 'खरगोश', 'कछुआ', 'गिलहरी', 'तोता'],
  },
};

const FILL_ALPHABETS: Record<WordHuntLanguage, ReadonlyArray<string>> = {
  en: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
  te: ['అ', 'ఆ', 'ఇ', 'ఉ', 'క', 'గ', 'చ', 'జ', 'ట', 'త', 'ద', 'న', 'ప', 'బ', 'మ', 'య', 'ర', 'ల', 'వ', 'స', 'హ', 'ది', 'రా', 'కు'],
  hi: ['अ', 'आ', 'इ', 'क', 'ग', 'च', 'ज', 'त', 'द', 'न', 'प', 'ब', 'म', 'य', 'र', 'ल', 'व', 'स', 'ह', 'का', 'दी', 'रा', 'मा', 'ना'],
};

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const VIRAMA = /[\u094D\u0C4D]$/;
/** Split a word into the letters a reader sees, so Telugu and Hindi vowel signs and joined consonants never break apart */
export function splitGraphemes(text: string): string[] {
  const out: string[] = [];
  for (const { segment } of segmenter.segment(text)) {
    // Older browsers split a joined consonant after its first half
    if (out.length > 0 && VIRAMA.test(out[out.length - 1]!)) out[out.length - 1] += segment;
    else out.push(segment);
  }
  return out;
}

const CATEGORIES = ['mixed', 'festivals', 'family', 'nature', 'india', 'food', 'animals'] as const satisfies ReadonlyArray<WordHuntCategory>;

export const wordHuntConfigSchema = z.object({
  gridSize: z.union([z.literal(8), z.literal(10), z.literal(12)]).default(8),
  language: z.enum(['en', 'te', 'hi']).default('en'),
  category: z.enum(CATEGORIES).default('mixed'),
  wordCount: z.number().int().min(4).max(14).optional(),
  level: z.enum(['easy', 'normal', 'hard']).default('normal'),
  /** Seconds until the hunt ends, or 0 to play until every word is found */
  timeLimit: z.number().int().min(0).max(900).default(0),
});

export type WordHuntConfig = z.infer<typeof wordHuntConfigSchema>;

export interface WordHuntState {
  gridSize: number;
  language: WordHuntLanguage;
  grid: string[];
  words: WordPlacement[];
  playerOrder: string[];
  scores: Record<string, number>;
  foundCount: number;
  endsAt: number | null;
  completed: boolean;
  winnerPlayerIds: string[];
}

export interface WordHuntAction {
  type: 'claim_word';
  startIdx: number;
  endIdx: number;
}

const STRAIGHT = [[0, 1], [1, 0]] as const;
const DIRECTIONS: Record<WordHuntLevel, ReadonlyArray<readonly [number, number]>> = {
  easy: STRAIGHT,
  normal: [...STRAIGHT, [1, 1], [-1, 1]],
  hard: [...STRAIGHT, [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]],
};
const WORDS_FOR_SIZE: Record<number, number> = { 8: 6, 10: 9, 12: 12 };

function layWords(config: WordHuntConfig, rng: RandomSource): { grid: Array<string | null>; words: WordPlacement[] } {
  const size = config.gridSize;
  const bank = WORD_BANKS[config.language];
  const pool = config.category === 'mixed' ? Object.values(bank).flat() : bank[config.category];
  const wanted = config.wordCount ?? WORDS_FOR_SIZE[size]!;
  const grid = Array<string | null>(size * size).fill(null);
  const words: WordPlacement[] = [];
  for (const word of fisherYatesShuffle([...new Set(pool)], rng)) {
    if (words.length >= wanted) break;
    const letters = splitGraphemes(word);
    if (letters.length > size || words.some((w) => w.word.includes(word) || word.includes(w.word))) continue;
    let best: { cells: number[]; crossed: number } | null = null;
    for (let attempt = 0; attempt < 60; attempt++) {
      const [dr, dc] = DIRECTIONS[config.level][rng.int(0, DIRECTIONS[config.level].length)]!;
      const r0 = rng.int(0, size);
      const c0 = rng.int(0, size);
      const r1 = r0 + dr * (letters.length - 1);
      const c1 = c0 + dc * (letters.length - 1);
      if (r1 < 0 || r1 >= size || c1 < 0 || c1 >= size) continue;
      const cells = letters.map((_, k) => (r0 + dr * k) * size + c0 + dc * k);
      if (cells.some((c, k) => grid[c] !== null && grid[c] !== letters[k])) continue;
      // Words that cross each other make a better puzzle, so a crossing beats an empty stretch
      const crossed = cells.filter((c) => grid[c] !== null).length;
      if (!best || crossed > best.crossed) best = { cells, crossed };
      if (attempt >= 20 && best) break;
    }
    if (!best) continue;
    best.cells.forEach((c, k) => { grid[c] = letters[k]!; });
    words.push({ word, cells: best.cells, foundBy: null });
  }
  return { grid, words };
}

export function generateWordHuntBoard(config: WordHuntConfig, rng: RandomSource): { grid: string[]; words: WordPlacement[] } {
  let laid = layWords(config, rng);
  const wanted = config.wordCount ?? WORDS_FOR_SIZE[config.gridSize]!;
  for (let i = 0; i < 12 && laid.words.length < wanted; i++) {
    const again = layWords(config, rng);
    if (again.words.length > laid.words.length) laid = again;
  }
  const fill = FILL_ALPHABETS[config.language];
  return { grid: laid.grid.map((cell) => cell ?? fill[rng.int(0, fill.length)]!), words: laid.words };
}

export function resolveStraightLineCells(size: number, startIdx: number, endIdx: number): number[] | null {
  if (startIdx < 0 || endIdx < 0 || startIdx >= size * size || endIdx >= size * size) return null;
  const r0 = Math.floor(startIdx / size);
  const c0 = startIdx % size;
  const r1 = Math.floor(endIdx / size);
  const c1 = endIdx % size;
  const dr = r1 - r0;
  const dc = c1 - c0;
  const steps = Math.max(Math.abs(dr), Math.abs(dc));
  if (steps === 0) return [startIdx];
  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null;
  const sr = dr === 0 ? 0 : dr > 0 ? 1 : -1;
  const sc = dc === 0 ? 0 : dc > 0 ? 1 : -1;
  const line: number[] = [];
  for (let k = 0; k <= steps; k++) {
    line.push((r0 + sr * k) * size + (c0 + sc * k));
  }
  return line;
}

/** The word a line spells, read either way, if it is still to be found */
export function wordOnLine(state: Pick<WordHuntState, 'grid' | 'words'>, line: ReadonlyArray<number>): { index: number; cells: number[] } | null {
  const forward = line.map((i) => state.grid[i]!).join('');
  const back = line.slice().reverse();
  const backward = back.map((i) => state.grid[i]!).join('');
  const index = state.words.findIndex((w) => !w.foundBy && (w.word === forward || w.word === backward));
  return index < 0 ? null : { index, cells: state.words[index]!.word === forward ? [...line] : back };
}

const finish = (state: WordHuntState): GameActionResult<WordHuntState> => {
  const top = Math.max(...Object.values(state.scores));
  const winnerPlayerIds = state.playerOrder.filter((id) => state.scores[id] === top);
  const draw = winnerPlayerIds.length > 1;
  return { state: { ...state, completed: true, winnerPlayerIds }, winnerPlayerIds, isDraw: draw, completed: true, currentTurnPlayerId: null };
};

export const wordHuntModule: GameModule<WordHuntConfig, WordHuntState, WordHuntAction> = {
  id: 'word-hunt',
  name: 'Word Hunt',
  description: 'Find hidden themed words across letter grids in English, Telugu, or Hindi.',
  version: '2.0.0',
  supportedModes: ['online_private', 'solo', 'offline'],
  minPlayers: 1,
  maxPlayers: 12,
  offlineCapable: true,
  instructions: [
    'Words run across, down and diagonally. On hard they can also run backwards.',
    'Swipe across a word, or tap its first letter and then its last.',
    'With other players, whoever finds a word first scores for it. Longer words score more.',
  ],
  defaultConfig: { gridSize: 8, language: 'en', category: 'mixed', level: 'normal', timeLimit: 0 },
  configSchema: wordHuntConfigSchema,
  createInitialState(config, ctx) {
    const { grid, words } = generateWordHuntBoard(config, ctx.rng);
    return {
      state: {
        gridSize: config.gridSize,
        language: config.language,
        grid,
        words,
        playerOrder: [...ctx.playerIds],
        scores: Object.fromEntries(ctx.playerIds.map((p) => [p, 0])),
        foundCount: 0,
        endsAt: config.timeLimit ? Date.parse(ctx.nowIso) + config.timeLimit * 1000 : null,
        completed: false,
        winnerPlayerIds: [],
      },
      currentTurnPlayerId: null, // Everyone hunts at once
    };
  },
  validateAction(state, playerId, action) {
    if (state.completed) return { valid: false, reason: 'The hunt is over.' };
    if (!state.playerOrder.includes(playerId)) return { valid: false, reason: 'You are watching this one.' };
    if (action.type !== 'claim_word') return { valid: false, reason: 'Invalid action.' };
    const line = resolveStraightLineCells(state.gridSize, action.startIdx, action.endIdx);
    if (!line || line.length < 2) return { valid: false, reason: 'Words run in a straight line.' };
    return { valid: true };
  },
  applyAction(state, playerId, action) {
    const hit = wordOnLine(state, resolveStraightLineCells(state.gridSize, action.startIdx, action.endIdx) ?? []);
    if (!hit) return { state, winnerPlayerIds: [], isDraw: false, completed: false, currentTurnPlayerId: null };
    const words = state.words.map((w, i) => (i === hit.index ? { ...w, cells: hit.cells, foundBy: playerId } : w));
    const next: WordHuntState = {
      ...state,
      words,
      scores: { ...state.scores, [playerId]: state.scores[playerId]! + hit.cells.length * 10 },
      foundCount: state.foundCount + 1,
    };
    return next.foundCount >= words.length ? finish(next) : { state: next, winnerPlayerIds: [], isDraw: false, completed: false, currentTurnPlayerId: null };
  },
  deadline: (state) => (state.completed ? null : state.endsAt),
  onDeadline: (state) => finish(state),
  sanitizeStateForPlayer: (state) => ({ ...state, words: state.words.map((w) => (w.foundBy || state.completed ? w : { ...w, cells: [] })) }),
  getBotAction(state, _botId, difficulty, _config, rng) {
    const left = state.words.filter((w) => !w.foundBy);
    if (state.completed || left.length === 0) return null;
    // Weaker rivals spot the short words first, and leave the long ones to you
    left.sort((a, b) => a.cells.length - b.cells.length);
    const { cells } = left[difficulty === 'easy' ? 0 : rng.int(0, left.length)]!;
    return { type: 'claim_word', startIdx: cells[0]!, endIdx: cells[cells.length - 1]! };
  },
};
