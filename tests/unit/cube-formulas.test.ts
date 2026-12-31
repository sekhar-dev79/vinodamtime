import { describe, expect, it } from 'vitest';
import {
  BEGINNER, BIG, caseOf, cubeShape, guideCube, invertTurn, isCubeSolved, METHODS, nameTurn, OLL, ORTEGA, pairFormulas, parseFormula, PLL, sameTurn, scrambleCube, TWO_LOOK_PLACE, TWO_LOOK_TOP,
  type Face, type Formula,
} from '../../packages/games/magic-cube/src/index.js';

const three = cubeShape(3);
const ids = three.places.map((_, i) => i);
const play = <T>(n: number, c: ReadonlyArray<T>, alg: string): T[] => parseFormula(alg, n).reduce<T[]>((x, t) => cubeShape(n).turn(x, t), [...c]);
const lower = three.places.flatMap((p, i) => (p.pos[1] < 1 || p.pos.every((v, k) => v === p.normal[k]) ? [i] : []));
const topUp = (c: Face[]) => three.places.every((p, i) => p.normal[1] !== 1 || c[i] === 'U');
const spin = (c: Face[], n: number, a: number) => Array(a).fill('U').reduce<Face[]>((x, m) => play(n, x, m), c);
const looks = (f: Formula, what: (c: Face[]) => string) => [0, 1, 2, 3].map((a) => what(spin(caseOf(f), f.n ?? 3, a))).sort()[0]!;

describe('reading formulas', () => {
  it('knows wide turns, middle layers, and the whole cube', () => {
    const same = (a: string, b: string, n = 3) => expect(play(n, cubeShape(n).places.map((_, i) => i), a), `${a} = ${b}`).toEqual(play(n, cubeShape(n).places.map((_, i) => i), b));
    same('r', "L x"); same("M'", "R' L x"); same('f', 'B z'); same('Rw', 'r'); same("y R y'", 'B'); same("(R U R’) U2'", "R U R' U2");
    same('2R', "Rw R'", 4); same('Uw', 'U 2U', 5);
    expect(parseFormula("R U' f2 M'").map((t) => nameTurn(t, 3))).toEqual(['R', "U'", 'f2', "M'"]);
    expect(parseFormula("R U' f2 y").map(invertTurn).map((t) => nameTurn(t, 3))).toEqual(["R'", 'U', 'f2', "y'"]);
    expect(sameTurn(parseFormula('r')[0]!, parseFormula('Rw')[0]!)).toBe(true);
    expect(() => parseFormula('R Q')).toThrow();
  });
});

describe('the formula book', () => {
  it('holds all 57 tops, each once, and none disturbs the two layers below', () => {
    const shape = (f: Formula) => looks(f, (c) => three.places.flatMap((p, i) => (p.pos[1] === 1 ? [c[i] === 'U' ? 1 : 0] : [])).join(''));
    for (const list of [OLL, TWO_LOOK_TOP]) {
      for (const f of list) {
        const after = play(3, ids, f.alg);
        expect(lower.every((i) => after[i] === i), f.name).toBe(true);
        expect(topUp(play(3, caseOf(f), f.alg)), f.name).toBe(true);
      }
      expect(new Set(list.map(shape)).size).toBe(list.length);
    }
    expect(OLL).toHaveLength(57);
  });
  it('holds all 21 ways to place the top, each once', () => {
    const forms = PLL.map((f) => {
      const after = play(3, ids, f.alg);
      expect(lower.every((i) => after[i] === i), f.name).toBe(true);
      expect(topUp(play(3, three.solved(), f.alg)), f.name).toBe(true);
      const all: string[] = [];
      for (let a = 0; a < 4; a++) for (let z = 0; z < 4; z++) for (let y = 0; y < 4; y++) {
        const rep = (m: string, k: number) => Array(k).fill(m).join(' ');
        all.push(play(3, three.solved(), [rep('U', a), rep('y', y), f.alg, rep("y'", y), rep('U', z)].join(' ')).join(''));
      }
      return all.sort()[0];
    });
    expect(new Set(forms).size).toBe(21);
    expect(TWO_LOOK_PLACE).toHaveLength(6);
  });
  it('works out all 41 pairs, short ones, that leave the rest alone', () => {
    const list = pairFormulas();
    expect(list).toHaveLength(41);
    expect([0, 1, 2, 3].map((k) => list.filter((f) => f.tip === [...new Set(list.map((x) => x.tip))][k]).length)).toEqual([24, 6, 6, 5]);
    for (const f of list) {
      const after = play(3, ids, f.alg);
      for (const [i, p] of three.places.entries()) if (p.pos[1] < 1 && !(p.pos[0] === 1 && p.pos[2] === 1)) expect(after[i], f.alg).toBe(i);
      expect(f.alg.split(' ').length).toBeLessThan(12);
    }
  });
  it('has formulas for small and big cubes that do just what they say', () => {
    for (const f of ORTEGA) {
      const c = play(2, caseOf(f), f.alg);
      expect(isCubeSolved(2, c), f.name).toBe(true);
      const flat = (y: number, x: Face[]) => new Set(cubeShape(2).places.flatMap((p, i) => (p.normal[1] === y ? [x[i]] : []))).size === 1;
      if (f.kind === 'small-place') expect(flat(1, caseOf(f)) && flat(-1, caseOf(f)), f.name).toBe(true);
      else expect(flat(-1, caseOf(f)) && !flat(1, caseOf(f)), f.name).toBe(true);
    }
    const moved = (f: Formula) => caseOf(f).filter((c, i) => c !== cubeShape(f.n!).places[i]!.face).length;
    expect(BIG.filter((f) => /upside|join/.test(f.name)).map(moved)).toEqual([4, 4]);
    expect(moved(BIG.find((f) => f.name.includes('swapped'))!)).toBe(4);
    expect(BEGINNER).toHaveLength(7);
  });
});

describe('the guide', () => {
  const rng = (seed: number) => { let a = seed; return (lo: number, hi: number) => { a = (a * 1103515245 + 12345) % 2147483648; return lo + Math.floor((a / 2147483648) * (hi - lo)); }; };
  it.each(METHODS.map((m) => [m.name, m] as const))('solves every mixed cube the %s way', (_name, m) => {
    const int = rng(m.id.length * 97);
    const shape = cubeShape(m.n);
    let turns = 0;
    for (let k = 0; k < 25; k++) {
      let c = scrambleCube(m.n, 25, int).reduce<Face[]>((x, t) => shape.turn(x, t), shape.solved());
      // Whichever way the cube is held
      c = play(m.n, c, ['', 'x', 'y', 'z', "x'"][k % 5]!);
      const steps = guideCube(m.n, c, m.id);
      for (const s of steps) {
        expect(s.text.length).toBeGreaterThan(10);
        if (s.formula) expect(s.moves.map((t) => nameTurn(t, m.n)).join(' ')).toContain(parseFormula(s.formula.alg, m.n).map((t) => nameTurn(t, m.n)).join(' '));
        for (const t of [...s.setup, ...s.moves]) { c = shape.turn(c, t); turns++; }
      }
      expect(isCubeSolved(m.n, c), `cube ${k}`).toBe(true);
    }
    expect(turns / 25).toBeLessThan(m.id === 'layers' ? 200 : m.n === 2 ? 40 : 95);
    expect(guideCube(m.n, shape.solved(), m.id)).toEqual([]);
  });
});
