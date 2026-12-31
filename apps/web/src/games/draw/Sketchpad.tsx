import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { INK_COLOURS, INK_SIZES, type InkMark, type InkOp } from '@vinodam/game-draw-guess';
import { cn } from '@vinodam/ui';

/** Every phone draws on a sheet of the same size, so a filled area ends in the same place for everybody */
const SHEET = 1200;
const K = SHEET / 1000;
/** How often a moving pen sends what it has drawn */
const SEND_MS = 50;

export interface PenTool { colour: number; size: number; fill: boolean }
export interface SketchpadHandle {
  /** Puts up a whole sheet at once */
  reset: (marks: readonly InkMark[]) => void;
  /** Draws ink that came from somewhere else, stroke by stroke */
  add: (ops: readonly InkOp[]) => void;
  /** The pen's own undo and clean sheet */
  undo: () => void;
  clear: () => void;
}

const hex = (c: number) => { const v = parseInt(INK_COLOURS[c]!.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255] as const; };

type Stroke = Extract<InkMark, { k: 'p' }>;

/** Every point moves a little towards its neighbours, which takes the last wobble out of a curve. Corners meant as corners stay. */
function even(p: readonly number[], from: number): number[] {
  const n = p.length / 2 - from;
  let out = p.slice(from * 2);
  if (n < 4) return out;
  const corner = Array.from({ length: n }, (_, i) => {
    const [a, b] = [Math.max(0, i - 2), Math.min(n - 1, i + 2)];
    if (a === i || b === i) return true;
    const [ax, ay] = [out[i * 2]! - out[a * 2]!, out[i * 2 + 1]! - out[a * 2 + 1]!];
    const [bx, by] = [out[b * 2]! - out[i * 2]!, out[b * 2 + 1]! - out[i * 2 + 1]!];
    // Turning by more than about 80 degrees within a few points
    return ax * bx + ay * by < 0.16 * Math.hypot(ax, ay) * Math.hypot(bx, by);
  });
  for (let pass = 0; pass < 3; pass++) {
    const was = out;
    out = was.map((v, k) => {
      const i = k >> 1;
      return i === 0 || i === n - 1 || corner[i] ? v : v * 0.5 + (was[k - 2]! + was[k + 2]!) * 0.25;
    });
  }
  return out;
}

/**
 * Draws a stroke, or the part from point `from` on, as one single line. The curve runs through the middles between
 * the points, so it has no corners, and drawing it in one go keeps its edge clean.
 */
function drawStroke(g: CanvasRenderingContext2D, m: Pick<Stroke, 'c' | 'w' | 'p'>, from = 0): void {
  const p = even(m.p, from);
  const n = p.length / 2;
  const x = (i: number) => p[i * 2]! * K;
  const y = (i: number) => p[i * 2 + 1]! * K;
  g.strokeStyle = INK_COLOURS[m.c]!;
  g.fillStyle = INK_COLOURS[m.c]!;
  g.lineWidth = INK_SIZES[m.w]! * K;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  if (n < 2) {
    g.arc(x(n - 1), y(n - 1), g.lineWidth / 2, 0, Math.PI * 2);
    g.fill();
    return;
  }
  g.moveTo(x(0), y(0));
  for (let i = 1; i < n - 1; i++) g.quadraticCurveTo(x(i), y(i), (x(i) + x(i + 1)) / 2, (y(i) + y(i + 1)) / 2);
  g.lineTo(x(n - 1), y(n - 1));
  g.stroke();
}

/**
 * Takes the shake out of a hand. A slow pen is steadied a lot, a quick one hardly at all, so the line stays
 * under the finger. (The idea is known as the one euro filter.)
 */
class Steady {
  private v = [0, 0];
  constructor(private at: [number, number], private t: number) {}
  next(x: number, y: number, t: number): [number, number] {
    const dt = Math.max(0.001, Math.min(0.1, (t - this.t) / 1000));
    this.t = t;
    const follow = (hz: number) => 1 - Math.exp(-2 * Math.PI * hz * dt);
    const a = follow(6);
    this.v = [this.v[0]! + ((x - this.at[0]) / dt - this.v[0]!) * a, this.v[1]! + ((y - this.at[1]) / dt - this.v[1]!) * a];
    const k = follow(3.2 + 0.022 * Math.hypot(this.v[0]!, this.v[1]!));
    this.at = [this.at[0] + (x - this.at[0]) * k, this.at[1] + (y - this.at[1]) * k];
    return this.at;
  }
}

function flood(g: CanvasRenderingContext2D, m: Extract<InkMark, { k: 'f' }>): void {
  const img = g.getImageData(0, 0, SHEET, SHEET);
  const d = img.data;
  const [x0, y0] = [Math.min(SHEET - 1, Math.round(m.x * K)), Math.min(SHEET - 1, Math.round(m.y * K))];
  const s = (y0 * SHEET + x0) * 4;
  const [r, b, l] = [d[s]!, d[s + 1]!, d[s + 2]!];
  const [nr, nb, nl] = hex(m.c);
  const like = (i: number) => Math.abs(d[i * 4]! - r) + Math.abs(d[i * 4 + 1]! - b) + Math.abs(d[i * 4 + 2]! - l) < 96;
  if (Math.abs(nr - r) + Math.abs(nb - b) + Math.abs(nl - l) < 6) return;
  const hit = new Uint8Array(SHEET * SHEET);
  const todo = [y0 * SHEET + x0];
  while (todo.length) {
    const i = todo.pop()!;
    if (hit[i]) continue;
    const row = Math.floor(i / SHEET) * SHEET;
    let a = i;
    let z = i;
    while (a > row && !hit[a - 1] && like(a - 1)) a--;
    while (z < row + SHEET - 1 && !hit[z + 1] && like(z + 1)) z++;
    for (const next of [-SHEET, SHEET]) {
      let open = false;
      for (let j = a; j <= z; j++) {
        hit[j] = 1;
        const k = j + next;
        const free = k >= 0 && k < SHEET * SHEET && !hit[k] && like(k);
        if (free && !open) todo.push(k);
        open = free;
      }
    }
  }
  // Two dots further, under the soft edge of the lines around it
  for (let i = 0; i < hit.length; i++) {
    const x = i % SHEET;
    if (hit[i] || (x > 1 && (hit[i - 1] || hit[i - 2])) || (x < SHEET - 2 && (hit[i + 1] || hit[i + 2])) || hit[i - SHEET] || hit[i + SHEET] || hit[i - 2 * SHEET] || hit[i + 2 * SHEET]) {
      d[i * 4] = nr; d[i * 4 + 1] = nb; d[i * 4 + 2] = nl;
    }
  }
  g.putImageData(img, 0, 0);
}

export const Sketchpad = React.forwardRef<SketchpadHandle, {
  /** The pen in hand, or null for a sheet that is only looked at */
  pen: PenTool | null;
  onInk?: (ops: InkOp[]) => void;
  label: string;
  className?: string;
  children?: React.ReactNode;
}>(({ pen, onInk, label, className, children }, handle) => {
  /** What is finished, and above it the stroke that is still being drawn */
  const ref = useRef<HTMLCanvasElement>(null);
  const top = useRef<HTMLCanvasElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  const me = useRef({
    marks: [] as InkMark[], queue: [] as InkOp[], raf: 0, out: [] as InkOp[], timer: 0 as unknown as ReturnType<typeof setTimeout> | 0,
    /** The last stroke while it can still grow, and how many of its points are already on the sheet below */
    open: null as Stroke | null, laid: 0, paint: 0,
    /** My own pen while it is down: where it really is, and where it is about to be */
    stroke: null as Stroke | null, steady: null as Steady | null, tip: [] as number[],
  });
  const send = useRef(onInk);
  send.current = onInk;
  const ctx = () => ref.current!.getContext('2d')!;

  const wipeTop = () => {
    const g = top.current?.getContext('2d');
    g?.clearRect(0, 0, SHEET, SHEET);
  };
  const paintTop = () => {
    const m = me.current;
    m.paint = 0;
    const g = top.current?.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, SHEET, SHEET);
    if (!m.open) return;
    // A very long stroke moves down piece by piece, so there is never much to draw again
    if (m.open.p.length / 2 - m.laid > 320) {
      const till = m.open.p.length / 2 - 40;
      drawStroke(ctx(), { ...m.open, p: m.open.p.slice(0, till * 2) }, m.laid);
      m.laid = Math.max(0, till - 2);
    }
    drawStroke(g, m.stroke === m.open && m.tip.length ? { ...m.open, p: [...m.open.p, ...m.tip] } : m.open, m.laid);
  };
  const repaint = () => { if (!me.current.paint) me.current.paint = requestAnimationFrame(paintTop); };
  /** The open stroke is finished and goes onto the sheet */
  const settle = () => {
    const m = me.current;
    if (!m.open) return;
    drawStroke(ctx(), m.open, m.laid);
    m.open = null;
    m.laid = 0;
    wipeTop();
  };
  const redraw = () => {
    const g = ctx();
    me.current.open = null;
    me.current.laid = 0;
    wipeTop();
    g.fillStyle = '#FFFFFF';
    g.fillRect(0, 0, SHEET, SHEET);
    for (const m of me.current.marks) if (m.k === 'p') drawStroke(g, m); else flood(g, m);
  };
  /** Adds one piece to the sheet, drawing only what is new */
  const put = (op: InkOp) => {
    const m = me.current;
    const { marks } = m;
    if (op.k === 'x') { m.marks = []; redraw(); return; }
    if (op.k === 'u') { marks.pop(); redraw(); return; }
    if (op.k === 'f') { settle(); marks.push(op); flood(ctx(), op); return; }
    const last = marks[marks.length - 1];
    if (last?.k === 'p' && last.i === op.i) {
      if (!m.open) { m.open = last; m.laid = Math.max(0, last.p.length / 2 - 2); }
      last.p.push(...op.p);
    } else {
      settle();
      const fresh = { ...op, p: [...op.p] };
      marks.push(fresh);
      m.open = fresh;
      m.laid = 0;
    }
    repaint();
  };
  /** Ink from afar comes in lumps. Spread over the next few frames it looks like a moving pen. */
  const play = () => {
    const m = me.current;
    m.raf = 0;
    const waiting = m.queue.reduce((n, o) => n + (o.k === 'p' ? o.p.length / 2 : 1), 0);
    let budget = Math.max(1, Math.ceil(waiting / 5));
    while (budget > 0 && m.queue.length) {
      const op = m.queue[0]!;
      if (op.k !== 'p') { put(op); m.queue.shift(); budget--; continue; }
      const take = Math.min(budget, op.p.length / 2);
      put({ ...op, p: op.p.slice(0, take * 2) });
      budget -= take;
      if (take * 2 >= op.p.length) m.queue.shift();
      else m.queue[0] = { ...op, p: op.p.slice(take * 2) };
    }
    if (m.queue.length) m.raf = requestAnimationFrame(play);
  };

  const flush = () => {
    const m = me.current;
    if (m.timer) clearTimeout(m.timer);
    m.timer = 0;
    while (m.out.length) { const lot = m.out.splice(0, 12); send.current?.(lot); }
  };
  const queueOut = (op: InkOp) => {
    const m = me.current;
    const last = m.out[m.out.length - 1];
    if (op.k === 'p' && last?.k === 'p' && last.i === op.i && last.p.length + op.p.length <= 400) last.p.push(...op.p);
    else m.out.push(op.k === 'p' ? { ...op, p: [...op.p] } : op);
    if (op.k !== 'p') flush();
    else if (!m.timer) m.timer = setTimeout(flush, SEND_MS);
  };

  useImperativeHandle(handle, () => ({
    reset: (marks) => {
      const m = me.current;
      cancelAnimationFrame(m.raf);
      m.raf = 0;
      m.queue = [];
      m.out = [];
      m.stroke = null;
      m.tip = [];
      m.marks = marks.map((k) => (k.k === 'p' ? { ...k, p: [...k.p] } : k));
      redraw();
    },
    add: (ops) => {
      me.current.queue.push(...ops);
      if (!me.current.raf) me.current.raf = requestAnimationFrame(play);
    },
    undo: () => { if (me.current.marks.length) { put({ k: 'u' }); queueOut({ k: 'u' }); } },
    clear: () => { if (me.current.marks.length) { put({ k: 'x' }); queueOut({ k: 'x' }); } },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  useEffect(() => {
    redraw();
    const m = me.current;
    return () => { cancelAnimationFrame(m.raf); cancelAnimationFrame(m.paint); m.raf = 0; m.paint = 0; if (m.timer) clearTimeout(m.timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!pen) { me.current.stroke = null; me.current.tip = []; if (me.current.open) settle(); flush(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pen === null]);

  const place = (e: { clientX: number; clientY: number }, r: DOMRect): [number, number] => [((e.clientX - r.left) / r.width) * 1000, ((e.clientY - r.top) / r.height) * 1000];
  const fine = (v: number) => Math.round(Math.max(-200, Math.min(1200, v)) * 10) / 10;
  const down = (e: React.PointerEvent) => {
    if (!pen || e.button !== 0 || me.current.stroke) return;
    const m = me.current;
    ref.current!.setPointerCapture(e.pointerId);
    const [x, y] = place(e, ref.current!.getBoundingClientRect());
    if (pen.fill) {
      const op: InkOp = { k: 'f', c: pen.colour, x: Math.round(Math.max(0, Math.min(1000, x))), y: Math.round(Math.max(0, Math.min(1000, y))) };
      put(op);
      queueOut(op);
      return;
    }
    const op = { k: 'p' as const, i: Date.now() % 1e9, c: pen.colour, w: pen.size, p: [fine(x), fine(y)] };
    put(op);
    m.stroke = m.marks[m.marks.length - 1] as Stroke;
    m.steady = new Steady([x, y], e.timeStamp);
    m.tip = [];
    queueOut(op);
  };
  const move = (e: React.PointerEvent) => {
    const m = me.current;
    const r = ref.current!.getBoundingClientRect();
    if (ring.current && pen && !pen.fill && e.pointerType === 'mouse') {
      ring.current.style.transform = `translate(${e.clientX - r.left}px, ${e.clientY - r.top}px) translate(-50%, -50%)`;
      ring.current.style.opacity = '1';
    }
    if (!m.stroke || !m.steady) return;
    const native = e.nativeEvent as PointerEvent;
    const p: number[] = [];
    const all = m.stroke.p;
    let [lx, ly] = [all[all.length - 2]!, all[all.length - 1]!];
    // A quick hand moves several times between two pictures, and every one of those places counts
    const seen = native.getCoalescedEvents?.() ?? [];
    for (const c of seen.length ? seen : [native]) {
      const [x, y] = m.steady.next(...place(c, r), c.timeStamp || native.timeStamp);
      if (Math.hypot(x - lx, y - ly) < 2.2) continue;
      [lx, ly] = [fine(x), fine(y)];
      p.push(lx, ly);
    }
    // The line always reaches the finger, and leans a little ahead where the browser can tell where it is going
    const ahead = native.getPredictedEvents?.() ?? [];
    m.tip = [native, ...ahead.slice(0, 1)].flatMap((c) => place(c, r));
    repaint();
    if (!p.length) return;
    const op: InkOp = { k: 'p', i: m.stroke.i, c: m.stroke.c, w: m.stroke.w, p };
    put(op);
    queueOut(op);
  };
  const up = (e: React.PointerEvent) => {
    const m = me.current;
    if (m.stroke) {
      // It ends where the pen was lifted
      const all = m.stroke.p;
      const [x, y] = place(e, ref.current!.getBoundingClientRect()).map(fine) as [number, number];
      if (e.type === 'pointerup' && Math.hypot(x - all[all.length - 2]!, y - all[all.length - 1]!) > 1) {
        const op: InkOp = { k: 'p', i: m.stroke.i, c: m.stroke.c, w: m.stroke.w, p: [x, y] };
        put(op);
        queueOut(op);
      }
    }
    m.stroke = null;
    m.steady = null;
    m.tip = [];
    settle();
    flush();
  };
  return (
    <div className={cn('vt-pad', className)} data-pen={pen ? '' : undefined}>
      <canvas ref={ref} width={SHEET} height={SHEET} role="img" aria-label={label} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => { if (ring.current) ring.current.style.opacity = '0'; }} />
      <canvas ref={top} width={SHEET} height={SHEET} className="vt-pad-top" aria-hidden="true" />
      {pen && !pen.fill && <span ref={ring} className="vt-pad-ring" style={{ width: `${INK_SIZES[pen.size]! / 10}%`, borderColor: pen.colour === 1 ? '#8A93A3' : INK_COLOURS[pen.colour] }} aria-hidden="true" />}
      {children}
    </div>
  );
});
Sketchpad.displayName = 'Sketchpad';
