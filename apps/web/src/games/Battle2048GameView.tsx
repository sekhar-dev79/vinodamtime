import React, { useEffect, useRef } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import type { Battle2048Action, Battle2048State, Dir2048 } from '@vinodam/game-battle-2048';
import { Badge, cn } from '@vinodam/ui';

export interface Battle2048GameViewProps {
  state: Battle2048State;
  myPlayerId: string;
  playerName: (id: string) => string;
  canAct: boolean;
  onAction: (action: Battle2048Action) => void;
}

const TILE_STYLE: Record<number, { bg: string; fg: string }> = {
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
  2048: { bg: '#EDC22E', fg: '#FFFFFF' },
};

export const Battle2048GameView: React.FC<Battle2048GameViewProps> = ({
  state,
  myPlayerId,
  playerName,
  canAct,
  onAction,
}) => {
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const myBoard = state.boards[myPlayerId] ?? state.boards[state.playerOrder[0]!]!;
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

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touchStartRef.current;
    const t = e.changedTouches[0];
    touchStartRef.current = null;
    if (!s || !t || !canAct || myBoard.done) return;
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (Math.hypot(dx, dy) < 24) return;
    const dir: Dir2048 = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : dy > 0 ? 'D' : 'U';
    onAction({ type: 'move', dir });
  };

  const ranked = state.playerOrder
    .slice()
    .sort((a, b) => (state.boards[b]?.score ?? 0) - (state.boards[a]?.score ?? 0));

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {/* Header Metrics */}
      <div className="w-full max-w-[360px] flex items-center justify-between gap-2">
        <div className="rounded-xl bg-[#BBADA0] px-3 py-1.5 text-center text-white">
          <span className="block text-[9px] font-bold uppercase opacity-85">Score</span>
          <span className="font-display text-lg font-extrabold tabular-nums">{myBoard.score}</span>
        </div>
        <Badge tone={myBoard.reachedTarget ? 'success' : myBoard.done ? 'warning' : 'primary'}>
          {myBoard.reachedTarget ? `Reached ${state.targetTile}!` : myBoard.done ? 'No Moves Left' : `Goal: ${state.targetTile}`}
        </Badge>
        <div className="rounded-xl bg-[#BBADA0] px-3 py-1.5 text-center text-white">
          <span className="block text-[9px] font-bold uppercase opacity-85">Best Tile</span>
          <span className="font-display text-lg font-extrabold tabular-nums">{myBoard.maxTile}</span>
        </div>
      </div>

      {/* Classic 4×4 Board */}
      <div
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        className="w-full max-w-[360px] aspect-square rounded-2xl bg-[#BBADA0] p-2.5 grid grid-cols-4 gap-2 shadow-lg touch-none select-none"
      >
        {myBoard.grid.map((val, idx) => {
          const style = TILE_STYLE[val] ?? { bg: '#3C3A32', fg: '#FFFFFF' };
          return (
            <div
              key={`${idx}-${val}`}
              style={{ backgroundColor: style.bg, color: style.fg }}
              className={cn(
                'flex items-center justify-center rounded-xl font-display font-extrabold tabular-nums transition-all duration-150',
                val > 0 && 'vt-tile-pop shadow-sm',
                val >= 1024 ? 'text-xl sm:text-2xl' : val >= 128 ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl',
              )}
            >
              {val === 0 ? '' : val}
            </div>
          );
        })}
      </div>

      {/* Touch Arrows */}
      {canAct && !myBoard.done && (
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
