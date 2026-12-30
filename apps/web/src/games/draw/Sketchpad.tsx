import React, { useEffect, useImperativeHandle, useRef } from 'react';
import { INK_COLOURS, INK_SIZES, type InkMark, type InkOp } from '@vinodam/game-draw-guess';
import { cn } from '@vinodam/ui';

/** Every phone draws on a sheet of the same size, so a filled area ends in the same place for everybody */
const SHEET = 900;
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

/** Draws the points of a stroke from number `from` on. The curve runs through the middles, so corners come out round. */
function drawStroke(g: CanvasRenderingContext2D, m: Extract<InkMark, { k: 'p' }>, from: number): void {
  const { p } = m;
  const at = (i: number): [number, number] => [p[i * 2]! * K, p[i * 2 + 1]! * K];
  g.strokeStyle = INK_COLOURS[m.c]!;
  g.fillStyle = INK_COLOURS[m.c]!;
  g.lineWidth = INK_SIZES[m.w]! * K;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  for (let i = from; i < p.length / 2; i++) {
    const [x, y] = at(i);
    if (i === 0) { g.beginPath(); g.arc(x, y, g.lineWidth / 2, 0, Math.PI * 2); g.fill(); continue; }
    const [x1, y1] = at(i - 1);
    const mid = [(x1 + x) / 2, (y1 + y) / 2] as const;
    g.beginPath();
    if (i === 1) g.moveTo(x1, y1);
    else { const [x0, y0] = at(i - 2); g.moveTo((x0 + x1) / 2, (y0 + y1) / 2); }
    g.quadraticCurveTo(x1, y1, mid[0], mid[1]);
    g.lineTo(x, y);
    g.stroke();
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
  const ref = useRef<HTMLCanvasElement>(null);
  const ring = useRef<HTMLSpanElement>(null);
  const me = useRef({ marks: [] as InkMark[], queue: [] as InkOp[], raf: 0, out: [] as InkOp[], timer: 0 as unknown as ReturnType<typeof setTimeout> | 0, stroke: null as Extract<InkMark, { k: 'p' }> | null, box: null as DOMRect | null });
  const send = useRef(onInk);
  send.current = onInk;
  const ctx = () => ref.current!.getContext('2d', { willReadFrequently: true })!;

  const redraw = () => {
    const g = ctx();
    g.fillStyle = '#FFFFFF';
    g.fillRect(0, 0, SHEET, SHEET);
    for (const m of me.current.marks) if (m.k === 'p') drawStroke(g, m, 0); else flood(g, m);
  };
  /** Adds one piece to the sheet, drawing only what is new */
  const put = (op: InkOp) => {
    const { marks } = me.current;
    if (op.k === 'x') { me.current.marks = []; redraw(); return; }
    if (op.k === 'u') { marks.pop(); redraw(); return; }
    if (op.k === 'f') { marks.push(op); flood(ctx(), op); return; }
    const last = marks[marks.length - 1];
    if (last?.k === 'p' && last.i === op.i) {
      const from = last.p.length / 2;
      last.p.push(...op.p);
      drawStroke(ctx(), last, from);
    } else {
      const fresh = { ...op, p: [...op.p] };
      marks.push(fresh);
      drawStroke(ctx(), fresh, 0);
    }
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
    return () => { cancelAnimationFrame(m.raf); m.raf = 0; if (m.timer) clearTimeout(m.timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!pen) { me.current.stroke = null; flush(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pen === null]);

  const spot = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = me.current.box!;
    return [Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.height) * 1000)];
  };
  const down = (e: React.PointerEvent) => {
    if (!pen || e.button !== 0 || me.current.stroke) return;
    const m = me.current;
    m.box = ref.current!.getBoundingClientRect();
    ref.current!.setPointerCapture(e.pointerId);
    const [x, y] = spot(e);
    if (pen.fill) {
      const op: InkOp = { k: 'f', c: pen.colour, x: Math.max(0, Math.min(1000, x)), y: Math.max(0, Math.min(1000, y)) };
      put(op);
      queueOut(op);
      return;
    }
    const op = { k: 'p' as const, i: (Date.now() % 1e9), c: pen.colour, w: pen.size, p: [x, y] };
    put(op);
    m.stroke = m.marks[m.marks.length - 1] as Extract<InkMark, { k: 'p' }>;
    queueOut(op);
  };
  const move = (e: React.PointerEvent) => {
    const m = me.current;
    if (ring.current && pen && !pen.fill && e.pointerType === 'mouse') {
      const r = m.box ?? ref.current!.getBoundingClientRect();
      ring.current.style.transform = `translate(${e.clientX - r.left}px, ${e.clientY - r.top}px) translate(-50%, -50%)`;
      ring.current.style.opacity = '1';
    }
    if (!m.stroke) return;
    const native = e.nativeEvent as PointerEvent;
    const p: number[] = [];
    const all = m.stroke.p;
    let [lx, ly] = [all[all.length - 2]!, all[all.length - 1]!];
    for (const c of native.getCoalescedEvents?.().length ? native.getCoalescedEvents() : [native]) {
      const [x, y] = spot(c);
      // Points closer than this only add shake
      if (Math.hypot(x - lx, y - ly) < 5 || x < -200 || y < -200 || x > 1200 || y > 1200) continue;
      p.push(x, y);
      [lx, ly] = [x, y];
    }
    if (!p.length) return;
    const op: InkOp = { k: 'p', i: m.stroke.i, c: m.stroke.c, w: m.stroke.w, p };
    put(op);
    queueOut(op);
  };
  const up = () => { me.current.stroke = null; me.current.box = null; flush(); };
  return (
    <div className={cn('vt-pad', className)} data-pen={pen ? '' : undefined}>
      <canvas ref={ref} width={SHEET} height={SHEET} role="img" aria-label={label} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => { if (ring.current) ring.current.style.opacity = '0'; }} />
      {pen && !pen.fill && <span ref={ring} className="vt-pad-ring" style={{ width: `${INK_SIZES[pen.size]! / 10}%`, borderColor: pen.colour === 1 ? '#8A93A3' : INK_COLOURS[pen.colour] }} aria-hidden="true" />}
      {children}
    </div>
  );
});
Sketchpad.displayName = 'Sketchpad';
