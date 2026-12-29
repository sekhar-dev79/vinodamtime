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
import { GameResultsCard } from '../components/GameResultsCard';

type MarbleColor = 'sky' | 'amber' | 'ruby';

const MARBLE_STYLES: Record<MarbleColor, { label: string; grad: string }> = {
  sky: { label: 'Ocean', grad: 'radial-gradient(circle at 32% 28%, #E0F2FE 0%, #0EA5E9 45%, #075985 100%)' },
  amber: { label: 'Gold', grad: 'radial-gradient(circle at 32% 28%, #FEF9C3 0%, #F59E0B 48%, #92400E 100%)' },
  ruby: { label: 'Ruby', grad: 'radial-gradient(circle at 32% 28%, #FFE4E6 0%, #E11D48 48%, #881337 100%)' },
};

export const BrainvitaGameView: React.FC = () => {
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

  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-[420px] mx-auto">
      <div className="flex flex-wrap justify-center gap-1.5">
        {([
          ['classic-english', 'Classic (33)'],
          ['european', 'European (37)'],
          ['mini-plus', 'Mini Starter'],
        ] as const).map(([id, label]) => (
          <Button key={id} size="sm" variant={variant === id ? 'primary' : 'outline'} onClick={() => reset(id)}>
            {label}
          </Button>
        ))}
      </div>

      <div className="w-full flex items-center justify-between text-xs font-bold tabular-nums px-1">
        <Badge tone="primary">Marbles: {state.marblesLeft}</Badge>
        <div className="flex gap-1">
          {(Object.keys(MARBLE_STYLES) as MarbleColor[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMarbleColor(m)}
              className={cn(
                'h-6 w-6 rounded-full border-2',
                marbleColor === m ? 'border-[var(--vt-fg)] scale-110' : 'border-transparent',
              )}
              style={{ background: MARBLE_STYLES[m].grad }}
              aria-label={`${MARBLE_STYLES[m].label} marbles`}
            />
          ))}
        </div>
        <Badge tone="neutral">Moves: {state.movesCount}</Badge>
      </div>

      {/* Round Wooden Indian Brainvita Board */}
      <div
        className="w-full aspect-square rounded-full p-5 sm:p-7 flex items-center justify-center shadow-2xl border-4 border-[#B45309]"
        style={{ background: 'radial-gradient(circle at 42% 35%, #166534 0%, #064E3B 68%, #022C22 100%)' }}
      >
        <div
          className="grid h-full w-full gap-1.5 sm:gap-2"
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
                className={cn(
                  'relative flex items-center justify-center rounded-full bg-black/45 shadow-inner border border-emerald-900/80 transition-transform',
                  isTarget && 'vt-target-pulse cursor-pointer',
                  isHint && 'ring-2 ring-amber-300',
                )}
              >
                {cell === 1 && (
                  <span
                    className={cn(
                      'h-[82%] w-[82%] rounded-full shadow-md transition-transform',
                      isSel && 'scale-115 ring-4 ring-amber-300',
                      !isSel && movableFrom.has(idx) && 'hover:scale-105 cursor-pointer',
                    )}
                    style={{ background: MARBLE_STYLES[marbleColor].grad }}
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

      <p className="text-xs text-[var(--vt-fg-muted)] text-center">
        Jump one marble horizontally or vertically over another into an empty hole. Goal: leave just <strong>1 marble</strong>!
      </p>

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
