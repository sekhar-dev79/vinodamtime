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
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { useOptionalStage } from '../stage/GameStage';

type MazeThemeId = 'paper' | 'blueprint' | 'forest' | 'midnight' | 'desert';

const MAZE_THEMES: Record<
  MazeThemeId,
  {
    label: string;
    swatch: string;
    isDark: boolean;
    bg: string;
    border: string;
    wall: string;
    start: string;
    goal: string;
    racers: string[];
    racerStroke: string;
  }
> = {
  paper: {
    label: 'Paper',
    swatch: '#F8FAFC',
    isDark: false,
    bg: '#FFFDF9',
    border: '#334155',
    wall: '#1E293B',
    start: '#DBEAFE',
    goal: '#BBF7D0',
    racers: ['#DC2626', '#2563EB', '#16A34A', '#D97706', '#9333EA', '#0D9488'],
    racerStroke: '#FFFFFF',
  },
  blueprint: {
    label: 'Blueprint',
    swatch: '#1D4ED8',
    isDark: true,
    bg: '#0C2D6B',
    border: '#60A5FA',
    wall: '#93C5FD',
    start: '#1E40AF',
    goal: '#065F46',
    racers: ['#FACC15', '#FB7185', '#4ADE80', '#38BDF8', '#E879F9', '#FDBA74'],
    racerStroke: '#0C2D6B',
  },
  forest: {
    label: 'Forest',
    swatch: '#166534',
    isDark: false,
    bg: '#F0FDF4',
    border: '#14532D',
    wall: '#166534',
    start: '#BAE6FD',
    goal: '#FDE047',
    racers: ['#DC2626', '#2563EB', '#7C3AED', '#EA580C', '#BE185D', '#0F172A'],
    racerStroke: '#FFFFFF',
  },
  midnight: {
    label: 'Neon',
    swatch: '#0F172A',
    isDark: true,
    bg: '#090D16',
    border: '#38BDF8',
    wall: '#38BDF8',
    start: '#1E1B4B',
    goal: '#064E3B',
    racers: ['#FACC15', '#F43F5E', '#4ADE80', '#C084FC', '#FB923C', '#FFFFFF'],
    racerStroke: '#020617',
  },
  desert: {
    label: 'Desert',
    swatch: '#D97706',
    isDark: false,
    bg: '#FFFBEB',
    border: '#78350F',
    wall: '#92400E',
    start: '#FDE68A',
    goal: '#86EFAC',
    racers: ['#B91C1C', '#1D4ED8', '#047857', '#6D28D9', '#BE185D', '#0F172A'],
    racerStroke: '#FFFFFF',
  },
};

const MAZE_THEME_IDS = Object.keys(MAZE_THEMES) as MazeThemeId[];
const MAZE_THEME_OPTIONS = MAZE_THEME_IDS.map((id) => ({
  id,
  label: MAZE_THEMES[id].label,
  swatch: MAZE_THEMES[id].swatch,
  isDark: MAZE_THEMES[id].isDark,
}));

export interface MazeRaceGameViewProps {
  state: MazeRaceState;
  myPlayerId: string;
  playerName: (id: string) => string;
  canAct: boolean;
  onAction: (action: MazeRaceAction) => void;
}

export const MazeRaceGameView: React.FC<MazeRaceGameViewProps> = ({
  state,
  myPlayerId,
  playerName,
  canAct,
  onAction,
}) => {
  const [themeId, setThemeId] = useBoardTheme<MazeThemeId>('vt_maze_theme_v1', MAZE_THEME_IDS, 'paper');
  const pal = MAZE_THEMES[themeId];
  const onStage = useOptionalStage() !== null;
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
    <div className="vt-split">
      <BoardThemePills
        options={MAZE_THEME_OPTIONS}
        value={themeId}
        onChange={setThemeId}
        compact
        label="Maze board style"
      />

      {!onStage && (
        <div className="w-full max-w-[420px] flex items-center justify-between gap-2 rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-3 py-2">
          <span className="text-xs sm:text-sm font-extrabold truncate">
            {state.winnerPlayerId ? `🏁 ${playerName(state.winnerPlayerId)} Won!` : 'Race to the green flag!'}
          </span>
          <Badge tone="primary">Steps: {mySteps}</Badge>
        </div>
      )}

      {/* Crisp SVG Perfect Maze */}
      <div
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        style={{ backgroundColor: pal.bg, borderColor: pal.border }}
        className="vt-split-board aspect-square touch-none rounded-2xl border-4 p-2 shadow-2xl"
      >
        <svg viewBox={`0 0 ${N * 10} ${N * 10}`} className="h-full w-full overflow-visible">
          {/* Start & Goal highlights */}
          <rect x="0" y="0" width="10" height="10" fill={pal.start} />
          <rect x={(N - 1) * 10} y={(N - 1) * 10} width="10" height="10" fill={pal.goal} />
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
              <g key={idx} stroke={pal.wall} strokeWidth="1.2" strokeLinecap="round">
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
                fill={pal.racers[pIdx % pal.racers.length]}
                stroke={pal.racerStroke}
                strokeWidth="1"
                style={{ transition: 'cx 110ms ease-out, cy 110ms ease-out' }}
              />
            );
          })}
        </svg>
      </div>

      {/* One-thumb D-Pad for Mobile */}
      {(onStage || canAct) && !state.winnerPlayerId && (
        <div className="grid w-56 grid-cols-3 gap-2" role="group" aria-label="Maze controls">
          <div />
          <button
            type="button"
            aria-label="Move Up"
            onClick={() => onAction({ type: 'move', dir: 'U' })}
            className="flex h-14 items-center justify-center rounded-2xl border-2 border-[var(--vt-border-strong)] bg-[var(--vt-surface)] active:scale-95"
          >
            <ArrowUp className="h-5 w-5" />
          </button>
          <div />
          <button
            type="button"
            aria-label="Move Left"
            onClick={() => onAction({ type: 'move', dir: 'L' })}
            className="flex h-14 items-center justify-center rounded-2xl border-2 border-[var(--vt-border-strong)] bg-[var(--vt-surface)] active:scale-95"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Move Down"
            onClick={() => onAction({ type: 'move', dir: 'D' })}
            className="flex h-14 items-center justify-center rounded-2xl border-2 border-[var(--vt-border-strong)] bg-[var(--vt-surface)] active:scale-95"
          >
            <ArrowDown className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label="Move Right"
            onClick={() => onAction({ type: 'move', dir: 'R' })}
            className="flex h-14 items-center justify-center rounded-2xl border-2 border-[var(--vt-border-strong)] bg-[var(--vt-surface)] active:scale-95"
          >
            <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      )}

      {state.playerOrder.length > 1 && (
        <div className="flex flex-wrap justify-center gap-2 text-xs">
          {state.playerOrder.map((pid, idx) => (
            <span key={pid} className="inline-flex items-center gap-1.5 rounded-full border border-[var(--vt-border)] bg-[var(--vt-bg)] px-2.5 py-1 font-bold">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: pal.racers[idx % pal.racers.length] }} />
              {playerName(pid)} ({state.steps[pid] ?? 0})
              {state.positions[pid] === state.goalIdx && <Flag className="h-3 w-3 text-emerald-600" />}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
