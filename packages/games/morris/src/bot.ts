import type { RandomSource } from '@vinodam/fairness';
import { MORRIS_BOARDS, type MorrisBoard } from './boards.js';
import type { MorrisAction, MorrisCell, MorrisState } from './index.js';

type Side = 0 | 1;
/** A whole turn: where the man goes, and which rival man goes with it */
interface Turn { from: number; to: number; take: number }

const WIN = 100_000;
/** What a man is worth next to everything else */
export const MORRIS_LINES_LOST = 60;

class Position {
  readonly c: Int8Array;
  on: [number, number] = [0, 0];
  constructor(readonly b: MorrisBoard, cells: ReadonlyArray<MorrisCell>, readonly hand: [number, number], readonly flying: boolean) {
    this.c = Int8Array.from(cells, (v) => (v === null ? -1 : v));
    for (const v of this.c) if (v >= 0) this.on[v as Side]++;
  }
  closes(at: number, side: Side): boolean {
    for (const m of this.b.millsAt[at]!) if (this.c[m[0]] === side && this.c[m[1]] === side && this.c[m[2]] === side) return true;
    return false;
  }
  turns(side: Side): Turn[] {
    const { b, c } = this;
    const out: Turn[] = [];
    const foe = (1 - side) as Side;
    let prey: number[] | null = null;
    const finish = (from: number, to: number) => {
      if (from >= 0) c[from] = -1;
      c[to] = side;
      const mill = this.closes(to, side);
      if (mill && this.on[foe] > 0 && b.id !== 'three') {
        if (!prey) {
          const all: number[] = [];
          for (let i = 0; i < c.length; i++) if (c[i] === foe) all.push(i);
          const loose = all.filter((i) => !this.closes(i, foe));
          prey = loose.length > 0 ? loose : all;
        }
        for (const take of prey) out.push({ from, to, take });
      } else out.push({ from, to, take: mill && b.id === 'three' ? -2 : -1 });
      c[to] = -1;
      if (from >= 0) c[from] = side;
    };
    if (this.hand[side] > 0) {
      for (let i = 0; i < c.length; i++) if (c[i] === -1) finish(-1, i);
    } else {
      const fly = this.flying && b.id !== 'three' && this.on[side] === 3;
      for (let i = 0; i < c.length; i++) {
        if (c[i] !== side) continue;
        if (fly) { for (let j = 0; j < c.length; j++) if (c[j] === -1) finish(i, j); } else for (const j of b.neighbours[i]!) if (c[j] === -1) finish(i, j);
      }
    }
    return out;
  }
  play(t: Turn, side: Side): void {
    if (t.from >= 0) this.c[t.from] = -1;
    else { this.hand[side]--; this.on[side]++; }
    this.c[t.to] = side;
    if (t.take >= 0) { this.c[t.take] = -1; this.on[1 - side]!--; }
  }
  undo(t: Turn, side: Side): void {
    if (t.take >= 0) { this.c[t.take] = 1 - side; this.on[1 - side]!++; }
    this.c[t.to] = -1;
    if (t.from >= 0) this.c[t.from] = side;
    else { this.hand[side]++; this.on[side]--; }
  }
  /** From the point of view of `side`: men first, then mills that are ready to open and close, then room to move */
  score(side: Side): number {
    const { b, c } = this;
    let s = (this.on[side] + this.hand[side] - this.on[1 - side]! - this.hand[1 - side]!) * MORRIS_LINES_LOST;
    for (const m of b.mills) {
      let mine = 0;
      let his = 0;
      let gap = -1;
      for (const p of m) { if (c[p] === side) mine++; else if (c[p] === -1) gap = p; else his++; }
      if (mine === 3) s += 12;
      else if (his === 3) s -= 12;
      else if (gap >= 0 && mine === 2) s += this.reach(gap, side, m) ? 16 : 5;
      else if (gap >= 0 && his === 2) s -= this.reach(gap, (1 - side) as Side, m) ? 16 : 5;
    }
    for (let i = 0; i < c.length; i++) {
      if (c[i]! < 0) continue;
      let room = 0;
      for (const n of b.neighbours[i]!) if (c[n] === -1) room++;
      const worth = room * 2 + b.neighbours[i]!.length;
      s += c[i] === side ? worth : -worth;
    }
    return s;
  }
  /** Can this side fill the gap in a mill on its next move? */
  private reach(gap: number, side: Side, mill: ReadonlyArray<number>): boolean {
    if (this.hand[side] > 0 || (this.flying && this.on[side] === 3)) return true;
    return this.b.neighbours[gap]!.some((n) => this.c[n] === side && !mill.includes(n));
  }
}

const LEVELS = {
  easy: { depth: 1, nodes: 2_000, slip: 0.35, noise: 26 },
  medium: { depth: 2, nodes: 12_000, slip: 0.06, noise: 8 },
  hard: { depth: 4, nodes: 60_000, slip: 0, noise: 2 },
  difficult: { depth: 9, nodes: 190_000, slip: 0, noise: 0 },
} as const;

export function searchMorris(state: MorrisState, side: Side, level: keyof typeof LEVELS, rng: RandomSource): MorrisAction | null {
  const b = MORRIS_BOARDS[state.board];
  const pos = new Position(b, state.cells, [...state.hand], state.flying);
  if (state.taking) {
    // The man is already down, so only the choice of prey is left
    const foe = (1 - side) as Side;
    const all = state.cells.flatMap((c, i) => (c === foe ? [i] : []));
    const loose = all.filter((i) => !pos.closes(i, foe));
    const prey = loose.length > 0 ? loose : all;
    const rated = prey.map((at) => {
      pos.c[at] = -1; pos.on[foe]--;
      const s = -search(pos, foe, LEVELS[level], state, 1).score;
      pos.c[at] = foe; pos.on[foe]++;
      return { at, s: s + rng.int(0, 7) * LEVELS[level].noise * 0.2 };
    });
    rated.sort((x, y) => y.s - x.s);
    return { type: 'take', at: rated[0]!.at };
  }
  const { slip } = LEVELS[level];
  const turns = pos.turns(side);
  if (turns.length === 0) return null;
  const pick = rng.int(0, 1000) / 1000 < slip ? turns[rng.int(0, turns.length)]! : search(pos, side, LEVELS[level], state, 0, rng).turn ?? turns[0]!;
  return pick.from < 0 ? { type: 'place', to: pick.to } : { type: 'move', from: pick.from, to: pick.to };
}

function search(pos: Position, side: Side, lvl: { depth: number; nodes: number; noise: number }, state: MorrisState, spent: number, rng?: RandomSource): { score: number; turn: Turn | null } {
  let nodes = 0;
  let stop = false;
  const limit = spent ? lvl.nodes / 6 : lvl.nodes;
  const walk = (who: Side, depth: number, alpha: number, beta: number, ply: number): number => {
    if (++nodes > limit) { stop = true; return 0; }
    if (pos.hand[who] === 0 && pos.on[who] < 3) return -WIN + ply;
    if (depth <= 0) return pos.score(who);
    const turns = pos.turns(who);
    if (turns.length === 0) return -WIN + ply;
    turns.sort((x, y) => y.take - x.take);
    let best = -Infinity;
    for (const t of turns) {
      if (t.take === -2) return WIN - ply;
      pos.play(t, who);
      const s = -walk((1 - who) as Side, depth - 1, -beta, -alpha, ply + 1);
      pos.undo(t, who);
      if (stop) return best;
      if (s > best) best = s;
      if (s > alpha) alpha = s;
      if (alpha >= beta) break;
    }
    return best;
  };
  let turns = pos.turns(side).map((t) => ({ t, s: 0, extra: rng ? (rng.int(0, 101) / 100) * lvl.noise : 0 }));
  if (turns.length === 0) return { score: -WIN, turn: null };
  let done = turns;
  for (let depth = 1; depth <= Math.max(1, lvl.depth - spent) && !stop; depth++) {
    const round: typeof turns = [];
    let alpha = -Infinity;
    for (const item of turns) {
      if (item.t.take === -2) return { score: WIN, turn: item.t };
      pos.play(item.t, side);
      // Going round in circles is only for the side that is behind
      const key = `${1 - side}${[...pos.c].map((c) => (c < 0 ? '-' : c)).join('')}`;
      const again = state.seen[key] ?? 0;
      const s = -walk((1 - side) as Side, depth - 1, -Infinity, -(alpha - lvl.noise - 1), 1) + item.extra - again * 30;
      pos.undo(item.t, side);
      if (stop) break;
      round.push({ ...item, s });
      if (s > alpha) alpha = s;
    }
    if (stop) break;
    round.sort((x, y) => y.s - x.s);
    done = round;
    turns = round;
    if (Math.abs(done[0]!.s) > WIN / 2) break;
  }
  return { score: done[0]!.s, turn: done[0]!.t };
}
