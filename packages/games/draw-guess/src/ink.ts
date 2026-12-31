/* What a drawing is made of, small enough to send while the pen is still moving. Positions run from 0 to 1000, with one decimal. */

export const INK_COLOURS = ['#1F2430', '#FFFFFF', '#8A93A3', '#E5383B', '#FF8A1F', '#FFD21F', '#2FA84F', '#8BD450', '#1E88E5', '#66C7F4', '#7B4BD6', '#F178B6', '#8B5A2B', '#F6C9A0'] as const;
export const INK_SIZES = [7, 16, 34, 70] as const;

export type InkOp =
  /** A stroke, or more of the one with the same number */
  | { k: 'p'; i: number; c: number; w: number; p: number[] }
  /** Fills a closed area */
  | { k: 'f'; c: number; x: number; y: number }
  /** Takes the last thing back */
  | { k: 'u' }
  /** A clean sheet */
  | { k: 'x' };
export type InkMark = Extract<InkOp, { k: 'p' | 'f' }>;

/** A sheet takes this many numbers and marks. A real drawing stays far below. */
export const INK_LIMIT = { numbers: 60_000, marks: 900, perOp: 400, perSend: 12 };

const whole = (v: unknown, from: number, to: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= from && v <= to;

const place = (v: unknown): v is number => typeof v === 'number' && v >= -200 && v <= 1200;
/** Ink from the network, or null if any of it is not ink */
export function readInk(raw: unknown): InkOp[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > INK_LIMIT.perSend) return null;
  const out: InkOp[] = [];
  for (const o of raw as Array<Record<string, unknown> | null>) {
    if (!o || typeof o !== 'object') return null;
    if (o.k === 'u' || o.k === 'x') { out.push({ k: o.k }); continue; }
    if (!whole(o.c, 0, INK_COLOURS.length - 1)) return null;
    if (o.k === 'f' && whole(o.x, 0, 1000) && whole(o.y, 0, 1000)) { out.push({ k: 'f', c: o.c, x: o.x, y: o.y }); continue; }
    if (o.k !== 'p' || !whole(o.i, 0, 1e9) || !whole(o.w, 0, INK_SIZES.length - 1) || !Array.isArray(o.p)) return null;
    const p = o.p as unknown[];
    if (p.length < 2 || p.length % 2 || p.length > INK_LIMIT.perOp || !p.every(place)) return null;
    out.push({ k: 'p', i: o.i, c: o.c, w: o.w, p: (p as number[]).map((v) => Math.round(v * 10) / 10) });
  }
  return out;
}

/** The sheet after one more piece of ink. Full sheets stay as they are. */
export function addInk(marks: readonly InkMark[], op: InkOp): InkMark[] {
  if (op.k === 'x') return [];
  if (op.k === 'u') return marks.slice(0, -1);
  const last = marks[marks.length - 1];
  const used = marks.reduce((n, m) => n + (m.k === 'p' ? m.p.length : 3), 0);
  if (used >= INK_LIMIT.numbers) return [...marks];
  if (op.k === 'p' && last?.k === 'p' && last.i === op.i) return [...marks.slice(0, -1), { ...last, p: [...last.p, ...op.p] }];
  return marks.length >= INK_LIMIT.marks ? [...marks] : [...marks, op];
}
