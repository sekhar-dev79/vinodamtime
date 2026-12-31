import { cubeShape, FACES, invertTurn, nameTurn, parseFormula, type Face, type LayerTurn } from './cube.js';
import { BEGINNER, OLL, ORTEGA, PLL, TWO_LOOK_TOP, type Formula } from './formulas.js';

/* Solves a cube the way a chosen method does, and says at every step what is being done and with which formula. */

export type CubeMethod = 'layers' | 'cfop' | 'roux' | 'zz' | 'petrus' | 'ortega';
export interface MethodInfo { id: CubeMethod; name: string; n: 2 | 3; about: string; steps: ReadonlyArray<readonly [title: string, text: string]> }

export const METHODS: readonly MethodInfo[] = [
  {
    id: 'layers', name: 'Layer by layer', n: 3, about: 'The way almost everybody starts. Seven short formulas are enough for any cube.',
    steps: [['Cross', 'Four edges around the bottom middle, each matching its side.'], ['Bottom corners', 'One formula, repeated until each corner drops in.'], ['Middle row', 'Four edges, sent down to the right or the left.'], ['Top cross', 'Dot, hook, line, cross.'], ['Line up the cross', 'The top edges walk round to their sides.'], ['Place the corners', 'Three corners walk round.'], ['Twist the corners', 'One after the other, turning only the top in between.']],
  },
  {
    id: 'cfop', name: 'CFOP', n: 3, about: 'The best known fast method, also called Fridrich. Cross, pairs, then the top in two looks at most.',
    steps: [['Cross', 'The same cross as always, planned as a whole.'], ['Pairs (F2L)', 'A corner and its edge go in together. 41 cases, most of them two or three small moves.'], ['Top colour (OLL)', 'One of 57 formulas makes the top one colour.'], ['Top places (PLL)', 'One of 21 formulas moves the last pieces home.']],
  },
  {
    id: 'roux', name: 'Roux', n: 3, about: 'Two blocks at the sides, then the corners, then the middle ring. Few turns and hardly any turning of the whole cube.',
    steps: [['Left block', 'Three by two by one on the left.'], ['Right block', 'The same on the right. The middle ring stays free.'], ['Top corners (CMLL)', 'First twist them, then place them. The edges do not matter yet.'], ['Last six edges', 'Turn them the right way over, then the two at the sides, then the rest, with only M and U.']],
  },
  {
    id: 'zz', name: 'ZZ', n: 3, about: 'All edges are put the right way over first. After that the cube never has to be turned in the hand, and F and B are not needed.',
    steps: [['Right the edges', 'Every edge that would need a front or back turn is put right.'], ['Cross', 'With left, right, top and bottom turns.'], ['Pairs', 'Only right, left and top turns.'], ['Top colour', 'The cross is there already, so 7 formulas are enough.'], ['Top places (PLL)', 'One of 21 formulas.']],
  },
  {
    id: 'petrus', name: 'Petrus', n: 3, about: 'A small block grows into a larger one. Good for learning to see the pieces instead of following formulas.',
    steps: [['Block of 2×2×2', 'One corner of the cube with its three edges.'], ['Grow it to 2×2×3', 'One more edge, one more pair.'], ['Right the edges', 'The remaining edges are put the right way over.'], ['Finish two layers', 'With right and top turns only.'], ['Top colour', '7 formulas.'], ['Top places (PLL)', 'One of 21 formulas.']],
  },
  {
    id: 'ortega', name: 'Ortega', n: 2, about: 'The quick way for the 2×2. One face, the other face, and one last formula.',
    steps: [['One face', 'Four alike at the bottom. Their sides need not match.'], ['The other face', 'One of 7 formulas.'], ['Both layers', 'One of 5 formulas places everything at once.']],
  },
];

export interface GuideStep {
  /** The part of the method this belongs to */
  title: string;
  text: string;
  /** The formula used, if it is one worth learning */
  formula?: Formula;
  /** What is done before the formula starts: turning the cube in the hand, or lining up the top */
  setup: LayerTurn[];
  moves: LayerTurn[];
}

type State = Uint8Array;
interface Option { turns: LayerTurn[]; perm: Uint16Array }
type Test = (c: State) => boolean;
type Key = (c: State) => string;

const ID: Record<Face, number> = { U: 0, R: 1, F: 2, D: 3, L: 4, B: 5 };

class Bench {
  readonly shape;
  private readonly known = new Map<string, Option>();
  readonly spots: number[][];
  readonly steps: GuideStep[] = [];
  /** The colour that belongs on each face, as the cube is held now */
  home!: number[];

  constructor(readonly n: 2 | 3, public c: State) {
    this.shape = cubeShape(n);
    const cubies = new Map<string, number[]>();
    this.shape.places.forEach((p, i) => { const k = p.pos.join(); cubies.set(k, [...(cubies.get(k) ?? []), i]); });
    this.spots = [...cubies.values()];
    if (n === 3) this.hold();
  }
  /** Reads off the middles which colour goes where */
  hold(): void {
    this.home = FACES.map((f) => this.c[this.shape.places.findIndex((p) => p.face === f && p.pos.every((v, k) => v === p.normal[k]))]!);
  }
  option(text: string): Option {
    let o = this.known.get(text);
    if (!o) {
      const turns = parseFormula(text, this.n);
      let ids = this.shape.places.map((_, i) => i);
      for (const t of turns) ids = this.shape.turn(ids, t);
      o = { turns, perm: Uint16Array.from(ids) };
      this.known.set(text, o);
    }
    return o;
  }
  after(c: State, text: string): State {
    return this.on(c, this.option(text).perm);
  }
  private on(c: State, perm: Uint16Array): State {
    const d = new Uint8Array(c.length);
    for (let i = 0; i < d.length; i++) d[i] = c[perm[i]!]!;
    return d;
  }
  spotsWhere(match: (pos: readonly [number, number, number], normal: readonly [number, number, number]) => boolean): number[] {
    return this.shape.places.flatMap((p, i) => (match(p.pos, p.normal) ? [i] : []));
  }
  /** These places show the colour of their side */
  right(spots: readonly number[]): Test {
    const want = spots.map((i) => this.home[ID[this.shape.places[i]!.face]]!);
    return (c) => { for (let k = 0; k < spots.length; k++) if (c[spots[k]!] !== want[k]) return false; return true; };
  }
  /** Where the pieces that belong on these places are now, and how they lie */
  track(homes: ReadonlyArray<readonly [number, number, number]>): Key {
    const want = homes.map((pos) => {
      const spots = this.spots.find((g) => this.shape.places[g[0]!]!.pos.every((v, k) => v === pos[k]))!;
      return spots.map((i) => this.home[ID[this.shape.places[i]!.face]]!).sort().join('');
    });
    return (c) => {
      let out = '';
      for (const g of this.spots) {
        if (g.length < 2) continue;
        const cols = g.map((i) => c[i]!);
        const k = want.indexOf([...cols].sort().join(''));
        if (k >= 0) out += `${g[0]}.${k}.${cols.join('')},`;
      }
      return out;
    };
  }
  /** The way with the fewest turns, trying these phrases in every order */
  find(goal: Test, phrases: readonly string[], key: Key, limit = 60_000): string[] | null {
    if (goal(this.c)) return [];
    const options = phrases.map((p) => ({ text: p, ...this.option(p) }));
    interface Node { c: State; from: Node | null; by: string }
    const waiting: Node[][] = [[{ c: this.c, from: null, by: '' }]];
    const done = new Set<string>();
    for (let cost = 0; cost < waiting.length; cost++) {
      for (const node of waiting[cost] ?? []) {
        const k = key(node.c);
        if (done.has(k)) continue;
        done.add(k);
        if (goal(node.c)) {
          const path: string[] = [];
          for (let x: Node | null = node; x?.from; x = x.from) path.unshift(x.by);
          return path;
        }
        if (done.size > limit) return null;
        for (const o of options) (waiting[cost + o.turns.length] ??= []).push({ c: this.on(node.c, o.perm), from: node, by: o.text });
      }
      waiting[cost] = [];
      for (let j = cost + 1; j < waiting.length; j++) waiting[j] ??= [];
    }
    return null;
  }
  /** Plays phrases on the cube and writes them down as one step */
  play(title: string, text: string, setup: string, moves: string, formula?: Formula): void {
    const a = tidyNamed(parseFormula(setup, this.n), this.n);
    // A formula stays as it is learned; anything else may be shortened
    const b = formula ? parseFormula(moves, this.n) : tidyNamed(parseFormula(moves, this.n), this.n);
    if (setup) this.c = this.after(this.c, setup);
    if (moves) this.c = this.after(this.c, moves);
    if (/[xyzMESrludfb]/.test(setup) && this.n === 3) this.hold();
    if (a.length + b.length) this.steps.push({ title, text, setup: a, moves: b, ...(formula ? { formula } : {}) });
  }
}

/** Joins turns of the same layers that follow each other, keeping their names right */
function tidyNamed(moves: LayerTurn[], n: number): LayerTurn[] {
  const out: LayerTurn[] = [];
  for (const m of moves) {
    const last = out[out.length - 1];
    if (last && last.axis === m.axis && last.layer === m.layer && (last.also ?? []).join() === (m.also ?? []).join()) {
      const turns = (last.turns + m.turns) % 4;
      out.pop();
      if (turns) {
        const { name, ...plain } = m;
        const letter = name?.replace(/['2]+$/, '');
        const made = { ...plain, turns: turns as 1 | 2 | 3 };
        // Clockwise seen from the face the letter stands for
        const once = letter ? parseFormula(letter, n)[0]!.turns : 1;
        out.push(letter ? { ...made, name: letter + (turns === 2 ? '2' : turns === once ? '' : "'") } : made);
      }
    } else out.push(m);
  }
  return out;
}

const times = (m: string, k: number) => ['', m, `${m}2`, `${m}'`][k]!;
const glue = (...parts: string[]) => parts.filter(Boolean).join(' ');
const singles = (faces: string) => [...faces].flatMap((f) => [f, `${f}'`, `${f}2`]);
const lift = (a: string, z: string) => ['U', "U'", 'U2'].map((u) => `${a} ${u} ${z}`);
const TURN_TOP = singles('U');
/** The small moves that take a pair out of a slot and put it back, for each slot, from two sides */
const SLOT = {
  FR: { spot: [1, 1] as const, side: lift('R', "R'"), front: lift("F'", 'F') },
  BR: { spot: [1, -1] as const, side: lift("R'", 'R'), front: lift('B', "B'") },
  BL: { spot: [-1, -1] as const, side: lift('L', "L'"), front: lift("B'", 'B') },
  FL: { spot: [-1, 1] as const, side: lift("L'", 'L'), front: lift('F', "F'") },
};
type SlotId = keyof typeof SLOT;
const PLACE_NAME: Record<SlotId, string> = { FR: 'front right', BR: 'back right', BL: 'back left', FL: 'front left' };
const byName = (list: readonly Formula[], name: string) => list.find((f) => f.name === name)!;

export function guideCube(n: 2 | 3, start: ReadonlyArray<Face>, method: CubeMethod): GuideStep[] {
  const b = new Bench(n, Uint8Array.from(start, (f) => ID[f]));
  const info = METHODS.find((m) => m.id === method)!;
  if (info.n !== n) throw new Error('This method is for another size.');
  const title = (k: number) => info.steps[k]![0];
  const fail = (): never => { throw new Error('This cube cannot be solved. A piece must have been twisted by hand.'); };
  const top = b.spotsWhere((_p, nrm) => nrm[1] === 1);
  const everything = b.shape.places.map((_, i) => i);

  if (method === 'ortega') { ortega(b, title, fail); return b.steps; }

  /** Edges to their places one by one, keeping what is there already */
  const edges = (k: number, text: string, homes: ReadonlyArray<readonly [number, number, number]>, phrases: string[], keep: ReadonlyArray<readonly [number, number, number]> = [], limit?: number) => {
    const done = [...keep];
    const path: string[] = [];
    for (const h of homes) {
      done.push(h);
      const spots = done.flatMap((pos) => b.spotsWhere((p) => p.every((v, j) => v === pos[j])));
      const way = b.find(b.right(spots), phrases, b.track(done), limit) ?? fail();
      for (const m of way) { b.c = b.after(b.c, m); path.push(m); }
    }
    if (path.length) b.steps.push({ title: title(k), text, setup: [], moves: tidyNamed(parseFormula(path.join(' '), n), n) });
  };
  const slotSpots = ([x, z]: readonly [number, number]) => b.spotsWhere((p) => p[0] === x && p[2] === z && p[1] < 1);
  const isIn = (at: readonly [number, number]) => b.right(slotSpots(at))(b.c);
  /** Puts the pair into this slot with small moves, or null when a piece of it hides in another slot */
  const pair = ([x, z]: readonly [number, number], phrases: string[]): string[] | null =>
    b.find(b.right(slotSpots([x, z])), [...TURN_TOP, ...phrases], b.track([[x, -1, z], [x, 0, z]]), 3000);
  /** Pairs without turning the whole cube */
  const pairsHeld = (k: number, slots: SlotId[], phrasesOf: (s: SlotId) => string[], base: ReadonlyArray<readonly [number, number, number]>, free: string[]) => {
    const left = slots.filter((s) => !isIn(SLOT[s].spot));
    for (let guard = 0; left.length; guard++) {
      if (guard > 14) fail();
      const ways = left.map((s) => ({ s, way: pair(SLOT[s].spot, phrasesOf(s)) })).filter((w): w is { s: SlotId; way: string[] } => w.way !== null);
      const best = ways.sort((p, q) => p.way.join(' ').length - q.way.join(' ').length)[0];
      if (best) {
        b.play(title(k), `The pair for the ${PLACE_NAME[best.s]}: corner and edge meet on top and go in together.`, '', best.way.join(' '));
        left.splice(left.indexOf(best.s), 1);
      } else {
        // Something it needs is stuck lower down: bring it up without touching what is finished
        const s = left[0]!;
        const [x, z] = SLOT[s].spot;
        const own: Array<readonly [number, number, number]> = [[x, -1, z], [x, 0, z]];
        const done = [...base, ...(Object.keys(SLOT) as SlotId[]).filter((o) => isIn(SLOT[o].spot)).flatMap((o) => { const [p, q] = SLOT[o].spot; return [[p, -1, q], [p, 0, q]] as const; })];
        const kept = b.right(done.flatMap((pos) => b.spotsWhere((p) => p.every((v, j) => v === pos[j]))));
        const place = b.track(own);
        const upHere = new Set(b.spots.filter((g) => { const p = b.shape.places[g[0]!]!.pos; return p[1] === 1 || (p[0] === x && p[2] === z); }).map((g) => g[0]!));
        const up = (c: State) => place(c).split(',').filter(Boolean).every((t) => upHere.has(Number(t.split('.')[0])));
        const way = b.find((c) => up(c) && kept(c), [...free, ...(Object.keys(SLOT) as SlotId[]).flatMap(phrasesOf)], b.track([...done, ...own])) ?? fail();
        b.play(title(k), `A piece of the pair for the ${PLACE_NAME[s]} hides lower down. Bring it up to the top first.`, '', way.join(' '));
      }
    }
  };
  /** Pairs the usual way: turn the cube so that the slot is at the front right */
  const pairsTurned = (k: number) => {
    for (let guard = 0; guard < 12; guard++) {
      const ways: Array<{ y: number; way: string[] }> = [];
      const keep = b.c;
      const home = b.home;
      for (let y = 0; y < 4; y++) {
        b.c = y ? b.after(keep, times('y', y)) : keep;
        b.hold();
        if (isIn([1, 1])) continue;
        const way = pair([1, 1], [...SLOT.FR.side, ...SLOT.FR.front]);
        if (way) ways.push({ y, way });
      }
      b.c = keep;
      b.home = home;
      const best = ways.sort((p, q) => p.way.join(' ').split(' ').length + (p.y ? 1 : 0) - q.way.join(' ').split(' ').length - (q.y ? 1 : 0))[0];
      if (best) {
        const first = best.way.join(' ').split(' ');
        const line = /^U/.test(first[0]!) ? first.shift()! : '';
        b.play(title(k), 'Corner and edge of the front right slot meet on top and go in together.', glue(times('y', best.y), line), first.join(' '));
        continue;
      }
      const spots = [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const;
      const open = spots.findIndex((s) => !isIn(s));
      if (open < 0) return;
      const tries = spots.flatMap((s, y) => (isIn(s) ? [] : ['', 'U', "U'", 'U2'].flatMap((u) => [...SLOT.FR.side, ...SLOT.FR.front].map((p) => ({ y, u, p })))));
      const frees = ({ y, u, p }: { y: number; u: string; p: string }) => {
        const c = b.after(keep, glue(times('y', y), u, p));
        const ok = [0, 1, 2, 3].some((z) => { b.c = b.after(c, times('y', z)); b.hold(); return !isIn([1, 1]) && pair([1, 1], [...SLOT.FR.side, ...SLOT.FR.front]) !== null; });
        b.c = keep;
        b.hold();
        return ok;
      };
      const go = tries.find(frees) ?? tries[guard % tries.length]!;
      b.play(title(k), 'A piece that is needed hides in this slot. Bring it up to the top first.', glue(times('y', go.y), go.u), go.p);
    }
    fail();
  };
  const placeTop = (k: number, list: readonly Formula[]) => {
    const turnTo = [0, 1, 2, 3].find((a) => b.right(everything)(b.after(b.c, times('U', a))));
    if (turnTo !== undefined) { if (turnTo) b.play(title(k), 'Everything is in order. Only the top has to be turned.', '', times('U', turnTo)); return; }
    for (const f of list) for (let a = 0; a < 4; a++) {
      const c = b.after(b.after(b.c, times('U', a)), f.alg);
      for (let z = 0; z < 4; z++) {
        if (!b.right(everything)(b.after(c, times('U', z)))) continue;
        b.play(title(k), `${f.name}: ${f.tip}`, times('U', a), f.alg, f);
        if (z) b.play(title(k), 'One last turn of the top.', '', times('U', z));
        return;
      }
    }
    fail();
  };
  const colourTop = (k: number, list: readonly Formula[]) => {
    if (b.right(top)(b.c)) return;
    let best: { f: Formula; a: number } | null = null;
    for (const f of list) for (let a = 0; a < 4; a++) {
      if (b.right(top)(b.after(b.after(b.c, times('U', a)), f.alg)) && (!best || f.alg.length + a < best.f.alg.length + best.a)) best = { f, a };
    }
    const { f, a } = best ?? fail();
    b.play(title(k), `${f.name}. ${f.tip.endsWith('.') ? f.tip : `The shape: ${f.tip.toLowerCase()}.`}`, times('U', a), f.alg, f);
  };
  const D: Record<'F' | 'R' | 'B' | 'L', readonly [number, number, number]> = { F: [0, -1, 1], R: [1, -1, 0], B: [0, -1, -1], L: [-1, -1, 0] };
  const allSingles = singles('UDLRFB');

  /** An edge lies right when it can go home without a quarter turn of the front or the back */
  const [cu, cd, cf, cb] = [b.home[0]!, b.home[3]!, b.home[2]!, b.home[5]!];
  const edgeSpots = b.spots.filter((g) => g.length === 2).map((g) => {
    const main = g.find((i) => b.shape.places[i]!.normal[1] !== 0) ?? g.find((i) => b.shape.places[i]!.normal[2] !== 0)!;
    return [main, g.find((i) => i !== main)!] as const;
  });
  const lies = (c: State): string => edgeSpots.map(([m, s]) => { const v = c[m]!; return v === cu || v === cd || ((v === cf || v === cb) && c[s] !== cu && c[s] !== cd) ? '1' : '0'; }).join('');
  const allLie: Test = (c) => !lies(c).includes('0');
  const wrongEdges = () => [...lies(b.c)].filter((x) => x === '0').length;

  if (method === 'layers') {
    edges(0, 'Bring the four bottom edges home, each lined up with the middle of its side.', [D.F, D.R, D.B, D.L], allSingles);
    const [corner, right, left, cross, line, walk, twist] = BEGINNER as [Formula, Formula, Formula, Formula, Formula, Formula, Formula];
    const spots = [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const;
    const low = ([x, z]: readonly [number, number]) => b.right(b.spotsWhere((p) => p[1] === -1 && p[0] === x && p[2] === z))(b.c);
    for (let guard = 0; guard < 12 && !spots.every(low); guard++) {
      let best: { y: number; a: number; k: number } | null = null;
      const keep = b.c;
      for (let y = 0; y < 4; y++) {
        const c = y ? b.after(keep, times('y', y)) : keep;
        b.c = c; b.hold();
        if (low([1, 1])) continue;
        for (let a = 0; a < 4; a++) for (let k = 1; k < 6; k++) {
          b.c = b.after(b.after(c, times('U', a)), Array(k).fill(corner.alg).join(' '));
          if (low([1, 1]) && (!best || k * 4 + (a ? 1 : 0) + (y ? 1 : 0) < best.k * 4 + (best.a ? 1 : 0) + (best.y ? 1 : 0))) best = { y, a, k };
        }
      }
      b.c = keep; b.hold();
      if (best) b.play(title(1), `The corner for the front right stands above its place${best.k > 1 ? `. ${best.k} times this formula` : ''} and it is in.`, glue(times('y', best.y), times('U', best.a)), Array(best.k).fill(corner.alg).join(' '), corner);
      else b.play(title(1), 'A corner sits at the bottom in the wrong place. The formula brings it up.', times('y', spots.findIndex((s) => !low(s))), corner.alg, corner);
    }
    for (let guard = 0; guard < 14 && !spots.every(isIn); guard++) {
      let best: { y: number; a: number; f: Formula } | null = null;
      const keep = b.c;
      for (let y = 0; y < 4; y++) {
        const c = y ? b.after(keep, times('y', y)) : keep;
        for (const [f, spot] of [[right, [1, 1]], [left, [-1, 1]]] as const) for (let a = 0; a < 4; a++) {
          b.c = c; b.hold();
          if (isIn(spot)) continue;
          b.c = b.after(b.after(c, times('U', a)), f.alg);
          if (isIn(spot) && (!best || (y ? 1 : 0) + (a ? 1 : 0) < (best.y ? 1 : 0) + (best.a ? 1 : 0))) best = { y, a, f };
        }
      }
      b.c = keep; b.hold();
      if (best) b.play(title(2), best.f.tip, glue(times('y', best.y), times('U', best.a)), best.f.alg, best.f);
      else b.play(title(2), 'The edges left on top all belong on top. Send any of them down to bring a wrong one up.', times('y', spots.findIndex((s) => !isIn(s))), right.alg, right);
    }
    const topEdges = b.spotsWhere((p, nrm) => p[1] === 1 && nrm[1] === 1 && (p[0] === 0) !== (p[2] === 0));
    const crossed = b.right(topEdges);
    const shape: Key = (c) => topEdges.map((i) => (c[i] === b.home[0] ? 1 : 0)).join('');
    const parts = b.find(crossed, [...TURN_TOP, cross.alg], shape) ?? fail();
    let wait = '';
    for (const p of parts) { if (p === cross.alg) { b.play(title(3), cross.tip, wait, p, cross); wait = ''; } else wait = p; }
    const sides = b.spotsWhere((p, nrm) => p[1] === 1 && nrm[1] === 0 && (p[0] === 0 || p[2] === 0));
    const round = b.find(b.right(sides), [...TURN_TOP, line.alg], (c) => sides.map((i) => c[i]).join('')) ?? fail();
    wait = '';
    for (const p of round) { if (p === line.alg) { b.play(title(4), 'Three edges walk round until every edge matches its side.', wait, p, line); wait = ''; } else wait = p; }
    if (wait) b.play(title(4), 'The top edges fit after a turn.', '', wait);
    const slots = spots.map(([x, z]) => b.spotsWhere((p) => p[1] === 1 && p[0] === x && p[2] === z));
    const placed = (c: State, home: number[]) => slots.every((g) => { const want = g.map((i) => home[ID[b.shape.places[i]!.face]]!); return g.every((i) => want.includes(c[i]!)); });
    const homeOf = (c: State) => { const k = b.c; b.c = c; b.hold(); const h = b.home; b.c = k; b.hold(); return h; };
    let todo: Array<{ c: State; way: number[] }> = [{ c: b.c, way: [] }];
    for (let depth = 0; depth < 4; depth++) {
      const hit = todo.find((x) => placed(x.c, homeOf(x.c)));
      if (hit) { for (const y of hit.way) b.play(title(5), walk.tip, times('y', y), walk.alg, walk); break; }
      todo = todo.flatMap((x) => [0, 1, 2, 3].map((y) => ({ c: b.after(y ? b.after(x.c, times('y', y)) : x.c, walk.alg), way: [...x.way, y] })));
    }
    const spot = b.shape.at([1, 1, 1], [0, 1, 0]);
    wait = '';
    for (let k = 0; k < 4; k++) {
      let r = 0;
      let c = wait ? b.after(b.c, wait) : b.c;
      while (c[spot] !== b.home[0] && r < 3) { c = b.after(c, `${twist.alg} ${twist.alg}`); r++; }
      if (r > 2) fail();
      if (r) { b.play(title(6), `${r === 1 ? 'Twice' : 'Four times'} for this corner. The rest of the cube looks broken until the last corner is done.`, wait, Array(r * 2).fill(twist.alg).join(' '), twist); wait = 'U'; }
      else wait = wait ? glue(wait, 'U') : 'U';
    }
    const last = [0, 1, 2, 3].find((a) => b.right(everything)(b.after(b.c, times('U', a))));
    if (last === undefined) fail();
    if (last) b.play(title(6), 'Turn the top home.', '', times('U', last));
  }

  if (method === 'cfop') {
    edges(0, 'Four edges around the bottom middle, each matching its side.', [D.F, D.R, D.B, D.L], allSingles);
    if (![[1, 1], [1, -1], [-1, -1], [-1, 1]].every((s) => isIn(s as [number, number]))) pairsTurned(1);
    colourTop(2, OLL);
    placeTop(3, PLL);
  }

  const seven = OLL.filter((f) => f.tip.startsWith('Cross'));
  if (method === 'zz') {
    const bad = wrongEdges();
    const way = b.find(allLie, allSingles, lies) ?? fail();
    if (way.length) b.play(title(0), `${bad} edges lie the wrong way. A quarter turn of the front or back turns over the four edges on it.`, '', way.join(' '));
    edges(1, 'The cross, without a quarter turn of the front or the back, so the edges stay right.', [D.L, D.R, D.F, D.B], [...singles('LRUD'), 'F2', 'B2']);
    pairsHeld(2, ['BL', 'FL', 'BR', 'FR'], (s) => SLOT[s].side, [D.F, D.R, D.B, D.L], TURN_TOP);
    colourTop(3, seven);
    placeTop(4, PLL);
  }

  if (method === 'petrus') {
    edges(0, 'Two edges at the bottom, at the back and on the left.', [D.B, D.L], allSingles);
    pairsHeld(0, ['BL'], (s) => [...SLOT[s].side, ...SLOT[s].front], [D.B, D.L], allSingles);
    edges(1, 'One more edge at the front. The block stays whole.', [D.F], [...TURN_TOP, ...singles('RF'), ...lift("F'", 'F'), "F R F'", "F R' F'", "F R2 F'"], [D.B, D.L, [-1, 0, -1], [-1, -1, -1]]);
    pairsHeld(1, ['FL'], (s) => [...SLOT[s].side, ...SLOT[s].front], [D.B, D.L, D.F], allSingles);
    const bad = wrongEdges();
    const way = b.find(allLie, [...TURN_TOP, ...singles('R'), "F R F'", "F R' F'", "F R2 F'", ...lift("F'", 'F')], lies) ?? fail();
    if (way.length) b.play(title(2), `${bad} edges lie the wrong way. The front opens, one turn, and closes again: the block is not touched.`, '', way.join(' '));
    edges(3, 'The last bottom edge, with right and top turns only.', [D.R], singles('RU'));
    pairsHeld(3, ['BR', 'FR'], (s) => SLOT[s].side, [D.F, D.R, D.B, D.L], TURN_TOP);
    colourTop(4, seven);
    placeTop(5, PLL);
  }

  if (method === 'roux') {
    const both = (s: SlotId) => [...SLOT[s].side, ...SLOT[s].front];
    edges(0, 'The edge in the middle of the left block.', [D.L], allSingles);
    pairsHeld(0, ['BL', 'FL'], both, [D.L], allSingles);
    edges(1, 'The edge in the middle of the right block. M opens the middle and closes it again.', [D.R], [...singles('RU'), ...lift("M'", 'M'), ...lift('M', "M'")]);
    pairsHeld(1, ['BR', 'FR'], both, [D.L, D.R], [...TURN_TOP, ...singles('R'), ...lift("M'", 'M'), ...lift('M', "M'")]);
    const cornerTops = b.spotsWhere((p, nrm) => nrm[1] === 1 && p[0] !== 0 && p[2] !== 0);
    const cornersUp = b.right(cornerTops);
    if (!cornersUp(b.c)) {
      let best: { f: Formula; a: number } | null = null;
      for (const f of TWO_LOOK_TOP.slice(3)) for (let a = 0; a < 4; a++) if (cornersUp(b.after(b.after(b.c, times('U', a)), f.alg)) && (!best || f.alg.length + a < best.f.alg.length + best.a)) best = { f, a };
      const { f, a } = best ?? fail();
      b.play(title(2), `${f.name} twists the corners. The edges do not matter yet.`, times('U', a), f.alg, f);
    }
    const cornersAll = b.right(b.spotsWhere((p) => p[1] === 1 && p[0] !== 0 && p[2] !== 0));
    const swap = [null, byName(PLL, 'Jb'), byName(PLL, 'Y')].flatMap((f) => [0, 1, 2, 3].flatMap((a) => [0, 1, 2, 3].map((z) => ({ f, a, z }))))
      .filter(({ f, a }) => f || a === 0).find(({ f, a, z }) => cornersAll(b.after(b.after(f ? b.after(b.c, times('U', a)) : b.c, f?.alg ?? ''), times('U', z)))) ?? fail();
    if (swap.f) b.play(title(2), `${swap.f.name === 'Y' ? 'Two corners across from each other swap' : 'Two corners side by side swap'}, with the formula called ${swap.f.name}.`, times('U', swap.a), swap.f.alg, swap.f);
    if (swap.z) b.play(title(2), 'Turn the corners above their places.', '', times('U', swap.z));
    // The last six edges and the four middles of the ring
    const ring = b.spotsWhere((p) => p[0] === 0);
    const wings = b.spotsWhere((p) => p[1] === 1 && p[2] === 0 && p[0] !== 0);
    const flats = [...ring.filter((i) => b.shape.places[i]!.normal[1] !== 0), ...wings.filter((i) => b.shape.places[i]!.normal[1] !== 0)];
    const mu = [...singles('M'), ...singles('U')];
    const upDown = (c: State) => flats.map((i) => (c[i] === cu || c[i] === cd ? 1 : 0)).join('');
    const middle = b.spotsWhere((p, nrm) => p[0] === 0 && p[2] === 0 && nrm[1] === 1)[0]!;
    const sideRing = [...ring, ...wings].filter((i) => !flats.includes(i));
    const wayUp = b.find((c) => !upDown(c).includes('0'), mu, (c) => `${upDown(c)}${c[middle]}${sideRing.map((i) => (c[i] === cu || c[i] === cd ? 1 : 0)).join('')}`) ?? fail();
    if (wayUp.length) playFree(b, title(3), 'First every one of the last six edges is turned the right way over: top and bottom colour above or below.', wayUp);
    const upper = b.spotsWhere((p) => p[1] === 1 && p[0] !== 0);
    const upperRight = b.right(upper);
    const wantSides = [[...wings.filter((i) => b.shape.places[i]!.pos[0] < 0)], [...wings.filter((i) => b.shape.places[i]!.pos[0] > 0)]].map((g) => g.map((i) => b.home[ID[b.shape.places[i]!.face]]!).sort().join(''));
    const corner1 = b.spotsWhere((p, nrm) => p[1] === 1 && p[0] === 1 && p[2] === 1 && nrm[1] === 0);
    const pairsAt: Key = (c) => `${b.spots.filter((g) => g.length === 2).map((g) => wantSides.indexOf(g.map((i) => c[i]!).sort().join(''))).join('')}${corner1.map((i) => c[i]).join('')}${upDown(c).includes('0') ? 1 : 0}${c[middle]}`;
    const waySides = b.find((c) => upperRight(c) && !upDown(c).includes('0'), mu, pairsAt) ?? fail();
    if (waySides.length) playFree(b, title(3), 'Now the two edges at the sides, left and right.', waySides);
    const wayRest = b.find(b.right(everything), mu, (c) => [...ring, ...upper].map((i) => c[i]).join('')) ?? fail();
    if (wayRest.length) playFree(b, title(3), 'The four edges of the middle ring change places.', wayRest);
  }
  if (!b.right(everything)(b.c)) fail();
  return b.steps;
}

/** Turns of the middle ring carry the middles along, but which colour is up was settled before */
function playFree(b: Bench, title: string, text: string, way: string[]): void {
  const { home } = b;
  b.play(title, text, '', way.join(' '));
  b.home = home;
}

function ortega(b: Bench, title: (k: number) => string, fail: () => never): void {
  const face = (y: 1 | -1) => b.spotsWhere((_p, nrm) => nrm[1] === y);
  const [up, down] = [face(1), face(-1)];
  const alike = (spots: number[]) => (c: State) => spots.every((i) => c[i] === c[spots[0]!]);
  const opposite = (a: number) => (a + 3) % 6;
  // The colour that is nearest to being done
  const want = [0, 1, 2, 3, 4, 5].map((k) => ({ k, n: down.filter((i) => b.c[i] === k).length })).sort((p, q) => q.n - p.n)[0]!.k;
  const way = b.find((c) => down.every((i) => c[i] === want), singles('URFDLB'), (c) => [...c].map((v) => (v === want ? 1 : 0)).join('')) ?? fail();
  if (way.length) b.play(title(0), 'Four alike at the bottom. Whether their sides match does not matter.', '', way.join(' '));
  const topDone = (c: State) => up.every((i) => c[i] === opposite(want));
  if (!topDone(b.c)) {
    let best: { f: Formula; a: number } | null = null;
    for (const f of ORTEGA.filter((x) => x.kind === 'small-face')) for (let a = 0; a < 4; a++) {
      const c = b.after(b.after(b.c, times('U', a)), f.alg);
      if (topDone(c) && alike(down)(c) && (!best || f.alg.length + a < best.f.alg.length + best.a)) best = { f, a };
    }
    const { f, a } = best ?? fail();
    b.play(title(1), `${f.name}. ${f.tip}`, times('U', a), f.alg, f);
  }
  const sides = (['F', 'R', 'B', 'L'] as const).map((f) => b.spotsWhere((_p, nrm) => nrm[0] === { F: 0, R: 1, B: 0, L: -1 }[f] && nrm[2] === { F: 1, R: 0, B: -1, L: 0 }[f] && nrm[1] === 0));
  const solved = (c: State) => sides.every((s) => alike(s)(c)) && alike(up)(c) && alike(down)(c);
  const spin = (c: State, a: number, d: number) => b.after(b.after(c, times('U', a)), times('D', d));
  for (const flip of ['', 'x2']) for (const f of [null, ...ORTEGA.filter((x) => x.kind === 'small-place')]) for (let y = 0; y < 4; y++) for (let a = 0; a < 4; a++) {
    if (!f && (y || a || flip)) continue;
    const c = f ? b.after(b.after(b.after(b.after(b.c, flip), times('y', y)), times('U', a)), f.alg) : b.c;
    for (let z = 0; z < 4; z++) {
      if (!solved(spin(c, z, 0))) continue;
      if (f) b.play(title(2), `${f.name}. ${f.tip}`, glue(flip, times('y', y), times('U', a)), f.alg, f);
      if (z) b.play(title(2), 'One last turn of the top.', '', times('U', z));
      return;
    }
  }
  fail();
}

/** The 41 ways a pair can stand, each with a short formula made of small moves. Worked out once, when first asked for. */
let pairs: Formula[] | null = null;
export function pairFormulas(): Formula[] {
  if (pairs) return pairs;
  const shape = cubeShape(3);
  const slot = shape.places.flatMap((p, i) => (p.pos[0] === 1 && p.pos[2] === 1 && p.pos[1] < 1 ? [i] : []));
  const b = new Bench(3, Uint8Array.from(shape.solved(), (f) => ID[f]));
  const key = b.track([[1, -1, 1], [1, 0, 1]]);
  const phrases = [...TURN_TOP, ...SLOT.FR.side, ...SLOT.FR.front];
  // Every position the pair can get into, found by walking backwards from the solved cube
  const seen = new Map<string, State>([[key(b.c), b.c]]);
  const queue = [b.c];
  for (const c of queue) for (const p of phrases) { const d = b.after(c, p); const k = key(d); if (!seen.has(k)) { seen.set(k, d); queue.push(d); } }
  const same = new Set<string>();
  const out: Array<{ alg: string; group: number; line: string }> = [];
  const where = (c: State) => {
    const cols = (i: number) => c[i]!;
    const corner = [b.home[3]!, b.home[1]!, b.home[2]!].sort().join('');
    const edge = [b.home[1]!, b.home[2]!].sort().join('');
    const at = (want: string) => b.spots.find((g) => g.map(cols).sort().join('') === want)!;
    return { cornerUp: shape.places[at(corner)[0]!]!.pos[1] === 1, edgeUp: shape.places[at(edge)[0]!]!.pos[1] === 1 };
  };
  for (const c of seen.values()) {
    if (slot.every((i) => c[i] === b.home[ID[shape.places[i]!.face]])) continue;
    const alike = [0, 1, 2, 3].map((a) => key(b.after(c, times('U', a))));
    if (alike.some((k) => same.has(k))) continue;
    alike.forEach((k) => same.add(k));
    const ways = [0, 1, 2, 3].map((a) => { b.c = b.after(c, times('U', a)); return (b.find(b.right(slot), phrases, key) ?? []).join(' '); });
    const alg = ways.sort((p, q) => p.split(' ').length - q.split(' ').length || p.length - q.length)[0]!;
    const { cornerUp, edgeUp } = where(c);
    out.push({ alg: tidyNamed(parseFormula(alg), 3).map((t) => nameTurn(t, 3)).join(' '), group: cornerUp && edgeUp ? 0 : cornerUp ? 1 : edgeUp ? 2 : 3, line: '' });
  }
  const NAME = ['Both on top', 'Corner on top, edge in the slot', 'Edge on top, corner in the slot', 'Both in the slot'];
  pairs = out.sort((p, q) => p.group - q.group || p.alg.length - q.alg.length).map(({ alg, group }, i) => ({ id: `pair-${i + 1}`, name: `Pair ${i + 1}`, alg, kind: 'pair', tip: NAME[group]! }));
  return pairs;
}

/** The cube on which this formula does its work: play the formula and it is done */
export function caseOf(f: Formula): Face[] {
  const n = f.n ?? 3;
  const shape = cubeShape(n);
  return parseFormula(f.alg, n).map(invertTurn).reverse().reduce<Face[]>((c, t) => shape.turn(c, t), shape.solved());
}
