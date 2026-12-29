import { describe, expect, it } from 'vitest';
import { chooseMemoryCard, createMemoryGame, flipMemoryCard, noticeCard, turnBack, type MemoryLevel, type MemoryState } from '../../packages/games/memory-match/src/index.js';
import { createNumberRushBoard, nextTarget, reshuffleRest } from '../../packages/games/number-rush/src/index.js';
import { createColorRushPrompt, pointsFor, type ColorRushPrompt } from '../../packages/games/color-rush/src/index.js';
import { reactionWinner, sampleBotReaction, sampleDecoys, type ReactionLevel } from '../../packages/games/reaction-battle/src/index.js';
import { seededRng } from './helpers/rng.js';

describe('memory match', () => {
  const twins = (s: MemoryState) => {
    const a = s.cards.find((c) => !c.matched)!;
    return [a.id, s.cards.find((c) => c.pairId === a.pairId && c.id !== a.id)!.id, s.cards.find((c) => c.pairId !== a.pairId && !c.matched)!.id] as const;
  };
  it('keeps the turn after a pair and passes it after a miss', () => {
    let s = createMemoryGame(8, 'fruits', ['A', 'B'], seededRng(3));
    const [a, b] = twins(s);
    s = flipMemoryCard(flipMemoryCard(s, a), b);
    expect(s).toMatchObject({ turn: 'A', pairs: { A: 1, B: 0 }, open: [], moves: 1 });
    const [c, , odd] = twins(s);
    s = flipMemoryCard(flipMemoryCard(s, c), odd);
    expect(s.open).toHaveLength(2);
    expect(flipMemoryCard(s, twins(s)[1])).toBe(s);
    expect(turnBack(s)).toMatchObject({ turn: 'B', open: [] });
  });
  it.each([6, 8, 12, 18] as const)('deals %i pairs with no repeats', (n) => {
    for (const theme of ['festive', 'fruits', 'animals', 'symbols'] as const) {
      const { cards } = createMemoryGame(n, theme, ['A'], seededRng(n));
      expect(cards).toHaveLength(n * 2);
      expect(new Set(cards.map((c) => c.symbol)).size).toBe(n);
    }
  });
  it('bots only use what they have seen, and better memories win', () => {
    const play = (levels: [MemoryLevel, MemoryLevel], seed: number) => {
      const rng = seededRng(seed);
      let s = createMemoryGame(12, 'animals', ['A', 'B'], rng);
      let minds = [new Set<number>(), new Set<number>()];
      while (!s.over) {
        const id = chooseMemoryCard(s, minds[s.turn === 'A' ? 0 : 1]!, rng);
        s = flipMemoryCard(s, id);
        minds = minds.map((m, i) => noticeCard(m, id, levels[i]!, rng));
        if (s.open.length === 2) s = turnBack(s);
      }
      expect(s.pairs.A! + s.pairs.B!).toBe(12);
      return Math.sign(s.pairs.A! - s.pairs.B!);
    };
    let easy = 0;
    for (let seed = 1; seed <= 60; seed++) easy += play(seed % 2 ? ['difficult', 'easy'] : ['easy', 'difficult'], seed) * (seed % 2 ? 1 : -1);
    expect(easy).toBeGreaterThan(25);
  });
});

describe('number rush', () => {
  it('counts up, down, and alternates black up with red down', () => {
    const values = (order: 'asc' | 'desc' | 'duo') => {
      const b = createNumberRushBoard(3, order, seededRng(2));
      return b.sequence.map((_, i) => nextTarget(b, i)!).map((t) => `${t.value}${t.red ? 'r' : ''}`).join(' ');
    };
    expect(values('asc')).toBe('1 2 3 4 5 6 7 8 9');
    expect(values('desc')).toBe('9 8 7 6 5 4 3 2 1');
    expect(values('duo')).toBe('1 4r 2 3r 3 2r 4 1r 5');
  });
  it('moves only the numbers that are left', () => {
    const b = createNumberRushBoard(5, 'asc', seededRng(4));
    const after = reshuffleRest(b, 10, seededRng(5));
    b.tiles.forEach((t, i) => t.value <= 10 && expect(after.tiles[i]).toBe(t));
    expect(new Set(after.tiles.map((t) => t.id)).size).toBe(25);
    expect(nextTarget(after, 25)).toBeNull();
  });
});

describe('color rush', () => {
  it.each(['easy', 'medium', 'hard'] as const)('gives a fair mix at %s', (level) => {
    const rng = seededRng(9);
    let last: ColorRushPrompt | undefined;
    let agree = 0;
    let words = 0;
    for (let i = 0; i < 2000; i++) {
      const p = createColorRushPrompt(level, rng, last);
      expect(p.ink.id).not.toBe(last?.ink.id);
      expect(p.options.some((o) => o.id === p.answer)).toBe(true);
      expect(p.answer).toBe(p.rule === 'ink' ? p.ink.id : p.word.id);
      if (p.ink === p.word) agree++;
      if (p.rule === 'word') words++;
      last = p;
    }
    expect(agree / 2000).toBeGreaterThan(0.1);
    expect(agree / 2000).toBeLessThan(0.45);
    expect(words > 0).toBe(level === 'hard');
  });
  it('pays more for a streak, up to five times', () => {
    expect([0, 4, 5, 12, 40].map(pointsFor)).toEqual([10, 10, 20, 30, 50]);
  });
});

describe('reaction battle', () => {
  it('has bots at believable speeds, faster with each level', () => {
    const average = (level: ReactionLevel) => {
      const rng = seededRng(6);
      const list = Array.from({ length: 1000 }, () => sampleBotReaction(level, rng));
      const times = list.filter((t) => t !== null);
      expect(Math.min(...times)).toBeGreaterThan(150);
      expect(list.length - times.length).toBeLessThan(120);
      return times.reduce((a, b) => a + b, 0) / times.length;
    };
    const [e, m, h, d] = (['easy', 'medium', 'hard', 'difficult'] as const).map(average);
    expect(e! > m! && m! > h! && h! > d!).toBe(true);
  });
  it('gives a false start to the other side, and keeps decoys clear of the real light', () => {
    expect(reactionWinner(null, 900)).toBe('b');
    expect(reactionWinner(210, 260)).toBe('a');
    expect(reactionWinner(null, null)).toBeNull();
    const rng = seededRng(1);
    for (let i = 0; i < 300; i++) expect(sampleDecoys(3000, rng).every((t) => t < 2400)).toBe(true);
  });
});
