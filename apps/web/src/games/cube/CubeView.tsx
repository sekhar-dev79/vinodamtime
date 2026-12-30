import React, { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { audioManager } from '@vinodam/audio';
import { cubeShape, type Face, type LayerTurn } from '@vinodam/game-magic-cube';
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

export interface CubeHandle { lookHome: () => void }

/** A cube you can take hold of: drag a sticker to turn its layer, drag anywhere else to look round */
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
}>(({ n, stickers, skin, turned, hint, canTurn, turnMs = 170, onTurn }, handle) => {
  const shape = cubeShape(n);
  const box = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<M3>(HOME);
  const [shown, setShown] = useState(stickers);
  const [spin, setSpin] = useState<{ axis: 'x' | 'y' | 'z'; layer: number; deg: number; ease: number } | null>(null);
  const skipKey = useRef<number | null>(null);
  const look = CUBE_SKINS[skin];

  useImperativeHandle(handle, () => ({ lookHome: () => setView(HOME) }), []);

  // A new position arrives with the turn that made it: swing the layer first, then repaint
  const keyRef = useRef(turned?.key ?? 0);
  useEffect(() => {
    if (!turned || turned.key === keyRef.current) {
      setShown(stickers);
      return undefined;
    }
    keyRef.current = turned.key;
    if (skipKey.current === turned.key) {
      // Turned by hand, so the layer is there already
      setSpin(null);
      setShown(stickers);
      return undefined;
    }
    const { axis, layer, turns } = turned.turn;
    const quarter = turns === 3 ? -1 : turns;
    audioManager.playSfx('cube-turn', 0.94 + Math.random() * 0.12);
    setSpin({ axis, layer, deg: 0, ease: 0 });
    const go = requestAnimationFrame(() => requestAnimationFrame(() => setSpin({ axis, layer, deg: quarter * 90 * SIGN[axis], ease: turnMs * (Math.abs(quarter) === 2 ? 1.5 : 1) })));
    const t = setTimeout(() => {
      setSpin(null);
      setShown(stickers);
    }, turnMs * (Math.abs(quarter) === 2 ? 1.5 : 1) + 50);
    return () => {
      cancelAnimationFrame(go);
      clearTimeout(t);
    };
  }, [stickers, turned, turnMs]);

  const cubies = useMemo(() => {
    const map = new Map<string, { pos: readonly [number, number, number]; faces: Array<{ i: number; normal: readonly [number, number, number] }> }>();
    shape.places.forEach((p, i) => {
      const k = p.pos.join();
      if (!map.has(k)) map.set(k, { pos: p.pos, faces: [] });
      map.get(k)!.faces.push({ i, normal: p.normal });
    });
    return [...map.values()];
  }, [shape]);

  type Grab =
    | { kind: 'look'; x: number; y: number }
    | { kind: 'pick'; x: number; y: number; pos: V3; normal: V3 }
    | { kind: 'turn'; x: number; y: number; axis: 0 | 1 | 2; layer: number; dir: [number, number]; reach: number; deg: number };
  const grab = useRef<Grab | null>(null);

  const down = (e: React.PointerEvent) => {
    if (spin) return;
    audioManager.unlock();
    box.current!.setPointerCapture(e.pointerId);
    // The gaps between the small cubes count as the nearest sticker
    let el = (e.target as Element).closest<HTMLElement>('[data-place]');
    for (const [dx, dy] of [[7, 0], [-7, 0], [0, 7], [0, -7]] as const) el ??= document.elementFromPoint(e.clientX + dx, e.clientY + dy)?.closest<HTMLElement>('[data-place]') ?? null;
    if (el && canTurn) {
      const p = shape.places[Number(el.dataset.place)]!;
      grab.current = { kind: 'pick', x: e.clientX, y: e.clientY, pos: [...p.pos] as V3, normal: [...p.normal] as V3 };
    } else grab.current = { kind: 'look', x: e.clientX, y: e.clientY };
  };
  const move = useCallback((e: React.PointerEvent) => {
    const g = grab.current;
    if (!g) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    const wide = box.current!.clientWidth;
    if (g.kind === 'look') {
      setView((v) => mul(mul(rot(1, (dx / wide) * 3.4), rot(0, (-dy / wide) * 3.4)), v));
      g.x = e.clientX;
      g.y = e.clientY;
      return;
    }
    if (g.kind === 'pick') {
      if (Math.hypot(dx, dy) < 9) return;
      // Of the two layers this sticker belongs to, take the one that would follow the finger
      const p: V3 = [g.pos[0] + g.normal[0] * 0.5, -(g.pos[1] + g.normal[1] * 0.5), g.pos[2] + g.normal[2] * 0.5];
      let best: { axis: 0 | 1 | 2; dir: [number, number]; reach: number; fit: number } | null = null;
      for (const axis of [0, 1, 2] as const) {
        if (g.normal[axis] !== 0) continue;
        const q = apply(rot(axis, 0.02), p);
        const d = apply(view, [q[0] - p[0], q[1] - p[1], q[2] - p[2]]);
        const len = Math.hypot(d[0], d[1]);
        if (len < 1e-6) continue;
        const dir: [number, number] = [d[0] / len, d[1] / len];
        const fit = Math.abs(dir[0] * dx + dir[1] * dy);
        if (!best || fit > best.fit) best = { axis, dir, reach: len / 0.02, fit };
      }
      if (!best) return;
      grab.current = { kind: 'turn', x: g.x, y: g.y, axis: best.axis, layer: g.pos[best.axis]!, dir: best.dir, reach: best.reach, deg: 0 };
      return;
    }
    // One cubie is about this many pixels wide
    const unit = (wide * 0.52) / n;
    const pulled = g.dir[0] * dx + g.dir[1] * dy;
    g.deg = Math.max(-190, Math.min(190, ((pulled / unit / Math.max(0.6, g.reach)) * 180) / Math.PI));
    setSpin({ axis: AXES[g.axis], layer: g.layer, deg: g.deg, ease: 0 });
  }, [n, view]);
  const up = () => {
    const g = grab.current;
    grab.current = null;
    if (!g || g.kind !== 'turn') return;
    const axis = AXES[g.axis];
    const quarters = Math.round((g.deg + Math.sign(g.deg) * 18) / 90);
    setSpin({ axis, layer: g.layer, deg: quarters * 90, ease: 110 });
    if (quarters !== 0) audioManager.playSfx('cube-turn', 0.94 + Math.random() * 0.12);
    setTimeout(() => {
      const turns = (((quarters * SIGN[axis]) % 4) + 4) % 4;
      if (turns === 0) { setSpin(null); return; }
      skipKey.current = keyRef.current + 1;
      onTurn?.({ axis, layer: g.layer, turns: turns as 1 | 2 | 3 });
    }, 120);
  };

  const m = view;
  const matrix = `matrix3d(${[m[0][0], m[1][0], m[2][0], 0, m[0][1], m[1][1], m[2][1], 0, m[0][2], m[1][2], m[2][2], 0, 0, 0, 0, 1].map((v) => v.toFixed(5)).join(',')})`;
  const at = { x: 0, y: 1, z: 2 } as const;
  return (
    <div ref={box} className="vt-cube" style={{ '--n': n, '--body': look.body } as React.CSSProperties} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} role="img" aria-label={`A ${n} by ${n} by ${n} cube`}>
      <div className="vt-cube-shadow" aria-hidden="true" />
      <div className="vt-cube-turn" style={{ transform: matrix }}>
        {cubies.map(({ pos, faces }) => {
          const inLayer = spin && pos[at[spin.axis]] === spin.layer;
          const marked = hint && !spin && pos[at[hint.axis]] === hint.layer;
          return (
            <div
              key={pos.join()}
              className="vt-cubie"
              style={{
                transform: `${inLayer ? `${CSS_ROT[spin.axis]}(${spin.deg}deg) ` : ''}translate3d(calc(var(--c) * ${pos[0]}), calc(var(--c) * ${-pos[1]}), calc(var(--c) * ${pos[2]}))`,
                transition: inLayer && spin.ease ? `transform ${spin.ease}ms cubic-bezier(0.35, 0, 0.25, 1)` : undefined,
              }}
            >
              {([[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0]] as const).map((nrm) => {
                const f = faces.find((x) => x.normal[0] === nrm[0] && x.normal[1] === nrm[1] && x.normal[2] === nrm[2]);
                return (
                  <span
                    key={nrm.join()}
                    data-place={f?.i}
                    className="vt-cube-side"
                    style={{ transform: `${nrm[0] ? `rotateY(${nrm[0] * 90}deg)` : nrm[1] ? `rotateX(${nrm[1] * 90}deg)` : nrm[2] < 0 ? 'rotateY(180deg)' : ''} translateZ(calc(var(--c) / 2))` }}
                  >
                    {f && <i className={cn('vt-sticker', marked && 'vt-sticker-hint')} style={{ background: look.colors[shown[f.i]!] }} />}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
});
CubeView.displayName = 'CubeView';
