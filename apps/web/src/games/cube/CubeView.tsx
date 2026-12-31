import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { cubeShape, layersOf, type Face, type LayerTurn } from '@vinodam/game-magic-cube';
import { cn } from '@vinodam/ui';

export const CUBE_SKINS = {
  classic: { label: 'Classic', swatch: '#F5C518', isDark: false, body: '#15171C', colors: { U: '#FFFFFF', D: '#FFD21F', F: '#17A15A', B: '#2266E3', R: '#E0343B', L: '#FF8A1F' } },
  candy: { label: 'Candy', swatch: '#FF8AC4', isDark: false, body: '#FFFFFF', colors: { U: '#FFF3B0', D: '#FFC2E2', F: '#8EE3C0', B: '#9CC9FF', R: '#FF8FA0', L: '#C9A6FF' } },
  neon: { label: 'Neon', swatch: '#39FF88', isDark: true, body: '#05060C', colors: { U: '#F4F7FF', D: '#F7FF3C', F: '#39FF88', B: '#2BB8FF', R: '#FF3B6B', L: '#FF9D2E' } },
  wood: { label: 'Wood', swatch: '#B9824B', isDark: true, body: '#3B2412', colors: { U: '#F1DFC0', D: '#D9A441', F: '#5E8C4A', B: '#3F6E9A', R: '#A63A2B', L: '#C9762F' } },
} as const;
export type CubeSkinId = keyof typeof CUBE_SKINS;

type V3 = [number, number, number];
type M3 = [V3, V3, V3];
const mul = (a: M3, b: M3): M3 => a.map((r) => [0, 1, 2].map((j) => r[0] * b[0][j]! + r[1] * b[1][j]! + r[2] * b[2][j]!)) as M3;
const apply = (m: M3, v: V3): V3 => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) as V3;
/** The same turns the browser makes for rotateX, rotateY and rotateZ, with y pointing down */
const rot = (axis: 0 | 1 | 2, a: number): M3 => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return axis === 0 ? [[1, 0, 0], [0, c, -s], [0, s, c]] : axis === 1 ? [[c, 0, s], [0, 1, 0], [-s, 0, c]] : [[c, -s, 0], [s, c, 0], [0, 0, 1]];
};
const HOME: M3 = mul(rot(0, -0.5), rot(1, -0.62));
const AXES = ['x', 'y', 'z'] as const;
/** A clockwise quarter turn, as the browser counts it */
const SIGN = { x: 1, y: -1, z: 1 } as const;
const CSS_ROT = { x: 'rotateX', y: 'rotateY', z: 'rotateZ' } as const;

/** How far one can go in and out */
const ZOOM = { min: 0.65, max: 2.6 };

export interface CubeHandle { lookHome: () => void }

const at = { x: 0, y: 1, z: 2 } as const;
const matrixOf = (m: M3) => `matrix3d(${[m[0][0], m[1][0], m[2][0], 0, m[0][1], m[1][1], m[2][1], 0, m[0][2], m[1][2], m[2][2], 0, 0, 0, 0, 1].map((v) => v.toFixed(5)).join(',')})`;
/** Puts right the small errors that thousands of tiny turns add up to */
const tidy = (m: M3): M3 => {
  const unit = (v: V3): V3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
  const a = unit(m[0]);
  const d = a[0] * m[1][0] + a[1] * m[1][1] + a[2] * m[1][2];
  const b = unit([m[1][0] - d * a[0], m[1][1] - d * a[1], m[1][2] - d * a[2]]);
  return [a, b, [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]];
};
const faceTurn = (nrm: readonly [number, number, number]) => (nrm[0] ? `rotateY(${nrm[0] * 90}deg)` : nrm[1] ? `rotateX(${nrm[1] * 90}deg)` : nrm[2] < 0 ? 'rotateY(180deg)' : '');

/**
 * A cube you can take hold of: drag a sticker to turn its layer, drag anywhere else to look round.
 * The stickers are built once. While something moves, only the transforms of the moving ones are written, straight to the page.
 */
export const CubeView = React.forwardRef<CubeHandle, {
  n: number;
  stickers: ReadonlyArray<Face>;
  skin: CubeSkinId;
  /** The turn that led to these stickers, played out before they are shown */
  turned?: { turn: LayerTurn; key: number } | null;
  hint?: LayerTurn | null;
  canTurn: boolean;
  turnMs?: number;
  onTurn?: (t: LayerTurn) => void;
  /** Two fingers, the wheel or the buttons bring it closer */
  zooms?: boolean;
}>(({ n, stickers, skin, turned, hint, canTurn, turnMs = 170, onTurn, zooms = false }, handle) => {
  const shape = cubeShape(n);
  const box = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const sides = useRef<Array<HTMLSpanElement | null>>([]);
  const caps = useRef<Array<HTMLSpanElement | null>>([]);
  const [shown, setShown] = useState(stickers);
  const look = CUBE_SKINS[skin];
  /** Everything that changes from frame to frame */
  const live = useRef({ view: HOME, goal: null as M3 | null, zoom: 1, aim: 1, spin: null as { axis: 'x' | 'y' | 'z'; layers: readonly number[]; deg: number } | null, drift: [0, 0] as [number, number], raf: 0, dirty: true, busy: false });
  const mounted = useRef(true);
  const skipKey = useRef<number | null>(null);

  const bases = useMemo(
    () => shape.places.map(({ pos, normal }) => `translate3d(calc(var(--c) * ${pos[0]}), calc(var(--c) * ${-pos[1]}), calc(var(--c) * ${pos[2]})) ${faceTurn(normal)} translateZ(calc(var(--c) / 2))`),
    [shape],
  );

  const paint = () => {
    const m = live.current;
    if (body.current) body.current.style.transform = `scale3d(${m.zoom.toFixed(4)}, ${m.zoom.toFixed(4)}, ${m.zoom.toFixed(4)}) ${matrixOf(m.view)}`;
    if (!m.dirty) return;
    m.dirty = false;
    const { spin } = m;
    const swing = spin ? `${CSS_ROT[spin.axis]}(${spin.deg.toFixed(2)}deg) ` : '';
    shape.places.forEach((p, i) => {
      const el = sides.current[i];
      if (!el) return;
      const moves = spin !== null && spin.layers.includes(p.pos[at[spin.axis]]);
      if (moves || el.dataset.moved) {
        el.style.transform = `${moves ? swing : ''}${bases[i]}`;
        if (moves) el.dataset.moved = '1'; else delete el.dataset.moved;
      }
    });
    // The inside of the cube shows between a turning layer and the rest
    caps.current.forEach((el, k) => {
      if (!el) return;
      const up = k % 2 === 0 ? 0.5 : -0.5;
      const edge = spin ? (up > 0 ? Math.max(...spin.layers) : Math.min(...spin.layers)) + up : 0;
      if (!spin || Math.abs(Math.abs(edge) - n / 2) < 0.01) { el.style.display = 'none'; return; }
      const own = k < 2;
      const flip = (own ? 1 : -1) * Math.sign(up);
      const nrm = [0, 0, 0] as [number, number, number];
      nrm[at[spin.axis]] = flip;
      const shift = [0, 0, 0];
      shift[at[spin.axis]] = spin.axis === 'y' ? -edge : edge;
      el.style.display = 'block';
      el.style.transform = `${own ? swing : ''}translate3d(${shift.map((v) => `calc(var(--c) * ${v})`).join(',')}) ${faceTurn(nrm)}`;
    });
  };
  const frame = () => {
    const m = live.current;
    m.raf = 0;
    if (m.goal) {
      // Back to the front view, a part of the way each frame
      const g = m.goal;
      m.view = tidy(m.view.map((r, i) => r.map((v, j) => v + (g[i]![j]! - v) * 0.2)) as M3);
      if (m.view.every((r, i) => r.every((v, j) => Math.abs(v - g[i]![j]!) < 0.004))) { m.view = g; m.goal = null; }
    } else if (!grab.current && Math.hypot(...m.drift) > 0.0006) {
      m.view = tidy(mul(mul(rot(1, m.drift[0]), rot(0, m.drift[1])), m.view));
      m.drift = [m.drift[0] * 0.93, m.drift[1] * 0.93];
    } else if (!grab.current) m.drift = [0, 0];
    if (Math.abs(m.aim - m.zoom) > 0.002) m.zoom += (m.aim - m.zoom) * 0.28;
    else m.zoom = m.aim;
    paint();
    if (m.zoom !== m.aim || m.goal || (!grab.current && m.drift[0] + m.drift[1] !== 0)) wake();
  };
  const wake = () => { if (!live.current.raf) live.current.raf = requestAnimationFrame(frame); };
  /** Swings the layer to an angle, quickly at first and gently at the end */
  const swingTo = (axis: 'x' | 'y' | 'z', layers: readonly number[], from: number, to: number, ms: number, then: () => void) => {
    const m = live.current;
    m.busy = true;
    const t0 = performance.now();
    const go = (now: number) => {
      if (!mounted.current) return;
      const t = Math.min(1, Math.max(0, now - t0) / ms);
      m.spin = { axis, layers, deg: from + (to - from) * (1 - (1 - t) ** 3) };
      m.dirty = true;
      wake();
      if (t < 1) requestAnimationFrame(go);
      else { m.busy = false; then(); }
    };
    requestAnimationFrame(go);
  };
  const settle = () => { live.current.spin = null; live.current.dirty = true; };

  useImperativeHandle(handle, () => ({ lookHome: () => { live.current.goal = HOME; live.current.aim = 1; live.current.drift = [0, 0]; wake(); } }), []);

  // A new position arrives with the turn that made it: swing the layer first, then repaint
  const keyRef = useRef(turned?.key ?? 0);
  useEffect(() => {
    if (!turned || turned.key === keyRef.current) {
      settle();
      setShown(stickers);
      return undefined;
    }
    keyRef.current = turned.key;
    if (skipKey.current === turned.key) {
      // Turned by hand, so the layer is there already
      settle();
      setShown(stickers);
      return undefined;
    }
    const { axis, turns } = turned.turn;
    const quarter = turns === 3 ? -1 : turns;
    audioManager.playSfx('cube-turn', 0.94 + Math.random() * 0.12);
    let current = true;
    swingTo(axis, layersOf(turned.turn), 0, quarter * 90 * SIGN[axis], turnMs * (Math.abs(quarter) === 2 ? 1.5 : 1.15), () => {
      if (!current) return;
      settle();
      setShown(stickers);
    });
    return () => { current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stickers, turned, turnMs]);
  // New colours and the layer back in its place reach the screen in the same frame
  React.useLayoutEffect(paint);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; cancelAnimationFrame(live.current.raf); live.current.raf = 0; };
  }, []);

  type Grab =
    | { kind: 'look'; x: number; y: number; t: number }
    | { kind: 'pick'; x: number; y: number; pos: V3; normal: V3 }
    | { kind: 'turn'; x: number; y: number; axis: 0 | 1 | 2; layer: number; dir: [number, number]; reach: number; deg: number; speed: number; t: number };
  const grab = useRef<(Grab & { wide: number }) | null>(null);

  /** Fingers on the cube. Two of them pinch. */
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ far: number; zoom: number } | null>(null);
  const spread = () => { const [a, b] = [...fingers.current.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
  const zoomTo = (z: number, now = false) => {
    const m = live.current;
    m.aim = Math.max(ZOOM.min, Math.min(ZOOM.max, z));
    if (now) m.zoom = m.aim;
    wake();
  };
  useEffect(() => {
    const el = box.current;
    if (!zooms || !el) return undefined;
    // React listens to the wheel passively, so the page would scroll as well
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoomTo(live.current.aim * Math.exp(-e.deltaY * 0.0016)); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zooms]);

  const down = (e: React.PointerEvent) => {
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (zooms && fingers.current.size === 2) {
      // The first finger was not turning a layer after all
      const g = grab.current;
      grab.current = null;
      if (g?.kind === 'turn') swingTo(AXES[g.axis], [g.layer], g.deg, 0, 90, () => { settle(); wake(); });
      box.current!.setPointerCapture(e.pointerId);
      pinch.current = { far: spread(), zoom: live.current.zoom };
      return;
    }
    if (live.current.busy || fingers.current.size > 1) return;
    audioManager.unlock();
    box.current!.setPointerCapture(e.pointerId);
    live.current.goal = null;
    live.current.drift = [0, 0];
    const wide = box.current!.clientWidth;
    // The gaps between the small cubes count as the nearest sticker
    let el = (e.target as Element).closest<HTMLElement>('[data-place]');
    for (const [dx, dy] of [[7, 0], [-7, 0], [0, 7], [0, -7]] as const) el ??= document.elementFromPoint(e.clientX + dx, e.clientY + dy)?.closest<HTMLElement>('[data-place]') ?? null;
    if (el && canTurn) {
      const p = shape.places[Number(el.dataset.place)]!;
      grab.current = { kind: 'pick', x: e.clientX, y: e.clientY, pos: [...p.pos] as V3, normal: [...p.normal] as V3, wide };
    } else grab.current = { kind: 'look', x: e.clientX, y: e.clientY, t: e.timeStamp, wide };
  };
  const move = (e: React.PointerEvent) => {
    if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current) {
      if (fingers.current.size === 2) zoomTo((pinch.current.zoom * spread()) / Math.max(20, pinch.current.far), true);
      return;
    }
    const g = grab.current;
    const m = live.current;
    if (!g) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    const { wide } = g;
    if (g.kind === 'look') {
      const [yaw, pitch] = [(dx / wide) * 3.4, (-dy / wide) * 3.4];
      m.view = tidy(mul(mul(rot(1, yaw), rot(0, pitch)), m.view));
      const share = 16 / Math.max(4, e.timeStamp - g.t);
      m.drift = [m.drift[0] * 0.4 + yaw * share * 0.6, m.drift[1] * 0.4 + pitch * share * 0.6];
      g.x = e.clientX;
      g.y = e.clientY;
      g.t = e.timeStamp;
      wake();
      return;
    }
    if (g.kind === 'pick') {
      if (Math.hypot(dx, dy) < 7) return;
      // Of the two layers this sticker belongs to, take the one that would follow the finger
      const p: V3 = [g.pos[0] + g.normal[0] * 0.5, -(g.pos[1] + g.normal[1] * 0.5), g.pos[2] + g.normal[2] * 0.5];
      let best: { axis: 0 | 1 | 2; dir: [number, number]; reach: number; fit: number } | null = null;
      for (const axis of [0, 1, 2] as const) {
        if (g.normal[axis] !== 0) continue;
        const q = apply(rot(axis, 0.02), p);
        const d = apply(m.view, [q[0] - p[0], q[1] - p[1], q[2] - p[2]]);
        const len = Math.hypot(d[0], d[1]);
        if (len < 1e-6) continue;
        const dir: [number, number] = [d[0] / len, d[1] / len];
        const fit = Math.abs(dir[0] * dx + dir[1] * dy);
        if (!best || fit > best.fit) best = { axis, dir, reach: len / 0.02, fit };
      }
      if (!best) return;
      // The layer starts from where the finger is now, without a jump
      grab.current = { kind: 'turn', x: e.clientX, y: e.clientY, axis: best.axis, layer: g.pos[best.axis]!, dir: best.dir, reach: best.reach, deg: 0, speed: 0, t: e.timeStamp, wide };
      return;
    }
    // One small cube is about this many pixels wide
    const unit = (wide * 0.52 * m.zoom) / n;
    const pulled = g.dir[0] * dx + g.dir[1] * dy;
    const deg = Math.max(-190, Math.min(190, ((pulled / unit / Math.max(0.6, g.reach)) * 180) / Math.PI));
    g.speed = g.speed * 0.5 + ((deg - g.deg) / Math.max(4, e.timeStamp - g.t)) * 0.5;
    g.t = e.timeStamp;
    g.deg = deg;
    m.spin = { axis: AXES[g.axis], layers: [g.layer], deg };
    m.dirty = true;
    wake();
  };
  const up = (e: React.PointerEvent) => {
    fingers.current.delete(e.pointerId);
    if (pinch.current) {
      if (fingers.current.size === 0) pinch.current = null;
      return;
    }
    const g = grab.current;
    grab.current = null;
    if (!g) return;
    if (g.kind === 'look') {
      if (e.timeStamp - g.t > 60) live.current.drift = [0, 0];
      wake();
      return;
    }
    if (g.kind !== 'turn') return;
    const axis = AXES[g.axis];
    // A quick flick counts for more than the angle it reached
    const flick = e.timeStamp - g.t > 80 ? 0 : g.speed * 110;
    const aim = g.deg + Math.max(-60, Math.min(60, flick));
    const quarters = Math.max(-2, Math.min(2, Math.round((aim + Math.sign(aim) * 14) / 90)));
    if (quarters !== 0) audioManager.playSfx('cube-turn', 0.94 + Math.random() * 0.12);
    swingTo(axis, [g.layer], g.deg, quarters * 90, 70 + Math.abs(quarters * 90 - g.deg) * 1.1, () => {
      const turns = (((quarters * SIGN[axis]) % 4) + 4) % 4;
      if (turns === 0) { settle(); wake(); return; }
      skipKey.current = keyRef.current + 1;
      onTurn?.({ axis, layer: g.layer, turns: turns as 1 | 2 | 3 });
    });
  };

  return (
    <div ref={box} className="vt-cube" style={{ '--n': n, '--body': look.body } as React.CSSProperties} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="img" aria-label={`A ${n} by ${n} by ${n} cube`}>
      <div className="vt-cube-shadow" aria-hidden="true" />
      <div ref={body} className="vt-cube-turn">
        {[0, 1, 2, 3].map((k) => <span key={k} ref={(el) => { caps.current[k] = el; }} className="vt-cube-cap" style={{ display: 'none' }} />)}
        {shape.places.map((p, i) => (
          <span key={`${n}-${i}`} ref={(el) => { sides.current[i] = el; if (el && !el.style.transform) el.style.transform = bases[i]!; }} data-place={i} className="vt-cube-side">
            <i className={cn('vt-sticker', hint && layersOf(hint).includes(p.pos[at[hint.axis]]) && layersOf(hint).length < n && 'vt-sticker-hint')} style={{ backgroundColor: look.colors[shown[i]!] }} />
          </span>
        ))}
      </div>
      {zooms && (
        <div className="vt-cube-zoom" onPointerDown={(e) => e.stopPropagation()}>
          <button type="button" onClick={() => zoomTo(live.current.aim * 1.25)} aria-label="Zoom in"><Plus className="h-5 w-5" /></button>
          <button type="button" onClick={() => zoomTo(live.current.aim / 1.25)} aria-label="Zoom out"><Minus className="h-5 w-5" /></button>
        </div>
      )}
    </div>
  );
});
CubeView.displayName = 'CubeView';
