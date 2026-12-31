/*
 * Glass tubes with coloured water, seen from a little above. Water finds its own level: however a tube leans,
 * every layer in it stays flat, and it runs out exactly when it reaches the lip.
 *
 * Inside a tube, x runs from -w/2 to w/2 and y from 0 at the bottom up to h.
 */
export interface Layer { c: number; v: number }
export interface TubeShape { w: number; h: number; floor: ReadonlyArray<readonly [number, number]>; /** The room four measures take up */ full: number }

/** How round things look from above: the height of an opening against its width */
export const ROUND = 0.2;
/** Water in a filled tube comes up to here */
const FILL = 0.84;
export const MEASURES = 4;

export function tubeShape(w: number, h: number): TubeShape {
  const r = w / 2;
  const curve = Array.from({ length: 15 }, (_, i): [number, number] => {
    const a = Math.PI + (Math.PI * i) / 14;
    return [Math.cos(a) * r, r + Math.sin(a) * r];
  });
  const floor: Array<[number, number]> = [[-r, h], ...curve, [r, h]];
  const shape = { w, h, floor, full: 1 };
  shape.full = areaBelow(shape, 0, h * FILL);
  return shape;
}

type Pt = [number, number];
/** The part of the tube's inside that lies lower than `level` when it leans by `lean` */
function below(t: TubeShape, lean: number, level: number): Pt[] {
  const [s, c] = [Math.sin(lean), Math.cos(lean)];
  const up = ([x, y]: readonly [number, number]) => y * c - x * s - level;
  const out: Pt[] = [];
  const n = t.floor.length;
  for (let i = 0; i < n; i++) {
    const a = t.floor[i]!;
    const b = t.floor[(i + 1) % n]!;
    const [fa, fb] = [up(a), up(b)];
    if (fa <= 0) out.push([a[0], a[1]]);
    if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) {
      const k = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    }
  }
  return out;
}
const area = (p: Pt[]): number => Math.abs(p.reduce((n, [x, y], i) => { const [a, b] = p[(i + 1) % p.length]!; return n + x * b - a * y; }, 0)) / 2;
const areaBelow = (t: TubeShape, lean: number, level: number): number => area(below(t, lean, level));

/** How high (in the leaning view) this much water stands */
function levelOf(t: TubeShape, lean: number, measures: number): number {
  const want = (measures / MEASURES) * t.full;
  let [lo, hi] = [-t.w, t.h + t.w];
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (areaBelow(t, lean, mid) < want) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
/** How far a tube has to lean for this much water to reach the lip on its right */
export function pourLean(t: TubeShape, measures: number): number {
  const want = (measures / MEASURES) * t.full;
  let [lo, hi] = [0, Math.PI * 0.56];
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    // Leaning right lowers the lip on the right
    if (areaBelow(t, mid, t.h * Math.cos(mid) - (t.w / 2) * Math.sin(mid)) > want) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export interface Pose {
  /** The middle of the bottom on the page */
  x: number;
  y: number;
  /** Clockwise, in radians */
  lean: number;
  /** The water's own tilt while it sloshes */
  slosh: number;
}
/** A point inside a tube, on the page */
export const onPage = (p: Pose, x: number, y: number): Pt => {
  const [s, c] = [Math.sin(p.lean), Math.cos(p.lean)];
  return [p.x + x * c + y * s, p.y + x * s - y * c];
};

const tint = (hex: string, by: number): string => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(by > 0 ? v + (255 - v) * by : v * (1 + by));
  return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
};

type Ctx = CanvasRenderingContext2D;
const trace = (g: Ctx, pts: ReadonlyArray<Pt>) => {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
};
const inside = (t: TubeShape, p: Pose): Pt[] => t.floor.map(([x, y]) => onPage(p, x, y));
/** The opening, or a flat of water across the tube at height `y` */
const oval = (g: Ctx, t: TubeShape, p: Pose, y: number, grow = 1) => {
  const [x0, y0] = onPage(p, 0, y);
  g.beginPath();
  g.ellipse(x0, y0, (t.w / 2) * grow, (t.w / 2) * ROUND * grow * Math.max(0.35, Math.abs(Math.cos(p.lean))), p.lean, 0, Math.PI * 2);
};

/** What is behind the water: the far side of the glass */
export function drawBack(g: Ctx, t: TubeShape, p: Pose): void {
  trace(g, inside(t, p));
  g.fillStyle = 'rgba(210, 235, 255, 0.1)';
  g.fill();
  oval(g, t, p, t.h, 1.1);
  g.fillStyle = 'rgba(200, 228, 250, 0.16)';
  g.fill();
  g.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  g.lineWidth = t.w * 0.045;
  g.stroke();
}

/** The water. Returns the height on the page of its surface, or null for an empty tube. */
export function drawWater(g: Ctx, t: TubeShape, p: Pose, layers: ReadonlyArray<Layer>, colours: ReadonlyArray<string>, marks?: ReadonlyArray<string>): number | null {
  const wet = layers.filter((l) => l.v > 0.004);
  if (wet.length === 0) return null;
  const rel = p.lean + p.slosh;
  g.save();
  trace(g, inside(t, p));
  g.clip();
  let sum = wet.reduce((n, l) => n + l.v, 0);
  let top: number | null = null;
  // From the top layer down, each one covers the lower part of the one before
  for (let k = wet.length - 1; k >= 0; k--) {
    const { c, v } = wet[k]!;
    const level = levelOf(t, rel, sum);
    const part = below(t, rel, level);
    const pts = part.map(([x, y]) => onPage(p, x, y));
    const colour = colours[c]!;
    trace(g, pts);
    g.fillStyle = colour;
    g.fill();
    // Where the surface meets the two walls
    const [s, co] = [Math.sin(rel), Math.cos(rel)];
    const edge = part.filter(([x, y]) => Math.abs(y * co - x * s - level) < 0.01).map(([x, y]) => onPage(p, x, y)).sort((a, b) => a[0] - b[0]);
    if (edge.length >= 2) {
      const [a, b] = [edge[0]!, edge[edge.length - 1]!];
      const half = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2;
      const tilt = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const flat = Math.min(half * ROUND * 1.15, t.w * 0.16);
      if (k === wet.length - 1) {
        top = my;
        g.beginPath();
        g.ellipse(mx, my, half, flat, tilt, 0, Math.PI * 2);
        const shine = g.createLinearGradient(mx - half, my, mx + half, my);
        shine.addColorStop(0, tint(colour, 0.28));
        shine.addColorStop(0.4, tint(colour, 0.6));
        shine.addColorStop(1, tint(colour, 0.2));
        g.fillStyle = shine;
        g.fill();
        g.strokeStyle = tint(colour, 0.68);
        g.lineWidth = Math.max(1, t.w * 0.02);
        g.stroke();
      } else {
        // The round front of the layer above hangs a little over this one
        g.beginPath();
        g.ellipse(mx, my, half, flat, tilt, 0, Math.PI);
        g.fillStyle = colours[wet[k + 1]!.c]!;
        g.fill();
        g.beginPath();
        g.ellipse(mx, my, half, flat, tilt, 0, Math.PI);
        g.strokeStyle = 'rgba(0, 0, 0, 0.13)';
        g.lineWidth = Math.max(1, t.w * 0.022);
        g.stroke();
      }
    }
    sum -= v;
  }
  if (marks && Math.abs(rel) < 0.02) {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 ${t.w * 0.27}px system-ui, sans-serif`;
    let at = 0;
    for (const { c, v } of wet) {
      for (let i = 0; i < Math.round(v); i++) {
        const y = (levelOf(t, 0, at + i) + levelOf(t, 0, at + i + 1)) / 2;
        const [x0, y0] = onPage(p, 0, y);
        const dark = c === 8 || c > 9;
        g.fillStyle = dark ? 'rgba(255, 255, 255, 0.55)' : 'rgba(0, 0, 0, 0.3)';
        g.fillText(marks[c]!, x0, y0 + t.w * 0.05);
      }
      at += v;
    }
  }
  g.restore();
  return top;
}

/** The near side of the glass, with the light on it */
export function drawFront(g: Ctx, t: TubeShape, p: Pose, glow: string | null): void {
  const { w, h } = t;
  g.save();
  g.translate(p.x, p.y);
  g.rotate(p.lean);
  const wall = new Path2D();
  wall.moveTo(-w / 2, -h);
  wall.lineTo(-w / 2, -w / 2);
  wall.arc(0, -w / 2, w / 2, Math.PI, 0, true);
  wall.lineTo(w / 2, -h);
  // Round glass is darkest where it turns away
  const shade = g.createLinearGradient(-w / 2, 0, w / 2, 0);
  shade.addColorStop(0, 'rgba(0, 0, 0, 0.34)');
  shade.addColorStop(0.16, 'rgba(0, 0, 0, 0.06)');
  shade.addColorStop(0.36, 'rgba(255, 255, 255, 0.13)');
  shade.addColorStop(0.62, 'rgba(0, 0, 0, 0)');
  shade.addColorStop(0.88, 'rgba(0, 0, 0, 0.16)');
  shade.addColorStop(1, 'rgba(0, 0, 0, 0.38)');
  g.fillStyle = shade;
  g.fill(wall);
  const foot = g.createRadialGradient(-w * 0.1, -w * 0.52, w * 0.1, 0, -w * 0.5, w * 0.62);
  foot.addColorStop(0, 'rgba(255, 255, 255, 0.1)');
  foot.addColorStop(0.6, 'rgba(0, 0, 0, 0)');
  foot.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
  g.fillStyle = foot;
  g.beginPath();
  g.arc(0, -w / 2, w / 2, 0, Math.PI);
  g.fill();
  // A window on the left, its echo on the right
  g.lineCap = 'round';
  const streak = g.createLinearGradient(0, -h, 0, 0);
  streak.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
  streak.addColorStop(0.55, 'rgba(255, 255, 255, 0.5)');
  streak.addColorStop(1, 'rgba(255, 255, 255, 0.12)');
  g.strokeStyle = streak;
  g.lineWidth = w * 0.1;
  g.beginPath();
  g.moveTo(-w * 0.3, -h * 0.9);
  g.lineTo(-w * 0.3, -h * 0.24);
  g.stroke();
  g.strokeStyle = 'rgba(255, 255, 255, 0.26)';
  g.lineWidth = w * 0.045;
  g.beginPath();
  g.moveTo(w * 0.37, -h * 0.86);
  g.lineTo(w * 0.37, -w * 0.55);
  g.arc(0, -w / 2, w * 0.37, 0, Math.PI * 0.42);
  g.stroke();
  g.strokeStyle = glow ?? 'rgba(255, 255, 255, 0.66)';
  g.lineWidth = w * (glow ? 0.075 : 0.055);
  g.stroke(wall);
  g.restore();
  // The lip
  const [cx, cy] = onPage(p, 0, h);
  const ry = (w / 2) * ROUND * 1.1 * Math.max(0.35, Math.abs(Math.cos(p.lean)));
  g.lineCap = 'butt';
  g.beginPath();
  g.ellipse(cx, cy, (w / 2) * 1.1, ry, p.lean, 0, Math.PI);
  g.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  g.lineWidth = w * 0.075;
  g.stroke();
  g.beginPath();
  g.ellipse(cx, cy, (w / 2) * 1.1, ry, p.lean, Math.PI, Math.PI * 2);
  g.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  g.lineWidth = w * 0.05;
  g.stroke();
}

/** A cork for a tube that is sorted. `t` runs from 0 to 1 as it drops in. */
export function drawCork(g: Ctx, tube: TubeShape, p: Pose, t: number): void {
  const { w, h } = tube;
  const drop = (1 - t) ** 2 * w * 1.3;
  const [x, y] = [p.x, p.y - h - drop];
  const rx = w * 0.43;
  const ry = rx * ROUND * 1.2;
  g.globalAlpha = Math.min(1, t * 3);
  const side = g.createLinearGradient(x - rx, 0, x + rx, 0);
  side.addColorStop(0, '#9C6B38');
  side.addColorStop(0.35, '#E2B67A');
  side.addColorStop(1, '#8A5A2B');
  g.fillStyle = side;
  g.beginPath();
  g.ellipse(x, y + w * 0.2, rx * 0.9, ry * 0.9, 0, 0, Math.PI);
  g.lineTo(x - rx, y - w * 0.2);
  g.lineTo(x + rx, y - w * 0.2);
  g.closePath();
  g.fill();
  g.beginPath();
  g.ellipse(x, y - w * 0.2, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = '#F0CE9A';
  g.fill();
  g.strokeStyle = 'rgba(110, 66, 24, 0.6)';
  g.lineWidth = w * 0.025;
  g.stroke();
  g.globalAlpha = 1;
}

/** Water falling from a lip to the surface below it */
export function drawStream(g: Ctx, from: readonly [number, number], to: readonly [number, number], width: number, colour: string, head: number, tail: number): void {
  const at = (t: number): Pt => [from[0] + (to[0] - from[0]) * Math.sqrt(t), from[1] + (to[1] - from[1]) * t];
  if (head <= tail) return;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const line = (w: number, dx: number, style: string) => {
    g.beginPath();
    for (let i = 0; i <= 10; i++) { const [x, y] = at(tail + ((head - tail) * i) / 10); if (i) g.lineTo(x + dx, y); else g.moveTo(x + dx, y); }
    g.strokeStyle = style;
    g.lineWidth = w;
    g.stroke();
  };
  line(width, 0, colour);
  line(width * 0.34, width * 0.26, tint(colour, -0.24));
  line(width * 0.22, -width * 0.2, tint(colour, 0.6));
}
