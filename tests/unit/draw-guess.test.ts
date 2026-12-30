import { describe, expect, it } from 'vitest';
import {
  addInk, boxesOf, CHOOSE_MS, DRAW_WORDS, drawGuessConfigSchema, drawGuessModule, guessPoints, INK_LIMIT, judgeGuess, lettersOf, offerWords, readInk, REVEAL_MS, SKETCHES,
  type DrawGuessAction, type DrawGuessState, type InkMark,
} from '../../packages/games/draw-guess/src/index.js';

const seeded = (seed: number) => { let a = seed; return { int: (lo: number, hi: number) => { if (hi <= lo) throw new Error('empty range'); a = (a * 1103515245 + 12345) % 2147483648; return lo + (a % (hi - lo)); } }; };
const START = Date.parse('2027-01-01T10:00:00Z');
const config = drawGuessConfigSchema.parse({ rounds: 1, drawSeconds: 60 });
const begin = (ids = ['asha', 'bala', 'chitra'], more = {}) => { const c = { ...config, ...more }; return { c, s: drawGuessModule.createInitialState(c, { playerIds: ids, rng: seeded(7), nowIso: new Date(START).toISOString() }).state }; };
const act = (s: DrawGuessState, who: string, a: DrawGuessAction, now: number) => { const ok = drawGuessModule.validateAction(s, who, a, config); expect(ok.reason).toBeUndefined(); return drawGuessModule.applyAction(s, who, a, config, seeded(1), now).state; };
const nameOf = (s: DrawGuessState) => DRAW_WORDS[s.word!]!.en;
const word = (en: string) => DRAW_WORDS.find((w) => w.en === en)!;

describe('words and guesses', () => {
  it('have no doubles, and every drawing of the computer belongs to one', () => {
    expect(new Set(DRAW_WORDS.map((w) => w.en)).size).toBe(DRAW_WORDS.length);
    for (const k of Object.keys(SKETCHES)) expect(word(k), k).toBeDefined();
    for (const w of DRAW_WORDS) { expect(w.en.length).toBeLessThanOrEqual(24); if (w.te) expect(w.te).toMatch(/^[\u0C00-\u0C7F ]+$/); }
  });
  it.each([
    ['cat', 'Cat ', 'right'], ['cat', 'cats', 'right'], ['cat', 'pilli', 'right'], ['cat', 'పిల్లి', 'right'], ['cat', 'dog', 'no'], ['cat', '', 'no'], ['cat', '!!', 'no'],
    ['ice cream', 'icecream', 'right'], ['ice cream', 'Ice-Cream', 'right'], ['elephant', 'elefant', 'no'], ['elephant', 'elephent', 'close'], ['monkey', 'koti', 'right'], ['monkey', 'kothi', 'right'],
    ['bicycle', 'cycle', 'right'], ['tortoise', 'turtle', 'right'], ['butterfly', 'butterflies', 'no'], ['key', 'thalamchevi', 'right'], ['bus', 'bu', 'no'], ['glasses', 'glasse', 'close'],
  ])('%s: "%s" is %s', (w, said, want) => { expect(judgeGuess(word(w), said)).toBe(want); });
  it('never takes one word of the list for another', () => {
    const wrong = DRAW_WORDS.flatMap((a) => DRAW_WORDS.filter((b) => a !== b && judgeGuess(a, b.en) === 'right').map((b) => `${b.en} for ${a.en}`));
    // A cricket bat is a bat to anybody who plays, whatever else flies by that name
    expect(wrong).toEqual(['bat for cricket bat']);
  });
  it('count Telugu letters the way a reader does', () => {
    expect(lettersOf('పిల్లి')).toEqual(['పి', 'ల్లి']);
    expect(boxesOf('ice cream').map((b) => (b === ' ' ? '_' : '.')).join('')).toBe('..._.....');
  });
  it('offer three different words, and only ones with a Telugu name in Telugu', () => {
    for (let k = 1; k < 60; k++) {
      const te = offerWords('hard', 'te', [], seeded(k));
      expect(new Set(te).size).toBe(3);
      te.forEach((i) => expect(DRAW_WORDS[i]!.te).toBeTruthy());
      const used = [1, 2, 3, 4, 5];
      offerWords('mixed', 'en', used, seeded(k)).forEach((i) => expect(used).not.toContain(i));
    }
  });
});

describe('a match', () => {
  it('goes round, pays for speed, and ends with a winner', () => {
    let { s } = begin();
    let now = START;
    const drawers: string[] = [];
    for (let t = 0; t < 3; t++) {
      drawers.push(s.drawerId);
      const [a, b] = s.playerOrder.filter((p) => p !== s.drawerId) as [string, string];
      s = act(s, s.drawerId, { type: 'choose', index: 1 }, (now += 1000));
      s = act(s, a, { type: 'guess', text: nameOf(s) }, (now += 6000));
      expect(s.phase).toBe('draw');
      expect(s.gains[a]).toBe(guessPoints(54_000, 60_000));
      expect(drawGuessModule.validateAction(s, a, { type: 'guess', text: 'x' }, config).valid).toBe(false);
      s = act(s, b, { type: 'guess', text: nameOf(s) }, (now += 30_000));
      expect(s.phase).toBe('reveal');
      expect(s.gains[a]!).toBeGreaterThan(s.gains[b]!);
      expect(s.gains[s.drawerId]).toBe(90);
      const r = drawGuessModule.onDeadline!(s, config, (now += REVEAL_MS));
      s = r.state;
      expect(r.completed).toBe(t === 2);
    }
    expect(new Set(drawers).size).toBe(3);
    expect(s.phase).toBe('finished');
    expect(s.winnerPlayerIds.length).toBeGreaterThan(0);
    expect(Object.values(s.scores).every((n) => n > 0)).toBe(true);
  });
  it('moves on by itself: a word is picked, letters appear, and time runs out', () => {
    let { s } = begin();
    expect(drawGuessModule.deadline!(s)).toBe(START + CHOOSE_MS);
    let steps = 0;
    while (s.phase !== 'reveal' && steps++ < 12) s = drawGuessModule.onDeadline!(s, config, drawGuessModule.deadline!(s)!).state;
    expect(s.phase).toBe('reveal');
    expect(steps).toBeLessThanOrEqual(6);
    expect(Object.values(s.scores).every((n) => n === 0)).toBe(true);
    // At least half of a word is always left to guess
    let { s: q } = begin();
    q = act(q, q.drawerId, { type: 'choose', index: 2 }, START);
    const letters = q.boxes.filter((b) => b !== ' ').length;
    for (let next = drawGuessModule.deadline!(q)!; next < q.endsAt; next = drawGuessModule.deadline!(q)!) q = drawGuessModule.onDeadline!(q, config, next).state;
    expect(q.boxes.filter((b) => b && b !== ' ').length).toBeLessThanOrEqual(letters / 2);
  });
  it('tells the word to nobody who still has to guess it', () => {
    let { s } = begin();
    const [a, b] = s.playerOrder.filter((p) => p !== s.drawerId) as [string, string];
    const seen = (p: string) => drawGuessModule.sanitizeStateForPlayer!(s, p) as DrawGuessState;
    expect(seen(a).choices).toEqual([]);
    expect(seen(s.drawerId).choices).toHaveLength(3);
    s = act(s, s.drawerId, { type: 'choose', index: 0 }, START + 1);
    s = act(s, a, { type: 'guess', text: nameOf(s) }, START + 2000);
    expect(seen(a).word).toBe(s.word);
    expect(seen(b).word).toBeNull();
    expect(seen(b).used).toEqual([]);
    expect(seen('someone else').word).toBeNull();
    expect(JSON.stringify(seen(b).talk).toLowerCase()).not.toContain(nameOf(s).toLowerCase());
  });
  it('tells only the one who said it that a guess was close', () => {
    let { s } = begin();
    const [a, b] = s.playerOrder.filter((p) => p !== s.drawerId) as [string, string];
    s = { ...s, choices: [DRAW_WORDS.indexOf(word('elephant')), 0, 1] };
    s = act(s, s.drawerId, { type: 'choose', index: 0 }, START);
    s = act(s, a, { type: 'guess', text: 'elephent' }, START + 900);
    const kind = (p: string) => (drawGuessModule.sanitizeStateForPlayer!(s, p) as DrawGuessState).talk[0]!.kind;
    expect([kind(a), kind(b), kind(s.drawerId)]).toEqual(['close', 'guess', 'guess']);
  });
  it('is skipped by its drawer, or by more than half of the others', () => {
    let { s } = begin(['a', 'b', 'c', 'd']);
    const others = s.playerOrder.filter((p) => p !== s.drawerId);
    s = act(s, s.drawerId, { type: 'choose', index: 0 }, START);
    const quit = act(s, s.drawerId, { type: 'skip' }, START + 5);
    expect(quit.phase).toBe('reveal');
    s = act(s, others[0]!, { type: 'skip' }, START + 5);
    expect(s.phase).toBe('draw');
    s = act(s, others[1]!, { type: 'skip' }, START + 6);
    expect(s.phase).toBe('reveal');
  });
  it('lets nobody act out of turn', () => {
    const { s } = begin();
    const other = s.playerOrder.find((p) => p !== s.drawerId)!;
    const ok = (who: string, a: unknown) => drawGuessModule.validateAction(s, who, a as DrawGuessAction, config).valid;
    expect(ok(other, { type: 'choose', index: 0 })).toBe(false);
    expect(ok(s.drawerId, { type: 'choose', index: 3 })).toBe(false);
    expect(ok(other, { type: 'guess', text: 'cat' })).toBe(false);
    expect(ok('stranger', { type: 'choose', index: 0 })).toBe(false);
  });
});

describe('ink', () => {
  it('is refused unless every bit of it is ink', () => {
    expect(readInk([{ k: 'p', i: 1, c: 0, w: 1, p: [0, 0, 500, 1000] }, { k: 'f', c: 3, x: 5, y: 5 }, { k: 'u' }, { k: 'x' }])).toHaveLength(4);
    for (const bad of [null, [], 'x', [null], [{ k: 'p', i: 1, c: 99, w: 1, p: [0, 0] }], [{ k: 'p', i: 1, c: 0, w: 1, p: [0] }], [{ k: 'p', i: 1, c: 0, w: 1, p: [0, '1'] }], [{ k: 'p', i: 1, c: 0, w: 1, p: [0, 9999] }], [{ k: 'f', c: 1, x: 1.5, y: 2 }], [{ k: 'boom' }], Array(50).fill({ k: 'u' })]) expect(readInk(bad)).toBeNull();
    expect(readInk([{ k: 'u', extra: 'x'.repeat(1000) }])).toEqual([{ k: 'u' }]);
  });
  it('joins the pieces of a stroke, takes back, and clears', () => {
    let m: InkMark[] = [];
    for (const p of [[1, 1], [2, 2], [3, 3]]) m = addInk(m, { k: 'p', i: 5, c: 0, w: 1, p });
    expect(m).toEqual([{ k: 'p', i: 5, c: 0, w: 1, p: [1, 1, 2, 2, 3, 3] }]);
    m = addInk(m, { k: 'f', c: 2, x: 1, y: 1 });
    expect(addInk(m, { k: 'u' })).toHaveLength(1);
    expect(addInk(m, { k: 'x' })).toEqual([]);
  });
  it('stops at a full sheet', () => {
    let m: InkMark[] = [];
    for (let i = 0; i < INK_LIMIT.marks + 20; i++) m = addInk(m, { k: 'f', c: 1, x: 1, y: 1 });
    expect(m).toHaveLength(INK_LIMIT.marks);
  });
});
