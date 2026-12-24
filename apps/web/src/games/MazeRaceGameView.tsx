import React, { useEffect, useRef } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Flag } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import {
  WALL_BOTTOM,
  WALL_LEFT,
  WALL_RIGHT,
  WALL_TOP,
  type MazeDir,
  type MazeRaceAction,
  type MazeRaceState,
} from '@vinodam/game-maze-race';
import { Badge } from '@vinodam/ui';

export interface MazeRaceGameViewProps {
  state: MazeRaceState;
  myPlayerId: string;
  playerName: (id: string) => string;
  canAct: boolean;
  onAction: (action: MazeRaceAction) => void;
}

const RACER_COLORS = ['#DC2626', '#2563EB', '#16A34A', '#D97706', '#9333EA', '#0D9488'];

export const MazeRaceGameView: React.FC<MazeRaceGameViewProps> = ({
  state,
  myPlayerId,
  playerName,
  canAct,
  onAction,
}) => {
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!canAct || state.winnerPlayerId) return;
    const onKey = (e: KeyboardEvent) => {
      let dir: MazeDir | null = null;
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
  }, [canAct, state.winnerPlayerId, onAction]);

  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (t) touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touchStartRef.current;
    const t = e.changedTouches[0];
    touchStartRef.current = null;
    if (!s || !t || !canAct || state.winnerPlayerId) return;
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (Math.hypot(dx, dy) < 22) return;
    const dir: MazeDir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : dy > 0 ? 'D' : 'U';
    onAction({ type: 'move', dir });
  };

  const N = state.size;
  const mySteps = state.steps[myPlayerId] ?? 0;
  const prevStepsRef = useRef(mySteps);

  useEffect(() => {
    if (state.winnerPlayerId && mySteps > prevStepsRef.current) audioManager.playSfx('winner');
    else if (mySteps > prevStepsRef.current) audioManager.playSfx('step');
    prevStepsRef.current = mySteps;
  }, [mySteps, state.winnerPlayerId]);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <div className="w-full max-w-[420px] flex items-center justify-between gap-2 rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-3 py-2">
        <span className="text-xs sm:text-sm font-extrabold truncate">
          {state.winnerPlayerId ? `🏁 ${playerName(state.winnerPlayerId)} Won!` : 'Race to the green flag!'}
        </span>
        <Badge tone="primary">Steps: {mySteps}</Badge>
      </div>

      {/* Crisp SVG Perfect Maze */}
      <div
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        className="w-full max-w-[420px] aspect-square rounded-2xl border-4 border-[var(--vt-border-strong)] bg-[#FFFDF9] p-1 shadow-lg touch-none"
      >
        <svg viewBox={`0 0 ${N * 10} ${N * 10}`} className="h-full w-full">
          {/* Start & Goal highlights */}
          <rect x="0" y="0" width="10" height="10" fill="#DBEAFE" />
          <rect x={(N - 1) * 10} y={(N - 1) * 10} width="10" height="10" fill="#BBF7D0" />
          <text x={(N - 1) * 10 + 5} y={(N - 1) * 10 + 7.2} textAnchor="middle" fontSize="6">
            🏁
          </text>

          {/* Maze Walls */}
          {state.walls.map((mask, idx) => {
            const r = Math.floor(idx / N);
            const c = idx % N;
            const x = c * 10;
            const y = r * 10;
            return (
              <g key={idx} stroke="#1E293B" strokeWidth="1.2" strokeLinecap="round">
                {(mask & WALL_TOP) !== 0 && <line x1={x} y1={y} x2={x + 10} y2={y} />}
                {(mask & WALL_RIGHT) !== 0 && <line x1={x + 10} y1={y} x2={x + 10} y2={y + 10} />}
                {(mask & WALL_BOTTOM) !== 0 && <line x1={x} y1={y + 10} x2={x + 10} y2={y + 10} />}
                {(mask & WALL_LEFT) !== 0 && <line x1={x} y1={y} x2={x} y2={y + 10} />}
              </g>
            );
          })}

          {/* Players */}
          {state.playerOrder.map((pid, pIdx) => {
            const pos = state.positions[pid] ?? 0;
            const r = Math.floor(pos / N);
            const c = pos % N;
            const isMe = pid === myPlayerId;
            return (
              <circle
                key={pid}
                cx={c * 10 + 5}
                cy={r * 10 + 5}
                r={isMe ? 3.4 : 2.7}
                fill={RACER_COLORS[pIdx % RACER_COLORS.length]}
                stroke={isMe ? '#FFFFFF' : 'none'}
                strokeWidth="1"
                style={{ transition: 'cx 110ms ease-out, cy 110ms ease-out' }}
              />
            );
          })}
        </svg>
      </div>

      {/* One-thumb D-Pad for Mobile */}
      {canAct && !state.winnerPlayerId && (
        <div className="grid grid-cols-3 gap-2 w-48" aria-label="Maze controls">
          <div />
          <button
            type="button"
            aria-label="Move Up"
            onClick={() => onAction({ type: 'move', dir: 'U' })}
            className="flex h-12 items-center justify-center rounded-xl border-2 border-[var(--vt-border-strong)] bg-[var(--vt-surface)] active:scale-95"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
          <div />
          <button
            type="button"
            aria-label="Move Left"
            onClick={() => onAction({ type: 'move', dir: 'L' })}
            className="flex h-12 items-center justify-center rounded-xl border-2 border-[var(--vt-border-strong)] bg-[var(--vt-surface)] active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Move Down"
            onClick={() => onAction({ type: 'move', dir: 'D' })}
            className="flex h-12 items-center justify-center rounded-xl border-2 border-[var(--vt-border-strong)] bg-[var(--vt-surface)] active:scale-95"
          >
            <ArrowDown className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Move Right"
            onClick={() => onAction({ type: 'move', dir: 'R' })}
            className="flex h-12 items-center justify-center rounded-xl border-2 border-[var(--vt-border-strong)] bg-[var(--vt-surface)] active:scale-95"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      )}

      {state.playerOrder.length > 1 && (
        <div className="flex flex-wrap justify-center gap-2 text-xs">
          {state.playerOrder.map((pid, idx) => (
            <span key={pid} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--vt-border)] bg-[var(--vt-bg)] px-2.5 py-1 font-bold">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: RACER_COLORS[idx % RACER_COLORS.length] }} />
              {playerName(pid)} ({state.steps[pid] ?? 0})
              {state.positions[pid] === state.goalIdx && <Flag className="h-3 w-3 text-emerald-600" />}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
