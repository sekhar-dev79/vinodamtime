import { z } from 'zod';
import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';
import type { GameModule } from '@vinodam/game-engine';

export type WordHuntLanguage = 'en' | 'te' | 'hi';
export type WordHuntCategory = 'mixed' | 'festivals' | 'family' | 'nature' | 'india';

export interface WordPlacement {
  word: string;
  /** Grapheme cells forming this word */
  cells: number[];
  foundBy: string | null;
}

export const WORD_BANKS: Record<WordHuntLanguage, Record<Exclude<WordHuntCategory, 'mixed'>, ReadonlyArray<string>>> = {
  en: {
    festivals: ['DIWALI', 'SANKRANTI', 'HOLI', 'UGADI', 'PONGAL', 'ONAM', 'LAMPS', 'SWEETS', 'RANGOLI', 'DANCE'],
    family: ['SMILE', 'LAUGH', 'TOGETHER', 'COUSIN', 'STORY', 'DINNER', 'GAMES', 'MUSIC', 'HOME', 'LOVE'],
    nature: ['LOTUS', 'RIVER', 'OCEAN', 'MANGO', 'BANYAN', 'BREEZE', 'RAIN', 'CLOUD', 'PEACOCK', 'SUN'],
    india: ['INDIA', 'DECCAN', 'MUMBAI', 'CHENNAI', 'DELHI', 'KERALA', 'JAIPUR', 'KITE', 'SPICE', 'LOTUS'],
  },
  te: {
    festivals: ['ఉగాది', 'దీపావళి', 'సంక్రాంతి', 'పండగ', 'రంగు', 'ముగ్గు', 'దీపం', 'పాట'],
    family: ['కుటుంబం', 'అమ్మ', 'నాన్న', 'తాత', 'బామ్మ', 'ఇల్లు', 'నవ్వు', 'కథ'],
    nature: ['నది', 'చెట్టు', 'పువ్వు', 'మబ్బు', 'వాన', 'పక్షి', 'సూర్యుడు', 'నెమలి'],
    india: ['భారతం', 'తెలుగు', 'తిరుపతి', 'విజయవాడ', 'కాకినాడ', 'మధుర', 'కవిత', 'ఆట'],
  },
  hi: {
    festivals: ['दिवाली', 'होली', 'पोंगल', 'रंगोली', 'दीपक', 'मिठाई', 'खुशी', 'गाना'],
    family: ['परिवार', 'माता', 'पिता', 'दादा', 'दादी', 'घर', 'हंसी', 'कहानी'],
    nature: ['कमल', 'नदी', 'बारिश', 'बादल', 'आम', 'मोर', 'सूरज', 'फूल'],
    india: ['भारत', 'हिंदी', 'जयपुर', 'मुंबई', 'दिल्ली', 'केरल', 'खेल', 'मेल'],
  },
};

const FILL_ALPHABETS: Record<WordHuntLanguage, ReadonlyArray<string>> = {
  en: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''),
  te: ['అ', 'ఆ', 'ఇ', 'ఉ', 'క', 'గ', 'చ', 'జ', 'ట', 'త', 'ద', 'న', 'ప', 'బ', 'మ', 'య', 'ర', 'ల', 'వ', 'స', 'హ', 'ది', 'రా', 'కు'],
  hi: ['अ', 'आ', 'इ', 'क', 'ग', 'च', 'ज', 'त', 'द', 'न', 'प', 'ब', 'म', 'य', 'र', 'ल', 'व', 'स', 'ह', 'का', 'दी', 'रा', 'मा', 'ना'],
};

/** Split word into user-perceived grapheme clusters so Telugu/Hindi vowel signs never break apart */
export function splitGraphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

export const wordHuntConfigSchema = z.object({
  gridSize: z.union([z.literal(8), z.literal(10)]).default(8),
  language: z.enum(['en', 'te', 'hi']).default('en'),
  category: z.enum(['mixed', 'festivals', 'family', 'nature', 'india']).default('mixed'),
  wordCount: z.number().int().min(4).max(8).default(6),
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
  lastEvent: string;
  winnerPlayerIds: string[];
}

export interface WordHuntAction {
  type: 'claim_word';
  startIdx: number;
  endIdx: number;
}

const DIRS: ReadonlyArray<readonly [number, number]> = [
  [0, 1],   // right
  [1, 0],   // down
  [1, 1],   // diag down-right
  [1, -1],  // diag down-left
];

export function generateWordHuntBoard(
  config: WordHuntConfig,
  rng: RandomSource,
): { grid: string[]; words: WordPlacement[] } {
  const size = config.gridSize;
  const bank = WORD_BANKS[config.language];
  const rawPool =
    config.category === 'mixed'
      ? [...bank.festivals, ...bank.family, ...bank.nature, ...bank.india]
      : [...bank[config.category]];
  const unique = Array.from(new Set(rawPool)).filter((w) => splitGraphemes(w).length <= size);
  const shuffled = fisherYatesShuffle(unique, rng);

  const grid: Array<string | null> = Array<string | null>(size * size).fill(null);
  const placed: WordPlacement[] = [];

  for (const word of shuffled) {
    if (placed.length >= config.wordCount) break;
    const chars = splitGraphemes(word);
    let success = false;
    for (let attempt = 0; attempt < 80; attempt++) {
      const [dr, dc] = DIRS[rng.int(0, DIRS.length)]!;
      const rev = rng.int(0, 2) === 1;
      const letters = rev ? chars.slice().reverse() : chars;
      const r0 = rng.int(0, size);
      const c0 = rng.int(0, size);
      const rEnd = r0 + dr * (letters.length - 1);
      const cEnd = c0 + dc * (letters.length - 1);
      if (rEnd < 0 || rEnd >= size || cEnd < 0 || cEnd >= size) continue;

      let fits = true;
      const cells: number[] = [];
      for (let k = 0; k < letters.length; k++) {
        const idx = (r0 + dr * k) * size + (c0 + dc * k);
        if (grid[idx] !== null && grid[idx] !== letters[k]) {
          fits = false;
          break;
        }
        cells.push(idx);
      }
      if (!fits) continue;
      cells.forEach((idx, k) => {
        grid[idx] = letters[k]!;
      });
      placed.push({ word, cells, foundBy: null });
      success = true;
      break;
    }
    if (!success) continue;
  }

  const fill = FILL_ALPHABETS[config.language];
  const filledGrid = grid.map((cell) => cell ?? fill[rng.int(0, fill.length)]!);
  return { grid: filledGrid, words: placed };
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

export const wordHuntModule: GameModule<WordHuntConfig, WordHuntState, WordHuntAction> = {
  id: 'word-hunt',
  name: 'Word Hunt',
  description: 'Find hidden themed words across letter grids in English, Telugu, or Hindi.',
  version: '1.0.0',
  supportedModes: ['online_private', 'solo', 'offline'],
  minPlayers: 1,
  maxPlayers: 12,
  offlineCapable: true,
  instructions: [
    'Look for the hidden words horizontally, vertically, or diagonally (forward or backward).',
    'Tap the first letter and then the last letter of a word to claim it!',
    'In multiplayer, the first player to find each word earns points based on word length.',
  ],
  defaultConfig: { gridSize: 8, language: 'en', category: 'mixed', wordCount: 6 },
  configSchema: wordHuntConfigSchema,
  createInitialState(config, ctx) {
    const { grid, words } = generateWordHuntBoard(config, ctx.rng);
    const scores: Record<string, number> = {};
    ctx.playerIds.forEach((p) => { scores[p] = 0; });
    return {
      state: {
        gridSize: config.gridSize,
        language: config.language,
        grid,
        words,
        playerOrder: [...ctx.playerIds],
        scores,
        foundCount: 0,
        lastEvent: `Find all ${words.length} hidden words!`,
        winnerPlayerIds: [],
      },
      currentTurnPlayerId: null, // Simultaneous race!
    };
  },
  validateAction(state, _playerId, action) {
    if (state.foundCount >= state.words.length) return { valid: false, reason: 'All words already found!' };
    if (action.type !== 'claim_word') return { valid: false, reason: 'Invalid action.' };
    const line = resolveStraightLineCells(state.gridSize, action.startIdx, action.endIdx);
    if (!line || line.length < 2) return { valid: false, reason: 'Select a straight horizontal, vertical, or diagonal line.' };
    return { valid: true };
  },
  applyAction(state, playerId, action) {
    const line = resolveStraightLineCells(state.gridSize, action.startIdx, action.endIdx) ?? [];
    const lineKey = line.join(',');
    const revKey = line.slice().reverse().join(',');
    const textForward = line.map((i) => state.grid[i]!).join('');
    const textReverse = line.slice().reverse().map((i) => state.grid[i]!).join('');

    const matchIdx = state.words.findIndex((w) => {
      if (w.foundBy) return false;
      const wKey = w.cells.join(',');
      if (wKey === lineKey || wKey === revKey) return true;
      return w.word === textForward || w.word === textReverse;
    });

    if (matchIdx === -1) {
      return {
        state: { ...state, lastEvent: 'Not one of the remaining target words — try again!' },
        winnerPlayerIds: [],
        isDraw: false,
        completed: false,
        currentTurnPlayerId: null,
      };
    }

    const words = state.words.map((w, idx) => (idx === matchIdx ? { ...w, foundBy: playerId } : w));
    const word = words[matchIdx]!;
    const pts = Math.max(10, splitGraphemes(word.word).length * 3);
    const scores = { ...state.scores, [playerId]: (state.scores[playerId] ?? 0) + pts };
    const foundCount = words.filter((w) => w.foundBy !== null).length;
    const completed = foundCount >= words.length;

    let winnerPlayerIds: string[] = [];
    if (completed) {
      const topScore = Math.max(...Object.values(scores));
      winnerPlayerIds = Object.entries(scores)
        .filter(([, s]) => s === topScore)
        .map(([id]) => id);
    }

    return {
      state: {
        ...state,
        words,
        scores,
        foundCount,
        winnerPlayerIds,
        lastEvent: completed
          ? `All words found! Final word: ${word.word} (+${pts})`
          : `Found "${word.word}" (+${pts} pts)!`,
      },
      winnerPlayerIds,
      isDraw: completed && winnerPlayerIds.length > 1,
      completed,
      currentTurnPlayerId: null,
    };
  },
};
