import { describe, expect, it } from 'vitest';
import {
  addWord, bridgesDone, buildBridge, canPour, clueIn, crownClashes, crownsDone, diyaClashes, diyasDone, extendPath, hintBridges, hintCrowns, hintDiyas, hintPath, hintPicture,
  hintQuilt, hintSky, hintSum, hintWater, hintWords, layPatch, linesDone, litBy, makeBridges, makeCrowns, makeDiyas, makePath, makePicture, makeQuilt, makeSky, makeSum, makeWater, makeWords,
  mergeTiles, MIND_LEVELS, neighbours, patchCells, pathDone, pictureDone, pictureOk, pour, quiltDone, seededSource, seedOf, skyClashes, skyDone, skyFaults, solveSum, solveWater,
  startBridges, startCrowns, startDiyas, startPath, startPicture, startQuilt, startSky, startSum, startWater, startWords, stepWord, sumDone, tilesLeft, wallKey, waterDone, wordsDone,
  type MindHint, type MindLevel,
} from '../../packages/games/mind/src/index.js';

/** Refuses an empty range, as the browser's own source would hang on one */
const strict = (seed: number) => {
  const rng = seededSource(seed);
  return { int: (a: number, b: number) => { if (!(b > a)) throw new Error('empty range'); return rng.int(a, b); } };
};
type Def<P, S> = { make: (l: MindLevel, r: ReturnType<typeof strict>) => P; start: (p: P) => S; done: (p: P, s: S) => boolean; hint: (p: P, s: S, past: S[]) => MindHint<S> | null };
const GAMES: Record<string, Def<never, never>> = {
  'One Path': { make: makePath, start: startPath, done: pathDone, hint: hintPath } as never,
  'Sun and Moon': { make: makeSky, start: startSky, done: skyDone, hint: hintSky } as never,
  Crowns: { make: makeCrowns, start: startCrowns, done: crownsDone, hint: hintCrowns } as never,
  'Sum Up': { make: makeSum, start: startSum, done: sumDone, hint: hintSum } as never,
  'Word Trails': { make: makeWords, start: startWords, done: wordsDone, hint: hintWords } as never,
  Quilt: { make: makeQuilt, start: startQuilt, done: quiltDone, hint: hintQuilt } as never,
  'Hidden Picture': { make: makePicture, start: startPicture, done: pictureDone, hint: hintPicture } as never,
  Bridges: { make: makeBridges, start: startBridges, done: bridgesDone, hint: hintBridges } as never,
  Diyas: { make: makeDiyas, start: startDiyas, done: diyasDone, hint: hintDiyas } as never,
  'Water Sort': { make: makeWater, start: startWater, done: waterDone, hint: hintWater } as never,
};

describe.each(Object.entries(GAMES))('%s', (_name, g) => {
  it.each(MIND_LEVELS)('can be solved from start to end by reasoning alone, level %s', (level) => {
    for (let seed = 1; seed <= 6; seed++) {
      const p = g.make(level, strict(seed * 97));
      let s = g.start(p);
      let steps = 0;
      while (!g.done(p, s)) {
        const h = g.hint(p, s, []);
        expect(h, `stuck after ${steps} steps, seed ${seed}`).not.toBeNull();
        expect(h!.back, 'a hint never undoes its own work').toBeFalsy();
        expect(h!.text.length).toBeGreaterThan(5);
        s = h!.state;
        expect(++steps).toBeLessThan(400);
      }
      expect(g.hint(p, s, [])).toBeNull();
    }
  });
  it('is the same for everybody on the same day, and new on the next', () => {
    const of = (day: string) => JSON.stringify(g.make('medium', seededSource(seedOf(`x ${day}`)) as never));
    expect(of('2026-12-30')).toBe(of('2026-12-30'));
    expect(new Set(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'].map(of)).size).toBeGreaterThan(2);
  });
});

describe('the rules', () => {
  it('Sun and Moon judges a row or a column only once it is full', () => {
    const p = { size: 6, signs: [{ a: 0, b: 1, same: true }] };
    const sky = (row: number[]) => [...row, ...Array<number>(30).fill(0)] as never;
    // Three suns side by side, but there is still a gap in the row
    expect(skyFaults(p, sky([1, 1, 1, 0, 2, 2]))).toEqual([]);
    expect(skyFaults(p, sky([1, 1, 1, 2, 2, 2]))).toMatchObject([{ row: true, at: 0, text: 'Row 1 has three suns side by side.' }]);
    expect(skyFaults(p, sky([1, 1, 2, 1, 1, 2]))[0]!.text).toBe('Row 1 has 4 suns and 2 moons. It needs 3 of each.');
    expect(skyFaults(p, sky([1, 2, 1, 2, 1, 2]))[0]!.text).toContain('must be the same');
    expect(skyFaults(p, sky([1, 1, 2, 1, 2, 2]))).toEqual([]);
    const column = Array<number>(36).fill(0);
    [2, 2, 2, 2, 1, 1].forEach((v, r) => { column[r * 6 + 3] = v; });
    expect(skyFaults(p, column as never)).toMatchObject([{ row: false, at: 3 }]);
    // A finished puzzle has nothing wrong with it
    const real = makeSky('medium', strict(3));
    expect(skyFaults(real, real.solution)).toEqual([]);
  });
  it('One Path keeps to the order of the numbers and the walls, and has one answer', () => {
    const p = makePath('easy', strict(5));
    const near = neighbours(p.size, p.size);
    p.solution.slice(1).forEach((c, i) => { expect(near[p.solution[i]!]).toContain(c); expect(p.walls).not.toContain(wallKey(p.solution[i]!, c)); });
    let s = startPath(p);
    for (const c of p.solution.slice(1)) s = extendPath(p, s, c);
    expect(pathDone(p, s)).toBe(true);
    expect(extendPath(p, s, p.solution[3]!)).toEqual(p.solution.slice(0, 4));
    // Count every answer the slow way
    let n = 0;
    const walk = (line: number[]) => { if (pathDone(p, line)) { n++; return; } for (const c of near[line[line.length - 1]!]!) { if (line.includes(c)) continue; const next = extendPath(p, line, c); if (next !== line) walk(next); } };
    walk(startPath(p));
    expect(n).toBe(1);
  });
  it('Sun and Moon sees three together, too many of a kind and a broken sign', () => {
    const p = { size: 6, signs: [{ a: 30, b: 31, same: true }] };
    const s = Array(36).fill(0);
    s[0] = s[1] = s[2] = 1; s[30] = 1; s[31] = 2;
    expect(skyClashes(p, s).sort((a, b) => a - b)).toEqual([0, 1, 2, 30, 31]);
  });
  it('Crowns has one answer, and crowns that touch clash', () => {
    const p = makeCrowns('medium', strict(8));
    let n = 0;
    const walk = (row: number, at: number[]) => {
      if (row === p.size) { n++; return; }
      for (let c = 0; c < p.size; c++) { const s = startCrowns(p); [...at, row * p.size + c].forEach((i) => { s[i] = 2; }); if (crownClashes(p, s).length === 0) walk(row + 1, [...at, row * p.size + c]); }
    };
    walk(0, []);
    expect(n).toBe(1);
  });
  it('Sum Up merges equals and helpers, and a hint finds the way back', () => {
    const t = (id: number, n: number, op?: '+' | '×') => ({ id, n, ...(op ? { op } : {}) });
    expect(mergeTiles([t(1, 4), t(2, 4)], { from: 0, to: 1 })).toEqual([null, { id: 1, n: 8 }]);
    expect(mergeTiles([t(1, 5), t(2, 3, '+')], { from: 0, to: 1 })[1]).toMatchObject({ n: 8 });
    expect(mergeTiles([t(1, 3, '×'), t(2, 4)], { from: 0, to: 1 })[1]).toMatchObject({ n: 12 });
    const same = [t(1, 5), t(2, 4)];
    expect(mergeTiles(same, { from: 0, to: 1 })).toBe(same);
    const p = { w: 4, h: 1, tiles: [t(1, 2), t(2, 2), t(3, 2), t(4, 2)], solution: [], goal: 8 };
    const stuck = mergeTiles(p.tiles, { from: 1, to: 2 });
    expect(solveSum(p, stuck)).toBeNull();
    const h = hintSum(p, stuck, [p.tiles])!;
    expect(h.back).toBe(true);
    expect(tilesLeft(h.state)).toBe(4);
  });
  it('Word Trails takes only listed words of a missing length, and gives them back', () => {
    const p = makeWords('easy', strict(3));
    const w = p.words[0]!;
    let line: number[] = [];
    for (const c of w.cells) line = stepWord(p, startWords(), line, c);
    expect(line).toEqual(w.cells);
    const r = addWord(p, startWords(), line);
    expect('state' in r && r.state.found).toEqual([w.cells]);
    expect(addWord(p, startWords(), [...w.cells].reverse())).toHaveProperty(p.words.some((x) => x.text === [...w.text].reverse().join('')) ? 'state' : 'no');
  });
  it('Quilt covers everything once, each patch with one clue', () => {
    const p = makeQuilt('hard', strict(4));
    expect(p.solution.flatMap((r) => patchCells(p.size, r)).sort((a, b) => a - b)).toEqual([...Array(p.size ** 2).keys()]);
    p.solution.forEach((r, i) => expect(clueIn(p, r)).toBe(i));
    const s = layPatch(p, layPatch(p, [], 0, 1), 1, 2);
    expect(s).toHaveLength(1);
  });
  it('Hidden Picture has only pictures that can be worked out line by line', () => {
    expect(pictureOk()).toEqual([]);
    const p = makePicture('medium', strict(2));
    expect(linesDone(p, p.paint.map((c) => (c ? 1 : 0))).every(Boolean)).toBe(true);
    expect(makePicture('easy', strict(1), ['A heart']).name).not.toBe('A heart');
  });
  it('Bridges never cross, and end up joined', () => {
    const p = makeBridges('hard', strict(6));
    p.links.forEach((l, k) => { if (p.solution[k]) l.over.forEach((o) => expect(p.solution[o]).toBe(0)); });
    expect(bridgesDone(p, p.solution)).toBe(true);
    const k = p.links.findIndex((l) => l.over.length > 0);
    if (k >= 0) { const s = buildBridge(p, startBridges(p), k); expect(buildBridge(p, s, p.links[k]!.over[0]!)).toBe(s); }
  });
  it('Diyas light everything without shining on each other', () => {
    const p = makeDiyas('hard', strict(7));
    const s = startDiyas(p);
    p.solution.forEach((c) => { s[c] = 2; });
    expect(diyaClashes(p, s)).toEqual([]);
    expect(litBy(p, s).every((l, i) => l || p.cells[i] !== -1)).toBe(true);
  });
  it('Water Sort pours only onto the same colour, and knows when it is over', () => {
    expect(canPour([[1, 2], [2], []], 0, 1)).toBe(true);
    expect(canPour([[1, 2], [1], []], 0, 1)).toBe(false);
    expect(pour([[1, 2, 2], [2, 2, 2]], 0, 1)).toEqual([[1, 2], [2, 2, 2, 2]]);
    expect(solveWater([[1, 2, 1, 2], [2, 1, 2, 1]])).toBeNull();
  });
  it('a hint takes a mistake away before anything else', () => {
    const p = makeCrowns('easy', strict(9));
    const s = startCrowns(p);
    const wrong = s.findIndex((_, i) => !p.solution.includes(i));
    s[wrong] = 2;
    expect(hintCrowns(p, s)).toMatchObject({ back: true, look: [wrong] });
  });
});
