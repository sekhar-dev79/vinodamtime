import React, { useMemo, useRef } from 'react';
import { audioManager } from '@vinodam/audio';
import {
  crownClashes, crownSees, extendPath, neighbours, skyClashes,
  type CrownPuzzle, type CrownState, type PathPuzzle, type PathState, type SkyPuzzle, type SkyState,
} from '@vinodam/game-mind';
import { cn } from '@vinodam/ui';
import { gridKeyDown } from '../DuelTable';
import { CrownIcon, MoonIcon, place, SunIcon, useCells } from './grid';
import type { MindBoardProps } from './types';

/* One Path */

const mix = (t: number) => `color-mix(in oklab, #FF7A59 ${Math.round((1 - t) * 100)}%, #7C5CFF)`;

export const PathBoard: React.FC<MindBoardProps<PathPuzzle, PathState>> = ({ p, s, look, active, onChange, say }) => {
  const n = p.size;
  const cells = useCells(n, n);
  const drag = useRef<{ line: PathState; fresh: boolean } | null>(null);
  const xy = (c: number): [number, number] => [(c % n) + 0.5, Math.floor(c / n) + 0.5];
  const head = s[s.length - 1]!;

  const go = (line: PathState, to: number, same: boolean): PathState => {
    const next = extendPath(p, line, to);
    if (next === line) return line;
    if (next.length > line.length) audioManager.playSfx(p.numbers[to] ? 'path-number' : 'path-step', 0.8 + (next.length / (n * n)) * 0.9);
    onChange(next, same);
    return next;
  };
  /** A tap further along runs straight there */
  const runTo = (to: number): number[] => {
    const [hx, hy, x, y] = [head % n, Math.floor(head / n), to % n, Math.floor(to / n)];
    if (s.includes(to)) return [to];
    if (hx !== x && hy !== y) return [];
    const [dx, dy] = [Math.sign(x - hx), Math.sign(y - hy)];
    return Array.from({ length: Math.max(Math.abs(x - hx), Math.abs(y - hy)) }, (_, i) => (hy + dy * (i + 1)) * n + hx + dx * (i + 1));
  };
  const down = (e: React.PointerEvent) => {
    if (!active) return;
    audioManager.unlock();
    cells.ref.current!.setPointerCapture(e.pointerId);
    cells.crossed(e);
    const c = cells.at(e);
    let line = s;
    let fresh = true;
    for (const to of runTo(c)) { const next = go(line, to, !fresh); if (next === line) break; line = next; fresh = false; }
    if (c >= 0 && line === s && c !== head && p.numbers[c] && neighbours(n, n)[head]!.includes(c)) say(`${1 + s.reduce((m, k) => Math.max(m, p.numbers[k]!), 0)} comes next`);
    drag.current = { line, fresh };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || !active) return;
    for (const c of cells.crossed(e)) {
      const next = go(d.line, c, !d.fresh);
      if (next !== d.line) { d.line = next; d.fresh = false; }
    }
  };
  const up = () => { drag.current = null; cells.release(); };
  const keys = (e: React.KeyboardEvent) => {
    const step = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!active || !step) return;
    e.preventDefault();
    const to = head + step;
    if (neighbours(n, n)[head]!.includes(to)) go(s, to, false);
  };
  const [hx, hy] = xy(head);
  return (
    <div ref={cells.ref} className="vt-mb-board" tabIndex={active ? 0 : -1} role="application" aria-label={`A grid of ${n} by ${n}. Arrow keys draw the line.`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys}>
      <svg viewBox={`0 0 ${n} ${n}`} className="block h-full w-full">
        {p.numbers.map((_, c) => {
          const [x, y] = xy(c);
          const at = s.indexOf(c);
          return <rect key={c} x={x - 0.47} y={y - 0.47} width={0.94} height={0.94} rx={0.12} fill={at >= 0 ? mix(at / (n * n)) : 'var(--mb-cell)'} fillOpacity={at >= 0 ? 0.3 : 1} />;
        })}
        {s.slice(1).map((c, i) => {
          const [a, b, x, y] = [...xy(s[i]!), ...xy(c)];
          return <line key={i} x1={a} y1={b} x2={x} y2={y} stroke={mix(i / (n * n))} strokeWidth={0.46} strokeLinecap="round" />;
        })}
        {p.walls.map((w) => {
          const [a, b] = [Math.floor(w / 1000), w % 1000];
          const [x, y] = xy(a);
          return b === a + 1 ? <line key={w} x1={x + 0.5} x2={x + 0.5} y1={y - 0.46} y2={y + 0.46} className="vt-mb-wall" /> : <line key={w} x1={x - 0.46} x2={x + 0.46} y1={y + 0.5} y2={y + 0.5} className="vt-mb-wall" />;
        })}
        <circle cx={hx} cy={hy} r={0.3} fill="#fff" className="vt-mb-head" />
        {p.numbers.map((k, c) => {
          if (!k) return null;
          const [x, y] = xy(c);
          return (
            <g key={c}>
              <circle cx={x} cy={y} r={0.33} fill="#14161F" stroke={s.includes(c) ? '#fff' : 'rgba(255,255,255,0.35)'} strokeWidth={0.035} />
              <text x={x} y={y + 0.015} textAnchor="middle" dominantBaseline="central" fontSize={0.36} fontWeight={800} fill="#fff">{k}</text>
            </g>
          );
        })}
        {[...look].map((c) => { const [x, y] = xy(c); return <rect key={c} x={x - 0.45} y={y - 0.45} width={0.9} height={0.9} rx={0.12} className="vt-mb-look" />; })}
      </svg>
    </div>
  );
};

/* Sun and Moon */

export const SkyBoard: React.FC<MindBoardProps<SkyPuzzle, SkyState>> = ({ p, s, look, active, onChange }) => {
  const n = p.size;
  const bad = useMemo(() => new Set(skyClashes(p, s)), [p, s]);
  const tap = (i: number, back = false) => {
    if (!active) return;
    if (p.given[i]) { audioManager.playSfx('error'); return; }
    const v = ((s[i]! + (back ? 2 : 1)) % 3) as 0 | 1 | 2;
    audioManager.playSfx(v === 1 ? 'sun-set' : v === 2 ? 'moon-set' : 'rub');
    onChange(s.map((c, k) => (k === i ? v : c)));
  };
  return (
    <div className="vt-mb-board relative" role="group" aria-label="Sun and Moon board" onKeyDown={gridKeyDown(n)}>
      <div className="vt-mb-grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {s.map((v, i) => (
          <button
            key={i}
            type="button"
            data-cell={i}
            onClick={() => tap(i)}
            onContextMenu={(e) => { e.preventDefault(); tap(i, true); }}
            aria-label={`${place(i, n)}: ${v === 1 ? 'sun' : v === 2 ? 'moon' : 'empty'}${p.given[i] ? ', fixed' : ''}${bad.has(i) ? ', breaks a rule' : ''}`}
            className={cn('vt-mb-cell', p.given[i]! > 0 && 'vt-mb-given', bad.has(i) && 'vt-mb-bad', look.has(i) && 'vt-mb-lookat')}
          >
            {v > 0 && <span key={v} className="vt-mb-pop">{v === 1 ? <SunIcon className="h-full w-full" /> : <MoonIcon className="h-full w-full" />}</span>}
          </button>
        ))}
      </div>
      {p.signs.map((g) => {
        const across = g.b === g.a + 1;
        return (
          <span key={`${g.a}-${g.b}`} className="vt-mb-sign" style={{ left: `${(((g.a % n) + (across ? 1 : 0.5)) / n) * 100}%`, top: `${((Math.floor(g.a / n) + (across ? 0.5 : 1)) / n) * 100}%`, fontSize: `${31 / n}cqw` }} aria-label={g.same ? 'the same' : 'different'}>
            {g.same ? '=' : '×'}
          </span>
        );
      })}
    </div>
  );
};

/* Crowns */

const AREA = ['#FFB3A7', '#FFD98A', '#B8E6A0', '#9ED8F5', '#D3BBFF', '#FFBFE3', '#8FE3CF', '#E3C9A4', '#C7D0DD', '#F3F08D'];

export const CrownBoard: React.FC<MindBoardProps<CrownPuzzle, CrownState>> = ({ p, s, look, active, onChange }) => {
  const n = p.size;
  const cells = useCells(n, n);
  const bad = useMemo(() => new Set(crownClashes(p, s)), [p, s]);
  /** Squares the crowns rule out by themselves, shown faintly so nobody has to mark them */
  const out = useMemo(() => new Set(s.flatMap((v, i) => (v === 2 ? crownSees(p, i) : []))), [p, s]);
  const drag = useRef<{ from: number; to: 0 | 1; state: CrownState; moved: boolean; changed: boolean } | null>(null);
  const tap = (i: number) => {
    // Straight to a crown on a square that is ruled out already would be a mistake, but it is the player's to make
    const v = ((s[i]! + 1) % 3) as 0 | 1 | 2;
    audioManager.playSfx(v === 1 ? 'pencil' : v === 2 ? 'crown-set' : 'rub');
    onChange(s.map((c, k) => (k === i ? v : c)));
  };
  const down = (e: React.PointerEvent) => {
    const i = cells.at(e);
    if (!active || i < 0 || e.button !== 0) return;
    audioManager.unlock();
    cells.ref.current!.setPointerCapture(e.pointerId);
    cells.crossed(e);
    drag.current = { from: i, to: s[i] === 1 ? 0 : 1, state: s, moved: false, changed: false };
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    for (const i of cells.crossed(e)) {
      if (!d.moved && i === d.from) continue;
      // Dragging draws a trail of crosses, or wipes one away
      for (const c of d.moved ? [i] : [d.from, i]) {
        if (d.state[c] === 2 || d.state[c] === d.to) { d.moved = true; continue; }
        const next = d.state.map((v, k) => (k === c ? d.to : v));
        audioManager.playSfx(d.to ? 'pencil' : 'rub', 1.1);
        onChange(next, d.changed);
        d.changed = true;
        d.state = next;
        d.moved = true;
      }
    }
  };
  const up = () => {
    const d = drag.current;
    drag.current = null;
    cells.release();
    if (d && !d.moved) tap(d.from);
  };
  return (
    <div ref={cells.ref} className="vt-mb-board vt-mb-crowns" role="group" aria-label="Crowns board" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; cells.release(); }} onKeyDown={gridKeyDown(n)}>
      <div className="vt-mb-grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {s.map((v, i) => {
          const a = p.areas[i]!;
          const edge = (on: boolean) => (on ? '3px' : '0.5px');
          return (
            <button
              key={i}
              type="button"
              data-cell={i}
              onClick={(e) => e.detail === 0 && active && tap(i)}
              aria-label={`${place(i, n)}, area ${a + 1}: ${v === 2 ? 'crown' : v === 1 ? 'cross' : 'open'}${bad.has(i) ? ', clashes' : ''}`}
              className={cn('vt-mb-area', bad.has(i) && 'vt-mb-bad', look.has(i) && 'vt-mb-lookat')}
              style={{
                background: AREA[a],
                borderTopWidth: edge(i >= n && p.areas[i - n] !== a), borderLeftWidth: edge(i % n > 0 && p.areas[i - 1] !== a),
                borderBottomWidth: edge(i < n * n - n && p.areas[i + n] !== a), borderRightWidth: edge(i % n < n - 1 && p.areas[i + 1] !== a),
              }}
            >
              {v === 2 ? <span className="vt-mb-pop"><CrownIcon className="h-full w-full" /></span> : v === 1 ? <span className="vt-mb-x" /> : out.has(i) ? <span className="vt-mb-x vt-mb-faint" /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
};
