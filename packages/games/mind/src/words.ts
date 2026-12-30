import type { RandomSource } from '@vinodam/fairness';
import { neighbours, pick, randomPath, range, shuffle, type MindHint, type MindLevel } from './common.js';
import { WORD_LIST } from './wordlist.js';

export interface WordPuzzle {
  size: number;
  /** One letter in each square, or an empty text for a stone */
  letters: string[];
  words: Array<{ text: string; cells: number[] }>;
}
export interface WordState {
  /** The words found so far, as squares in order */
  found: number[][];
  /** Letters of the next word that hints have given away */
  shown: number[];
}

const DICTIONARY = new Set(WORD_LIST);
const BY_LENGTH = new Map<number, string[]>();
WORD_LIST.forEach((w) => BY_LENGTH.set(w.length, [...(BY_LENGTH.get(w.length) ?? []), w]));

const LEVELS: Record<MindLevel, { size: number; lengths: number[]; stones: number }> = {
  easy: { size: 4, lengths: [3, 4, 5], stones: 1 },
  medium: { size: 5, lengths: [4, 5, 6], stones: 2 },
  hard: { size: 6, lengths: [4, 5, 6, 7], stones: 3 },
  expert: { size: 7, lengths: [5, 6, 7, 8], stones: 4 },
};

/** Lengths that add up to exactly this much */
function split(total: number, lengths: number[], rng: RandomSource): number[] | null {
  if (total === 0) return [];
  for (const n of shuffle(lengths, rng)) {
    if (n > total) continue;
    const rest = split(total - n, lengths, rng);
    if (rest) return [n, ...rest];
  }
  return null;
}

export function makeWords(level: MindLevel, rng: RandomSource): WordPuzzle {
  const L = LEVELS[level];
  const n = L.size * L.size;
  for (;;) {
    const lengths = split(n - L.stones, L.lengths, rng);
    if (!lengths || new Set(lengths).size < 2 || lengths.length < L.stones) continue;
    // One long line through the board, cut into words with stones in some of the gaps
    const line = randomPath(L.size, L.size, rng);
    const gaps = new Set(shuffle(range(lengths.length), rng).slice(0, L.stones));
    const letters = Array<string>(n).fill('');
    const words: WordPuzzle['words'] = [];
    let at = 0;
    lengths.forEach((len, k) => {
      if (gaps.has(k)) at++;
      const cells = line.slice(at, at + len);
      at += len;
      const text = pick(BY_LENGTH.get(len)!.filter((w) => !words.some((x) => x.text === w)), rng);
      if (rng.int(0, 2)) cells.reverse();
      cells.forEach((c, i) => { letters[c] = text[i]!; });
      words.push({ text, cells });
    });
    return { size: L.size, letters, words };
  }
}

export const startWords = (): WordState => ({ found: [], shown: [] });
export const wordsDone = (p: WordPuzzle, s: WordState): boolean => s.found.reduce((n, w) => n + w.length, 0) === p.letters.filter(Boolean).length;
export const wordAt = (p: Pick<WordPuzzle, 'letters'>, cells: readonly number[]): string => cells.map((c) => p.letters[c]).join('');
/** Lengths still to be found, shortest first */
export function lengthsLeft(p: WordPuzzle, s: WordState): number[] {
  const left = p.words.map((w) => w.text.length).sort((a, b) => a - b);
  for (const w of s.found) left.splice(left.indexOf(w.length), 1);
  return left;
}
export function stepWord(p: WordPuzzle, s: WordState, line: number[], to: number): number[] {
  const at = line.indexOf(to);
  if (at >= 0) return at === line.length - 2 ? line.slice(0, -1) : line;
  if (!p.letters[to] || s.found.some((w) => w.includes(to))) return line;
  if (line.length === 0) return [to];
  return neighbours(p.size, p.size)[line[line.length - 1]!]!.includes(to) ? [...line, to] : line;
}
/** Adds a traced word, or says in a few words why it does not count */
export function addWord(p: WordPuzzle, s: WordState, line: number[]): { state: WordState } | { no: string } {
  const text = wordAt(p, line);
  if (line.length < 3) return { no: '' };
  if (!DICTIONARY.has(text)) return { no: `${text} isn't in the word list` };
  if (!lengthsLeft(p, s).includes(line.length)) return { no: `No ${line.length}-letter word is missing` };
  return { state: { found: [...s.found, line], shown: s.shown.some((c) => line.includes(c)) ? [] : s.shown } };
}

export function hintWords(p: WordPuzzle, s: WordState): MindHint<WordState> | null {
  const open = p.words.filter((w) => !s.found.some((f) => f.join() === w.cells.join()));
  const other = s.found.find((f) => !p.words.some((w) => w.cells.join() === f.join()));
  if (other) return { state: { ...s, found: s.found.filter((f) => f !== other) }, back: true, look: other, text: `${wordAt(p, other)} is a word, but these letters are needed for something else. Take it back.` };
  if (open.length === 0) return null;
  const used = new Set(s.found.flat());
  const near = neighbours(p.size, p.size);
  const ways = (c: number) => near[c]!.filter((d) => p.letters[d] && !used.has(d)).length;
  const now = open.find((w) => s.shown.length > 0 && w.cells[0] === s.shown[0])
    ?? [...open].sort((a, b) => Math.min(...a.cells.map(ways)) - Math.min(...b.cells.map(ways)) || a.cells.length - b.cells.length)[0]!;
  const shown = now.cells.slice(0, s.shown[0] === now.cells[0] ? s.shown.length + 1 : 1);
  const len = now.cells.length;
  if (shown.length === len) return { state: { found: [...s.found, now.cells], shown: [] }, look: now.cells, text: `${now.text}! ${open.length === 1 ? 'That was the last one, and every letter is used.' : `${open.length - 1} to go.`}` };
  const tight = [...now.cells].sort((a, b) => ways(a) - ways(b))[0]!;
  const text = shown.length > 1 ? `${wordAt(p, shown)}, and ${len - shown.length} more.`
    : ways(tight) <= 1 ? `This ${p.letters[tight]} has a single way out, so begin there. Its word has ${len} letters and starts with ${now.text[0]}.`
    : `Begin at the edge, where letters have few ways out. A ${len}-letter word starts at this ${now.text[0]}.`;
  return { state: { ...s, shown }, look: shown.length > 1 ? shown : [now.cells[0]!, tight], text };
}
