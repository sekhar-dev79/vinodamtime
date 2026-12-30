import React, { useMemo, useRef, useState } from 'react';
import { Lightbulb, Redo2, Undo2 } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import {
  applyBrainvitaMove,
  BRAINVITA_VARIANTS,
  brainvitaSolution,
  createBrainvitaState,
  getBrainvitaRating,
  getLegalBrainvitaMoves,
  redoBrainvitaMove,
  solveBrainvita,
  undoBrainvitaMove,
  type BrainvitaMove,
  type BrainvitaState,
  type BrainvitaVariant,
} from '@vinodam/game-brainvita';
import { Button, cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { GameScreen } from '../stage/GameScreen';
import { StageOptions, useStage } from '../stage/GameStage';
import { formatTenths, StageTimer } from '../stage/StageTimer';
import { gridKeyDown } from './DuelTable';
import { brainvitaLesson } from './lessons/build';
import { Lesson } from './solo/SoloDuels';

type MarbleColor = 'sky' | 'amber' | 'ruby' | 'pearl' | 'mint';
type BrainvitaBoardId = 'emerald' | 'teak' | 'galaxy' | 'marble' | 'royal';

const BRAINVITA_BOARDS: Record<
  BrainvitaBoardId,
  { label: string; swatch: string; isDark: boolean; bg: string; border: string; holeBg: string; holeBorder: string }
> = {
  emerald: {
    label: 'Emerald',
    swatch: '#065F46',
    isDark: true,
    bg: 'radial-gradient(circle at 42% 35%, #166534 0%, #064E3B 68%, #022C22 100%)',
    border: '#B45309',
    holeBg: 'rgba(0,0,0,0.48)',
    holeBorder: 'rgba(6,78,59,0.85)',
  },
  teak: {
    label: 'Teak',
    swatch: '#854D27',
    isDark: false,
    bg: 'radial-gradient(circle at 40% 35%, #D6A568 0%, #9E6A37 68%, #5D3616 100%)',
    border: '#451A03',
    holeBg: 'rgba(42,19,5,0.52)',
    holeBorder: 'rgba(69,26,3,0.45)',
  },
  galaxy: {
    label: 'Midnight',
    swatch: '#1E1B4B',
    isDark: true,
    bg: 'radial-gradient(circle at 38% 32%, #312E81 0%, #0F172A 68%, #020617 100%)',
    border: '#38BDF8',
    holeBg: 'rgba(2,6,23,0.72)',
    holeBorder: 'rgba(56,189,248,0.35)',
  },
  marble: {
    label: 'Ivory',
    swatch: '#E2E8F0',
    isDark: false,
    bg: 'radial-gradient(circle at 40% 35%, #FFFFFF 0%, #E2E8F0 68%, #94A3B8 100%)',
    border: '#475569',
    holeBg: 'rgba(15,23,42,0.22)',
    holeBorder: 'rgba(71,85,105,0.45)',
  },
  royal: {
    label: 'Royal',
    swatch: '#881337',
    isDark: true,
    bg: 'radial-gradient(circle at 42% 35%, #9F1239 0%, #4C0519 72%, #290310 100%)',
    border: '#D4AF37',
    holeBg: 'rgba(0,0,0,0.48)',
    holeBorder: 'rgba(212,175,55,0.38)',
  },
};

const BRAINVITA_BOARD_IDS = Object.keys(BRAINVITA_BOARDS) as BrainvitaBoardId[];
const BRAINVITA_BOARD_OPTIONS = BRAINVITA_BOARD_IDS.map((id) => ({
  id,
  label: BRAINVITA_BOARDS[id].label,
  swatch: BRAINVITA_BOARDS[id].swatch,
  isDark: BRAINVITA_BOARDS[id].isDark,
}));

const MARBLE_STYLES: Record<MarbleColor, { label: string; grad: string; rimDark: string; rimLight: string }> = {
  sky: { label: 'Ocean', grad: 'radial-gradient(circle at 32% 28%, #E0F2FE 0%, #0EA5E9 45%, #075985 100%)', rimDark: '#BAE6FD', rimLight: '#0369A1' },
  amber: { label: 'Gold', grad: 'radial-gradient(circle at 32% 28%, #FEF9C3 0%, #F59E0B 48%, #92400E 100%)', rimDark: '#FEF08A', rimLight: '#78350F' },
  ruby: { label: 'Ruby', grad: 'radial-gradient(circle at 32% 28%, #FFE4E6 0%, #E11D48 48%, #881337 100%)', rimDark: '#FECDD3', rimLight: '#881337' },
  pearl: { label: 'Pearl', grad: 'radial-gradient(circle at 32% 28%, #FFFFFF 0%, #CBD5E1 52%, #475569 100%)', rimDark: '#FFFFFF', rimLight: '#334155' },
  mint: { label: 'Mint', grad: 'radial-gradient(circle at 32% 28%, #ECFDF5 0%, #34D399 48%, #047857 100%)', rimDark: '#A7F3D0', rimLight: '#065F46' },
};

/** On the triangle every row starts half a hole further left than the one above */
const shiftOf = (row: number, size: number, tri: boolean) => (tri ? (size - 1 - row) / 2 : 0);

/** How far the holes must stay from the rim, so that every shape fits the round board */
function insetOf(rows: readonly string[], tri: boolean): number {
  const mid = (rows.length - 1) / 2;
  let far = 0;
  rows.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== ' ') far = Math.max(far, Math.hypot(r - mid, c + shiftOf(r, rows.length, tri) - mid)); }));
  return Math.max(7.5, 50 - (40.5 * (rows.length / 2)) / (far + 0.42));
}

/** A small drawing of each start, which says more than its name */
const Starter: React.FC<{ v: (typeof BRAINVITA_VARIANTS)[number]; on: boolean; onPick: () => void }> = ({ v, on, onPick }) => (
  <button type="button" aria-pressed={on} onClick={onPick} className={cn('vt-bv-pick', on && 'vt-bv-pick-on')}>
    <svg viewBox={`-0.6 -0.6 ${v.rows.length + 0.2} ${v.rows.length + 0.2}`} aria-hidden="true">
      {v.rows.flatMap((row, y) => [...row].map((ch, x) => ch === ' ' ? null : <circle key={`${x}${y}`} cx={x + shiftOf(y, v.rows.length, v.tri)} cy={y} r={ch === 'X' ? 0.4 : 0.2} fill={ch === 'X' ? 'currentColor' : 'rgba(255,255,255,0.35)'} />))}
    </svg>
    <span>{v.name}<b>{v.marbles}</b></span>
  </button>
);

/** Boards that lie on a solution found earlier, so following the hints is instant */
const onTheWay = new Map<string, BrainvitaMove>();

/** Finds the way on, or how far to go back to find one again */
function lookAhead(state: BrainvitaState): { move?: BrainvitaMove; text: string } {
  const key = (s: BrainvitaState) => `${s.variant}${s.board.join()}`;
  // The written solution of this board is known from the start
  if (!onTheWay.has(key(createBrainvitaState(state.variant)))) {
    let s = createBrainvitaState(state.variant);
    for (const m of brainvitaSolution(state.variant)) {
      onTheWay.set(key(s), m);
      s = applyBrainvitaMove(s, m);
    }
  }
  const found = onTheWay.has(key(state)) ? null : solveBrainvita(state.board, state.size, state.size > 7 ? 900_000 : 2_400_000, state.tri);
  if (Array.isArray(found)) {
    let s = state;
    for (const m of found) {
      onTheWay.set(key(s), m);
      s = applyBrainvitaMove(s, m);
    }
  }
  const move = onTheWay.get(key(state));
  if (move) return { move, text: 'This keeps one marble within reach' };
  const now = found;
  let back = state;
  for (let n = 1; n <= state.played.length && n <= 12; n++) {
    back = undoBrainvitaMove(back);
    if (onTheWay.has(key(back)) || Array.isArray(solveBrainvita(back.board, back.size, 160_000, back.tri))) {
      return { text: `${now === 'none' ? 'One marble is out of reach from here' : 'I cannot see a way from here'}. Take back ${n === 1 ? 'one jump' : `${n} jumps`} and it opens up again` };
    }
  }
  return { text: now === 'none' ? 'One marble is out of reach from here' : 'I cannot see a sure way from here' };
}

type Skin = (typeof BRAINVITA_BOARDS)[BrainvitaBoardId];
type Marble = (typeof MARBLE_STYLES)[MarbleColor];

/** The board as it stands. What a finger may do with it is added by the game. */
const BrainvitaBoard: React.FC<{
  state: BrainvitaState;
  skin: Skin;
  marble: Marble;
  picked?: number | null;
  drag?: { x: number; y: number } | null;
  movable?: ReadonlySet<number>;
  targets?: ReadonlySet<number>;
  hint?: BrainvitaMove;
  gridRef?: React.Ref<HTMLDivElement>;
  gridProps?: React.HTMLAttributes<HTMLDivElement>;
  onTap?: (idx: number) => void;
}> = ({ state, skin, marble, picked: selected = null, drag, movable = NONE, targets = NONE, hint, gridRef, gridProps, onTap }) => {
  const { size, tri } = state;
  const info = BRAINVITA_VARIANTS.find((v) => v.id === state.variant)!;
  const inset = insetOf(info.rows, tri);
  const last = state.played[state.played.length - 1];
  const marbleLook = { background: marble.grad, borderColor: skin.isDark ? marble.rimDark : marble.rimLight };
  const rowOf = (i: number) => Math.floor(i / size);
  const xOf = (i: number) => (i % size) + shiftOf(rowOf(i), size, tri);
  return (
    <div className="vt-split-board vt-bv-board relative aspect-square rounded-full border-[6px] shadow-2xl" style={{ background: skin.bg, borderColor: skin.border }}>
      {/* The groove round the rim, where the marbles you have taken collect */}
      <div className="absolute inset-[1.5%] rounded-full" style={{ boxShadow: `inset 0 0 0 1px ${skin.holeBorder}, inset 0 3px 10px rgba(0,0,0,0.45)` }} aria-hidden="true">
        <div className="absolute inset-[6.5%] rounded-full" style={{ background: skin.bg, boxShadow: `0 0 0 1px ${skin.holeBorder}, 0 -2px 6px rgba(0,0,0,0.3)` }} />
        {state.played.map((_, i) => {
          const angle = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(24, info.marbles);
          return (
            <span
              key={i}
              className="vt-tile-pop absolute h-[5.2%] w-[5.2%] rounded-full border"
              style={{ ...marbleLook, left: `${50 + 46.7 * Math.cos(angle) - 2.6}%`, top: `${50 + 46.7 * Math.sin(angle) - 2.6}%` }}
            />
          );
        })}
      </div>
      <div
        ref={gridRef}
        className="absolute grid touch-none select-none"
        style={{ inset: `${inset}%`, gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
        {...gridProps}
        role="group"
        aria-label="Brainvita board"
      >
        {state.board.map((c, idx) => {
          if (c === -1) return <button key={idx} type="button" data-cell={idx} disabled tabIndex={-1} aria-hidden="true" className="aspect-square" />;
          const picked = selected === idx;
          const landed = last?.to === idx;
          const hinted = hint?.from === idx || hint?.to === idx;
          const shift = shiftOf(rowOf(idx), size, tri);
          return (
            <button
              key={idx}
              type="button"
              data-cell={idx}
              // Marbles that can move answer to the pointer; the rest, and the keyboard, to the click
              onClick={(e) => (e.detail === 0 || !movable.has(idx)) && onTap?.(idx)}
              aria-label={`Row ${Math.floor(idx / size) + 1}, column ${(idx % size) + 1}: ${c === 1 ? 'marble' : 'hole'}${targets.has(idx) ? ', can land here' : movable.has(idx) ? ', can jump' : ''}`}
              style={shift ? { transform: `translateX(${shift * 100}%)` } : undefined}
              className={cn('relative flex aspect-square items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white', picked && 'z-20')}
            >
              <span className={cn('absolute inset-[9%] rounded-full border shadow-inner', targets.has(idx) && 'vt-target-pulse', hinted && 'ring-4 ring-amber-300')} style={{ backgroundColor: skin.holeBg, borderColor: skin.holeBorder }} />
              {c === 1 && (
                <span
                  key={landed ? `j${state.played.length}` : 'm'}
                  className={cn('pointer-events-none absolute inset-0 flex items-center justify-center', landed && !picked && 'vt-marble-jump')}
                  style={{
                    '--glide-x': landed ? `${(xOf(last.from) - xOf(idx)) * 100}%` : undefined,
                    '--glide-y': landed ? `${(rowOf(last.from) - rowOf(idx)) * 100}%` : undefined,
                    transform: picked && drag ? `translate(${drag.x}px, ${drag.y}px)` : undefined,
                  } as React.CSSProperties}
                >
                  <span
                    className={cn('h-[80%] w-[80%] rounded-full border shadow-[0_3px_5px_rgba(0,0,0,0.45)] transition-[transform,box-shadow] duration-150', picked && 'scale-[1.18] shadow-[0_10px_14px_rgba(0,0,0,0.5)] ring-2 ring-amber-300')}
                    style={marbleLook}
                  />
                </span>
              )}
              {last?.over === idx && c === 0 && <span key={`t${state.played.length}`} className="vt-marble-taken pointer-events-none absolute inset-[10%] rounded-full border" style={marbleLook} />}
            </button>
          );
        })}
      </div>
    </div>
  );
};
const NONE: ReadonlySet<number> = new Set();

export const BrainvitaGameView: React.FC = () => {
  const stage = useStage();
  const [boardId, setBoardId] = useBoardTheme<BrainvitaBoardId>('vt_brainvita_board_v1', BRAINVITA_BOARD_IDS, 'emerald');
  const [variant, setVariant] = useState<BrainvitaVariant>('english');
  const [marbleColor, setMarbleColor] = useBoardTheme<MarbleColor>('vt_brainvita_marbles_v1', Object.keys(MARBLE_STYLES) as MarbleColor[], 'sky');
  const [state, setState] = useState(() => createBrainvitaState('english'));
  const [selected, setSelected] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const [hint, setHint] = useState<{ move?: BrainvitaMove; text: string } | null>(null);
  const [helped, setHelped] = useState(false);
  const [finalMs, setFinalMs] = useState(0);
  const boardRef = useRef<HTMLDivElement>(null);
  const grab = useRef<{ from: number; x: number; y: number; was: boolean; moved: boolean } | null>(null);
  const { size } = state;

  const legal = useMemo(() => (state.completed ? [] : getLegalBrainvitaMoves(state.board, size, state.tri)), [state, size]);
  const movable = useMemo(() => new Set(legal.map((m) => m.from)), [legal]);
  const targets = new Set(legal.filter((m) => m.from === selected).map((m) => m.to));

  const show = (next: BrainvitaState) => {
    setState(next);
    setSelected(null);
    setDrag(null);
    setHint(null);
  };
  const reset = (v: BrainvitaVariant = variant) => {
    setVariant(v);
    setHelped(false);
    show(createBrainvitaState(v));
  };
  const jump = (from: number, to: number) => {
    const next = applyBrainvitaMove(state, { from, to });
    if (next === state) return;
    if (next.completed) setFinalMs(stage.clockMs());
    audioManager.playSfx(next.won ? 'winner' : 'marble-jump', 0.9 + Math.random() * 0.2);
    show(next);
  };

  const tap = (idx: number) => {
    if (!stage.active || state.completed) return;
    if (selected !== null && targets.has(idx)) jump(selected, idx);
    else if (movable.has(idx)) {
      audioManager.playSfx('marble-lift');
      setSelected(idx === selected ? null : idx);
    } else {
      if (state.board[idx] === 1) audioManager.playSfx('error');
      setSelected(null);
    }
  };
  const cell = () => boardRef.current!.getBoundingClientRect().width / size;

  const onPointerDown = (e: React.PointerEvent) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-cell]');
    const idx = el ? Number(el.dataset.cell) : -1;
    if (!stage.active || !movable.has(idx)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    grab.current = { from: idx, x: e.clientX, y: e.clientY, was: selected === idx, moved: false };
    if (selected !== idx) audioManager.playSfx('marble-lift');
    setSelected(idx);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const g = grab.current;
    if (!g) return;
    const x = e.clientX - g.x;
    const y = e.clientY - g.y;
    if (!g.moved && Math.hypot(x, y) < 6) return;
    g.moved = true;
    setDrag({ x, y });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const g = grab.current;
    grab.current = null;
    if (!g) return;
    setDrag(null);
    if (!g.moved) {
      if (g.was) setSelected(null);
      return;
    }
    // Let go anywhere near a hole and the marble drops in
    const w = cell();
    const near = legal.filter((m) => m.from === g.from).find((m) => {
      const x = (i: number) => (i % size) + shiftOf(Math.floor(i / size), size, state.tri);
      const dx = (x(m.to) - x(m.from)) * w - (e.clientX - g.x);
      const dy = (Math.floor(m.to / size) - Math.floor(m.from / size)) * w - (e.clientY - g.y);
      return Math.hypot(dx, dy) < w * 0.95;
    });
    if (near) jump(near.from, near.to);
  };

  const rating = state.completed ? getBrainvitaRating(state) : null;
  const skin = BRAINVITA_BOARDS[boardId];
  const marble = MARBLE_STYLES[marbleColor];

  return (
    <GameScreen
      variant={`${BRAINVITA_VARIANTS.find((v) => v.id === variant)!.name}, ${BRAINVITA_VARIANTS.find((v) => v.id === variant)!.marbles} marbles${helped ? ', with hints' : ''}`}
      status={state.won ? 'Solved!' : state.completed ? 'No jumps left' : `${state.marblesLeft} marbles left`}
      setup={
        <>
          {(['board', 'figure'] as const).map((kind) => (
            <div key={kind}>
              <p className="px-1 text-xs font-bold text-[var(--vt-fg-muted)]">{kind === 'board' ? 'Whole boards' : 'Figures on the English board'}</p>
              <div role="group" aria-label={kind === 'board' ? 'Whole boards' : 'Figures'} className="vt-bv-picks">
                {BRAINVITA_VARIANTS.filter((v) => v.kind === kind).map((v) => <Starter key={v.id} v={v} on={v.id === variant} onPick={() => reset(v.id)} />)}
              </div>
            </div>
          ))}
          <BoardThemePills options={BRAINVITA_BOARD_OPTIONS} value={boardId} onChange={setBoardId} label="Brainvita board style" />
        </>
      }
      learn={(start) => <Lesson key={variant} make={() => brainvitaLesson(variant)} onTry={start} render={(s: BrainvitaState) => <div className="vt-split-board mx-auto"><BrainvitaBoard state={s} skin={skin} marble={marble} /></div>} />}
      revealDelayMs={state.won ? 700 : 1100}
      result={
        rating
          ? {
              kind: state.won ? 'win' : 'done',
              headline: rating.title,
              subtitle: rating.subtitle,
              // Only a solved board has a time worth keeping
              score: state.won ? { value: Math.round(finalMs), label: formatTenths(finalMs), better: 'low' } : undefined,
              stats: [{ label: 'Time', value: formatTenths(finalMs) }, { label: 'Marbles left', value: state.marblesLeft }, { label: 'Jumps', value: state.played.length }],
            }
          : null
      }
      onRestart={() => reset()}
    >
      <StageOptions>
        <div>
          <p className="px-1 text-xs font-bold text-[var(--vt-fg-muted)]">Marbles: <span className="text-white">{marble.label}</span></p>
          <div role="group" aria-label="Marble colour" className="mt-1 flex gap-0.5">
            {(Object.keys(MARBLE_STYLES) as MarbleColor[]).map((m) => (
              <button key={m} type="button" aria-pressed={marbleColor === m} aria-label={`${MARBLE_STYLES[m].label} marbles`} onClick={() => setMarbleColor(m)} className="inline-flex h-11 w-11 items-center justify-center">
                <span className={cn('h-8 w-8 rounded-full border-2', marbleColor === m ? 'scale-110 border-white' : 'border-transparent')} style={{ background: MARBLE_STYLES[m].grad }} />
              </button>
            ))}
          </div>
        </div>
      </StageOptions>
      <div className="vt-split">
        <BrainvitaBoard
          state={state}
          skin={skin}
          marble={marble}
          picked={selected}
          drag={drag}
          movable={movable}
          targets={targets}
          hint={hint?.move}
          gridRef={boardRef}
          gridProps={{ onPointerDown, onPointerMove, onPointerUp, onPointerCancel: () => { grab.current = null; setDrag(null); }, onKeyDown: gridKeyDown(size) }}
          onTap={tap}
        />
        <div className="vt-split-side space-y-2">
          <StageTimer />
          <p className="min-h-[1.5rem] text-balance text-center text-[0.9375rem] font-bold text-white" aria-live="polite">{hint?.text}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button size="sm" variant="secondary" disabled={!stage.active || state.played.length === 0} onClick={() => show(undoBrainvitaMove(state))}><Undo2 className="h-4 w-4" /> Undo</Button>
            <Button size="sm" variant="secondary" disabled={!stage.active || state.undone.length === 0} onClick={() => show(redoBrainvitaMove(state))}><Redo2 className="h-4 w-4" /> Redo</Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={!stage.active || state.completed}
              onClick={() => {
                setSelected(null);
                setHelped(true);
                setHint({ text: 'Thinking it through' });
                setTimeout(() => setHint(lookAhead(state)), 30);
              }}
            >
              <Lightbulb className="h-4 w-4" /> Hint
            </Button>
          </div>
        </div>
      </div>
    </GameScreen>
  );
};
