import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PaintBucket, X } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import {
  buildBridge, canPour, diyaClashes, islandCount, linesDone, litBy, pour, TUBE,
  type BridgePuzzle, type BridgeState, type DiyaPuzzle, type DiyaState, type PicturePuzzle, type PictureState, type WaterPuzzle, type WaterState,
} from '@vinodam/game-mind';
import { cn } from '@vinodam/ui';
import { gridKeyDown } from '../DuelTable';
import { DiyaIcon, place, useCells } from './grid';
import type { MindBoardProps } from './types';

/* Hidden Picture */

export const PictureBoard: React.FC<MindBoardProps<PicturePuzzle, PictureState>> = ({ p, s, look, active, onChange, done }) => {
  const { w, h } = p;
  const cells = useCells(w, h);
  const [tool, setTool] = useState<1 | 2>(1);
  const drag = useRef<{ from: number; to: 0 | 1 | 2; state: PictureState; fresh: boolean; way: 'row' | 'col' | null } | null>(null);
  const ready = useMemo(() => linesDone(p, s), [p, s]);
  const deepRow = Math.max(...p.rows.map((r) => r.length), 1);
  const deepCol = Math.max(...p.cols.map((r) => r.length), 1);
  const put = (c: number) => {
    const d = drag.current!;
    if (d.state[c] === d.to || (d.to !== 0 && d.state[c] !== 0 && c !== d.from)) return;
    d.state = d.state.map((v, i) => (i === c ? d.to : v));
    audioManager.playSfx(d.to === 1 ? 'ink-fill' : d.to === 2 ? 'pencil' : 'rub', 0.95 + (c % 7) * 0.02);
    onChange(d.state, !d.fresh);
    d.fresh = false;
  };
  const down = (e: React.PointerEvent) => {
    const c = cells.at(e);
    if (!active || c < 0) return;
    audioManager.unlock();
    cells.ref.current!.setPointerCapture(e.pointerId);
    cells.crossed(e);
    const use = e.button === 2 ? 2 : tool;
    drag.current = { from: c, to: s[c] === use ? 0 : use, state: s, fresh: true, way: null };
    put(c);
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    for (const c of cells.crossed(e)) {
      if (c === d.from) continue;
      // A drag keeps to the line it set out along
      d.way ??= Math.floor(c / w) === Math.floor(d.from / w) ? 'row' : 'col';
      put(d.way === 'row' ? Math.floor(d.from / w) * w + (c % w) : Math.floor(c / w) * w + (d.from % w));
    }
  };
  const up = () => { drag.current = null; cells.release(); };
  const press = (c: number) => { if (active) { drag.current = { from: c, to: s[c] === tool ? 0 : tool, state: s, fresh: true, way: null }; put(c); drag.current = null; } };
  const unit = 100 / (w + deepRow * 0.62);
  const font = { fontSize: `${unit * 0.66}cqw` };
  return (
    <div className="vt-mb-desk">
      <div className="vt-mb-board vt-mb-picture" style={{ gridTemplateColumns: `${deepRow * 0.62}fr ${w}fr`, aspectRatio: `${w + deepRow * 0.62} / ${h + deepCol * 0.66}`, gridTemplateRows: `${deepCol * 0.66}fr ${h}fr`, height: 'auto' }}>
        <span />
        <div className="vt-mb-cols" style={{ gridTemplateColumns: `repeat(${w}, minmax(0, 1fr))`, ...font }} aria-hidden="true">{p.cols.map((c, x) => <span key={x} className={cn(ready[h + x] && 'vt-mb-ready')}>{(c.length ? c : [0]).map((k, i) => <b key={i}>{k}</b>)}</span>)}</div>
        <div className="vt-mb-rows" style={{ gridTemplateRows: `repeat(${h}, minmax(0, 1fr))`, ...font }} aria-hidden="true">{p.rows.map((r, y) => <span key={y} className={cn(ready[y] && 'vt-mb-ready')}>{(r.length ? r : [0]).map((k, i) => <b key={i}>{k}</b>)}</span>)}</div>
        <div ref={cells.ref} className={cn('vt-mb-paper', done && 'vt-mb-reveal')} style={{ gridTemplateColumns: `repeat(${w}, minmax(0, 1fr))` }} role="group" aria-label="Picture grid" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()} onKeyDown={gridKeyDown(w)}>
          {s.map((v, i) => (
            <button
              key={i}
              type="button"
              data-cell={i}
              onClick={(e) => e.detail === 0 && press(i)}
              aria-label={`${place(i, w)}, ${v === 1 ? 'filled' : v === 2 ? 'crossed' : 'open'}. Row ${p.rows[Math.floor(i / w)]!.join(' ') || 0}, column ${p.cols[i % w]!.join(' ') || 0}`}
              className={cn('vt-mb-dot', v === 1 && 'vt-mb-ink', look.has(i) && 'vt-mb-lookat')}
              style={{ ...(i % w % 5 === 4 && i % w < w - 1 ? { borderRightWidth: 2 } : {}), ...(Math.floor(i / w) % 5 === 4 && i < w * h - w ? { borderBottomWidth: 2 } : {}), ...(done ? { background: p.paint[i] ?? '#FFFDF6', transitionDelay: `${((i % w) + Math.floor(i / w)) * 22}ms` } : {}) }}
            >
              {v === 2 && !done && <span className="vt-mb-x" />}
            </button>
          ))}
        </div>
      </div>
      <div className="vt-mb-tools" role="group" aria-label="Tool">
        <button type="button" aria-pressed={tool === 1} onClick={() => setTool(1)}><PaintBucket className="h-5 w-5" /> Fill</button>
        <button type="button" aria-pressed={tool === 2} onClick={() => setTool(2)}><X className="h-5 w-5" /> Cross</button>
      </div>
    </div>
  );
};

/* Bridges */

export const BridgeBoard: React.FC<MindBoardProps<BridgePuzzle, BridgeState>> = ({ p, s, look, active, onChange, say }) => {
  const n = p.size;
  const box = useRef<SVGSVGElement>(null);
  const grab = useRef<{ island: number; x: number; y: number } | null>(null);
  /** The route a tap means. Where two cross, the one that can still be built, or is built already, comes first. */
  const linkAt = (q: { x: number; y: number }): number => {
    const near = p.links.flatMap((l, k) => {
      const [a, b] = [p.islands[l.a]!, p.islands[l.b]!];
      const flat = a.y === b.y;
      const off = flat ? Math.abs(q.y - a.y) : Math.abs(q.x - a.x);
      if (off > 0.42 || (flat ? q.x < a.x || q.x > b.x : q.y < a.y || q.y > b.y)) return [];
      const wants = [l.a, l.b].every((i) => islandCount(p, s, i) < p.islands[i]!.n);
      const shut = !s[k] && l.over.some((o) => s[o]);
      return [{ k, v: off * 2 + (s[k] ? 0 : wants ? 0.3 : 0.9) + (shut ? 2 : 0) }];
    });
    return near.sort((x, y) => x.v - y.v)[0]?.k ?? -1;
  };
  const press = useRef<{ x: number; y: number } | null>(null);
  const [pull, setPull] = useState<{ island: number; link: number | null } | null>(null);
  const build = (k: number) => {
    if (!active) return;
    const next = buildBridge(p, s, k);
    if (next === s) { audioManager.playSfx('error'); say('Another bridge is in the way'); return; }
    audioManager.playSfx(next[k] ? 'bridge-lay' : 'rub', next[k] === 2 ? 1.1 : 1);
    onChange(next);
  };
  const at = (e: React.PointerEvent) => { const r = box.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * n - 0.5, y: ((e.clientY - r.top) / r.height) * n - 0.5 }; };
  const toward = (island: number, dx: number, dy: number): number | null => {
    if (Math.hypot(dx, dy) < 0.6) return null;
    const side = Math.abs(dx) > Math.abs(dy);
    const from = p.islands[island]!;
    const k = p.links.findIndex((l) => {
      if (l.a !== island && l.b !== island) return false;
      const t = p.islands[l.a === island ? l.b : l.a]!;
      return side ? t.y === from.y && Math.sign(t.x - from.x) === Math.sign(dx) : t.x === from.x && Math.sign(t.y - from.y) === Math.sign(dy);
    });
    return k >= 0 ? k : null;
  };
  const down = (e: React.PointerEvent) => {
    if (!active) return;
    const q = at(e);
    const island = p.islands.findIndex((i) => Math.hypot(i.x - q.x, i.y - q.y) < 0.55);
    if (island < 0) { press.current = q; return; }
    audioManager.unlock();
    box.current!.setPointerCapture(e.pointerId);
    grab.current = { island, ...q };
    setPull({ island, link: null });
  };
  const move = (e: React.PointerEvent) => {
    const g = grab.current;
    if (!g) return;
    const q = at(e);
    setPull({ island: g.island, link: toward(g.island, q.x - g.x, q.y - g.y) });
  };
  const up = (e: React.PointerEvent) => {
    const from = press.current;
    press.current = null;
    if (from && active) {
      audioManager.unlock();
      const q = at(e);
      const k = Math.hypot(q.x - from.x, q.y - from.y) < 0.5 ? linkAt(q) : -1;
      if (k >= 0) build(k);
      return;
    }
    grab.current = null;
    if (pull && pull.link !== null) build(pull.link);
    setPull(null);
  };
  return (
    <div className="vt-mb-board vt-mb-sea">
      <svg ref={box} viewBox={`-0.5 -0.5 ${n} ${n}`} className="block h-full w-full" role="group" aria-label="Bridges board" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { grab.current = null; press.current = null; setPull(null); }}>
        {p.links.map((l, k) => {
          const [a, b] = [p.islands[l.a]!, p.islands[l.b]!];
          const flat = a.y === b.y;
          const v = s[k]!;
          const [ox, oy] = flat ? [0, 0.12] : [0.12, 0];
          return (
            <g key={k} className="vt-point" role="button" tabIndex={active ? 0 : -1} aria-label={`${v} bridges between the ${a.n} in row ${a.y + 1}, column ${a.x + 1} and the ${b.n} in row ${b.y + 1}, column ${b.x + 1}`} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); build(k); } }}>
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={0.8} />
              <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} className="vt-point-ring" stroke="#fff" strokeWidth={0.5} opacity={0.4} />
              {pull?.link === k && <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--vt-primary)" strokeWidth={0.34} opacity={0.6} />}
              {(v === 2 ? [-1, 1] : v === 1 ? [0] : []).map((d) => (
                <g key={d} className="vt-mb-pop-svg">
                  <line x1={a.x + ox * d} y1={a.y + oy * d} x2={b.x + ox * d} y2={b.y + oy * d} stroke="#5D3512" strokeWidth={0.17} />
                  <line x1={a.x + ox * d} y1={a.y + oy * d} x2={b.x + ox * d} y2={b.y + oy * d} stroke="#E2B069" strokeWidth={0.12} strokeDasharray="0.1 0.035" />
                </g>
              ))}
            </g>
          );
        })}
        {p.islands.map((i, k) => {
          const has = islandCount(p, s, k);
          return (
            <g key={k} pointerEvents="none">
              <circle cx={i.x} cy={i.y + 0.05} r={0.44} fill="rgba(0,30,60,0.35)" />
              <circle cx={i.x} cy={i.y} r={0.42} fill={has > i.n ? '#F0685A' : has === i.n ? '#6CC04A' : '#F4DFA6'} stroke={has > i.n ? '#8E1F14' : has === i.n ? '#2F6B1C' : '#A07B34'} strokeWidth={0.05} />
              {pull?.island === k && <circle cx={i.x} cy={i.y} r={0.47} fill="none" stroke="#fff" strokeWidth={0.06} />}
              <text x={i.x} y={i.y + 0.02} textAnchor="middle" dominantBaseline="central" fontSize={0.46} fontWeight={800} fill={has === i.n || has > i.n ? '#fff' : '#3B2805'}>{i.n}</text>
              {look.has(k) && <circle cx={i.x} cy={i.y} r={0.49} className="vt-mb-look" />}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

/* Diyas */

export const DiyaBoard: React.FC<MindBoardProps<DiyaPuzzle, DiyaState>> = ({ p, s, look, active, onChange }) => {
  const n = p.size;
  const lit = useMemo(() => litBy(p, s), [p, s]);
  const bad = useMemo(() => new Set(diyaClashes(p, s)), [p, s]);
  const beside = (i: number) => [i - n, i + n, ...(i % n ? [i - 1] : []), ...(i % n < n - 1 ? [i + 1] : [])].filter((c) => s[c] === 2).length;
  const tap = (i: number, cross = false) => {
    if (!active || p.cells[i] !== -1) return;
    const v = cross ? (s[i] === 1 ? 0 : 1) : (({ 0: 2, 2: 1, 1: 0 } as const)[s[i]!]);
    audioManager.playSfx(v === 2 ? 'lamp-light' : v === 1 ? 'pencil' : 'rub');
    onChange(s.map((c, k) => (k === i ? v : c)));
  };
  return (
    <div className="vt-mb-board" role="group" aria-label="Diyas board" onKeyDown={gridKeyDown(n)}>
      <div className="vt-mb-grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {p.cells.map((v, i) =>
          v !== -1 ? (
            <span key={i} data-cell={i} tabIndex={-1} role="img" aria-label={v === 5 ? 'Pillar' : `Pillar, ${v} diyas beside it`} className={cn('vt-mb-pillar', v < 5 && beside(i) === v && 'vt-mb-ready', bad.has(i) && 'vt-mb-bad', look.has(i) && 'vt-mb-lookat')} style={{ fontSize: `${52 / n}cqw` }}>{v < 5 ? v : ''}</span>
          ) : (
            <button key={i} type="button" data-cell={i} onClick={() => tap(i)} onContextMenu={(e) => { e.preventDefault(); tap(i, true); }} aria-label={`${place(i, n)}: ${s[i] === 2 ? 'diya' : s[i] === 1 ? 'cross' : 'empty'}, ${lit[i] ? 'lit' : 'dark'}${bad.has(i) ? ', sees another diya' : ''}`} className={cn('vt-mb-floor', lit[i] && 'vt-mb-lit', bad.has(i) && 'vt-mb-bad', look.has(i) && 'vt-mb-lookat')}>
              {s[i] === 2 ? <span className="vt-mb-pop"><DiyaIcon className="h-full w-full" /></span> : s[i] === 1 ? <span className="vt-mb-x" /> : null}
            </button>
          ),
        )}
      </div>
    </div>
  );
};

/* Water Sort */

const WATER = ['#E5484D', '#2F7CE8', '#FFCF33', '#3FB45F', '#F58A1F', '#8B5CF6', '#F78FC0', '#34C7D9', '#9A6236', '#B8C2CF', '#1E6B4A', '#5B2A86'];
/** Shapes for eyes that cannot tell two of the colours apart */
const MARK = ['●', '▲', '■', '◆', '★', '✚', '♥', '▼', '⬟', '○', '♣', '☾'];

export const WaterBoard: React.FC<MindBoardProps<WaterPuzzle, WaterState>> = ({ p, s, look, active, onChange }) => {
  const [picked, setPicked] = useState<number | null>(null);
  const [flow, setFlow] = useState<{ a: number; b: number; dx: number; dy: number; c: number } | null>(null);
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  useEffect(() => { setPicked(null); setFlow(null); }, [s]);
  const tap = (i: number) => {
    if (!active || flow) return;
    audioManager.unlock();
    if (picked === null || picked === i) {
      if (s[i]!.length === 0 && picked === null) return;
      audioManager.playSfx('stone-flip', picked === i ? 0.8 : 1.1);
      setPicked(picked === i ? null : i);
      return;
    }
    if (!canPour(s, picked, i)) { audioManager.playSfx('error'); setPicked(s[i]!.length ? i : null); return; }
    const [f, t] = [refs.current[picked]!.getBoundingClientRect(), refs.current[i]!.getBoundingClientRect()];
    const left = f.left < t.left || (f.left === t.left && t.left < window.innerWidth / 2);
    setFlow({ a: picked, b: i, dx: t.left - f.left + (left ? -t.width * 0.72 : t.width * 0.72), dy: t.top - f.top - t.height * 0.36, c: s[picked]![s[picked]!.length - 1]! });
    audioManager.playSfx('water-pour');
    const from = picked;
    setTimeout(() => onChange(pour(s, from, i)), 430);
  };
  const count = s.length;
  const cols = count <= 6 ? count : Math.ceil(count / 2);
  return (
    <div className="vt-mb-shelf" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, maxWidth: cols * 92 }} role="group" aria-label="Tubes">
      {s.map((t, i) => {
        const full = t.length === TUBE && t.every((c) => c === t[0]);
        const moving = flow?.a === i;
        return (
          <button
            key={i}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            onClick={() => tap(i)}
            aria-pressed={picked === i}
            aria-label={`Tube ${i + 1}: ${t.length ? [...t].reverse().map((c) => MARK[c]).join(' ') : 'empty'}${full ? ', sorted' : ''}`}
            className={cn('vt-mb-tube', picked === i && !flow && 'vt-mb-up', full && 'vt-mb-full', look.has(i) && 'vt-mb-lookat')}
            style={moving ? { transform: `translate(${flow.dx}px, ${flow.dy}px) rotate(${flow.dx < 0 && flow.dx > -400 && refs.current[flow.b]!.getBoundingClientRect().left < refs.current[i]!.getBoundingClientRect().left ? -58 : 58}deg)`, zIndex: 5 } : undefined}
          >
            {t.map((c, k) => <i key={k} className={cn(k === t.length - 1 && 'vt-mb-top')} style={{ backgroundColor: WATER[c] }}><em data-dark={c === 8 || c > 9 || undefined}>{MARK[c]}</em></i>)}
            {flow?.b === i && <u style={{ background: WATER[flow.c] }} />}
          </button>
        );
      })}
    </div>
  );
};
