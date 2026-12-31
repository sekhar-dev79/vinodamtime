/**
 * A cube of any size, kept as a list of stickers. `stickers[i]` is the colour on place `i`, and a turn is a
 * permutation of places, worked out once from geometry. Colours are the face they belong to when solved.
 */
export type Face = 'U' | 'R' | 'F' | 'D' | 'L' | 'B';
export const FACES: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B'];
export type Axis = 'x' | 'y' | 'z';

export interface Place {
  /** Which small cube, counted from the middle: -1, 0, 1 on a 3x3; halves on even sizes */
  pos: readonly [number, number, number];
  /** The side of it the sticker is on */
  normal: readonly [number, number, number];
  face: Face;
}

/** One layer, turned a quarter clockwise as seen from the positive end of its axis, `turns` times */
export interface LayerTurn {
  axis: Axis;
  /** The layer, as a coordinate along the axis */
  layer: number;
  turns: 1 | 2 | 3;
  /** Layers that turn along with it: a wide turn, or the whole cube in the hand */
  also?: readonly number[];
  /** What the formula calls it, such as r or y' */
  name?: string;
}
export const layersOf = (t: LayerTurn): readonly number[] => (t.also ? [t.layer, ...t.also] : [t.layer]);

const NORMALS: Record<Face, [number, number, number]> = { U: [0, 1, 0], D: [0, -1, 0], R: [1, 0, 0], L: [-1, 0, 0], F: [0, 0, 1], B: [0, 0, -1] };
const AXIS: Record<Axis, 0 | 1 | 2> = { x: 0, y: 1, z: 2 };

type V3 = readonly [number, number, number];
/** A quarter turn clockwise, looking from the positive end of the axis towards the middle */
const spin = (axis: Axis, [x, y, z]: V3): V3 => (axis === 'x' ? [x, z, -y] : axis === 'y' ? [-z, y, x] : [y, -x, z]);

export class CubeShape {
  readonly places: Place[] = [];
  readonly max: number;
  private readonly index = new Map<string, number>();
  private readonly cache = new Map<string, Uint16Array>();

  constructor(readonly n: number) {
    this.max = (n - 1) / 2;
    const line = Array.from({ length: n }, (_, i) => i - this.max);
    for (const face of FACES) {
      const normal = NORMALS[face];
      const fixed = normal.findIndex((v) => v !== 0);
      for (const a of line) for (const b of line) {
        const pos: [number, number, number] = [0, 0, 0];
        pos[fixed] = normal[fixed]! * this.max;
        const [p, q] = [0, 1, 2].filter((k) => k !== fixed) as [number, number];
        pos[p] = a;
        pos[q] = b;
        this.index.set([...pos, ...normal].join(), this.places.length);
        this.places.push({ pos, normal, face });
      }
    }
  }

  layers(): number[] {
    return Array.from({ length: this.n }, (_, i) => i - this.max);
  }
  solved(): Face[] {
    return this.places.map((p) => p.face);
  }
  /** `perm[to] = from` */
  perm(t: LayerTurn): Uint16Array {
    const { axis, turns } = t;
    const layers = layersOf(t);
    const key = `${axis}${layers.join('_')}:${turns}`;
    const known = this.cache.get(key);
    if (known) return known;
    const perm = Uint16Array.from(this.places, (_, i) => i);
    this.places.forEach((p, from) => {
      if (!layers.includes(p.pos[AXIS[axis]])) return;
      let pos: V3 = p.pos;
      let normal: V3 = p.normal;
      for (let t = 0; t < turns; t++) { pos = spin(axis, pos); normal = spin(axis, normal); }
      perm[this.index.get([...pos, ...normal].map((v) => v + 0).join())!] = from;
    });
    this.cache.set(key, perm);
    return perm;
  }
  turn<T>(stickers: ReadonlyArray<T>, t: LayerTurn): T[] {
    const perm = this.perm(t);
    return stickers.map((_, i) => stickers[perm[i]!]!);
  }
  at(pos: V3, normal: V3): number {
    return this.index.get([...pos, ...normal].map((v) => v + 0).join())!;
  }
}

const shapes = new Map<number, CubeShape>();
export function cubeShape(n: number): CubeShape {
  if (!shapes.has(n)) shapes.set(n, new CubeShape(n));
  return shapes.get(n)!;
}

export const isCubeSolved = (n: number, stickers: ReadonlyArray<Face>): boolean => {
  // Turning the whole cube over does not unsolve it, so each side only has to be one colour
  const seen = new Map<Face, Face>();
  return cubeShape(n).places.every((p, i) => {
    const c = seen.get(p.face);
    if (c === undefined) { seen.set(p.face, stickers[i]!); return true; }
    return c === stickers[i];
  });
};

const flip = (name: string) => (name.endsWith('2') ? name : name.endsWith("'") ? name.slice(0, -1) : `${name}'`);
export const invertTurn = (t: LayerTurn): LayerTurn => ({ ...t, turns: ((4 - t.turns) % 4) as 1 | 2 | 3, ...(t.name ? { name: flip(t.name) } : {}) });

const FACE_TURN: Record<Face, { axis: Axis; sign: 1 | -1 }> = {
  U: { axis: 'y', sign: 1 }, D: { axis: 'y', sign: -1 }, R: { axis: 'x', sign: 1 }, L: { axis: 'x', sign: -1 }, F: { axis: 'z', sign: 1 }, B: { axis: 'z', sign: -1 },
};
/** "R", "U'", "F2" as a turn of an outer layer, clockwise as you look at that face */
export function parseMove(move: string, n = 3): LayerTurn {
  const { axis, sign } = FACE_TURN[move[0] as Face];
  const quarter = move.endsWith("'") ? 3 : move.endsWith('2') ? 2 : 1;
  return { axis, layer: sign * ((n - 1) / 2), turns: (sign === 1 ? quarter : (4 - quarter) % 4) as 1 | 2 | 3 };
}
const MIDDLE: Record<string, { axis: Axis; sign: 1 | -1 }> = { M: { axis: 'x', sign: -1 }, E: { axis: 'y', sign: -1 }, S: { axis: 'z', sign: 1 } };
/**
 * Reads a formula in the usual notation: R U' F2, wide turns r or Rw, middle layers M E S, the whole cube x y z, and
 * 2R for just the second layer of a big cube. Brackets only group.
 */
export function parseFormula(text: string, n = 3): LayerTurn[] {
  const max = (n - 1) / 2;
  const all = Array.from({ length: n }, (_, i) => i - max);
  return text.replace(/[()[\],]/g, ' ').replace(/[’`]/g, "'").split(/\s+/).filter(Boolean).map((name): LayerTurn => {
    const m = /^(\d?)([UDLRFBudlrfbMESxyz])(w?)(2?)('?)$/.exec(name);
    if (!m) throw new Error(`Not a turn: ${name}`);
    const [, depth, letter, w, two, prime] = m as unknown as [string, string, string, string, string, string];
    const quarter = two ? 2 : prime ? 3 : 1;
    const as = (axis: Axis, sign: 1 | -1, layers: number[]): LayerTurn => {
      const turns = (sign === 1 ? quarter : (4 - quarter) % 4) as 1 | 2 | 3;
      return { axis, layer: layers[0]!, turns, ...(layers.length > 1 ? { also: layers.slice(1) } : {}), name: two && prime ? name.slice(0, -1) : name };
    };
    if ('xyz'.includes(letter)) return as(letter as Axis, 1, all);
    if (letter in MIDDLE) return as(MIDDLE[letter]!.axis, MIDDLE[letter]!.sign, all.slice(1, -1).sort((p, q) => Math.abs(p) - Math.abs(q)));
    const { axis, sign } = FACE_TURN[letter.toUpperCase() as Face];
    if (depth) return as(axis, sign, [sign * (max - Number(depth) + 1)]);
    const wide = w !== '' || letter === letter.toLowerCase();
    return as(axis, sign, wide ? [sign * max, sign * (max - 1)] : [sign * max]);
  });
}
/** The usual name of a turn. Inner layers of big cubes are counted from the nearest face: 2R is the second layer in. */
export function nameTurn(t: LayerTurn, n: number): string {
  if (t.name) return t.name;
  const max = (n - 1) / 2;
  const plus = t.layer > 0 || (t.layer === 0 && t.axis === 'z');
  const face = { x: plus ? 'R' : 'L', y: plus ? 'U' : 'D', z: plus ? 'F' : 'B' }[t.axis];
  const turns = plus ? t.turns : (4 - t.turns) % 4;
  const letter = Math.abs(t.layer) === max ? face : t.layer === 0 ? { x: 'M', y: 'E', z: 'S' }[t.axis] : `${max - Math.abs(t.layer) + 1}${face}`;
  return letter + (turns === 2 ? '2' : turns === 3 ? "'" : '');
}
/** Two turns that do the same thing */
export const sameTurn = (a: LayerTurn, b: LayerTurn): boolean => a.axis === b.axis && a.turns === b.turns && [...layersOf(a)].sort().join() === [...layersOf(b)].sort().join();

export function scrambleCube(n: number, length: number, int: (min: number, maxExclusive: number) => number): LayerTurn[] {
  const shape = cubeShape(n);
  const outer = shape.layers().filter((l) => (n % 2 === 1 ? l !== 0 : true));
  const out: LayerTurn[] = [];
  while (out.length < length) {
    const axis = (['x', 'y', 'z'] as const)[int(0, 3)]!;
    const layer = outer[int(0, outer.length)]!;
    const last = out[out.length - 1];
    if (last && last.axis === axis && (last.layer === layer || out[out.length - 2]?.axis === axis)) continue;
    out.push({ axis, layer, turns: (int(0, 3) + 1) as 1 | 2 | 3 });
  }
  return out;
}
