import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';

export type MemoryTheme = 'festive' | 'fruits' | 'animals' | 'symbols';

const THEME_SETS: Record<MemoryTheme, ReadonlyArray<string>> = {
  festive: ['🪔', '🪷', '🦚', '🎊', '🥁', '🪁', '🌼', '🎶', '⭐', '🏮', '🎁', '🔔', '🎆', '🌙', '🐘', '🎭', '🍬', '👑'],
  fruits: ['🥭', '🍌', '🍉', '🍇', '🍊', '🍎', '🍍', '🥥', '🍓', '🍒', '🥝', '🍐', '🍋', '🫐', '🥕', '🌽', '🍆', '🍄'],
  animals: ['🐘', '🐯', '🐢', '🦋', '🐬', '🦜', '🦊', '🐼', '🦁', '🐸', '🦒', '🐝', '🐧', '🦉', '🐙', '🦓', '🐇', '🦀'],
  symbols: ['◆', '●', '▲', '■', '★', '♥', '♣', '♠', '✚', '☂', '☾', '☀', '♫', '⚓', '✈', '✂', '☎', '⚑'],
};

export interface MemoryCard {
  id: number;
  pairId: string;
  symbol: string;
  matched: boolean;
}

export function createMemoryDeck(pairCount: number, theme: MemoryTheme, rng: RandomSource): MemoryCard[] {
  const pool = THEME_SETS[theme];
  const chosen = fisherYatesShuffle(pool.slice(), rng).slice(0, Math.max(4, Math.min(pairCount, pool.length)));
  const doubled = chosen.flatMap((symbol, i) => [0, 1].map(() => ({ pairId: `p-${i}`, symbol, matched: false })));
  return fisherYatesShuffle(doubled, rng).map((c, idx) => ({ ...c, id: idx }));
}

export interface MemoryState {
  cards: MemoryCard[];
  /** Face up right now: one card, or two that did not match and are still on show */
  open: number[];
  players: string[];
  turn: string;
  pairs: Record<string, number>;
  /** Turns taken, two cards each */
  moves: number;
  /** Pairs found one after another by whoever is playing */
  run: number;
  over: boolean;
}

export const createMemoryGame = (pairCount: number, theme: MemoryTheme, players: string[], rng: RandomSource): MemoryState => ({
  cards: createMemoryDeck(pairCount, theme, rng), open: [], players, turn: players[0]!, pairs: Object.fromEntries(players.map((p) => [p, 0])), moves: 0, run: 0, over: false,
});

/** Turn a card up. A pair stays with the player, who goes again; two that differ wait for `turnBack`. */
export function flipMemoryCard(s: MemoryState, id: number): MemoryState {
  const card = s.cards[id];
  if (!card || card.matched || s.over || s.open.length === 2 || s.open.includes(id)) return s;
  const open = [...s.open, id];
  if (open.length === 1) return { ...s, open };
  const moves = s.moves + 1;
  if (s.cards[open[0]!]!.pairId !== card.pairId) return { ...s, open, moves, run: 0 };
  const cards = s.cards.map((c) => (c.pairId === card.pairId ? { ...c, matched: true } : c));
  return { ...s, cards, open: [], moves, run: s.run + 1, pairs: { ...s.pairs, [s.turn]: s.pairs[s.turn]! + 1 }, over: cards.every((c) => c.matched) };
}

/** Turn the two odd cards face down and pass the turn */
export function turnBack(s: MemoryState): MemoryState {
  if (s.open.length !== 2) return s;
  return { ...s, open: [], turn: s.players[(s.players.indexOf(s.turn) + 1) % s.players.length]! };
}

export type MemoryLevel = 'easy' | 'medium' | 'hard' | 'difficult';
/** How likely each bot is to take in a card it sees, out of a hundred */
const RECALL: Record<MemoryLevel, number> = { easy: 30, medium: 55, hard: 80, difficult: 100 };

/** What a bot remembers: the cards it noticed while they were face up. Call this for every card that is turned. */
export function noticeCard(known: ReadonlySet<number>, id: number, level: MemoryLevel, rng: RandomSource): Set<number> {
  const next = new Set(known);
  if (rng.int(0, 100) < RECALL[level]) next.add(id);
  return next;
}

/** The next card a bot turns, using only what it has noticed */
export function chooseMemoryCard(s: MemoryState, known: ReadonlySet<number>, rng: RandomSource): number {
  const down = s.cards.filter((c) => !c.matched && !s.open.includes(c.id));
  const recall = down.filter((c) => known.has(c.id));
  if (s.open.length === 1) {
    const twin = recall.find((c) => c.pairId === s.cards[s.open[0]!]!.pairId);
    if (twin) return twin.id;
  } else {
    const pair = recall.find((c) => recall.some((o) => o.id !== c.id && o.pairId === c.pairId));
    if (pair) return pair.id;
  }
  // Nothing certain: turn a card it has not seen, which is where the news is
  const fresh = down.filter((c) => !known.has(c.id));
  const from = fresh.length > 0 ? fresh : down;
  return from[rng.int(0, from.length)]!.id;
}
