import React, { useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import type { Battle2048Action, Battle2048State, Dir2048 } from '@vinodam/game-battle-2048';
import { Badge } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { useOptionalStage } from '../stage/GameStage';
import { rebuildTiles, slideTiles, type SlidingTile } from './slideTiles';

type Theme2048Id = 'classic' | 'midnight' | 'ocean' | 'forest' | 'candy';

const THEMES_2048: Record<
  Theme2048Id,
  {
    label: string;
    swatch: string;
    isDark: boolean;
    boardBg: string;
    hudBg: string;
    hudFg: string;
    tiles: Record<number, { bg: string; fg: string }>;
    fallback: { bg: string; fg: string };
  }
> = {
  classic: {
    label: 'Sand',
    swatch: '#BBADA0',
    isDark: false,
    boardBg: '#BBADA0',
    hudBg: '#BBADA0',
    hudFg: '#FFFFFF',
    tiles: {
      0: { bg: '#CDC1B4', fg: 'transparent' },
      2: { bg: '#EEE4DA', fg: '#4F463F' },
      4: { bg: '#EDE0C8', fg: '#4F463F' },
      8: { bg: '#F2B179', fg: '#FFFFFF' },
      16: { bg: '#F59563', fg: '#FFFFFF' },
      32: { bg: '#F67C5F', fg: '#FFFFFF' },
      64: { bg: '#F65E3B', fg: '#FFFFFF' },
      128: { bg: '#EDCF72', fg: '#FFFFFF' },
      256: { bg: '#EDCC61', fg: '#FFFFFF' },
      512: { bg: '#EDC850', fg: '#FFFFFF' },
      1024: { bg: '#EDC53F', fg: '#FFFFFF' },
      2048: { bg: '#EDC22E', fg: '#422006' },
    },
    fallback: { bg: '#3C3A32', fg: '#FFFFFF' },
  },
  midnight: {
    label: 'Neon',
    swatch: '#0F172A',
    isDark: true,
    boardBg: '#0F172A',
    hudBg: '#1E293B',
    hudFg: '#E2E8F0',
    tiles: {
      0: { bg: '#1E293B', fg: 'transparent' },
      2: { bg: '#334155', fg: '#F8FAFC' },
      4: { bg: '#1D4ED8', fg: '#EFF6FF' },
      8: { bg: '#0284C7', fg: '#FFFFFF' },
      16: { bg: '#0D9488', fg: '#FFFFFF' },
      32: { bg: '#7C3AED', fg: '#FFFFFF' },
      64: { bg: '#C026D3', fg: '#FFFFFF' },
      128: { bg: '#E11D48', fg: '#FFFFFF' },
      256: { bg: '#EA580C', fg: '#FFFFFF' },
      512: { bg: '#F59E0B', fg: '#0F172A' },
      1024: { bg: '#FACC15', fg: '#0F172A' },
      2048: { bg: '#38BDF8', fg: '#020617' },
    },
    fallback: { bg: '#F43F5E', fg: '#FFFFFF' },
  },
  ocean: {
    label: 'Ocean',
    swatch: '#0284C7',
    isDark: false,
    boardBg: '#0C4A6E',
    hudBg: '#075985',
    hudFg: '#FFFFFF',
    tiles: {
      0: { bg: '#164E63', fg: 'transparent' },
      2: { bg: '#E0F2FE', fg: '#0C4A6E' },
      4: { bg: '#BAE6FD', fg: '#0C4A6E' },
      8: { bg: '#7DD3FC', fg: '#082F49' },
      16: { bg: '#38BDF8', fg: '#082F49' },
      32: { bg: '#0EA5E9', fg: '#FFFFFF' },
      64: { bg: '#0284C7', fg: '#FFFFFF' },
      128: { bg: '#0D9488', fg: '#FFFFFF' },
      256: { bg: '#14B8A6', fg: '#042F2E' },
      512: { bg: '#2DD4BF', fg: '#042F2E' },
      1024: { bg: '#FACC15', fg: '#422006' },
      2048: { bg: '#F59E0B', fg: '#FFFFFF' },
    },
    fallback: { bg: '#0F172A', fg: '#FFFFFF' },
  },
  forest: {
    label: 'Forest',
    swatch: '#166534',
    isDark: true,
    boardBg: '#052E16',
    hudBg: '#14532D',
    hudFg: '#ECFDF5',
    tiles: {
      0: { bg: '#0B3D20', fg: 'transparent' },
      2: { bg: '#DCFCE7', fg: '#052E16' },
      4: { bg: '#BBF7D0', fg: '#052E16' },
      8: { bg: '#4ADE80', fg: '#052E16' },
      16: { bg: '#22C55E', fg: '#052E16' },
      32: { bg: '#16A34A', fg: '#FFFFFF' },
      64: { bg: '#15803D', fg: '#FFFFFF' },
      128: { bg: '#CA8A04', fg: '#FFFFFF' },
      256: { bg: '#EAB308', fg: '#422006' },
      512: { bg: '#FACC15', fg: '#422006' },
      1024: { bg: '#FB923C', fg: '#431407' },
      2048: { bg: '#F97316', fg: '#FFFFFF' },
    },
    fallback: { bg: '#D97706', fg: '#FFFFFF' },
  },
  candy: {
    label: 'Candy',
    swatch: '#EC4899',
    isDark: false,
    boardBg: '#831843',
    hudBg: '#9D174D',
    hudFg: '#FFFFFF',
    tiles: {
      0: { bg: '#A21CAF', fg: 'transparent' },
      2: { bg: '#FCE7F3', fg: '#831843' },
      4: { bg: '#FBCFE8', fg: '#831843' },
      8: { bg: '#F9A8D4', fg: '#500724' },
      16: { bg: '#F472B6', fg: '#FFFFFF' },
      32: { bg: '#EC4899', fg: '#FFFFFF' },
      64: { bg: '#A855F7', fg: '#FFFFFF' },
      128: { bg: '#7C3AED', fg: '#FFFFFF' },
      256: { bg: '#38BDF8', fg: '#082F49' },
      512: { bg: '#22D3EE', fg: '#083344' },
      1024: { bg: '#FDE047', fg: '#422006' },
      2048: { bg: '#FACC15', fg: '#422006' },
    },
    fallback: { bg: '#4C1D95', fg: '#FFFFFF' },
  },
};

const THEME_2048_IDS = Object.keys(THEMES_2048) as Theme2048Id[];
const THEME_2048_OPTIONS = THEME_2048_IDS.map((id) => ({
  id,
  label: THEMES_2048[id].label,
  swatch: THEMES_2048[id].swatch,
  isDark: THEMES_2048[id].isDark,
}));

export interface Battle2048GameViewProps {
  state: Battle2048State;
  myPlayerId: string;
  playerName: (id: string) => string;
  canAct: boolean;
  onAction: (action: Battle2048Action) => void;
}

export const Battle2048GameView: React.FC<Battle2048GameViewProps> = ({
  state,
  myPlayerId,
  playerName,
  canAct,
  onAction,
}) => {
  const [themeId, setThemeId] = useBoardTheme<Theme2048Id>('vt_2048_theme_v1', THEME_2048_IDS, 'classic');
  const pal = THEMES_2048[themeId];
  const onStage = useOptionalStage() !== null;
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const myBoard = state.boards[myPlayerId] ?? state.boards[state.playerOrder[0]!]!;
  const [slide, setSlide] = useState<{ grid: ReadonlyArray<number>; tiles: SlidingTile[] }>(() => ({
    grid: myBoard.grid,
    tiles: rebuildTiles(myBoard.grid),
  }));
  if (slide.grid !== myBoard.grid) setSlide({ grid: myBoard.grid, tiles: slideTiles(slide.tiles, myBoard.grid) });
  const prevScoreRef = useRef(myBoard.score);
  const prevMovesRef = useRef(myBoard.moves);

  useEffect(() => {
    if (myBoard.moves === prevMovesRef.current) return;
    prevMovesRef.current = myBoard.moves;
    if (myBoard.reachedTarget) audioManager.playSfx('winner');
    else if (myBoard.score > prevScoreRef.current) audioManager.playSfx('merge');
    else audioManager.playSfx('step');
    prevScoreRef.current = myBoard.score;
  }, [myBoard.moves, myBoard.score, myBoard.reachedTarget]);

  useEffect(() => {
    if (!canAct || myBoard.done) return;
    const onKey = (e: KeyboardEvent) => {
      let dir: Dir2048 | null = null;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') dir = 'U';
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') dir = 'D';
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') dir = 'L';
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') dir = 'R';
      if (dir) {
        e.preventDefault();
        onAction({ type: 'move', dir });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canAct, myBoard.done, onAction]);

  const onPointerDown = (e: React.PointerEvent) => {
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  // Fires as soon as the swipe is clear, not on release, so the board feels attached to the finger
  const onPointerMove = (e: React.PointerEvent) => {
    const s = dragStartRef.current;
    if (!s || !canAct || myBoard.done) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.hypot(dx, dy) < 26) return;
    dragStartRef.current = null;
    onAction({ type: 'move', dir: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : dy > 0 ? 'D' : 'U' });
  };

  const ranked = state.playerOrder
    .slice()
    .sort((a, b) => (state.boards[b]?.score ?? 0) - (state.boards[a]?.score ?? 0));

  return (
    <div className="flex flex-col items-center gap-2.5 w-full">
      <BoardThemePills
        options={THEME_2048_OPTIONS}
        value={themeId}
        onChange={setThemeId}
        compact
        label="2048 board style"
      />

      {/* Header Metrics */}
      <div className="w-full max-w-[var(--vt-board,360px)] flex items-center justify-between gap-2">
        <div className="rounded-xl px-3 py-1.5 text-center" style={{ backgroundColor: pal.hudBg, color: pal.hudFg }}>
          <span className="block text-[9px] font-bold uppercase opacity-85">Score</span>
          <span className="font-display text-lg font-extrabold tabular-nums">{myBoard.score}</span>
        </div>
        <Badge tone={myBoard.reachedTarget ? 'success' : myBoard.done ? 'warning' : 'primary'}>
          {myBoard.reachedTarget ? `Reached ${state.targetTile}!` : myBoard.done ? 'No Moves Left' : `Goal: ${state.targetTile}`}
        </Badge>
        <div className="rounded-xl px-3 py-1.5 text-center" style={{ backgroundColor: pal.hudBg, color: pal.hudFg }}>
          <span className="block text-[9px] font-bold uppercase opacity-85">Best Tile</span>
          <span className="font-display text-lg font-extrabold tabular-nums">{myBoard.maxTile}</span>
        </div>
      </div>

      {/* Classic 4×4 Board */}
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => { dragStartRef.current = null; }}
        style={{ backgroundColor: pal.boardBg }}
        className="vt-cq w-full max-w-[var(--vt-board,360px)] aspect-square cursor-grab touch-none select-none rounded-2xl p-[2%] shadow-2xl active:cursor-grabbing"
        role="img"
        aria-label={`2048 board, score ${myBoard.score}, best tile ${myBoard.maxTile}`}
      >
        <div className="relative h-full w-full">
          <div className="grid h-full w-full grid-cols-4 grid-rows-4">
            {myBoard.grid.map((_, idx) => (
              <div key={idx} className="p-[4%]">
                <div className="h-full w-full rounded-xl" style={{ backgroundColor: (pal.tiles[0] ?? pal.fallback).bg }} />
              </div>
            ))}
          </div>
          {slide.tiles.map((tile) => {
            const style = pal.tiles[tile.val] ?? pal.fallback;
            return (
              <div
                key={tile.id}
                className="absolute left-0 top-0 h-1/4 w-1/4 p-[1%] transition-transform duration-[110ms] ease-out"
                style={{
                  transform: `translate(${(tile.idx % 4) * 100}%, ${Math.floor(tile.idx / 4) * 100}%)`,
                  zIndex: tile.ghost ? 1 : 2,
                }}
              >
                <div
                  key={tile.val}
                  style={{
                    backgroundColor: style.bg,
                    color: style.fg,
                    fontSize: tile.val >= 1000 ? '7.6cqw' : tile.val >= 100 ? '9.4cqw' : '11.5cqw',
                  }}
                  className="vt-tile-pop flex h-full w-full items-center justify-center rounded-xl font-display font-extrabold leading-none tabular-nums shadow-sm"
                >
                  {tile.val}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Touch Arrows */}
      {!onStage && canAct && !myBoard.done && (
        <div className="grid grid-cols-3 gap-2 w-48" aria-label="2048 controls">
          <div />
          <button type="button" aria-label="Slide Up" onClick={() => onAction({ type: 'move', dir: 'U' })} className="flex h-11 items-center justify-center rounded-xl border-2 border-[var(--vt-border-strong)] bg-[var(--vt-surface)] active:scale-95">
            <ArrowUp className="h-5 w-5" />
          </button>
          <div />
          <button type="button" aria-label="Slide Left" onClick={() => onAction({ type: 'move', dir: 'L' })} className="flex h-11 items-center justify-center rounded-xl border-2 border-[var(--vt-border-strong)] bg-[var(--vt-surface)] active:scale-95">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button type="button" aria-label="Slide Down" onClick={() => onAction({ type: 'move', dir: 'D' })} className="flex h-11 items-center justify-center rounded-xl border-2 border-[var(--vt-border-strong)] bg-[var(--vt-surface)] active:scale-95">
            <ArrowDown className="h-5 w-5" />
          </button>
          <button type="button" aria-label="Slide Right" onClick={() => onAction({ type: 'move', dir: 'R' })} className="flex h-11 items-center justify-center rounded-xl border-2 border-[var(--vt-border-strong)] bg-[var(--vt-surface)] active:scale-95">
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      )}

      {state.playerOrder.length > 1 && (
        <div className="w-full max-w-[360px] space-y-1.5">
          {ranked.map((pid, idx) => {
            const b = state.boards[pid]!;
            return (
              <div key={pid} className="flex items-center justify-between rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-3 py-1.5 text-xs">
                <span className="font-bold">#{idx + 1} · {playerName(pid)} (max {b.maxTile})</span>
                <span className="font-extrabold text-[var(--vt-primary)] tabular-nums">{b.score}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
