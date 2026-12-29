import { squareToGridCoord } from '@vinodam/game-snake-and-ladder';

export interface Point {
  x: number;
  y: number;
}

/** Centre of a square on a board that is 100 units wide */
export const squareCentre = (sq: number): Point => {
  const [r, c] = squareToGridCoord(sq);
  return { x: c * 10 + 5, y: r * 10 + 5 };
};

const clamp = (n: number) => Math.min(97, Math.max(3, n));

/** Points down a snake's back, head first. The same curve is drawn and slid along. */
export function snakeSpine(head: number, tail: number, points = 48): Point[] {
  const a = squareCentre(head);
  const b = squareCentre(tail);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  const waves = Math.max(1, Math.round(len / 26));
  const side = head % 2 ? 1 : -1;
  const sway = Math.min(5, 1.8 + len * 0.055);
  return Array.from({ length: points + 1 }, (_, i) => {
    const t = i / points;
    // Straight at the head and tail, so both ends sit in the middle of their squares
    const bend = Math.sin(t * Math.PI * 2 * waves) * sway * Math.min(1, t * 5, (1 - t) * 5) * side;
    return { x: clamp(a.x + dx * t - (dy / len) * bend), y: clamp(a.y + dy * t + (dx / len) * bend) };
  });
}

/** The snake's outline: a neck, a full body, and a tail that runs to a point */
export function snakeBody(spine: ReadonlyArray<Point>, width: number): string {
  const left: string[] = [];
  const right: string[] = [];
  spine.forEach((p, i) => {
    const t = i / (spine.length - 1);
    const prev = spine[Math.max(0, i - 1)]!;
    const next = spine[Math.min(spine.length - 1, i + 1)]!;
    const len = Math.hypot(next.x - prev.x, next.y - prev.y) || 1;
    const half = (width / 2) * (t < 0.12 ? 0.72 + t * 2.3 : t > 0.55 ? Math.max(0.1, 1 - (t - 0.55) * 2) : 1);
    const nx = (-(next.y - prev.y) / len) * half;
    const ny = ((next.x - prev.x) / len) * half;
    left.push(`${(p.x + nx).toFixed(2)} ${(p.y + ny).toFixed(2)}`);
    right.unshift(`${(p.x - nx).toFixed(2)} ${(p.y - ny).toFixed(2)}`);
  });
  return `M${left.join('L')}L${right.join('L')}Z`;
}

/** Where a pawn stands on each rung as it climbs */
export function ladderSteps(from: number, to: number): Point[] {
  const a = squareCentre(from);
  const b = squareCentre(to);
  const n = Math.max(3, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 6));
  return Array.from({ length: n }, (_, i) => ({ x: a.x + ((b.x - a.x) * (i + 1)) / n, y: a.y + ((b.y - a.y) * (i + 1)) / n }));
}
