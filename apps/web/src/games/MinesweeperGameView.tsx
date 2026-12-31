import React, { memo, useEffect, useRef, useState } from 'react';
import { Bomb, Flag, Lightbulb, Pickaxe, ZoomIn, ZoomOut } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import type { RandomSource } from '@vinodam/fairness';
import {
  chordMinesweeperCell,
  createMinesweeperState,
  hintMinesweeper,
  minesweeper3BV,
  MINESWEEPER_PRESETS,
  revealMinesweeperCell,
  toggleMinesweeperFlag,
  type MinesweeperDifficulty,
  type MinesweeperHint,
  type MinesweeperState,
} from '@vinodam/game-minesweeper';
import { Button, cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { formatClock, GameScreen } from '../stage/GameScreen';
import { useStage } from '../stage/GameStage';
import { StageOption } from '../stage/StageOption';
import { gridKeyDown } from './DuelTable';

type MineThemeId = 'classic' | 'slate' | 'forest' | 'midnight' | 'sand' | 'blocks' | 'cabinet';

const MINE_THEMES: Record<
  MineThemeId,
  {
    label: string;
    swatch: string;
    isDark: boolean;
    frameBg: string;
    frameBorder: string;
    hiddenBg: string;
    hiddenBorder: string;
    openBg: string;
    openBorder: string;
    nums: string[];
  }
> = {
  classic: {
    label: 'Steel',
    swatch: '#94A3B8',
    isDark: false,
    frameBg: '#CBD5E1',
    frameBorder: '#64748B',
    hiddenBg: 'linear-gradient(180deg, #E2E8F0, #94A3B8)',
    hiddenBorder: 'rgba(255,255,255,0.65)',
    openBg: '#F1F5F9',
    openBorder: '#CBD5E1',
    nums: ['', '#2563EB', '#16A34A', '#DC2626', '#7C3AED', '#991B1B', '#0891B2', '#111827', '#475569'],
  },
  slate: {
    label: 'Slate',
    swatch: '#475569',
    isDark: true,
    frameBg: '#1E293B',
    frameBorder: '#475569',
    hiddenBg: 'linear-gradient(180deg, #475569, #334155)',
    hiddenBorder: 'rgba(203,213,225,0.35)',
    openBg: '#0F172A',
    openBorder: '#334155',
    nums: ['', '#60A5FA', '#4ADE80', '#F87171', '#C084FC', '#FDBA74', '#22D3EE', '#F8FAFC', '#94A3B8'],
  },
  forest: {
    label: 'Meadow',
    swatch: '#16A34A',
    isDark: false,
    frameBg: '#15803D',
    frameBorder: '#14532D',
    hiddenBg: 'linear-gradient(180deg, #86EFAC, #22C55E)',
    hiddenBorder: 'rgba(255,255,255,0.6)',
    openBg: '#FEFCE8',
    openBorder: '#D9F99D',
    nums: ['', '#1D4ED8', '#15803D', '#DC2626', '#7E22CE', '#9A3412', '#0E7490', '#1C1917', '#57534E'],
  },
  midnight: {
    label: 'Neon',
    swatch: '#0F172A',
    isDark: true,
    frameBg: '#020617',
    frameBorder: '#38BDF8',
    hiddenBg: 'linear-gradient(180deg, #312E81, #1E1B4B)',
    hiddenBorder: 'rgba(125,211,252,0.45)',
    openBg: '#090D16',
    openBorder: '#1E293B',
    nums: ['', '#38BDF8', '#34D399', '#FB7185', '#E879F9', '#FBBF24', '#67E8F9', '#F8FAFC', '#94A3B8'],
  },
  sand: {
    label: 'Sand',
    swatch: '#D97706',
    isDark: false,
    frameBg: '#D6B98C',
    frameBorder: '#92400E',
    hiddenBg: 'linear-gradient(180deg, #FEF3C7, #D97706)',
    hiddenBorder: 'rgba(255,251,235,0.65)',
    openBg: '#FFFBEB',
    openBorder: '#FDE68A',
    nums: ['', '#1D4ED8', '#047857', '#B91C1C', '#6D28D9', '#92400E', '#0E7490', '#451A03', '#78350F'],
  },
  blocks: {
    label: 'Blocks', swatch: '#5DAE38', isDark: false, frameBg: '#8C5A2E', frameBorder: '#4A2D12', hiddenBg: 'linear-gradient(180deg, #7CCB4C 0 34%, #5DAE38 34% 100%)', hiddenBorder: 'rgba(255,255,255,0.4)', openBg: '#EBDDBE', openBorder: '#CDB588',
    nums: ['', '#1B4E8E', '#255A16', '#A1251B', '#5B2A9A', '#7E1E10', '#0B5A68', '#1E1B18', '#574122'],
  },
  cabinet: {
    label: 'Arcade', swatch: '#7B2CFF', isDark: true, frameBg: '#0B0720', frameBorder: '#FFE14A', hiddenBg: 'linear-gradient(180deg, #8B45FF, #4B1FB0)', hiddenBorder: 'rgba(255,255,255,0.3)', openBg: '#150D38', openBorder: '#2B1C66',
    nums: ['', '#7DE6FF', '#6BF3A2', '#FF8AA0', '#D0A9FF', '#FFB37A', '#5CEBE4', '#FFFDE8', '#FFE14A'],
  },
};

const MINE_THEME_IDS = Object.keys(MINE_THEMES) as MineThemeId[];
const MINE_THEME_OPTIONS = MINE_THEME_IDS.map((id) => ({
  id,
  label: MINE_THEMES[id].label,
  swatch: MINE_THEMES[id].swatch,
  isDark: MINE_THEMES[id].isDark,
}));

const DIFFICULTIES = (['easy', 'pocket', 'medium', 'hard'] as const).map((id) => ({ id, label: MINESWEEPER_PRESETS[id].label }));
const LONG_PRESS_MS = 320;


const MineArt: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-[78%] w-[78%]" aria-hidden="true">
    <path d="M12 2.5v19M2.5 12h19M5.3 5.3l13.4 13.4M18.7 5.3 5.3 18.7" stroke="#111827" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="12" cy="12" r="6.6" fill="#1f2937" stroke="#f8fafc" strokeWidth="0.7" />
    <circle cx="9.6" cy="9.6" r="1.8" fill="#fff" opacity="0.85" />
  </svg>
);
const FlagArt: React.FC<{ wrong?: boolean }> = ({ wrong }) => (
  <svg viewBox="0 0 24 24" className="vt-flag h-[78%] w-[78%]" aria-hidden="true">
    <path d="M8 21V3.5" stroke="#1f2937" strokeWidth="2.2" strokeLinecap="round" />
    <path d="M8 3.5 19 8 8 12.8Z" fill="#dc2626" stroke="#7f1d1d" strokeWidth="0.8" strokeLinejoin="round" />
    <path d="M4.5 21h8" stroke="#1f2937" strokeWidth="2.2" strokeLinecap="round" />
    {wrong && <path d="M3 3l18 18M21 3 3 21" stroke="#fff" strokeWidth="3" strokeLinecap="round" />}
  </svg>
);

type Theme = (typeof MINE_THEMES)[MineThemeId];
const Cell = memo<{ idx: number; where: string; open: boolean; flag: boolean; adj: number; mine: boolean; exploded: boolean; wrong: boolean; hint: string | null; delay: number; first: boolean; pal: Theme }>(
  ({ idx, where, open, flag, adj, mine, exploded, wrong, hint, delay, first, pal }) => (
    <button
      type="button"
      data-cell={idx}
      tabIndex={first ? 0 : -1}
      aria-label={`${where}: ${wrong ? 'wrong flag' : flag ? 'flagged' : open ? (mine ? 'mine' : adj ? `${adj} mines touching` : 'clear') : 'not dug'}`}
      className={cn('vt-mine', open && 'vt-mine-open', hint && 'vt-mine-hint', exploded && 'vt-win-cell')}
      data-hint={hint ?? undefined}
      style={{ '--d': `${delay}ms`, background: exploded ? '#DC2626' : open ? pal.openBg : pal.hiddenBg, borderColor: open ? pal.openBorder : pal.hiddenBorder, color: open && adj > 0 ? pal.nums[adj] : undefined } as React.CSSProperties}
    >
      {flag ? <FlagArt wrong={wrong} /> : open && mine ? <MineArt /> : open && adj > 0 ? adj : null}
      {open && <span className="vt-mine-lid" style={{ background: pal.hiddenBg }} />}
    </button>
  ),
);
Cell.displayName = 'Cell';

const HINT_TEXT: Record<MinesweeperHint['kind'], string> = {
  safe: 'This square is safe',
  mine: 'This one has to be a mine',
  'wrong-flag': 'This flag is in the wrong place',
  guess: 'Nothing is certain here. This one takes a guess',
};
const tall = () => window.innerHeight > window.innerWidth;

export const MinesweeperGameView: React.FC<{ rng: RandomSource }> = ({ rng }) => {
  const stage = useStage();
  const [themeId, setThemeId] = useBoardTheme<MineThemeId>('vt_mine_theme_v1', MINE_THEME_IDS, 'classic');
  const pal = MINE_THEMES[themeId];
  const [difficulty, setDifficulty] = useState<MinesweeperDifficulty>('easy');
  const [state, setState] = useState(() => createMinesweeperState('easy'));
  const [flagMode, setFlagMode] = useState(false);
  const [whole, setWhole] = useState(false);
  const [finalMs, setFinalMs] = useState(0);
  const [digs, setDigs] = useState(0);
  const [hints, setHints] = useState(0);
  const [hint, setHint] = useState<MinesweeperHint | null>(null);
  const [from, setFrom] = useState(0);
  const fieldRef = useRef<HTMLDivElement>(null);
  const press = useRef<{ timer?: ReturnType<typeof setTimeout>; done: boolean }>({ done: false });
  useEffect(() => () => clearTimeout(press.current.timer), []);

  const reset = (d: MinesweeperDifficulty = difficulty) => {
    setDifficulty(d);
    // Expert is wide, so on an upright phone it is laid on its side
    setState(createMinesweeperState(d, d === 'pocket' ? !tall() : d === 'hard' && tall()));
    setFlagMode(false);
    setDigs(0);
    setHints(0);
    setHint(null);
  };
  const canPlay = stage.active && state.status === 'playing';

  const flag = (idx: number) => {
    if (!canPlay || state.revealed[idx]) return;
    audioManager.playSfx(state.flagged[idx] ? 'flag-out' : 'flag-in');
    setHint(null);
    setState(toggleMinesweeperFlag(state, idx));
  };
  const change = (next: MinesweeperState, idx: number) => {
    if (next === state) return;
    if (next.status !== 'playing') setFinalMs(stage.clockMs());
    const opened = next.revealed.filter(Boolean).length - state.revealed.filter(Boolean).length;
    audioManager.playSfx(next.status === 'lost' ? 'boom' : next.status === 'won' ? 'winner' : opened > 3 ? 'dig-wide' : 'dig');
    setFrom(idx);
    setDigs(digs + 1);
    setHint(null);
    setState(next);
  };
  const tap = (idx: number) => {
    if (!canPlay) return;
    if (state.revealed[idx]) change(chordMinesweeperCell(state, idx), idx);
    else if (flagMode) flag(idx);
    else change(revealMinesweeperCell(state, idx, rng), idx);
  };
  const showHint = () => {
    const h = hintMinesweeper(state);
    setHint(h);
    setHints(hints + 1);
    if (h.kind !== 'guess') fieldRef.current?.querySelector(`[data-cell="${h.cell}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  };
  const cellOf = (e: React.SyntheticEvent) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-cell]');
    return el ? Number(el.dataset.cell) : null;
  };
  const endPress = () => clearTimeout(press.current.timer);

  const won = state.status === 'won';
  const lost = state.status === 'lost';
  const minesLeft = state.minesCount - state.flagsUsed;
  const least = won ? minesweeper3BV(state) : 0;
  const ripple = (i: number) => Math.min(420, Math.round(Math.hypot(Math.floor(i / state.cols) - Math.floor(from / state.cols), (i % state.cols) - (from % state.cols)) * (lost ? 55 : 26)));

  return (
    <GameScreen
      variant={`${MINESWEEPER_PRESETS[difficulty].label}${hints > 0 ? ', with hints' : ''}`}
      status={won ? 'Field cleared!' : lost ? 'Boom!' : `${minesLeft} mine${minesLeft === 1 ? '' : 's'} left`}
      setup={
        <>
          <div>
            <StageOption label="Minefield" options={DIFFICULTIES} value={difficulty} onChange={reset} />
            <p className="pt-1.5 text-sm font-semibold text-white/85">
              {MINESWEEPER_PRESETS[difficulty].rows}×{MINESWEEPER_PRESETS[difficulty].cols} with {MINESWEEPER_PRESETS[difficulty].mines} mines. Every field can be cleared without guessing.
            </p>
          </div>
        </>
      }
      result={
        state.status === 'playing'
          ? null
          : {
              kind: won ? 'win' : 'loss',
              headline: won ? 'Minefield cleared!' : 'You hit a mine',
              subtitle: won ? undefined : `${state.safeRemaining} safe square${state.safeRemaining === 1 ? ' was' : 's were'} left.`,
              score: won ? { value: finalMs, label: formatClock(finalMs), better: 'low' } : undefined,
              stats: [
                { label: 'Time', value: formatClock(finalMs) },
                { label: 'Digs', value: digs },
                ...(won ? [{ label: 'Fewest possible', value: least }] : []),
                ...(hints ? [{ label: 'Hints', value: hints }] : []),
              ],
            }
      }
      revealDelayMs={won ? 1300 : 2000}
      onRestart={() => reset()}
    >
      <BoardThemePills options={MINE_THEME_OPTIONS} value={themeId} onChange={setThemeId} label="Minesweeper board style" />
      <div className="vt-minefield">
        <div ref={fieldRef} className="vt-mine-view">
          <div
            role="group"
            aria-label="Minefield. Enter digs, F flags"
            className="vt-mine-grid"
            style={{ '--cols': state.cols, '--rows': state.rows, '--min': whole ? '0px' : '30px', backgroundColor: pal.frameBg, borderColor: pal.frameBorder } as React.CSSProperties}
            onClick={(e) => {
              const idx = cellOf(e);
              // The click that ends a long press has already placed its flag
              if (press.current.done) press.current.done = false;
              else if (idx !== null) tap(idx);
            }}
            onPointerDown={(e) => {
              endPress();
              press.current.done = false;
              const idx = cellOf(e);
              // A mouse has a right button, so only touch and pen need press-and-hold
              if (idx === null || e.pointerType === 'mouse' || state.revealed[idx]) return;
              // A soft rising sound says that holding on does something
              press.current.timer = setTimeout(() => {
                audioManager.playSfx('hold');
                press.current.timer = setTimeout(() => {
                  press.current.done = true;
                  flag(idx);
                }, LONG_PRESS_MS - 130);
              }, 130);
            }}
            onPointerUp={endPress}
            onPointerLeave={endPress}
            onPointerCancel={endPress}
            onContextMenu={(e) => {
              e.preventDefault();
              const idx = cellOf(e);
              // Touch long-press also raises contextmenu; the press timer handles that one
              if (idx !== null && (e.nativeEvent as PointerEvent).pointerType !== 'touch') flag(idx);
            }}
            onKeyDown={(e) => {
              const idx = cellOf(e);
              if (e.key.toLowerCase() === 'f' && idx !== null) flag(idx);
              else gridKeyDown(state.cols)(e);
            }}
          >
            {state.revealed.map((open, i) => (
              <Cell
                key={i}
                idx={i}
                where={`Row ${Math.floor(i / state.cols) + 1}, column ${(i % state.cols) + 1}`}
                open={open}
                flag={state.flagged[i]!}
                adj={state.adjacent[i]!}
                mine={open && state.mines[i]!}
                exploded={state.explodedIdx === i}
                wrong={lost && state.flagged[i]! && !state.mines[i]}
                hint={hint && hint.kind !== 'guess' && hint.cell === i ? hint.kind : null}
                delay={open ? ripple(i) : 0}
                first={i === 0}
                pal={pal}
              />
            ))}
          </div>
        </div>
        <div className="vt-mine-side">
          <p className="min-h-[1.5rem] text-center text-[0.9375rem] font-bold text-white" aria-live="polite">{hint ? HINT_TEXT[hint.kind] : ''}</p>
          <div role="group" aria-label="What a tap does" className="grid w-full max-w-xs grid-cols-2 gap-1 rounded-2xl bg-black/35 p-1">
            {([[false, 'Dig', Pickaxe], [true, 'Flag', Flag]] as const).map(([mode, label, Icon]) => (
              <button
                key={label}
                type="button"
                aria-pressed={flagMode === mode}
                onClick={() => setFlagMode(mode)}
                className={cn(
                  'inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl text-sm font-extrabold transition-colors duration-150',
                  flagMode === mode ? 'bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]' : 'text-[var(--vt-fg-muted)] hover:text-white',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" /> {label}
                {mode && <span className="inline-flex items-center gap-1 tabular-nums"><Bomb className="h-3.5 w-3.5" aria-hidden="true" />{minesLeft}</span>}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button size="sm" variant="secondary" disabled={!canPlay} onClick={showHint}><Lightbulb className="h-4 w-4" /> Hint</Button>
            {state.cols * state.rows > 200 && (
              <Button size="sm" variant="secondary" onClick={() => setWhole(!whole)}>
                {whole ? <ZoomIn className="h-4 w-4" /> : <ZoomOut className="h-4 w-4" />} {whole ? 'Closer' : 'Whole field'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </GameScreen>
  );
};
