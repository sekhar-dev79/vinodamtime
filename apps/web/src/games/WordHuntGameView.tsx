import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { resolveStraightLineCells, type WordHuntAction, type WordHuntState } from '@vinodam/game-word-hunt';
import { Badge, cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { useAppStore } from '../state/useAppStore';

type WordThemeId = 'classic' | 'parchment' | 'midnight' | 'emerald' | 'rose';

const WORD_THEMES: Record<
  WordThemeId,
  {
    label: string;
    swatch: string;
    isDark: boolean;
    frameBg: string;
    frameBorder: string;
    cellBg: string;
    cellBorder: string;
    cellFg: string;
    startBg: string;
    startFg: string;
    previewBg: string;
    previewFg: string;
    foundBg: string;
    foundBorder: string;
    foundFg: string;
  }
> = {
  classic: {
    label: 'Paper',
    swatch: '#FFFFFF',
    isDark: false,
    frameBg: '#F8FAFC',
    frameBorder: '#CBD5E1',
    cellBg: '#FFFFFF',
    cellBorder: '#E2E8F0',
    cellFg: '#0F172A',
    startBg: '#4F46E5',
    startFg: '#FFFFFF',
    previewBg: '#FDE68A',
    previewFg: '#451A03',
    foundBg: '#BBF7D0',
    foundBorder: '#16A34A',
    foundFg: '#14532D',
  },
  parchment: {
    label: 'Warm',
    swatch: '#FDE68A',
    isDark: false,
    frameBg: '#FEF3C7',
    frameBorder: '#92400E',
    cellBg: '#FFFBEB',
    cellBorder: '#E7D5B4',
    cellFg: '#451A03',
    startBg: '#B45309',
    startFg: '#FFFFFF',
    previewBg: '#FDBA74',
    previewFg: '#431407',
    foundBg: '#86EFAC',
    foundBorder: '#15803D',
    foundFg: '#052E16',
  },
  midnight: {
    label: 'Midnight',
    swatch: '#0F172A',
    isDark: true,
    frameBg: '#0F172A',
    frameBorder: '#38BDF8',
    cellBg: '#1E293B',
    cellBorder: '#334155',
    cellFg: '#F8FAFC',
    startBg: '#38BDF8',
    startFg: '#020617',
    previewBg: '#7C3AED',
    previewFg: '#FFFFFF',
    foundBg: '#065F46',
    foundBorder: '#34D399',
    foundFg: '#ECFDF5',
  },
  emerald: {
    label: 'Emerald',
    swatch: '#166534',
    isDark: false,
    frameBg: '#DCFCE7',
    frameBorder: '#166534',
    cellBg: '#F0FDF4',
    cellBorder: '#BBF7D0',
    cellFg: '#052E16',
    startBg: '#15803D',
    startFg: '#FFFFFF',
    previewBg: '#FDE047',
    previewFg: '#422006',
    foundBg: '#2DD4BF',
    foundBorder: '#0F766E',
    foundFg: '#042F2E',
  },
  rose: {
    label: 'Rose',
    swatch: '#EC4899',
    isDark: false,
    frameBg: '#FCE7F3',
    frameBorder: '#9D174D',
    cellBg: '#FFF1F2',
    cellBorder: '#FBCFE8',
    cellFg: '#500724',
    startBg: '#DB2777',
    startFg: '#FFFFFF',
    previewBg: '#C4B5FD',
    previewFg: '#2E1065',
    foundBg: '#A7F3D0',
    foundBorder: '#059669',
    foundFg: '#064E3B',
  },
};

const WORD_THEME_IDS = Object.keys(WORD_THEMES) as WordThemeId[];
const WORD_THEME_OPTIONS = WORD_THEME_IDS.map((id) => ({
  id,
  label: WORD_THEMES[id].label,
  swatch: WORD_THEMES[id].swatch,
  isDark: WORD_THEMES[id].isDark,
}));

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
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [themeId, setThemeId] = useBoardTheme<WordThemeId>('vt_wordhunt_theme_v1', WORD_THEME_IDS, 'classic');
  const pal = WORD_THEMES[themeId];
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

      <BoardThemePills
        options={WORD_THEME_OPTIONS}
        value={themeId}
        onChange={setThemeId}
        compact
        label="Word Hunt board style"
      />

      {/* Letter / Grapheme Grid */}
      <div
        className="grid gap-1 w-full max-w-[440px] rounded-2xl border-2 p-2 shadow-md select-none"
        style={{
          gridTemplateColumns: `repeat(${state.gridSize}, minmax(0, 1fr))`,
          backgroundColor: pal.frameBg,
          borderColor: pal.frameBorder,
        }}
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
              style={{
                backgroundColor: isStart ? pal.startBg : isPreview ? pal.previewBg : isFound ? pal.foundBg : pal.cellBg,
                borderColor: isStart ? pal.startBg : isPreview ? pal.previewFg : isFound ? pal.foundBorder : pal.cellBorder,
                color: isStart ? pal.startFg : isPreview ? pal.previewFg : isFound ? pal.foundFg : pal.cellFg,
              }}
              className={cn(
                'aspect-square flex items-center justify-center rounded-lg border text-sm sm:text-base font-extrabold transition-all',
                isStart && 'scale-105',
              )}
            >
              {ch}
            </button>
          );
        })}
      </div>

      {!gameFullscreen && (
        <p className="text-[11px] text-[var(--vt-fg-muted)] text-center">
          Tap the <strong>first letter</strong> and then the <strong>last letter</strong> of any word (horizontal, vertical, or diagonal).
        </p>
      )}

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
