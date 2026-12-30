import { cubeShape, FACES, parseMove, type Face, type LayerTurn } from './cube.js';

/** A stretch of the solution with one aim, the way a person would solve it */
export interface CubeStage {
  id: 'cross' | 'corners' | 'middle' | 'top-cross' | 'top-edges' | 'top-corners-place' | 'top-corners-turn' | 'first-layer' | 'top-face' | 'finish';
  title: string;
  text: string;
  moves: LayerTurn[];
}

const TEXT: Record<CubeStage['id'], [string, string]> = {
  cross: ['A cross at the bottom', 'Bring the four bottom edges home, each lined up with the middle of its side. Nothing else matters yet.'],
  corners: ['The bottom corners', 'Turn the top until a corner stands above its place, then repeat R U R’ U’ until it drops in the right way round.'],
  middle: ['The middle row', 'Line an edge up with its side, then send it down to the left or the right. The bottom layer opens for a moment and closes again.'],
  'top-cross': ['A cross on top', 'F R U R’ U’ F’ turns a dot into a hook, a hook into a line, and a line into a cross. Up to three times.'],
  'top-edges': ['Line up the cross', 'R U R’ U R U2 R’ walks three edges round until all four match their sides.'],
  'top-corners-place': ['Corners to their places', 'U R U’ L’ U R’ U’ L walks three corners round. They may still be twisted.'],
  'top-corners-turn': ['Twist the last corners', 'Repeat R’ D’ R D on one corner until it is right, then turn only the top to bring the next one. The cube looks broken until the very end.'],
  'first-layer': ['The bottom layer', 'Bring each corner above its place, then repeat R U R’ U’ until it drops in the right way round.'],
  'top-face': ['One colour on top', 'R U R’ U R U2 R’ twists three corners. Repeat it from the right side until the top is one colour.'],
  finish: ['Swap the last corners', 'One longer turn of phrase swaps two corners. Do it once or twice, then line up the top.'],
};

type Stickers = Face[];
const FACE_OF = new Map(FACES.map((f, i) => [f, i]));

/** Y turns of the whole cube, used to say an algorithm "from the next side" */
const ROT: Record<string, string> = { F: 'R', R: 'B', B: 'L', L: 'F', U: 'U', D: 'D' };
const turned = (alg: string[], times: number): string[] => {
  let out = alg;
  for (let i = 0; i < times; i++) out = out.map((m) => ROT[m[0]!]! + m.slice(1));
  return out;
};
const algs = (text: string) => text.split(' ');

/**
 * Solves a cube of 2 or 3 layer by layer, the way beginners learn it, and says what each stretch is for.
 * Every stage is a short search over the moves or phrases a person would use at that point.
 */
export function solveCubeByLayers(n: 2 | 3, start: ReadonlyArray<Face>): CubeStage[] {
  const shape = cubeShape(n);
  const max = shape.max;
  let cube: Stickers = start.slice();
  const stages: CubeStage[] = [];

  // Hold the cube so that its middles, or on a 2x2 one corner, say which colour belongs where
  const home: Record<Face, Face> = { U: 'U', D: 'D', F: 'F', B: 'B', L: 'L', R: 'R' };
  if (n === 3) {
    for (const f of FACES) home[f] = cube[shape.places.findIndex((p) => p.face === f && p.pos.every((v, k) => v === p.normal[k]))]!;
  } else {
    const opposite: Record<Face, Face> = { U: 'D', D: 'U', F: 'B', B: 'F', L: 'R', R: 'L' };
    const at = (normal: [number, number, number]) => cube[shape.at([-max, -max, -max], normal)]!;
    home.D = at([0, -1, 0]); home.L = at([-1, 0, 0]); home.B = at([0, 0, -1]);
    home.U = opposite[home.D]; home.R = opposite[home.L]; home.F = opposite[home.B];
  }

  const cache = new Map<string, { perm: Uint16Array; moves: LayerTurn[] }>();
  const phrase = (moves: string[]) => {
    const key = moves.join(' ');
    const known = cache.get(key);
    if (known) return known;
    const turns = moves.map((m) => parseMove(m, n));
    let ids = shape.places.map((_, i) => i);
    for (const t of turns) ids = shape.turn(ids, t);
    const made = { perm: Uint16Array.from(ids), moves: turns };
    cache.set(key, made);
    return made;
  };

  /** Places that have to show their home colour */
  const wants = (match: (pos: readonly [number, number, number], normal: readonly [number, number, number], face: Face) => boolean): number[] =>
    shape.places.flatMap((p, i) => (match(p.pos, p.normal, p.face) ? [i] : []));

  /**
   * The shortest way from here to `goal`, trying whole phrases breadth first. Only the stickers in `watch` colours
   * tell two positions apart, so the search stays small.
   */
  const reach = (goal: (c: Stickers) => boolean, phrases: string[][], key: (c: Stickers) => string, limit = 400_000): LayerTurn[] => {
    if (goal(cube)) return [];
    const options = phrases.map(phrase);
    let level: Array<{ c: Stickers; path: number[] }> = [{ c: cube, path: [] }];
    const seen = new Set([key(cube)]);
    while (level.length > 0 && seen.size < limit) {
      const next: typeof level = [];
      for (const { c, path } of level) {
        for (let o = 0; o < options.length; o++) {
          const { perm } = options[o]!;
          const d = c.map((_, i) => c[perm[i]!]!);
          const k = key(d);
          if (seen.has(k)) continue;
          seen.add(k);
          const p = [...path, o];
          if (goal(d)) {
            cube = d;
            return p.flatMap((x) => options[x]!.moves);
          }
          next.push({ c: d, path: p });
        }
      }
      level = next;
    }
    throw new Error('This cube cannot be solved. A piece must have been twisted by hand.');
  };

  const right = (spots: number[]) => (c: Stickers) => spots.every((i) => c[i] === home[shape.places[i]!.face]);
  const stage = (id: CubeStage['id'], run: () => LayerTurn[]) => {
    const moves = tidy(run(), n);
    if (moves.length > 0) stages.push({ id, title: TEXT[id][0], text: TEXT[id][1], moves });
  };
  /** Where the pieces with these colours are. Two cubes that agree on them are the same for this stage. */
  const track = (pieces: Array<Set<Face>>) => {
    const cubies = new Map<string, number[]>();
    shape.places.forEach((p, i) => { const k = p.pos.join(); cubies.set(k, [...(cubies.get(k) ?? []), i]); });
    const list = [...cubies.values()].filter((g) => pieces.some((s) => s.size === g.length));
    return (c: Stickers) => {
      let out = '';
      for (const g of list) {
        const cols = g.map((i) => c[i]!);
        if (pieces.some((s) => s.size === cols.length && cols.every((x) => s.has(x)))) out += `${g[0]}:${cols.map((x) => FACE_OF.get(x)).join('')},`;
      }
      return out;
    };
  };
  const whole = (c: Stickers) => c.map((x) => FACE_OF.get(x)).join('');
  const U = [['U'], ["U'"], ['U2']];
  const quarters = [0, 1, 2, 3];
  const around = (alg: string) => quarters.map((q) => turned(algs(alg), q));

  const sides: Array<[Face, number, number]> = [['F', 0, 1], ['R', 1, 0], ['B', 0, -1], ['L', -1, 0]];
  const cornersAt: Array<[Face, Face, number, number]> = [['F', 'R', 1, 1], ['R', 'B', 1, -1], ['B', 'L', -1, -1], ['L', 'F', -1, 1]];
  const singles = FACES.flatMap((f) => [[f], [`${f}'`], [`${f}2`]]);

  if (n === 3) {
    stage('cross', () => {
      const out: LayerTurn[] = [];
      const done: number[] = [];
      const pieces: Array<Set<Face>> = [];
      for (const [face, x, z] of sides) {
        done.push(...wants((pos) => pos[1] === -1 && pos[0] === x && pos[2] === z));
        pieces.push(new Set([home.D, home[face]]));
        out.push(...reach(right([...done]), singles, track([...pieces])));
      }
      return out;
    });
  }
  stage(n === 3 ? 'corners' : 'first-layer', () => {
    const out: LayerTurn[] = [];
    const done = n === 3 ? wants((pos) => pos[1] === -1 && (pos[0] === 0 || pos[2] === 0)) : [];
    const pieces: Array<Set<Face>> = [];
    for (const [f1, f2, x, z] of cornersAt) {
      done.push(...wants((pos) => pos[1] === -max && pos[0] === x * max && pos[2] === z * max));
      pieces.push(new Set([home.D, home[f1], home[f2]]));
      const goal = right([...done]);
      out.push(...reach(goal, [...U, ...around("R U R' U'"), ...around("U R U' R'")], track([...pieces])));
    }
    return out;
  });

  if (n === 3) {
    stage('middle', () => {
      const out: LayerTurn[] = [];
      const done = wants((pos) => pos[1] === -1);
      const pieces: Array<Set<Face>> = [];
      for (const [f1, f2, x, z] of cornersAt) {
        done.push(...wants((pos) => pos[1] === 0 && pos[0] === x && pos[2] === z));
        pieces.push(new Set([home[f1], home[f2]]));
        out.push(...reach(right([...done]), [...U, ...around("U R U' R' U' F' U F"), ...around("U' L' U L U F U' F'")], track([...pieces])));
      }
      return out;
    });
    const topEdges = wants((pos, normal) => pos[1] === 1 && normal[1] === 1 && (pos[0] === 0) !== (pos[2] === 0));
    const topMask = (c: Stickers) => topEdges.map((i) => (c[i] === home.U ? 1 : 0)).join('');
    stage('top-cross', () => reach((c) => topEdges.every((i) => c[i] === home.U), [...U, ...around("F R U R' U' F'")], topMask));
    const edgeSides = wants((pos, normal) => pos[1] === 1 && normal[1] === 0 && (pos[0] === 0 || pos[2] === 0));
    stage('top-edges', () => reach(right(edgeSides), [...U, ...around("R U R' U R U2 R'")], (c) => edgeSides.map((i) => FACE_OF.get(c[i]!)).join('')));
    // A corner is in its place when it has the right three colours, whichever way round
    const slots = cornersAt.map(([f1, f2, x, z]) => ({ want: new Set([home.U, home[f1], home[f2]]), spots: wants((pos) => pos[1] === 1 && pos[0] === x && pos[2] === z) }));
    const placed = (c: Stickers) => slots.every((s) => s.spots.every((i) => s.want.has(c[i]!)));
    stage('top-corners-place', () => reach(placed, around("U R U' L' U R' U' L"), (c) => slots.map((s) => s.spots.map((i) => FACE_OF.get(c[i]!)).sort().join('')).join('-')));
    stage('top-corners-turn', () => {
      const out: LayerTurn[] = [];
      const play = (moves: string[]) => {
        const p = phrase(moves);
        const was = cube;
        cube = was.map((_, i) => was[p.perm[i]!]!);
        out.push(...p.moves);
      };
      const spot = shape.at([1, 1, 1], [0, 1, 0]);
      for (let k = 0; k < 4; k++) {
        while (cube[spot] !== home.U) play(algs("R' D' R D R' D' R D"));
        play(['U']);
      }
      return out;
    });
  } else {
    const topFace = wants((_pos, normal) => normal[1] === 1);
    stage('top-face', () => reach((c) => topFace.every((i) => c[i] === home.U), [...around("R U R' U R U2 R'"), ...around("R U2 R' U' R U' R'")], (c) => shape.places.map((p, i) => (p.pos[1] > 0 && c[i] === home.U ? 1 : 0)).join('')));
    stage('finish', () => reach(right(shape.places.map((_, i) => i)), [...U, ...around("R U R' U' R' F R2 U' R' U' R U R' F'")], whole));
  }
  if (!right(shape.places.map((_, i) => i))(cube)) throw new Error('This cube cannot be solved. A piece must have been twisted by hand.');
  return stages;
}

/** Joins turns of the same layer that follow each other, and drops the ones that cancel out */
export function tidy(moves: ReadonlyArray<LayerTurn>, _n: number): LayerTurn[] {
  const out: LayerTurn[] = [];
  for (const m of moves) {
    const last = out[out.length - 1];
    if (last && last.axis === m.axis && last.layer === m.layer) {
      const turns = (last.turns + m.turns) % 4;
      out.pop();
      if (turns) out.push({ ...m, turns: turns as 1 | 2 | 3 });
    } else out.push(m);
  }
  return out;
}
