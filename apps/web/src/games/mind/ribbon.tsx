import React, { useEffect, useRef } from 'react';
import { useAppStore } from '../../state/useAppStore';

type Rgb = readonly [number, number, number];
export interface RibbonLook {
  /** Colours along the line, from its start to its end */
  tones: readonly Rgb[];
  /** Thickness, as a part of one square */
  wide: number;
  /** Colours the squares under the line as well */
  tint: number;
  /** A ring round the end that moves */
  head: boolean;
}

/** How long the end takes to catch up with the finger, in milliseconds. Longer looks lazy, shorter shows every tremble. */
const CATCH_UP = 24;

/**
 * A line through the middle of squares that glides after a finger.
 * It has a canvas of its own, so following a finger repaints nothing else, and it rests completely when nothing moves.
 */
export const Ribbon: React.FC<{
  size: number;
  line: readonly number[];
  look: RibbonLook;
  /** How long the whole line will be, so the colours do not shift while it grows */
  whole: number;
  /** Filled with a way to pull the end: towards a square, and how far, from 0 to 1 */
  pull?: React.MutableRefObject<(to: number | null, far: number) => void>;
}> = ({ size, line, look, whole, pull }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const calm = useAppStore((s) => s.preferences.reducedMotion);
  const me = useRef({ line: line as readonly number[], trail: [...line], t: line.length - 1, to: null as number | null, far: 0, raf: 0, last: 0, look, whole, size, calm });
  Object.assign(me.current, { look, whole, size, calm });

  const draw = () => {
    const c = ref.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const { trail, t, look: k, size: n, whole: all } = me.current;
    const u = c.width / n;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    if (trail.length === 0 || t < 0) return;
    g.setTransform(u, 0, 0, u, 0, 0);
    const xy = (i: number): [number, number] => { const v = trail[i]!; return [(v % n) + 0.5, Math.floor(v / n) + 0.5]; };
    const tone = (i: number, a = 1) => {
      const f = Math.min(1, Math.max(0, i / Math.max(1, all - 1))) * (k.tones.length - 1);
      const [p, q] = [k.tones[Math.floor(f)]!, k.tones[Math.min(k.tones.length - 1, Math.floor(f) + 1)]!];
      const m = f - Math.floor(f);
      return `rgba(${[0, 1, 2].map((j) => Math.round(p[j]! + (q[j]! - p[j]!) * m)).join(',')},${a})`;
    };
    const full = Math.floor(t);
    const [ax, ay] = xy(full);
    const [bx, by] = full + 1 < trail.length ? xy(full + 1) : [ax, ay];
    const end: [number, number] = [ax + (bx - ax) * (t - full), ay + (by - ay) * (t - full)];
    if (k.tint) {
      for (let i = 0; i <= Math.min(trail.length - 1, full + 1); i++) {
        const [x, y] = xy(i);
        g.fillStyle = tone(i, k.tint * (i <= full ? 1 : t - full));
        g.beginPath();
        g.roundRect(x - 0.465, y - 0.465, 0.93, 0.93, 0.15);
        g.fill();
      }
    }
    const trace = () => { g.beginPath(); g.moveTo(...xy(0)); for (let i = 1; i <= full; i++) g.lineTo(...xy(i)); g.lineTo(end[0] + 0.0001, end[1]); };
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = 'rgba(8, 6, 24, 0.42)';
    g.lineWidth = k.wide + 0.1;
    g.translate(0, 0.03);
    trace();
    g.stroke();
    g.translate(0, -0.03);
    g.lineWidth = k.wide;
    for (let i = 0; i <= full; i++) {
      const [x, y] = xy(i);
      const [x2, y2] = i < full ? xy(i + 1) : end;
      g.strokeStyle = tone(i);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x2 + 0.0001, y2);
      g.stroke();
    }
    g.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    g.lineWidth = k.wide * 0.2;
    g.translate(0, -k.wide * 0.2);
    trace();
    g.stroke();
    g.translate(0, k.wide * 0.2);
    if (k.head) {
      g.fillStyle = 'rgba(255, 255, 255, 0.22)';
      g.beginPath();
      g.arc(end[0], end[1], 0.46, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(end[0], end[1], 0.19, 0, Math.PI * 2);
      g.fill();
    }
  };
  const tick = (now: number) => {
    const m = me.current;
    const dt = Math.min(50, now - m.last || 16);
    m.last = now;
    const goal = m.line.length - 1 + (m.to === null ? 0 : m.far);
    const gap = goal - m.t;
    m.t = m.calm || Math.abs(gap) < 0.004 ? goal : m.t + gap * (1 - Math.exp(-dt / CATCH_UP));
    draw();
    m.raf = m.t === goal ? 0 : requestAnimationFrame(tick);
  };
  const wake = () => {
    const m = me.current;
    if (m.raf) return;
    m.last = performance.now() - 16;
    m.raf = requestAnimationFrame(tick);
  };

  if (pull) {
    pull.current = (to, far) => {
      const m = me.current;
      const [head, before] = [m.line.length - 1, m.line[m.line.length - 2]];
      if (to === null || far < 0.06) { m.to = null; m.far = 0; } else if (to === before) { m.to = to; m.far = -far; } else {
        if (m.trail[head + 1] !== to || m.trail.length !== head + 2) { m.trail = [...m.line, to]; m.t = Math.min(m.t, head); }
        m.to = to;
        m.far = far;
      }
      wake();
    };
  }

  useEffect(() => {
    const m = me.current;
    let same = 0;
    while (same < line.length && m.trail[same] === line[same]) same++;
    // Going back keeps the old end until it has been wound in
    if (same < line.length || line.length === 0) { m.trail = [...line]; m.t = Math.min(m.t, Math.max(0, same - 1)); }
    m.line = line;
    m.to = null;
    m.far = 0;
    wake();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line]);

  useEffect(() => {
    const c = ref.current!;
    const fit = () => {
      const px = Math.round(c.clientWidth * Math.min(2.5, window.devicePixelRatio || 1));
      if (px && c.width !== px) { c.width = px; c.height = px; draw(); }
    };
    fit();
    const seen = new ResizeObserver(fit);
    seen.observe(c);
    return () => { seen.disconnect(); cancelAnimationFrame(me.current.raf); me.current.raf = 0; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={ref} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" />;
};
