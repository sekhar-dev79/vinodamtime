import React, { useMemo, useState } from 'react';
import { Lightbulb, RotateCcw, Undo2 } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import {
  applyBrainvitaMove,
  createBrainvitaState,
  getBrainvitaRating,
  getLegalBrainvitaMoves,
  undoBrainvitaMove,
  type BrainvitaVariant,
} from '@vinodam/game-brainvita';
import { Badge, Button, cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { GameResultsCard } from '../components/GameResultsCard';
import { useAppStore } from '../state/useAppStore';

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

export const BrainvitaGameView: React.FC = () => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [boardId, setBoardId] = useBoardTheme<BrainvitaBoardId>('vt_brainvita_board_v1', BRAINVITA_BOARD_IDS, 'emerald');
  const [variant, setVariant] = useState<BrainvitaVariant>('classic-english');
  const [marbleColor, setMarbleColor] = useState<MarbleColor>('sky');
  const [state, setState] = useState(() => createBrainvitaState('classic-english'));
  const [selected, setSelected] = useState<number | null>(null);
  const [hintMove, setHintMove] = useState<{ from: number; to: number } | null>(null);

  const legal = useMemo(() => getLegalBrainvitaMoves(state.board, state.size), [state.board, state.size]);
  const validTargets = useMemo(
    () => new Set(selected === null ? [] : legal.filter((m) => m.from === selected).map((m) => m.to)),
    [selected, legal],
  );
  const movableFrom = useMemo(() => new Set(legal.map((m) => m.from)), [legal]);

  const reset = (v: BrainvitaVariant = variant) => {
    setVariant(v);
    setState(createBrainvitaState(v));
    setSelected(null);
    setHintMove(null);
  };

  const handleTap = (idx: number) => {
    audioManager.unlock();
    const cell = state.board[idx];
    if (selected !== null && validTargets.has(idx)) {
      const mv = legal.find((m) => m.from === selected && m.to === idx)!;
      const next = applyBrainvitaMove(state, mv);
      audioManager.playSfx(next.won ? 'winner' : 'hop');
      setState(next);
      setSelected(null);
      setHintMove(null);
      return;
    }
    if (cell === 1 && movableFrom.has(idx)) {
      audioManager.playSfx('mark');
      setSelected(idx === selected ? null : idx);
      setHintMove(null);
    } else {
      setSelected(null);
    }
  };

  const handleHint = () => {
    if (legal.length === 0) return;
    const h = legal[0]!;
    setSelected(h.from);
    setHintMove({ from: h.from, to: h.to });
    audioManager.playSfx('step');
  };

  if (state.completed) {
    const rating = getBrainvitaRating(state.marblesLeft);
    return (
      <GameResultsCard
        gameName="Brainvita"
        headline={rating.title}
        subtitle={rating.subtitle}
        isDraw={!state.won}
        stats={[
          { label: 'Marbles Left', value: state.marblesLeft },
          { label: 'Moves', value: state.movesCount },
        ]}
        onPlayAgain={() => reset()}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="All Solo Games"
      />
    );
  }

  const boardStyle = BRAINVITA_BOARDS[boardId];
  const marbleStyle = MARBLE_STYLES[marbleColor];
  const isLocked = state.movesCount > 0 && !state.completed;

  return (
    <div className="flex flex-col items-center gap-2.5 w-full max-w-[420px] mx-auto">
      {!gameFullscreen && (
        <>
          <div className="flex flex-wrap justify-center gap-1.5">
            {([
              ['classic-english', 'Classic (33)'],
              ['european', 'European (37)'],
              ['mini-plus', 'Mini Starter'],
            ] as const).map(([id, label]) => (
              <Button
                key={id}
                size="sm"
                variant={variant === id ? 'primary' : 'outline'}
                disabled={isLocked}
                onClick={() => reset(id)}
                title={isLocked ? 'Locked during active game — tap Reset to switch board' : undefined}
              >
                {label}
              </Button>
            ))}
          </div>
          <BoardThemePills
            options={BRAINVITA_BOARD_OPTIONS}
            value={boardId}
            onChange={setBoardId}
            compact
            label="Brainvita board style"
          />
        </>
      )}

      <div className="w-full flex items-center justify-between text-xs font-bold tabular-nums px-1">
        <Badge tone="primary">Marbles: {state.marblesLeft}</Badge>
        {!gameFullscreen && (
          <div className="flex gap-1">
            {(Object.keys(MARBLE_STYLES) as MarbleColor[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMarbleColor(m)}
                className={cn(
                  'h-6 w-6 rounded-full border-2 transition-transform',
                  marbleColor === m ? 'border-[var(--vt-fg)] scale-110' : 'border-transparent',
                )}
                style={{ background: MARBLE_STYLES[m].grad }}
                aria-label={`${MARBLE_STYLES[m].label} marbles`}
              />
            ))}
          </div>
        )}
        <Badge tone="neutral">Moves: {state.movesCount}</Badge>
      </div>

      {/* Round Wooden / Royal / Midnight Brainvita Board */}
      <div
        className="w-full aspect-square rounded-full p-5 sm:p-7 flex items-center justify-center shadow-2xl border-4 overflow-visible"
        style={{ background: boardStyle.bg, borderColor: boardStyle.border }}
      >
        <div
          className="grid h-full w-full gap-1.5 sm:gap-2 overflow-visible"
          style={{
            gridTemplateColumns: `repeat(${state.size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${state.size}, minmax(0, 1fr))`,
          }}
        >
          {state.board.map((cell, idx) => {
            if (cell === -1) return <div key={idx} />;
            const isSel = selected === idx;
            const isTarget = validTargets.has(idx);
            const isHint = hintMove?.from === idx || hintMove?.to === idx;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleTap(idx)}
                aria-label={cell === 1 ? 'Marble' : 'Empty hole'}
                style={{ backgroundColor: boardStyle.holeBg, borderColor: boardStyle.holeBorder }}
                className={cn(
                  'relative flex items-center justify-center rounded-full shadow-inner border transition-transform overflow-visible',
                  isTarget && 'vt-target-pulse cursor-pointer',
                  isHint && 'ring-2 ring-amber-300',
                  isSel && 'z-20',
                )}
              >
                {cell === 1 && (
                  <span
                    className={cn(
                      'pointer-events-none h-[82%] w-[82%] rounded-full shadow-md border transition-transform',
                      isSel && 'scale-110 ring-4 ring-amber-300',
                    )}
                    style={{
                      background: marbleStyle.grad,
                      borderColor: boardStyle.isDark ? marbleStyle.rimDark : marbleStyle.rimLight,
                    }}
                  />
                )}
                {isTarget && cell === 0 && (
                  <span className="h-3 w-3 rounded-full bg-amber-300 pointer-events-none" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {!gameFullscreen && (
        <p className="text-xs text-[var(--vt-fg-muted)] text-center">
          Jump one marble horizontally or vertically over another into an empty hole. Goal: leave just <strong>1 marble</strong>!
        </p>
      )}

      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => { setState(undoBrainvitaMove(state)); setSelected(null); }} disabled={state.history.length === 0}>
          <Undo2 className="h-4 w-4" /> Undo
        </Button>
        <Button size="sm" variant="secondary" onClick={handleHint}>
          <Lightbulb className="h-4 w-4" /> Hint
        </Button>
        <Button size="sm" variant="ghost" onClick={() => reset()}>
          <RotateCcw className="h-4 w-4" /> Reset
        </Button>
      </div>
    </div>
  );
};
