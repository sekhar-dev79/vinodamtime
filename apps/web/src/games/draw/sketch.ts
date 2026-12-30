import type { InkOp, SketchStroke } from '@vinodam/game-draw-guess';

/** Turns the computer's drawing into ink, a point for every small step of the pen */
export function inkOf(strokes: readonly SketchStroke[]): InkOp[] {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  return strokes.flatMap(([c, w, d], i) =>
    // Where the pen is lifted, a new stroke begins
    d.split(/(?=M)/).filter(Boolean).map((part, k): InkOp => {
      path.setAttribute('d', part);
      const long = path.getTotalLength();
      const n = Math.max(1, Math.round(long / 1.3));
      // A hand never draws quite straight
      const p = Array.from({ length: n + 1 }, (_, j) => { const q = path.getPointAtLength((long * j) / n); return [Math.round(q.x * 10 + Math.sin(j * 0.7 + i) * 1.6), Math.round(q.y * 10 + Math.cos(j * 0.5 + i) * 1.6)]; }).flat();
      return { k: 'p', i: i * 100 + k, c, w, p };
    }),
  );
}
/** The first part of a drawing, counted in points */
export function upTo(ops: readonly InkOp[], from: number, to: number): InkOp[] {
  const out: InkOp[] = [];
  let at = 0;
  for (const o of ops) {
    if (o.k !== 'p') continue;
    const n = o.p.length / 2;
    const [a, b] = [Math.max(0, from - at), Math.min(n, to - at)];
    if (b > a) out.push({ ...o, p: o.p.slice(a * 2, b * 2) });
    at += n;
  }
  return out;
}
export const pointsIn = (ops: readonly InkOp[]): number => ops.reduce((n, o) => n + (o.k === 'p' ? o.p.length / 2 : 0), 0);
