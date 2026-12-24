import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { resolveStraightLineCells, type WordHuntAction, type WordHuntState } from '@vinodam/game-word-hunt';
import { Badge, cn } from '@vinodam/ui';

export interface WordHuntGameViewProps {
  state: WordHuntState;
  playerName: (id: string) => string;
  canAct: boolean;
  onAction: (action: WordHuntAction) => void;
}

export const WordHuntGameView: React.FC<WordHuntGameViewProps> = ({
  state,
  playerName,
  canAct,
  onAction,
}) => {
  const [startIdx, setStartIdx] = useState<number | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const prevFoundRef = useRef(state.foundCount);

  useEffect(() => {
    if (state.foundCount > prevFoundRef.current) {
      if (state.foundCount >= state.words.length) audioManager.playSfx('winner');
      else audioManager.playSfx('word');
    }
    prevFoundRef.current = state.foundCount;
  }, [state.foundCount, state.words.length]);

  const foundCellSet = useMemo(() => {
    const s = new Set<number>();
    state.words.forEach((w) => {
      if (w.foundBy) w.cells.forEach((c) => s.add(c));
    });
    return s;
  }, [state.words]);

  const previewSet = useMemo(() => {
    if (startIdx === null) return new Set<number>();
    if (hoverIdx === null) return new Set<number>([startIdx]);
    const line = resolveStraightLineCells(state.gridSize, startIdx, hoverIdx);
    return new Set<number>(line ?? [startIdx]);
  }, [startIdx, hoverIdx, state.gridSize]);

  const handleCellTap = (idx: number) => {
    if (!canAct || state.foundCount >= state.words.length) return;
    if (startIdx === null) {
      setStartIdx(idx);
      setHoverIdx(idx);
      return;
    }
    if (startIdx === idx) {
      setStartIdx(null);
      setHoverIdx(null);
      return;
    }
    const line = resolveStraightLineCells(state.gridSize, startIdx, idx);
    if (line && line.length >= 2) {
      onAction({ type: 'claim_word', startIdx, endIdx: idx });
      setStartIdx(null);
      setHoverIdx(null);
    } else {
      // Switch selection cleanly to the new cell
      setStartIdx(idx);
      setHoverIdx(idx);
    }
  };

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <div className="w-full max-w-[440px] flex items-center justify-between gap-2 rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-3 py-2">
        <span className="text-xs sm:text-sm font-extrabold truncate">{state.lastEvent}</span>
        <Badge tone={state.foundCount >= state.words.length ? 'success' : 'primary'}>
          {state.foundCount}/{state.words.length}
        </Badge>
      </div>

      {/* Letter / Grapheme Grid */}
      <div
        className="grid gap-1 w-full max-w-[440px] rounded-2xl border-2 border-[var(--vt-border-strong)] bg-[var(--vt-surface)] p-2 shadow-md select-none"
        style={{ gridTemplateColumns: `repeat(${state.gridSize}, minmax(0, 1fr))` }}
      >
        {state.grid.map((ch, idx) => {
          const isStart = startIdx === idx;
          const isPreview = previewSet.has(idx);
          const isFound = foundCellSet.has(idx);
          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleCellTap(idx)}
              onMouseEnter={() => { if (startIdx !== null) setHoverIdx(idx); }}
              className={cn(
                'aspect-square flex items-center justify-center rounded-lg border text-sm sm:text-base font-extrabold transition-all',
                isStart
                  ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)] text-[var(--vt-primary-fg)] scale-105'
                  : isPreview
                    ? 'border-[var(--vt-accent)] bg-[var(--vt-accent)]/25 text-[var(--vt-fg)]'
                    : isFound
                      ? 'border-emerald-500 bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                      : 'border-[var(--vt-border)] bg-[var(--vt-bg)] text-[var(--vt-fg)] hover:bg-[var(--vt-surface-muted)]',
              )}
            >
              {ch}
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-[var(--vt-fg-muted)] text-center">
        Tap the <strong>first letter</strong> and then the <strong>last letter</strong> of any word (horizontal, vertical, or diagonal).
      </p>

      {/* Word Checklist */}
      <div className="flex flex-wrap justify-center gap-1.5 w-full max-w-[440px]">
        {state.words.map((w) => (
          <span
            key={w.word}
            className={cn(
              'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold',
              w.foundBy
                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 line-through'
                : 'border-[var(--vt-border-strong)] bg-[var(--vt-surface)] text-[var(--vt-fg)]',
            )}
          >
            {w.foundBy && <CheckCircle2 className="h-3 w-3 shrink-0" />}
            <span>{w.word}</span>
            {w.foundBy && state.playerOrder.length > 1 && (
              <span className="no-underline text-[10px] opacity-80">({playerName(w.foundBy)})</span>
            )}
          </span>
        ))}
      </div>

      {/* Live Scores */}
      {state.playerOrder.length > 1 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 w-full max-w-[440px]">
          {state.playerOrder
            .slice()
            .sort((a, b) => (state.scores[b] ?? 0) - (state.scores[a] ?? 0))
            .map((pid) => (
              <div key={pid} className="flex items-center justify-between rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-3 py-1.5 text-xs">
                <span className="font-bold truncate">{playerName(pid)}</span>
                <span className="font-extrabold text-[var(--vt-primary)] tabular-nums">{state.scores[pid] ?? 0}</span>
              </div>
            ))}
        </div>
      )}
    </div>
  );
};
