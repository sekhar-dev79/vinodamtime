import React, { useMemo, useRef, useState } from 'react';
import { audioManager } from '@vinodam/audio';
import {
  addWord, clueIn, layPatch, lengthsLeft, mergeOf, mergeTiles, neighbours, patchCells, patchOk, stepWord, wordAt,
  type Patch, type QuiltPuzzle, type QuiltState, type SumPuzzle, type SumState, type SumTile, type WordPuzzle, type WordState,
} from '@vinodam/game-mind';
import { cn } from '@vinodam/ui';
import { gridKeyDown } from '../DuelTable';
import { place, useCells } from './grid';
import { Ribbon, type RibbonLook } from './ribbon';
import type { MindBoardProps } from './types';

/* Sum Up */

const TILE = ['#F6E7C8', '#FFD28A', '#FFB05C', '#FF8A5B', '#F2648B', '#C65BD6', '#8A63F0', '#5B7DF5', '#3AA6E8', '#25B7A8', '#4DB85A'];
const toneOf = (n: number) => TILE[Math.min(TILE.length - 1, Math.floor(Math.log2(n)))]!;

export const SumBoard: React.FC<MindBoardProps<SumPuzzle, SumState>> = ({ p, s, look, active, onChange, say }) => {
  const { w, h } = p;
  const cells = useCells(w, h);
  const near = useMemo(() => neighbours(w, h), [w, h]);
  const [picked, setPicked] = useState<number | null>(null);
  const [pull, setPull] = useState<{ from: number; dx: number; dy: number } | null>(null);
  const grab = useRef<{ from: number; x: number; y: number; moved: boolean } | null>(null);
  const partners = (i: number) => near[i]!.filter((c) => s[c] && mergeOf(s[i]!, s[c]!) !== null);

  const merge = (from: number, to: number) => {
    setPicked(null);
    setPull(null);
    const next = mergeTiles(s, { from, to });
    if (next === s) {
      audioManager.playSfx('error');
      const [a, b] = [s[from], s[to]];
      if (a && b) say(a.op && b.op ? 'Two helpers cannot be joined' : `${a.n} and ${b.n} are not the same`);
      return;
    }
    audioManager.playSfx('sum-merge', 0.7 + Math.log2(next[to]!.n) * 0.09);
    onChange(next);
  };
  const tap = (i: number) => {
    if (!active) return;
    if (picked !== null && picked !== i && s[i] && near[picked]!.includes(i)) { merge(picked, i); return; }
    if (s[i]) audioManager.playSfx('tap');
    setPicked(s[i] && picked !== i ? i : null);
  };
  /** The neighbour a pull points at */
  const aim = (from: number, dx: number, dy: number): number => {
    const to = Math.abs(dx) > Math.abs(dy) ? from + Math.sign(dx) : from + Math.sign(dy) * w;
    return near[from]!.includes(to) ? to : -1;
  };
  const down = (e: React.PointerEvent) => {
    const i = cells.at(e);
    if (!active || i < 0) return;
    audioManager.unlock();
    cells.ref.current!.setPointerCapture(e.pointerId);
    grab.current = { from: i, x: e.clientX, y: e.clientY, moved: false };
  };
  const move = (e: React.PointerEvent) => {
    const g = grab.current;
    if (!g || !s[g.from]) return;
    const [dx, dy] = [e.clientX - g.x, e.clientY - g.y];
    if (!g.moved && Math.hypot(dx, dy) < 8) return;
    g.moved = true;
    const size = cells.ref.current!.getBoundingClientRect().width / w;
    const side = Math.abs(dx) > Math.abs(dy);
    const clamp = (v: number) => Math.max(-1, Math.min(1, v / size));
    setPull({ from: g.from, dx: side ? clamp(dx) : 0, dy: side ? 0 : clamp(dy) });
  };
  const up = () => {
    const g = grab.current;
    grab.current = null;
    if (!g) return;
    if (!g.moved) { tap(g.from); return; }
    const d = pull;
    setPull(null);
    if (!d || Math.max(Math.abs(d.dx), Math.abs(d.dy)) < 0.42) return;
    const to = aim(d.from, d.dx, d.dy);
    if (to >= 0 && s[to]) merge(d.from, to);
  };
  const keys = (e: React.KeyboardEvent) => {
    const step = { ArrowUp: -w, ArrowDown: w, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (picked !== null && step && active) {
      e.preventDefault();
      const to = picked + step;
      if (near[picked]!.includes(to) && s[to]) merge(picked, to);
      return;
    }
    gridKeyDown(w)(e as React.KeyboardEvent<HTMLElement>);
  };
  const targets = new Set(picked !== null && s[picked] ? partners(picked) : []);
  const tiles = s.flatMap((t, i) => (t ? [{ t, i }] : [])).sort((a, b) => a.t.id - b.t.id);
  return (
    <div className="vt-mb-board" style={{ aspectRatio: `${w} / ${h}`, height: 'auto' }}>
      <div ref={cells.ref} className="relative h-full w-full" role="group" aria-label="Sum Up board" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { grab.current = null; setPull(null); }} onKeyDown={keys}>
        {s.map((t, i) => (
          <button key={i} type="button" data-cell={i} onClick={(e) => e.detail === 0 && tap(i)} aria-label={`${place(i, w)}: ${t ? `${t.op ?? ''}${t.n}` : 'empty'}${targets.has(i) ? ', can be merged' : ''}`} aria-pressed={picked === i} className="vt-mb-well" style={{ left: `${((i % w) / w) * 100}%`, top: `${(Math.floor(i / w) / h) * 100}%`, width: `${100 / w}%`, height: `${100 / h}%` }} />
        ))}
        {tiles.map(({ t, i }) => {
          const d = pull?.from === i ? pull : null;
          return (
            <span key={t.id} className={cn('vt-mb-tile', d && 'vt-mb-held')} style={{ width: `${100 / w}%`, height: `${100 / h}%`, transform: `translate(${((i % w) + (d?.dx ?? 0)) * 100}%, ${(Math.floor(i / w) + (d?.dy ?? 0)) * 100}%)` }}>
              <Tile t={t} on={picked === i} target={targets.has(i)} look={look.has(i)} size={w} />
            </span>
          );
        })}
      </div>
    </div>
  );
};
const Tile: React.FC<{ t: SumTile; on: boolean; target: boolean; look: boolean; size: number }> = ({ t, on, target, look, size }) => {
  const text = `${t.op ?? ''}${t.n}`;
  return (
    <b key={text} className={cn('vt-mb-num', t.op && 'vt-mb-helper', on && 'vt-mb-on', target && 'vt-mb-target', look && 'vt-mb-lookat')} style={{ background: t.op ? undefined : toneOf(t.n), fontSize: `${(text.length > 3 ? 27 : text.length > 2 ? 34 : 44) / size}cqw` }}>{text}</b>
  );
};

/* Word Trails */

const TRAIL = ['#FF8A5B', '#3AA6E8', '#4DB85A', '#C65BD6', '#E0A100', '#F2648B', '#25B7A8', '#8A63F0', '#A97142', '#6F86A8'];

const DRAW_LOOK: RibbonLook = { tones: [[255, 244, 214], [255, 214, 107]], wide: 0.72, tint: 0, head: false };

export const WordBoard: React.FC<MindBoardProps<WordPuzzle, WordState>> = ({ p, s, look, active, onChange, say }) => {
  const n = p.size;
  const cells = useCells(n, n);
  const [line, setLine] = useState<number[]>([]);
  const live = useRef<number[] | null>(null);
  const pull = useRef<(to: number | null, far: number) => void>(() => {});
  const xy = (c: number): [number, number] => [(c % n) + 0.5, Math.floor(c / n) + 0.5];
  const step = (to: number) => {
    const was = live.current!;
    const next = stepWord(p, s, was, to);
    if (next === was) return;
    live.current = next;
    setLine(next);
    audioManager.playSfx('letter', 0.85 + next.length * 0.06);
  };
  const finish = () => {
    const done = live.current;
    live.current = null;
    setLine([]);
    cells.release();
    if (!done || done.length < 2) return;
    const r = addWord(p, s, done);
    if ('state' in r) { audioManager.playSfx('card-pair'); onChange(r.state); } else if (r.no) { audioManager.playSfx('error'); say(r.no); }
  };
  const lift = (c: number): boolean => {
    const word = s.found.find((f) => f.includes(c));
    if (!word) return false;
    audioManager.playSfx('rub');
    onChange({ ...s, found: s.found.filter((f) => f !== word) });
    return true;
  };
  const down = (e: React.PointerEvent) => {
    const c = cells.at(e);
    if (!active || c < 0) return;
    audioManager.unlock();
    cells.ref.current!.setPointerCapture(e.pointerId);
    cells.crossed(e);
    if (lift(c)) return;
    live.current = [];
    step(c);
  };
  const move = (e: React.PointerEvent) => {
    if (!live.current) return;
    cells.crossed(e).forEach(step);
    // The end of the trail leans after the finger, towards a letter it could take next
    const word = live.current;
    const h = word[word.length - 1];
    if (h === undefined) return;
    const [x, y] = cells.spot(e);
    const [dx, dy] = [x - xy(h)[0], y - xy(h)[1]];
    const to = Math.abs(dx) > Math.abs(dy) ? h + Math.sign(dx) : h + Math.sign(dy) * n;
    const free = neighbours(n, n)[h]!.includes(to) && stepWord(p, s, word, to) !== word;
    const far = Math.min(0.5, Math.max(Math.abs(dx), Math.abs(dy)));
    requestAnimationFrame(() => { if (live.current === word) pull.current(free ? to : null, far); });
  };
  /** From the keyboard a word is built letter by letter, and Enter on its last letter ends it */
  const press = (c: number) => {
    if (!active || lift(c)) return;
    live.current ??= line;
    if (live.current[live.current.length - 1] === c && live.current.length > 1) finish();
    else { step(c); }
  };
  const trails = s.found.map((f, i) => ({ f, tone: TRAIL[i % TRAIL.length]!, key: f.join() }));
  const used = new Set([...s.found.flat(), ...line]);
  const left = lengthsLeft(p, s);
  const slots = p.words.map((w) => w.text.length).sort((a, b) => a - b);
  const found = [...s.found];
  return (
    <div>
      <div ref={cells.ref} className="vt-mb-board relative" role="group" aria-label="Word Trails board" onPointerDown={down} onPointerMove={move} onPointerUp={finish} onPointerCancel={() => { live.current = null; setLine([]); cells.release(); }} onKeyDown={gridKeyDown(n)}>
        <div className="vt-mb-grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
          {p.letters.map((ch, i) => (
            <button key={i} type="button" data-cell={i} disabled={!ch} onClick={(e) => e.detail === 0 && press(i)} aria-label={ch ? `${place(i, n)}: ${ch}${s.found.some((f) => f.includes(i)) ? ', used' : ''}` : 'Stone'} className={cn('vt-mb-letter', !ch && 'vt-mb-stone', look.has(i) && 'vt-mb-lookat')} style={{ fontSize: `${52 / n}cqw` }} />
          ))}
        </div>
        <svg viewBox={`0 0 ${n} ${n}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          {trails.map(({ f, tone, key }) => (
            <g key={key} className="vt-mb-pop-svg" fill="none" strokeLinecap="round" strokeLinejoin="round">
              <polyline points={f.map((c) => `${xy(c)[0]},${xy(c)[1] + 0.045}`).join(' ')} stroke="rgba(0,0,0,0.42)" strokeWidth={0.8} />
              <polyline points={f.map((c) => xy(c).join()).join(' ')} stroke={tone} strokeWidth={0.76} />
              <polyline points={f.map((c) => `${xy(c)[0]},${xy(c)[1] - 0.24}`).join(' ')} stroke="rgba(255,255,255,0.28)" strokeWidth={0.07} />
              <circle cx={xy(f[0]!)[0]} cy={xy(f[0]!)[1]} r={0.31} stroke="rgba(255,255,255,0.75)" strokeWidth={0.045} />
            </g>
          ))}
        </svg>
        <Ribbon size={n} line={line} look={DRAW_LOOK} whole={8} pull={pull} />
        <svg viewBox={`0 0 ${n} ${n}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
          {p.letters.map((ch, c) => ch && <text key={c} x={xy(c)[0]} y={xy(c)[1] + 0.02} textAnchor="middle" dominantBaseline="central" fontSize={0.46} fontWeight={800} fill={used.has(c) ? '#17121F' : '#fff'}>{ch}</text>)}
        </svg>
      </div>
      <ul className="vt-mb-slots" data-many={slots.length > 5 || undefined} aria-label="Words to find">
        {slots.map((len, i) => {
          const at = found.findIndex((f) => f.length === len);
          const word = at >= 0 ? found.splice(at, 1)[0]! : null;
          const shown = !word && s.shown.length && left.includes(len) && p.words.find((w) => w.cells[0] === s.shown[0])?.text.length === len && slots.indexOf(len) + slots.filter((x) => x === len).length - left.filter((x) => x === len).length === i ? wordAt(p, s.shown) : '';
          return <li key={i} className={cn(word && 'vt-mb-slot-on')} aria-label={word ? wordAt(p, word) : `${len} letters`}>{Array.from({ length: len }, (_, k) => <i key={k}>{word ? p.letters[word[k]!] : shown[k] ?? ''}</i>)}</li>;
        })}
      </ul>
    </div>
  );
};

/* Quilt */

const CLOTH: React.CSSProperties[] = [
  { backgroundColor: '#E8604C', backgroundImage: 'radial-gradient(#FFD9A0 18%, transparent 20%)', backgroundSize: '16px 16px' },
  { backgroundColor: '#2C8F83', backgroundImage: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.28) 0 3px, transparent 3px 11px)' },
  { backgroundColor: '#F0B429', backgroundImage: 'conic-gradient(rgba(178,74,20,0.4) 25%, transparent 0 50%, rgba(178,74,20,0.4) 0 75%, transparent 0)', backgroundSize: '18px 18px' },
  { backgroundColor: '#4367C9', backgroundImage: 'repeating-linear-gradient(0deg, rgba(255,255,255,0.3) 0 2px, transparent 2px 9px), repeating-linear-gradient(90deg, rgba(255,255,255,0.3) 0 2px, transparent 2px 9px)' },
  { backgroundColor: '#C2477F', backgroundImage: 'radial-gradient(circle at 50% 50%, transparent 32%, rgba(255,255,255,0.45) 34% 44%, transparent 46%)', backgroundSize: '18px 18px' },
  { backgroundColor: '#6BA547', backgroundImage: 'repeating-linear-gradient(90deg, rgba(255,255,255,0.3) 0 4px, transparent 4px 12px)' },
  { backgroundColor: '#8157C9', backgroundImage: 'radial-gradient(#fff 12%, transparent 14%), radial-gradient(#FFD23F 12%, transparent 14%)', backgroundSize: '18px 18px', backgroundPosition: '0 0, 9px 9px' },
  { backgroundColor: '#D9772B', backgroundImage: 'repeating-linear-gradient(-45deg, rgba(90,30,0,0.3) 0 5px, transparent 5px 12px)' },
];

const Shape: React.FC<{ shape: 'square' | 'wide' | 'tall' | null }> = ({ shape }) => {
  const [w, h] = shape === 'square' ? [15, 15] : shape === 'wide' ? [21, 11] : shape === 'tall' ? [11, 21] : [18, 18];
  return <svg viewBox="0 0 26 26" aria-hidden="true"><rect x={13 - w / 2} y={13 - h / 2} width={w} height={h} rx="2.5" fill={shape ? 'rgba(255,255,255,0.35)' : 'none'} stroke="currentColor" strokeWidth="2.4" strokeDasharray={shape ? undefined : '3.6 3'} /></svg>;
};

export const QuiltBoard: React.FC<MindBoardProps<QuiltPuzzle, QuiltState>> = ({ p, s, look, active, onChange }) => {
  const n = p.size;
  const cells = useCells(n, n);
  const [draft, setDraft] = useState<{ a: number; b: number } | null>(null);
  const box = (r: Patch): React.CSSProperties => ({ left: `${(r.x / n) * 100}%`, top: `${(r.y / n) * 100}%`, width: `${(r.w / n) * 100}%`, height: `${(r.h / n) * 100}%` });
  const rect = draft ? layPatch(p, [], draft.a, draft.b)[0]! : null;
  const finish = (a: number, b: number) => {
    setDraft(null);
    if (a === b) {
      const on = s.find((r) => patchCells(n, r).includes(a));
      if (on) { audioManager.playSfx('rub'); onChange(s.filter((r) => r !== on)); }
      return;
    }
    audioManager.playSfx('cloth-lay', patchOk(p, layPatch(p, [], a, b)[0]!) ? 1.1 : 0.8);
    onChange(layPatch(p, s, a, b));
  };
  const down = (e: React.PointerEvent) => {
    const c = cells.at(e);
    if (!active || c < 0) return;
    audioManager.unlock();
    cells.ref.current!.setPointerCapture(e.pointerId);
    setDraft({ a: c, b: c });
  };
  const move = (e: React.PointerEvent) => {
    if (!draft || e.buttons === 0) return;
    const r = cells.ref.current!.getBoundingClientRect();
    const c = cells.at({ clientX: Math.max(r.left + 1, Math.min(r.right - 1, e.clientX)), clientY: Math.max(r.top + 1, Math.min(r.bottom - 1, e.clientY)) });
    if (c >= 0 && c !== draft.b) { audioManager.playSfx('tap'); setDraft({ a: draft.a, b: c }); }
  };
  const press = (c: number) => { if (!active) return; if (draft) finish(draft.a, c); else if (s.some((r) => patchCells(n, r).includes(c))) finish(c, c); else setDraft({ a: c, b: c }); };
  return (
    <div ref={cells.ref} className="vt-mb-board relative" role="group" aria-label="Quilt board" onPointerDown={down} onPointerMove={move} onPointerUp={() => draft && finish(draft.a, draft.b)} onPointerCancel={() => setDraft(null)} onKeyDown={gridKeyDown(n)}>
      <div className="vt-mb-grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {Array.from({ length: n * n }, (_, i) => {
          const clue = p.clues.find((c) => c.cell === i);
          return <button key={i} type="button" data-cell={i} onClick={(e) => e.detail === 0 && press(i)} aria-label={`${place(i, n)}${clue ? `: clue, ${clue.area ?? 'any'} squares, ${clue.shape ?? 'any shape'}` : ''}${s.some((r) => patchCells(n, r).includes(i)) ? ', covered' : ''}`} className={cn('vt-mb-cell', look.has(i) && 'vt-mb-lookat')} />;
        })}
      </div>
      {s.map((r) => {
        const ok = patchOk(p, r);
        const k = clueIn(p, r);
        return <span key={`${r.x},${r.y},${r.w},${r.h}`} className={cn('vt-mb-patch', !ok && 'vt-mb-patch-bad')} style={{ ...box(r), ...(ok ? CLOTH[k % CLOTH.length] : {}) }} />;
      })}
      {rect && <span className="vt-mb-draft" style={box(rect)}><b>{rect.w * rect.h}</b></span>}
      {p.clues.map((c) => (
        <span key={c.cell} className="vt-mb-clue" style={{ left: `${(((c.cell % n) + 0.5) / n) * 100}%`, top: `${((Math.floor(c.cell / n) + 0.5) / n) * 100}%`, width: `${74 / n}%`, fontSize: `${(c.area !== null && c.area > 9 ? 30 : 38) / n}cqw` }}>
          <Shape shape={c.shape} />
          {c.area !== null && <b>{c.area}</b>}
        </span>
      ))}
      {[...look].filter((c) => s.some((r) => patchCells(n, r).includes(c))).map((c) => <span key={c} className="vt-mb-ring" style={box({ x: c % n, y: Math.floor(c / n), w: 1, h: 1 })} />)}
    </div>
  );
};
