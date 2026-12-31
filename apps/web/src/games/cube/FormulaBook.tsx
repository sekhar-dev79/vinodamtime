import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Wand2, X } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import {
  BEGINNER, BIG, caseOf, cubeShape, METHODS, nameTurn, OLL, ORTEGA, pairFormulas, parseFormula, PLL, ROUX_STEPS, TWO_LOOK_PLACE, TWO_LOOK_TOP,
  type CubeMethod, type Formula, type LayerTurn,
} from '@vinodam/game-magic-cube';
import { Button, cn } from '@vinodam/ui';
import { CaseIcon } from './CaseIcon';
import { CubeView, type CubeSkinId } from './CubeView';

interface Chapter { title: string; text: string; list: Formula[] }
type BookId = CubeMethod | 'big';

function chaptersOf(id: BookId): Chapter[] {
  const seven = OLL.filter((f) => f.tip.startsWith('Cross'));
  const top = { title: 'Top places (PLL)', text: 'All 21 ways to move the last pieces home.', list: PLL };
  const topSeven = { title: 'Top colour', text: 'The cross is there already, so these seven are enough.', list: seven };
  const pairs = { title: 'Pairs (F2L)', text: 'All 41 ways a pair can stand. The slot is at the front right. Look at how the pieces come together, then you will not have to learn them by heart.', list: pairFormulas() };
  switch (id) {
    case 'layers': return [{ title: 'Seven formulas', text: 'They solve every cube, in this order.', list: BEGINNER }];
    case 'cfop': return [pairs, { title: 'Top colour in two looks', text: 'Learn these ten first. The cross, then the corners.', list: TWO_LOOK_TOP }, { title: 'Top places in two looks', text: 'Six to begin with: corners, then edges.', list: TWO_LOOK_PLACE }, { title: 'Top colour (OLL)', text: 'All 57 ways the top can look.', list: OLL }, top];
    case 'roux': return [{ title: 'Pairs for the blocks', text: 'The same small moves as in CFOP put the pairs into the blocks.', list: pairFormulas() }, { title: 'Twist the corners', text: 'The edges do not matter yet.', list: TWO_LOOK_TOP.slice(3) }, { title: 'Place the corners', text: 'Side by side, or across.', list: TWO_LOOK_PLACE.slice(0, 2) }, { title: 'Last six edges', text: 'Only M and U.', list: ROUX_STEPS }];
    case 'zz': case 'petrus': return [{ ...pairs, text: 'With all edges right, only the ones with R and U come up.', list: pairFormulas().filter((f) => !/[FB]/.test(f.alg)) }, topSeven, top];
    case 'ortega': return [{ title: 'The other face', text: 'Seven ways four corners can look.', list: ORTEGA.filter((f) => f.kind === 'small-face') }, { title: 'Both layers at once', text: 'Five ways the corners can be out of place.', list: ORTEGA.filter((f) => f.kind === 'small-place') }];
    case 'big': return [
      { title: '4×4', text: 'First the middles, four of each colour. Then the edges in pairs. After that it is a 3×3, turned with the outer layers only. 2R means only the second layer from the right, Uw the two upper layers together.', list: BIG.filter((f) => f.n === 4) },
      { title: '5×5', text: 'The middles, then the edges in threes, then as a 3×3.', list: BIG.filter((f) => f.n === 5) },
    ];
  }
}
const BOOKS: ReadonlyArray<{ id: BookId; name: string; about: string }> = [...METHODS.map((m) => ({ id: m.id as BookId, name: m.id === 'ortega' ? '2×2 Ortega' : m.name, about: m.about })), { id: 'big', name: '4×4 and 5×5', about: 'Big cubes are turned into a 3×3 first. These help where a big cube gets stuck.' }];

/** Plays one formula on a small cube, letter by letter */
const Player: React.FC<{ f: Formula; skin: CubeSkinId; onUse?: (moves: LayerTurn[]) => void }> = ({ f, skin, onUse }) => {
  const n = f.n ?? 3;
  const turns = useMemo(() => parseFormula(f.alg, n), [f, n]);
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [slow, setSlow] = useState(false);
  const key = useRef(1);
  const [turned, setTurned] = useState<{ turn: LayerTurn; key: number } | null>(null);
  const states = useMemo(() => { const s = cubeShape(n); return turns.reduce((all, t) => [...all, s.turn(all[all.length - 1]!, t)], [caseOf(f)]); }, [f, n, turns]);
  const go = (to: number) => {
    const next = Math.max(0, Math.min(turns.length, to));
    setTurned(next === at + 1 ? { turn: turns[at]!, key: ++key.current } : null);
    setAt(next);
  };
  const goRef = useRef(go);
  goRef.current = go;
  useEffect(() => {
    if (!playing) return undefined;
    if (at === turns.length) { setPlaying(false); return undefined; }
    const t = setTimeout(() => goRef.current(at + 1), (at === 0 ? 700 : 0) + (slow ? 1100 : 560));
    return () => clearTimeout(t);
  }, [playing, at, slow, turns.length]);
  const small = 'inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-white hover:bg-white/20 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';
  return (
    <div className="space-y-3">
      <div className="mx-auto w-full max-w-[300px]"><CubeView key={f.id} n={n} stickers={states[at]!} turned={turned} skin={skin} canTurn={false} turnMs={slow ? 420 : 260} zooms /></div>
      <p className="vt-alg" aria-label={f.alg}>{turns.map((t, i) => <button key={i} type="button" data-on={i === at - 1 || undefined} data-past={i < at - 1 || undefined} onClick={() => { setPlaying(false); go(i + 1); }}>{nameTurn(t, n)}</button>)}</p>
      <div className="flex items-center justify-center gap-2">
        <button type="button" className={small} onClick={() => { go(0); setPlaying(true); }} aria-label="Start again"><RotateCcw className="h-5 w-5" /></button>
        <button type="button" className={small} disabled={at === 0} onClick={() => { setPlaying(false); go(at - 1); }} aria-label="One turn back"><ChevronLeft className="h-6 w-6" /></button>
        <button type="button" className="vt-btn flex h-14 w-16 items-center justify-center" onClick={() => { audioManager.unlock(); if (!playing && at === turns.length) go(0); setPlaying(!playing); }} aria-label={playing ? 'Pause' : 'Play'}>{playing ? <Pause className="h-7 w-7 fill-current" /> : <Play className="h-7 w-7 fill-current" />}</button>
        <button type="button" className={small} disabled={at === turns.length} onClick={() => { setPlaying(false); go(at + 1); }} aria-label="One turn on"><ChevronRight className="h-6 w-6" /></button>
        <button type="button" className={cn(small, 'w-14 text-sm font-extrabold')} aria-pressed={slow} onClick={() => setSlow(!slow)}>{slow ? 'Slow' : '1×'}</button>
      </div>
      {onUse && <Button className="w-full" variant="secondary" onClick={() => onUse(turns)}><Wand2 className="h-4 w-4" /> Do it on my cube</Button>}
    </div>
  );
};

/** Every method with its steps and formulas. Tap one to see it done. */
export const FormulaBook: React.FC<{ skin: CubeSkinId; start: BookId; n: number; onClose: () => void; onUse?: (moves: LayerTurn[]) => void }> = ({ skin, start, n, onClose, onUse }) => {
  const [book, setBook] = useState<BookId>(start);
  const [open, setOpen] = useState<Formula | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const info = BOOKS.find((x) => x.id === book)!;
  const method = METHODS.find((m) => m.id === book);
  const chapters = useMemo(() => chaptersOf(book), [book]);
  useEffect(() => { top.current?.scrollTo({ top: 0 }); setOpen(null); }, [book]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); if (open) setOpen(null); else onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);
  return (
    <div className="vt-book" role="dialog" aria-modal="true" aria-label="Formulas">
      <div className="vt-book-head">
        {open ? <button type="button" onClick={() => setOpen(null)} className="vt-book-back"><ChevronLeft className="h-5 w-5" /> All formulas</button> : <h2 className="vt-heading text-2xl font-extrabold text-white">Formulas</h2>}
        <button type="button" onClick={onClose} aria-label="Close" className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 hover:bg-white/20"><X className="h-5 w-5" /></button>
      </div>
      {open ? (
        <div className="vt-book-body">
          <div className="mx-auto max-w-md space-y-3">
            <div className="text-center"><h3 className="vt-heading text-2xl font-extrabold text-[var(--vt-primary)]">{open.name}</h3><p className="text-balance font-semibold leading-snug">{open.tip}</p></div>
            <Player key={open.id} f={open} skin={skin} onUse={onUse && (open.n ?? 3) === n ? onUse : undefined} />
          </div>
        </div>
      ) : (
        <>
          <div role="group" aria-label="Method" className="vt-book-tabs">{BOOKS.map((x) => <button key={x.id} type="button" aria-pressed={x.id === book} onClick={() => setBook(x.id)}>{x.name}</button>)}</div>
          <div ref={top} className="vt-book-body space-y-6">
            <div className="mx-auto max-w-2xl">
              <p className="font-semibold leading-snug">{info.about}</p>
              {method && <ol className="vt-book-steps">{method.steps.map(([title, text]) => <li key={title}><b>{title}.</b> {text}</li>)}</ol>}
            </div>
            {chapters.map((c) => (
              <section key={c.title}>
                <h3 className="vt-heading text-xl font-extrabold text-[var(--vt-primary)]">{c.title}</h3>
                <p className="mb-2 max-w-2xl text-sm font-semibold text-[var(--vt-fg-muted)]">{c.text}</p>
                <div className="vt-book-grid">
                  {c.list.map((f) => (
                    <button key={`${c.title}${f.id}`} type="button" onClick={() => { audioManager.unlock(); setOpen(f); }} className="vt-book-card">
                      <CaseIcon f={f} skin={skin} className="h-[74px] w-[74px] shrink-0" />
                      <span className="min-w-0"><b className="block text-white">{f.name}</b><span className="vt-book-alg">{f.alg}</span></span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
            <p className="pb-4 text-sm font-semibold text-[var(--vt-fg-muted)]">R, L, U, D, F and B are the right, left, upper, lower, front and back side, turned clockwise as you look at them. An apostrophe turns the other way, a 2 turns twice. Small letters take two layers along. M is the middle ring, x and y turn the whole cube.</p>
          </div>
        </>
      )}
    </div>
  );
};
