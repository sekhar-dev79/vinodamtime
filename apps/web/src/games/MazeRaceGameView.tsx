import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { canStepMaze, WALL_BOTTOM, WALL_LEFT, WALL_RIGHT, WALL_TOP, type MazeDir, type MazeRaceAction, type MazeRaceState } from '@vinodam/game-maze-race';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { DuelTable } from './DuelTable';
import { RaceBar } from './RaceBar';

type MazeThemeId = 'paper' | 'blueprint' | 'forest' | 'midnight' | 'desert' | 'blocks' | 'cabinet';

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
  blocks: {
    label: 'Blocks', swatch: '#5DAE38', isDark: false, bg: '#CDEBA6', border: '#4A2D12', wall: '#6E4522', start: '#BBD9FF', goal: '#FFE48A',
    racers: ['#D8402B', '#1F5FA8', '#7F57C2', '#B27B00', '#1E1B18', '#0F766E'], racerStroke: '#FFFFFF',
  },
  cabinet: {
    label: 'Arcade', swatch: '#7B2CFF', isDark: true, bg: '#05060F', border: '#3F63FF', wall: '#4B70FF', start: '#1B2150', goal: '#5C4A00',
    racers: ['#FFE14A', '#FF5CB0', '#2BE07A', '#FF8E2B', '#7DE6FF', '#D0A9FF'], racerStroke: '#05060F',
  },
};

const MAZE_THEME_IDS = Object.keys(MAZE_THEMES) as MazeThemeId[];
const MAZE_THEME_OPTIONS = MAZE_THEME_IDS.map((id) => ({
  id,
  label: MAZE_THEMES[id].label,
  swatch: MAZE_THEMES[id].swatch,
  isDark: MAZE_THEMES[id].isDark,
}));

const KEY_DIR: Record<string, MazeDir> = { ArrowUp: 'U', w: 'U', ArrowDown: 'D', s: 'D', ArrowLeft: 'L', a: 'L', ArrowRight: 'R', d: 'R' };
const PAD = [
  { dir: 'U', label: 'Up', Icon: ArrowUp, area: '1 / 2' },
  { dir: 'L', label: 'Left', Icon: ArrowLeft, area: '2 / 1' },
  { dir: 'D', label: 'Down', Icon: ArrowDown, area: '2 / 2' },
  { dir: 'R', label: 'Right', Icon: ArrowRight, area: '2 / 3' },
] as const;
const STEP_MS = 38;

/** Walks a runner cell by cell along each of their turns, so nobody jumps through a wall */
function useWalk(at: number, turn: number, cells: ReadonlyArray<number>): { cell: number; trail: number[] } {
  const [shown, setShown] = useState({ cell: at, trail: [at] });
  const queue = useRef<number[]>([]);
  const seen = useRef(turn);
  useEffect(() => {
    if (turn > seen.current) queue.current.push(...(turn === seen.current + 1 ? cells : [at]));
    seen.current = turn;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn]);
  useEffect(() => {
    const t = setInterval(() => {
      const next = queue.current.shift();
      if (next === undefined) return;
      setShown(({ trail }) => {
        // Walking back over your own steps rolls the trail up
        const before = trail[trail.length - 2] === next;
        return { cell: next, trail: before ? trail.slice(0, -1) : [...trail, next] };
      });
    }, STEP_MS);
    return () => clearInterval(t);
  }, []);
  return shown;
}

export interface MazeRaceGameViewProps {
  state: MazeRaceState;
  myPlayerId: string;
  playerName: (id: string) => string;
  canAct: boolean;
  onAction: (action: MazeRaceAction) => void;
  /** Cells to light up as the way on */
  hint?: ReadonlyArray<number>;
  tools?: React.ReactNode;
}

const Runner: React.FC<{ state: MazeRaceState; id: string; colour: string; edge: string; me?: boolean; onWalk?: (w: { cell: number; trail: number[] }) => void }> = ({ state, id, colour, edge, me, onWalk }) => {
  const walk = useWalk(state.positions[id]!, state.moves[id]!, state.last[id]!);
  const N = state.size;
  const told = useRef(onWalk);
  told.current = onWalk;
  useEffect(() => told.current?.(walk), [walk]);
  return (
    <g style={{ transform: `translate(${(walk.cell % N) * 10 + 5}px, ${Math.floor(walk.cell / N) * 10 + 5}px)`, transition: `transform ${STEP_MS}ms linear` }}>
      {me && <circle r="4.4" fill={colour} opacity="0.3" className="animate-pulse" />}
      <circle r={me ? 3.3 : 2.6} fill={colour} stroke={edge} strokeWidth="0.9" />
      <circle cx="-1" cy="-1.1" r="0.8" fill="#fff" opacity="0.75" />
    </g>
  );
};

export const MazeRaceGameView: React.FC<MazeRaceGameViewProps> = ({ state, myPlayerId, playerName, canAct, onAction, hint = [], tools }) => {
  const [themeId, setThemeId] = useBoardTheme<MazeThemeId>('vt_maze_theme_v1', MAZE_THEME_IDS, 'paper');
  const pal = MAZE_THEMES[themeId];
  const N = state.size;
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [mine, setMine] = useState<{ cell: number; trail: number[] }>({ cell: 0, trail: [0] });
  const [bump, setBump] = useState(0);
  const playing = state.playerOrder.includes(myPlayerId);

  const go = (dir: MazeDir) => {
    if (!canAct || !playing) return;
    if (canStepMaze(state.walls, N, state.positions[myPlayerId]!, dir) === null) {
      audioManager.playSfx('bump');
      setBump((b) => b + 1);
      return;
    }
    onAction({ type: 'move', dir });
  };
  const goRef = useRef(go);
  goRef.current = go;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dir = KEY_DIR[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!dir || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) goRef.current(dir);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const heard = useRef(0);
  useEffect(() => {
    if (mine.trail.length === 1) return;
    if (mine.cell === state.goalIdx) audioManager.playSfx('exit');
    else if (++heard.current % 2) audioManager.playSfx('footstep', 0.9 + (heard.current % 3) * 0.08);
  }, [mine, state.goalIdx]);

  // Every wall in one path: a 21 by 21 maze has close to five hundred of them
  const walls = useMemo(
    () =>
      state.walls
        .map((mask, i) => {
          const x = (i % N) * 10;
          const y = Math.floor(i / N) * 10;
          return `${mask & WALL_TOP ? `M${x} ${y}h10` : ''}${mask & WALL_LEFT ? `M${x} ${y}v10` : ''}${mask & WALL_RIGHT && i % N === N - 1 ? `M${x + 10} ${y}v10` : ''}${mask & WALL_BOTTOM && i >= N * (N - 1) ? `M${x} ${y + 10}h10` : ''}`;
        })
        .join(''),
    // The maze never changes during a race, but every update from a server brings a new copy
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.walls.join()],
  );
  const centre = (i: number) => `${(i % N) * 10 + 5} ${Math.floor(i / N) * 10 + 5}`;
  const way = (cells: ReadonlyArray<number>) => `M${cells.map(centre).join('L')}`;
  const colourOf = (id: string) => {
    const order = [myPlayerId, ...state.playerOrder.filter((p) => p !== myPlayerId)];
    return pal.racers[order.indexOf(id) % pal.racers.length]!;
  };
  const gx = (state.goalIdx % N) * 10;
  const gy = Math.floor(state.goalIdx / N) * 10;
  const dark = state.torch && playing && !state.winnerPlayerId;

  return (
    <DuelTable
      skins={<BoardThemePills options={MAZE_THEME_OPTIONS} value={themeId} onChange={setThemeId} compact label="Maze board style" />}
      top={<RaceBar racers={state.playerOrder.map((id) => ({ id, name: playerName(id), tone: colourOf(id), value: state.steps[id] ?? 0, note: 'steps', done: state.positions[id] === state.goalIdx }))} />}
      board={
        <div
          key={bump}
          className={`aspect-square touch-none rounded-2xl border-4 p-[1.5%] shadow-2xl ${bump ? 'vt-shake' : ''}`}
          style={{ backgroundColor: pal.bg, borderColor: pal.border }}
          onPointerDown={(e) => {
            swipe.current = { x: e.clientX, y: e.clientY };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          // Acts as soon as the direction is clear, and one long drag can take several turns
          onPointerMove={(e) => {
            const s = swipe.current;
            if (!s) return;
            const dx = e.clientX - s.x;
            const dy = e.clientY - s.y;
            if (Math.hypot(dx, dy) < 24) return;
            swipe.current = { x: e.clientX, y: e.clientY };
            const dir: MazeDir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : dy > 0 ? 'D' : 'U';
            // Mid-drag a wall is only the hand arriving early, so it makes no fuss
            if (playing && canStepMaze(state.walls, N, state.positions[myPlayerId]!, dir) !== null) go(dir);
          }}
          onPointerUp={() => { swipe.current = null; }}
          onPointerCancel={() => { swipe.current = null; }}
        >
          <svg viewBox={`-1 -1 ${N * 10 + 2} ${N * 10 + 2}`} className="h-full w-full" role="img" aria-label={`Maze, ${N} by ${N}. The flag is in the bottom right corner.`}>
            <defs>
              <radialGradient id="vt-torch"><stop offset="0.55" stopColor="#000" /><stop offset="1" stopColor="#000" stopOpacity="0" /></radialGradient>
              <mask id="vt-dark" maskUnits="userSpaceOnUse" x="-1" y="-1" width={N * 10 + 2} height={N * 10 + 2}>
                <rect x="-1" y="-1" width={N * 10 + 2} height={N * 10 + 2} fill="#fff" />
                <path d={way(mine.trail)} fill="none" stroke="#000" strokeOpacity="0.45" strokeWidth="13" strokeLinecap="square" />
                <circle r="27" fill="url(#vt-torch)" style={{ transform: `translate(${(mine.cell % N) * 10 + 5}px, ${Math.floor(mine.cell / N) * 10 + 5}px)`, transition: `transform ${STEP_MS}ms linear` }} />
              </mask>
            </defs>
            <rect width="10" height="10" fill={pal.start} />
            <rect x={gx} y={gy} width="10" height="10" fill={pal.goal} />
            {playing && <path d={way(mine.trail)} fill="none" stroke={colourOf(myPlayerId)} strokeOpacity="0.38" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
            <path d={walls} stroke={pal.wall} strokeWidth="1.5" strokeLinecap="round" fill="none" />
            {dark && <rect x="-1" y="-1" width={N * 10 + 2} height={N * 10 + 2} fill="#05070d" mask="url(#vt-dark)" />}
            {hint.length > 0 && <path d={way([state.positions[myPlayerId]!, ...hint])} className="animate-pulse" fill="none" stroke="#F59E0B" strokeWidth="2.6" strokeDasharray="0.1 5" strokeLinecap="round" />}
            <g transform={`translate(${gx + 3} ${gy + 1.4})`}><path d="M0 0v7.2" stroke="#1f2937" strokeWidth="0.9" strokeLinecap="round" /><path d="M0 0.2 5 2 0 3.9Z" fill="#dc2626" stroke="#fff" strokeWidth="0.3" /></g>
            {state.playerOrder.filter((id) => id !== myPlayerId).map((id) => <Runner key={id} state={state} id={id} colour={colourOf(id)} edge={pal.racerStroke} />)}
            {playing && <Runner state={state} id={myPlayerId} colour={colourOf(myPlayerId)} edge={pal.racerStroke} me onWalk={setMine} />}
          </svg>
        </div>
      }
      me={
        <div className="mx-auto grid w-60 max-w-full grid-cols-3 gap-2" role="group" aria-label="Move">
          {PAD.map(({ dir, label, Icon, area }) => (
            <button
              key={dir}
              type="button"
              aria-label={label}
              disabled={!canAct}
              // On press, not release: a race is no place to wait for the finger to lift
              onPointerDown={() => go(dir)}
              onClick={(e) => e.detail === 0 && go(dir)}
              style={{ gridArea: area }}
              className="vt-solid vt-solid-thick flex h-14 touch-none items-center justify-center rounded-2xl bg-white/20 text-white active:bg-[var(--vt-primary)] active:text-[var(--vt-primary-fg)]"
            >
              <Icon className="h-6 w-6" />
            </button>
          ))}
        </div>
      }
      tools={tools}
    />
  );
};
