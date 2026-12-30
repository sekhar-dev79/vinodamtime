import type { RandomSource } from '@vinodam/fairness';
import { chance, pick, range, type MindHint, type MindLevel } from './common.js';

export interface Island { x: number; y: number; n: number }
/** Two islands that see each other. `over` lists the links that would cross this one. */
export interface Link { a: number; b: number; over: number[] }
export interface BridgePuzzle { size: number; islands: Island[]; links: Link[]; solution: number[] }
/** Bridges on each link: 0, 1 or 2 */
export type BridgeState = number[];

function linksOf(islands: ReadonlyArray<{ x: number; y: number }>): Link[] {
  const links: Link[] = [];
  islands.forEach((p, a) => {
    const right = islands.map((q, b) => ({ q, b })).filter(({ q }) => q.y === p.y && q.x > p.x).sort((u, v) => u.q.x - v.q.x)[0];
    const down = islands.map((q, b) => ({ q, b })).filter(({ q }) => q.x === p.x && q.y > p.y).sort((u, v) => u.q.y - v.q.y)[0];
    for (const t of [right, down]) if (t) links.push({ a, b: t.b, over: [] });
  });
  links.forEach((l, i) => links.forEach((m, j) => {
    const [a, b, c, d] = [islands[l.a]!, islands[l.b]!, islands[m.a]!, islands[m.b]!];
    if (a.y === b.y && c.x === d.x && c.x > a.x && c.x < b.x && a.y > c.y && a.y < d.y) { l.over.push(j); m.over.push(i); }
  }));
  return links;
}

interface Find { link: number; to: number; text: string; look: number[] }
/** Works out how many bridges each link has at least and at most, and stops at the first that needs more than is built */
function deduce(p: Omit<BridgePuzzle, 'solution' | 'size'>, built: BridgeState): Find | null | 'done' {
  const { islands, links } = p;
  const lo = built.slice();
  const hi = links.map(() => 2);
  const at = islands.map((_, i) => links.flatMap((l, k) => (l.a === i || l.b === i ? [k] : [])));
  const sum = (ks: number[], of: number[]) => ks.reduce((n, k) => n + of[k]!, 0);
  let shut = false;
  const raise = (k: number, v: number, text: string, look: number[]): Find | null => {
    if (v <= lo[k]!) return null;
    lo[k] = v;
    return { link: k, to: v, text, look };
  };
  for (;;) {
    let moved = false;
    links.forEach((l, k) => {
      const cap = Math.min(hi[k]!, islands[l.a]!.n, islands[l.b]!.n, lo[k]! || !l.over.some((o) => lo[o]!) ? 2 : 0);
      if (cap < hi[k]!) { hi[k] = cap; moved = true; }
    });
    for (let i = 0; i < islands.length; i++) {
      const { n } = islands[i]!;
      const open = at[i]!.filter((k) => hi[k]! > 0);
      const [low, high] = [sum(at[i]!, lo), sum(at[i]!, hi)];
      if (low === n) { for (const k of at[i]!) if (hi[k]! > lo[k]!) { hi[k] = lo[k]!; moved = true; } continue; }
      for (const k of open) {
        const least = n - (high - hi[k]!);
        const text = high === n ? (open.length === 1 ? `This ${n} has only one neighbour left, so its bridges all go there.` : `This ${n} needs every bridge it can still get, so all of them are built.`)
          : `Even with all the others full, this ${n} is short without a bridge here.`;
        const f = raise(k, least, shut ? `${text} A closed group would have been cut off otherwise.` : text, [i]);
        if (f) return f;
        const most = n - (low - lo[k]!);
        if (most < hi[k]!) { hi[k] = most; moved = true; }
      }
    }
    // Groups that are joined already
    const group = islands.map((_, i) => i);
    const find = (i: number): number => (group[i] === i ? i : (group[i] = find(group[i]!)));
    links.forEach((l, k) => { if (lo[k]) group[find(l.a)] = find(l.b); });
    const needs = islands.map((s, i) => s.n - sum(at[i]!, lo));
    const groups = new Set(islands.map((_, i) => find(i)));
    if (groups.size === 1 && needs.every((n) => n === 0)) return 'done';
    links.forEach((l, k) => {
      if (hi[k]! <= lo[k]!) return;
      // Would these bridges finish a group while others are still outside?
      const [g, h] = [find(l.a), find(l.b)];
      const left = islands.reduce((n, _, i) => n + (find(i) === g || find(i) === h ? needs[i]! : 0), 0);
      const outside = [...groups].some((x) => x !== g && x !== h);
      if (outside && left === 2 * (hi[k]! - lo[k]!)) { hi[k]!--; moved = true; shut = true; }
    });
    if (groups.size > 1) {
      for (const g of groups) {
        const out = links.flatMap((l, k) => (hi[k]! > 0 && (find(l.a) === g) !== (find(l.b) === g) ? [k] : []));
        if (out.length !== 1) continue;
        const f = raise(out[0]!, 1, 'This group has one way left to reach the others, so it needs a bridge here.', islands.flatMap((_, i) => (find(i) === g ? [i] : [])));
        if (f) return f;
      }
    }
    if (!moved) return null;
  }
}

function solvable(p: BridgePuzzle): boolean {
  let s = p.links.map(() => 0);
  for (;;) {
    const f = deduce(p, s);
    if (f === 'done') return true;
    if (!f) return false;
    s = s.map((v, k) => (k === f.link ? f.to : v));
  }
}

const LEVELS: Record<MindLevel, { size: number; islands: number }> = { easy: { size: 7, islands: 9 }, medium: { size: 8, islands: 14 }, hard: { size: 9, islands: 20 }, expert: { size: 11, islands: 30 } };

export function makeBridges(level: MindLevel, rng: RandomSource): BridgePuzzle {
  const { size, islands: want } = LEVELS[level];
  for (;;) {
    const land = [{ x: rng.int(0, size), y: rng.int(0, size) }];
    const water = new Set<number>();
    const key = (x: number, y: number) => y * size + x;
    const has = (x: number, y: number) => land.some((l) => l.x === x && l.y === y);
    const built: Array<{ a: number; b: number; n: number }> = [];
    for (let tries = 0; tries < 500 && land.length < want; tries++) {
      const a = rng.int(0, land.length);
      const from = land[a]!;
      const [dx, dy] = pick([[1, 0], [-1, 0], [0, 1], [0, -1]] as const, rng);
      const far = 2 + rng.int(0, Math.max(2, size - 4));
      const [x, y] = [from.x + dx * far, from.y + dy * far];
      if (x < 0 || y < 0 || x >= size || y >= size || water.has(key(x, y)) || [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => has(x + u!, y + v!))) continue;
      const between = range(far - 1).map((k) => [from.x + dx * (k + 1), from.y + dy * (k + 1)] as const);
      if (between.some(([u, v]) => has(u, v) || water.has(key(u, v)))) continue;
      between.forEach(([u, v]) => water.add(key(u, v)));
      land.push({ x, y });
      built.push({ a, b: land.length - 1, n: chance(rng, 0.42) ? 2 : 1 });
    }
    if (land.length < want) continue;
    const links = linksOf(land);
    const solution = links.map((l) => built.find((b) => (b.a === l.a && b.b === l.b) || (b.a === l.b && b.b === l.a))?.n ?? 0);
    // Rings make it less of a tree
    links.forEach((l, k) => { if (!solution[k] && !l.over.some((o) => solution[o]) && chance(rng, 0.4)) solution[k] = chance(rng, 0.35) ? 2 : 1; });
    const islands = land.map((l, i) => ({ ...l, n: links.reduce((n, m, k) => n + (m.a === i || m.b === i ? solution[k]! : 0), 0) }));
    const p = { size, islands, links, solution };
    if (solvable(p)) return p;
  }
}

export const startBridges = (p: BridgePuzzle): BridgeState => p.links.map(() => 0);
export const islandCount = (p: BridgePuzzle, s: BridgeState, i: number): number => p.links.reduce((n, l, k) => n + (l.a === i || l.b === i ? s[k]! : 0), 0);
export const bridgesDone = (p: BridgePuzzle, s: BridgeState): boolean => {
  if (!p.islands.every((i, k) => islandCount(p, s, k) === i.n) || p.links.some((l, k) => s[k] && l.over.some((o) => s[o]))) return false;
  const seen = new Set([0]);
  for (const i of seen) p.links.forEach((l, k) => { if (s[k] && l.a === i) seen.add(l.b); if (s[k] && l.b === i) seen.add(l.a); });
  return seen.size === p.islands.length;
};
/** One more bridge on a link, or none again after two. Unchanged when another bridge is in the way. */
export function buildBridge(p: BridgePuzzle, s: BridgeState, link: number): BridgeState {
  if (!s[link] && p.links[link]!.over.some((o) => s[o])) return s;
  return s.map((v, k) => (k === link ? (v + 1) % 3 : v));
}

export function hintBridges(p: BridgePuzzle, s: BridgeState): MindHint<BridgeState> | null {
  const wrong = s.findIndex((v, k) => v > p.solution[k]!);
  if (wrong >= 0) return { state: s.map((v, k) => (k === wrong ? p.solution[k]! : v)), back: true, look: [p.links[wrong]!.a, p.links[wrong]!.b], text: p.solution[wrong] ? 'One bridge is enough between these two.' : 'With a bridge here, something else can no longer work out. Take it down.' };
  const f = deduce(p, s);
  if (!f || f === 'done') return null;
  return { state: s.map((v, k) => (k === f.link ? f.to : v)), look: f.look, text: f.text };
}
