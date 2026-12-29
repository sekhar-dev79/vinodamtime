import React, { useMemo, useState } from 'react';
import { Lightbulb, Undo2 } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import {
  applyBrainvitaMove,
  createBrainvitaState,
  getBrainvitaRating,
  getLegalBrainvitaMoves,
  undoBrainvitaMove,
  type BrainvitaVariant,
} from '@vinodam/game-brainvita';
import { Button, cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { GameScreen } from '../stage/GameScreen';
import { StageOptions, useStage } from '../stage/GameStage';
import { StageOption } from '../stage/StageOption';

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

const VARIANTS = [
  { id: 'classic-english', label: 'Classic, 33' },
  { id: 'european', label: 'European, 37' },
  { id: 'mini-plus', label: 'Mini' },
] as const satisfies ReadonlyArray<{ id: BrainvitaVariant; label: string }>;

export const BrainvitaGameView: React.FC = () => {
  const stage = useStage();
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
    if (!stage.active || state.completed) return;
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

  const rating = state.completed ? getBrainvitaRating(state.marblesLeft) : null;
  const boardStyle = BRAINVITA_BOARDS[boardId];
  const marbleStyle = MARBLE_STYLES[marbleColor];

  return (
    <GameScreen
      variant={VARIANTS.find((v) => v.id === variant)!.label}
      status={state.completed ? 'No jumps left' : `${state.marblesLeft} marbles left`}
      setup={
        <>
          <StageOption label="Board" options={VARIANTS} value={variant} onChange={reset} />
          <BoardThemePills options={BRAINVITA_BOARD_OPTIONS} value={boardId} onChange={setBoardId} label="Brainvita board style" />
        </>
      }
      result={
        rating
          ? {
              kind: state.won ? 'win' : 'done',
              headline: rating.title,
              subtitle: rating.subtitle,
              score: { value: state.marblesLeft, label: `${state.marblesLeft} left`, better: 'low' },
              stats: [
                { label: 'Marbles left', value: state.marblesLeft },
                { label: 'Moves', value: state.movesCount },
              ],
            }
          : null
      }
      onRestart={() => reset()}
    >
      <StageOptions>
        <div>
          <p className="px-1 text-xs font-bold text-[var(--vt-fg-muted)]">
            Marbles: <span className="text-white">{marbleStyle.label}</span>
          </p>
          <div role="group" aria-label="Marble colour" className="mt-1 flex gap-0.5">
            {(Object.keys(MARBLE_STYLES) as MarbleColor[]).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={marbleColor === m}
                aria-label={`${MARBLE_STYLES[m].label} marbles`}
                onClick={() => setMarbleColor(m)}
                className="inline-flex h-11 w-11 items-center justify-center"
              >
                <span
                  className={cn('h-8 w-8 rounded-full border-2', marbleColor === m ? 'scale-110 border-white' : 'border-transparent')}
                  style={{ background: MARBLE_STYLES[m].grad }}
                />
              </button>
            ))}
          </div>
        </div>
      </StageOptions>
      <div className="vt-split">
      {/* Round Wooden / Royal / Midnight Brainvita Board */}
      <div
        className="vt-split-board aspect-square rounded-full p-[7%] flex items-center justify-center shadow-2xl border-4 overflow-visible"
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

        <div className="vt-split-side flex justify-center gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setState(undoBrainvitaMove(state));
              setSelected(null);
              setHintMove(null);
            }}
            disabled={state.history.length === 0}
          >
            <Undo2 className="h-4 w-4" /> Undo
          </Button>
          <Button variant="outline" onClick={handleHint}>
            <Lightbulb className="h-4 w-4" /> Hint
          </Button>
        </div>
      </div>
    </GameScreen>
  );
};
