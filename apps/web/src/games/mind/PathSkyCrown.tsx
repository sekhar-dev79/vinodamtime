import React, { useEffect, useMemo, useRef, useState } from 'react';
import { audioManager } from '@vinodam/audio';
import {
  crownClashes, crownSees, extendPath, neighbours, skyFaults,
  type CrownPuzzle, type CrownState, type PathPuzzle, type PathState, type SkyFault, type SkyPuzzle, type SkyState,
} from '@vinodam/game-mind';
import { cn } from '@vinodam/ui';
import { gridKeyDown } from '../DuelTable';
import { CrownIcon, MoonIcon, place, SunIcon, useCells } from './grid';
import { Ribbon, type RibbonLook } from './ribbon';
import type { MindBoardProps } from './types';

/* One Path */

const PATH_LOOK: RibbonLook = { tones: [[255, 138, 76], [240, 82, 140], [124, 92, 255]], wide: 0.5, tint: 0.34, head: true };

/** Squares, walls and numbers stay put while the line moves, so they are drawn once */
const PathFloor = React.memo<{ p: PathPuzzle }>(({ p }) => {
  const n = p.size;
  return (
    <svg viewBox={`0 0 ${n} ${n}`} className="absolute inset-0 h-full w-full" aria-hidden="true">
      {p.numbers.map((_, c) => <rect key={c} x={(c % n) + 0.035} y={Math.floor(c / n) + 0.035} width={0.93} height={0.93} rx={0.15} className="vt-mb-slab" />)}
    </svg>
  );
});
PathFloor.displayName = 'PathFloor';
const PathMarks = React.memo<{ p: PathPuzzle; reached: number }>(({ p, reached }) => {
  const n = p.size;
  return (
    <svg viewBox={`0 0 ${n} ${n}`} className="absolute inset-0 h-full w-full" aria-hidden="true">
      {p.walls.map((w) => {
        const [a, b] = [Math.floor(w / 1000), w % 1000];
        const [x, y] = [(a % n) + 0.5, Math.floor(a / n) + 0.5];
        return b === a + 1 ? <line key={w} x1={x + 0.5} x2={x + 0.5} y1={y - 0.44} y2={y + 0.44} className="vt-mb-wall" /> : <line key={w} x1={x - 0.44} x2={x + 0.44} y1={y + 0.5} y2={y + 0.5} className="vt-mb-wall" />;
      })}
      {p.numbers.map((k, c) => k > 0 && (
        <g key={c} transform={`translate(${(c % n) + 0.5} ${Math.floor(c / n) + 0.5})`}>
          <circle cy={0.035} r={0.335} fill="rgba(0,0,0,0.45)" />
          <circle r={0.33} fill={k <= reached ? '#FFFFFF' : '#171327'} stroke={k <= reached ? '#171327' : k === reached + 1 ? '#FFD66B' : 'rgba(255,255,255,0.55)'} strokeWidth={0.045} />
          <text y={0.012} textAnchor="middle" dominantBaseline="central" fontSize={k > 9 ? 0.33 : 0.4} fontWeight={800} fill={k <= reached ? '#171327' : '#fff'}>{k}</text>
        </g>
      ))}
    </svg>
  );
});
PathMarks.displayName = 'PathMarks';

export const PathBoard: React.FC<MindBoardProps<PathPuzzle, PathState>> = ({ p, s, look, active, onChange, say }) => {
  const n = p.size;
  const near = useMemo(() => neighbours(n, n), [n]);
  const box = useRef<HTMLDivElement>(null);
  const pull = useRef<(to: number | null, far: number) => void>(() => {});
  const drag = useRef<{ line: PathState; fresh: boolean; at: DOMRect; x: number; y: number } | null>(null);
  const head = s[s.length - 1]!;
  const reached = useMemo(() => s.reduce((m, k) => Math.max(m, p.numbers[k]!), 0), [s, p]);

  const go = (line: PathState, to: number, same: boolean): PathState => {
    const next = extendPath(p, line, to);
    if (next === line) return line;
    if (next.length > line.length) audioManager.playSfx(p.numbers[to] ? 'path-number' : 'path-step', 0.8 + (next.length / (n * n)) * 0.9);
    onChange(next, same);
    return next;
  };
  /** The squares between the end of the line and another one: straight along, or round one corner. Nothing when the way is shut. */
  const wayTo = (line: PathState, to: number): number[] => {
    const h = line[line.length - 1]!;
    const [hx, hy, x, y] = [h % n, Math.floor(h / n), to % n, Math.floor(to / n)];
    const walk = (cells: number[]) => { let l = line; for (const c of cells) { const next = extendPath(p, l, c); if (next.length <= l.length) return []; l = next; } return cells; };
    if (hx === x || hy === y) {
      const [dx, dy] = [Math.sign(x - hx), Math.sign(y - hy)];
      return walk(Array.from({ length: Math.max(Math.abs(x - hx), Math.abs(y - hy)) }, (_, i) => (hy + dy * (i + 1)) * n + hx + dx * (i + 1)));
    }
    if (Math.abs(hx - x) > 1 || Math.abs(hy - y) > 1) return [];
    const across = walk([hy * n + x, to]);
    return across.length ? across : walk([y * n + hx, to]);
  };
  const spot = (e: React.PointerEvent, r: DOMRect): [number, number] => [((e.clientX - r.left) / r.width) * n, ((e.clientY - r.top) / r.height) * n];
  /** Takes the line to where the finger is, then lets its end lean the rest of the way */
  const follow = (x: number, y: number) => {
    const d = drag.current!;
    const steps = Math.max(1, Math.ceil(Math.hypot(x - d.x, y - d.y) / 0.2));
    for (let i = 1; i <= steps; i++) {
      const [px, py] = [d.x + ((x - d.x) * i) / steps, d.y + ((y - d.y) * i) / steps];
      if (px < 0 || py < 0 || px >= n || py >= n) continue;
      const c = Math.floor(py) * n + Math.floor(px);
      const at = d.line.indexOf(c);
      if (at === d.line.length - 1) continue;
      // Back over the line only on purpose: one square at a time, or right through the middle of an older one
      const back = at >= 0;
      if (back && at < d.line.length - 2 && Math.hypot(px % 1 - 0.5, py % 1 - 0.5) > 0.26) continue;
      for (const to of back ? [c] : wayTo(d.line, c)) {
        const next = go(d.line, to, !d.fresh);
        if (next !== d.line) { d.line = next; d.fresh = false; }
      }
    }
    d.x = x;
    d.y = y;
    const h = d.line[d.line.length - 1]!;
    const [dx, dy] = [x - (h % n) - 0.5, y - Math.floor(h / n) - 0.5];
    const to = Math.abs(dx) > Math.abs(dy) ? h + Math.sign(dx) : h + Math.sign(dy) * n;
    const free = near[h]!.includes(to) && (to === d.line[d.line.length - 2] || (!d.line.includes(to) && extendPath(p, d.line, to) !== d.line));
    // The board draws the new squares first, then the end leans on from there
    const far = Math.min(0.5, Math.max(Math.abs(dx), Math.abs(dy)));
    requestAnimationFrame(() => { if (drag.current === d) pull.current(free ? to : null, far); });
  };
  const down = (e: React.PointerEvent) => {
    if (!active || e.button !== 0) return;
    audioManager.unlock();
    box.current!.setPointerCapture(e.pointerId);
    const at = box.current!.getBoundingClientRect();
    const [x, y] = spot(e, at);
    const c = Math.floor(y) * n + Math.floor(x);
    drag.current = { line: s, fresh: true, at, x: (head % n) + 0.5, y: Math.floor(head / n) + 0.5 };
    const d = drag.current;
    for (const to of s.includes(c) ? [c] : wayTo(s, c)) { const next = go(d.line, to, !d.fresh); if (next === d.line) break; d.line = next; d.fresh = false; }
    if (d.line === s && c !== head && p.numbers[c]! > reached + 1 && near[head]!.includes(c)) say(`${reached + 1} comes next`);
    d.x = x;
    d.y = y;
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d && active) follow(...spot(e, d.at));
  };
  const up = () => { drag.current = null; pull.current(null, 0); };
  const keys = (e: React.KeyboardEvent) => {
    const step = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!active || !step) return;
    e.preventDefault();
    if (near[head]!.includes(head + step)) go(s, head + step, false);
  };
  return (
    <div ref={box} className="vt-mb-board" tabIndex={active ? 0 : -1} role="application" aria-label={`A grid of ${n} by ${n}. Arrow keys draw the line.`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={keys}>
      <PathFloor p={p} />
      <Ribbon size={n} line={s} look={PATH_LOOK} whole={n * n} pull={pull} />
      <PathMarks p={p} reached={reached} />
      {[...look].map((c) => <span key={c} className="vt-mb-ring" style={{ left: `${((c % n) / n) * 100}%`, top: `${(Math.floor(c / n) / n) * 100}%`, width: `${100 / n}%`, height: `${100 / n}%` }} />)}
    </div>
  );
};

/* Sun and Moon */

/** Two taps make a moon, so a line is judged only once the finger has rested this long */
const JUDGE_MS = 650;

export const SkyBoard: React.FC<MindBoardProps<SkyPuzzle, SkyState>> = ({ p, s, look, active, onChange, say }) => {
  const n = p.size;
  const [faults, setFaults] = useState<SkyFault[]>([]);
  const told = useRef('');
  useEffect(() => {
    const now = skyFaults(p, s);
    // Putting a line right shows at once
    setFaults((was) => was.filter((f) => now.some((x) => x.text === f.text)));
    if (now.length === 0) { told.current = ''; return undefined; }
    const t = setTimeout(() => {
      setFaults(now);
      const news = now.find((f) => !told.current.includes(f.text));
      if (news) { say(news.text); audioManager.playSfx('error'); }
      told.current = now.map((f) => f.text).join('|');
    }, JUDGE_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p, s]);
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
            aria-label={`${place(i, n)}: ${v === 1 ? 'sun' : v === 2 ? 'moon' : 'empty'}${p.given[i] ? ', fixed' : ''}${faults.some((f) => f.at === (f.row ? Math.floor(i / n) : i % n)) ? ', in a line that is wrong' : ''}`}
            className={cn('vt-mb-cell vt-mb-sky', v === 1 && 'vt-mb-day', v === 2 && 'vt-mb-night', p.given[i]! > 0 && 'vt-mb-given', look.has(i) && 'vt-mb-lookat')}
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
      {faults.map((f) => (
        <span key={`${f.row}-${f.at}`} className="vt-mb-fault" aria-hidden="true" style={f.row ? { left: 0, right: 0, top: `${(f.at / n) * 100}%`, height: `${100 / n}%` } : { top: 0, bottom: 0, left: `${(f.at / n) * 100}%`, width: `${100 / n}%` }} />
      ))}
    </div>
  );
};

/* Crowns */

const AREA = ['#F98C7E', '#FFC45C', '#93D17B', '#6CBDF0', '#B594F7', '#FF9FD0', '#56CDB4', '#D8AE7C', '#AEBBCB', '#EFE267'];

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
          const edge = (on: boolean) => (on ? 'clamp(2px, 0.85cqw, 4px)' : '0.5px');
          return (
            <button
              key={i}
              type="button"
              data-cell={i}
              onClick={(e) => e.detail === 0 && active && tap(i)}
              aria-label={`${place(i, n)}, area ${a + 1}: ${v === 2 ? 'crown' : v === 1 ? 'cross' : 'open'}${bad.has(i) ? ', clashes' : ''}`}
              className={cn('vt-mb-area', bad.has(i) && 'vt-mb-bad', look.has(i) && 'vt-mb-lookat')}
              style={{
                backgroundColor: AREA[a],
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
