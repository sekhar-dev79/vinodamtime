import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Dices, Hand, Lock, Trophy, Zap } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import {
  SNAKE_PLAYER_COLORS,
  SNAKE_PLAYER_SYMBOLS,
  squareToGridCoord,
  type SnakeLadderAction,
  type SnakeLadderState,
} from '@vinodam/game-snake-and-ladder';
import { Badge, Button, cn, Switch } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { StageOptions } from '../stage/GameStage';
import { Dice3D } from '../components/Dice3D';

type SnakeBoardThemeId =
  | 'classic-vibrant'
  | 'royal-wood'
  | 'pastel'
  | 'jungle'
  | 'ocean'
  | 'jaipur'
  | 'obsidian-glow'
  | 'coral-reef';

interface SnakeThemeConfig {
  label: string;
  swatch: string;
  isDark: boolean;
  frame: string;
  tiles: [string, string, string, string];
  tileText: [string, string, string, string];
  numStroke: string;
  pawnColors: ReadonlyArray<string>;
  pawnStroke: string;
  pawnText: string;
}

const BOARD_THEMES: Record<SnakeBoardThemeId, SnakeThemeConfig> = {
  'classic-vibrant': {
    label: 'Classic',
    swatch: '#16A34A',
    isDark: false,
    frame: 'linear-gradient(145deg, #065F46 0%, #064E3B 55%, #047857 100%)',
    tiles: ['#2563EB', '#16A34A', '#FACC15', '#DC2626'],
    tileText: ['#FFFFFF', '#FFFFFF', '#1E293B', '#FFFFFF'],
    numStroke: 'rgba(15, 23, 42, 0.35)',
    pawnColors: SNAKE_PLAYER_COLORS,
    pawnStroke: '#FFFFFF',
    pawnText: '#FFFFFF',
  },
  'royal-wood': {
    label: 'Wood',
    swatch: '#854D27',
    isDark: false,
    frame: 'linear-gradient(145deg, #7C4422 0%, #4A2511 55%, #6B3618 100%)',
    tiles: ['#FEF3C7', '#FDE68A', '#FFFBEB', '#FCD34D'],
    tileText: ['#451A03', '#451A03', '#78350F', '#451A03'],
    numStroke: 'rgba(255, 255, 255, 0.65)',
    pawnColors: ['#B91C1C', '#1D4ED8', '#047857', '#6D28D9', '#BE185D', '#0F172A'],
    pawnStroke: '#FFFFFF',
    pawnText: '#FFFFFF',
  },
  pastel: {
    label: 'Pastel',
    swatch: '#7C3AED',
    isDark: false,
    frame: 'linear-gradient(145deg, #7C3AED 0%, #5B21B6 55%, #6D28D9 100%)',
    tiles: ['#BAE6FD', '#BBF7D0', '#FEF08A', '#FECDD3'],
    tileText: ['#0C4A6E', '#14532D', '#713F12', '#881337'],
    numStroke: 'rgba(255, 255, 255, 0.7)',
    pawnColors: ['#E11D48', '#2563EB', '#059669', '#7C3AED', '#EA580C', '#0F172A'],
    pawnStroke: '#FFFFFF',
    pawnText: '#FFFFFF',
  },
  jungle: {
    label: 'Jungle',
    swatch: '#3F6212',
    isDark: true,
    frame: 'linear-gradient(145deg, #431407 0%, #270C04 55%, #713F12 100%)',
    tiles: ['#3F6212', '#15803D', '#CA8A04', '#4D7C0F'],
    tileText: ['#FEFCE8', '#FEFCE8', '#1C1917', '#FEFCE8'],
    numStroke: 'rgba(0, 0, 0, 0.5)',
    pawnColors: ['#FB7185', '#38BDF8', '#FDE047', '#E879F9', '#FDBA74', '#F8FAFC'],
    pawnStroke: '#0F172A',
    pawnText: '#0F172A',
  },
  ocean: {
    label: 'Ocean',
    swatch: '#0284C7',
    isDark: false,
    frame: 'linear-gradient(145deg, #075985 0%, #0C4A6E 55%, #0284C7 100%)',
    tiles: ['#0EA5E9', '#06B6D4', '#FDE68A', '#FB7185'],
    tileText: ['#FFFFFF', '#FFFFFF', '#451A03', '#FFFFFF'],
    numStroke: 'rgba(15, 23, 42, 0.35)',
    pawnColors: ['#DC2626', '#1E3A8A', '#FACC15', '#7C3AED', '#10B981', '#0F172A'],
    pawnStroke: '#FFFFFF',
    pawnText: '#FFFFFF',
  },
  jaipur: {
    label: 'Jaipur',
    swatch: '#C2410C',
    isDark: false,
    frame: 'linear-gradient(145deg, #9A3412 0%, #7C2D12 55%, #B45309 100%)',
    tiles: ['#C2410C', '#0F766E', '#F59E0B', '#FEF3C7'],
    tileText: ['#FFFFFF', '#FFFFFF', '#451A03', '#7C2D12'],
    numStroke: 'rgba(0, 0, 0, 0.2)',
    pawnColors: ['#BE185D', '#1D4ED8', '#15803D', '#6D28D9', '#0F172A', '#E11D48'],
    pawnStroke: '#FFFFFF',
    pawnText: '#FFFFFF',
  },
  'obsidian-glow': {
    label: 'Obsidian',
    swatch: '#0F172A',
    isDark: true,
    frame: 'linear-gradient(145deg, #334155 0%, #020617 55%, #1E293B 100%)',
    tiles: ['#111827', '#1E293B', '#0F172A', '#1E1B4B'],
    tileText: ['#93C5FD', '#6EE7B7', '#FDE047', '#F9A8D4'],
    numStroke: 'rgba(0, 0, 0, 0.8)',
    pawnColors: ['#F43F5E', '#38BDF8', '#FDE047', '#4ADE80', '#C084FC', '#FB923C'],
    pawnStroke: '#020617',
    pawnText: '#020617',
  },
  'coral-reef': {
    label: 'Coral',
    swatch: '#0D9488',
    isDark: false,
    frame: 'linear-gradient(145deg, #115E59 0%, #134E4A 55%, #0F766E 100%)',
    tiles: ['#CCFBF1', '#FED7AA', '#E0F2FE', '#FDE68A'],
    tileText: ['#115E59', '#9A3412', '#075985', '#92400E'],
    numStroke: 'rgba(255, 255, 255, 0.6)',
    pawnColors: ['#DC2626', '#0369A1', '#15803D', '#9333EA', '#C2410C', '#0F172A'],
    pawnStroke: '#FFFFFF',
    pawnText: '#FFFFFF',
  },
};

const SNAKE_THEME_IDS = Object.keys(BOARD_THEMES) as SnakeBoardThemeId[];
const SNAKE_THEME_OPTIONS = SNAKE_THEME_IDS.map((id) => ({
  id,
  label: BOARD_THEMES[id].label,
  swatch: BOARD_THEMES[id].swatch,
  isDark: BOARD_THEMES[id].isDark,
}));

const SNAKE_PALETTES: Array<[string, string, string]> = [
  ['#16A34A', '#4ADE80', '#14532D'],
  ['#9333EA', '#C084FC', '#581C87'],
  ['#EC4899', '#F472B6', '#831843'],
  ['#F59E0B', '#FCD34D', '#78350F'],
  ['#0EA5E9', '#7DD3FC', '#0C4A6E'],
  ['#EF4444', '#FCA5A5', '#7F1D1D'],
  ['#14B8A6', '#5EEAD4', '#115E59'],
  ['#F97316', '#FDBA74', '#7C2D12'],
];

const cellCenterPct = (sq: number) => {
  const [r, c] = squareToGridCoord(sq);
  return { x: c * 10 + 5, y: r * 10 + 5 };
};

/** Contrast-matched glossy 3D sculpted pawn (zero GPU blur filters!) */
const ConicalPawn: React.FC<{
  color: string;
  stroke: string;
  textColor: string;
  symbol: string;
  hopping: boolean;
  title: string;
}> = ({ color, stroke, textColor, symbol, hopping, title }) => (
  <svg
    viewBox="0 0 36 44"
    className={cn('h-6 w-5 sm:h-7 sm:w-6 overflow-visible', hopping && 'vt-pawn-hop')}
    role="img"
    aria-label={title}
  >
    <ellipse cx="18" cy="40.5" rx="11.5" ry="3.5" fill="rgba(0,0,0,0.38)" />
    <path
      d="M18 14 C11 22, 7 31, 9 36 C10 39, 26 39, 27 36 C29 31, 25 22, 18 14 Z"
      fill={color}
      stroke={stroke}
      strokeWidth="2.4"
    />
    <circle cx="18" cy="11" r="8" fill={color} stroke={stroke} strokeWidth="2.4" />
    <ellipse cx="15" cy="8.5" rx="2.8" ry="1.8" fill="rgba(255,255,255,0.6)" />
    <text x="18" y="33" textAnchor="middle" fill={textColor} fontSize="9.5" fontWeight="900">
      {symbol}
    </text>
  </svg>
);

export interface SnakeLadderGameViewProps {
  state: SnakeLadderState;
  playerName: (id: string) => string;
  /** Strictly locks manual moves and dice rolls to THIS player only (pass undefined only for same-device Pass & Play). */
  myPlayerId?: string;
  canAct: boolean;
  botThinking?: boolean;
  onAction: (action: SnakeLadderAction) => void;
  onAnimatingChange?: (busy: boolean) => void;
}

interface PendingManualMove {
  pid: string;
  from: number;
  landingSq: number;
  finalSq: number;
  dice: number;
  eventKind: SnakeLadderState['lastEventKind'];
}

export const SnakeLadderGameView: React.FC<SnakeLadderGameViewProps> = ({
  state,
  playerName,
  myPlayerId,
  canAct,
  botThinking = false,
  onAction,
  onAnimatingChange,
}) => {
  const [boardTheme, setBoardTheme] = useBoardTheme<SnakeBoardThemeId>(
    'vt_snake_theme_v1',
    SNAKE_THEME_IDS,
    'classic-vibrant',
  );
  const [moveMode, setMoveMode] = useState<'manual' | 'auto'>('manual');
  const [diceTick, setDiceTick] = useState(0);

  const [displayPos, setDisplayPos] = useState<Record<string, number>>(state.positions);
  const [hoppingPid, setHoppingPid] = useState<string | null>(null);
  const [hopTick, setHopTick] = useState(0);
  const [pendingManual, setPendingManual] = useState<PendingManualMove | null>(null);
  const [lastRollerId, setLastRollerId] = useState<string | null>(null);

  const prevPosRef = useRef<Record<string, number>>(state.positions);
  const prevMovesRef = useRef(state.movesCount);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const moveModeRef = useRef(moveMode);
  const myPlayerIdRef = useRef(myPlayerId);
  const onAnimatingRef = useRef(onAnimatingChange);
  const stateRef = useRef(state);

  moveModeRef.current = moveMode;
  myPlayerIdRef.current = myPlayerId;
  onAnimatingRef.current = onAnimatingChange;
  stateRef.current = state;

  // Cleanup timer on unmount only
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      onAnimatingRef.current?.(false);
    };
  }, []);

  // Reset cleanly on new game
  useEffect(() => {
    if (state.movesCount === 0) {
      if (timerRef.current) clearTimeout(timerRef.current);
      setDisplayPos(state.positions);
      prevPosRef.current = state.positions;
      prevMovesRef.current = 0;
      setPendingManual(null);
      setHoppingPid(null);
      setLastRollerId(null);
      onAnimatingRef.current?.(false);
    }
  }, [state.movesCount, state.positions]);

  const animateStepPath = (move: PendingManualMove, finalPositions: Record<string, number>) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    onAnimatingRef.current?.(true);
    setPendingManual(null);

    const steps: number[] = [];
    for (let s = move.from + 1; s <= move.landingSq; s++) steps.push(s);

    const working: Record<string, number> = { ...displayPos, [move.pid]: move.from };
    let idx = 0;

    const tick = () => {
      if (idx >= steps.length) {
        if (move.finalSq !== move.landingSq) {
          working[move.pid] = move.finalSq;
          setDisplayPos({ ...working });
          setHoppingPid(move.pid);
          setHopTick((k) => k + 1);
          audioManager.playSfx(move.finalSq > move.landingSq ? 'ladder' : 'snake');
          timerRef.current = setTimeout(() => {
            setDisplayPos(finalPositions);
            setHoppingPid(null);
            if (move.eventKind === 'finish') audioManager.playSfx('winner');
            onAnimatingRef.current?.(false);
          }, 340);
        } else {
          setDisplayPos(finalPositions);
          setHoppingPid(null);
          if (move.eventKind === 'finish') audioManager.playSfx('winner');
          onAnimatingRef.current?.(false);
        }
        return;
      }
      working[move.pid] = steps[idx]!;
      setDisplayPos({ ...working });
      setHoppingPid(move.pid);
      setHopTick((k) => k + 1);
      audioManager.playSfx('hop');
      idx++;
      timerRef.current = setTimeout(tick, 130);
    };

    tick();
  };

  // Watch strictly `state.movesCount` so unrelated re-renders NEVER cancel an active hop!
  useEffect(() => {
    const cur = stateRef.current;
    if (cur.movesCount === prevMovesRef.current || cur.movesCount === 0) return;

    const before = prevPosRef.current;
    const after = cur.positions;
    prevMovesRef.current = cur.movesCount;
    prevPosRef.current = after;

    if (timerRef.current) clearTimeout(timerRef.current);
    setDiceTick((k) => k + 1);
    audioManager.playSfx('dice');

    // Identify EXACTLY who moved
    let mover: string | null = null;
    for (const pid of cur.playerOrder) {
      if ((before[pid] ?? 0) !== (after[pid] ?? 0)) {
        mover = pid;
        break;
      }
    }
    setLastRollerId(mover ?? cur.currentTurnPlayerId);

    if (!mover) {
      // Bounce / forfeit (position didn't change)
      setPendingManual(null);
      if (cur.lastEventKind === 'bounce' || cur.lastEventKind === 'forfeit') {
        audioManager.playSfx('wrong');
      }
      setDisplayPos(after);
      onAnimatingRef.current?.(false);
      return;
    }

    const from = before[mover] ?? 0;
    const dice = cur.lastDice ?? 1;
    const landingSq = Math.min(100, from + dice);
    const finalSq = after[mover] ?? landingSq;
    const mv: PendingManualMove = {
      pid: mover,
      from,
      landingSq,
      finalSq,
      dice,
      eventKind: cur.lastEventKind,
    };

    // STRICT OWNERSHIP CHECK:
    // Manual tap-to-move is shown ONLY to the player who owns this roll!
    // Online opponents and Bots ALWAYS auto-animate so nobody can ever move another player's pawn!
    const viewerId = myPlayerIdRef.current;
    const isMyOwnRoll = viewerId ? mover === viewerId : !mover.startsWith('Bot');
    const shouldPromptManual = moveModeRef.current === 'manual' && isMyOwnRoll;

    if (shouldPromptManual) {
      onAnimatingRef.current?.(true);
      // Sync everyone else to their true positions while holding ONLY my pawn at `before` for manual tap
      setDisplayPos({ ...after, [mover]: before[mover] ?? 0 });
      setPendingManual(mv);
      return;
    }

    // Opponent or Auto mode: clear any stale manual prompt and auto-animate smoothly
    setPendingManual(null);
    setDisplayPos({ ...after, [mover]: before[mover] ?? 0 });
    onAnimatingRef.current?.(true);
    timerRef.current = setTimeout(() => {
      animateStepPath(mv, after);
    }, 280);
  }, [state.movesCount]);

  const theme = BOARD_THEMES[boardTheme];
  const curTurnName = playerName(state.currentTurnPlayerId);
  const myManualPending =
    pendingManual && (!myPlayerId || pendingManual.pid === myPlayerId) ? pendingManual : null;

  const boardSquares = useMemo(() => {
    const out: number[] = [];
    for (let r = 0; r < 10; r++) {
      const rowFromBottom = 9 - r;
      for (let c = 0; c < 10; c++) {
        const colInRow = rowFromBottom % 2 === 0 ? c : 9 - c;
        out.push(rowFromBottom * 10 + colInRow + 1);
      }
    }
    return out;
  }, []);

  const manualPathSet = new Set<number>();
  if (myManualPending) {
    for (let s = myManualPending.from + 1; s < myManualPending.landingSq; s++) manualPathSet.add(s);
  }

  const handleConfirmManual = () => {
    if (!myManualPending) return;
    // Double-check ownership before confirming
    if (myPlayerId && myManualPending.pid !== myPlayerId) return;
    animateStepPath(myManualPending, state.positions);
  };

  const activeTurnIdx = Math.max(0, state.playerOrder.indexOf(state.currentTurnPlayerId));
  const rollerIdx = Math.max(
    0,
    state.playerOrder.indexOf(lastRollerId ?? state.currentTurnPlayerId),
  );
  const pawnPal = theme.pawnColors;
  const rollerColor = pawnPal[rollerIdx % pawnPal.length]!;
  const isMyRollTurn = canAct && !myManualPending && !state.winnerPlayerId;

  // Precompute lightweight SVG paths ONCE per board layout (zero feDropShadow GPU lag!)
  const staticOverlaySvg = useMemo(
    () => (
      <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full z-10">
        {/* Chunky 3D Wooden Ladders (fast offset stroke shadows instead of feDropShadow filter!) */}
        {Object.entries(state.ladders).map(([fromS, toS]) => {
          const a = cellCenterPct(Number(fromS));
          const b = cellCenterPct(Number(toS));
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = (-dy / len) * 1.65;
          const ny = (dx / len) * 1.65;
          const steps = Math.max(4, Math.floor(len / 4.2));
          return (
            <g key={`lad-${fromS}`}>
              <g transform="translate(0.55, 0.7)" opacity="0.32">
                <line x1={a.x - nx} y1={a.y - ny} x2={b.x - nx} y2={b.y - ny} stroke="#000000" strokeWidth="2.1" strokeLinecap="round" />
                <line x1={a.x + nx} y1={a.y + ny} x2={b.x + nx} y2={b.y + ny} stroke="#000000" strokeWidth="2.1" strokeLinecap="round" />
              </g>
              <line x1={a.x - nx} y1={a.y - ny} x2={b.x - nx} y2={b.y - ny} stroke="#451A03" strokeWidth="1.9" strokeLinecap="round" />
              <line x1={a.x + nx} y1={a.y + ny} x2={b.x + nx} y2={b.y + ny} stroke="#451A03" strokeWidth="1.9" strokeLinecap="round" />
              {Array.from({ length: steps }, (_, i) => {
                const t = (i + 1) / (steps + 1);
                const rx = a.x + dx * t;
                const ry = a.y + dy * t;
                return (
                  <g key={i}>
                    <line x1={rx - nx} y1={ry - ny} x2={rx + nx} y2={ry + ny} stroke="#451A03" strokeWidth="1.45" strokeLinecap="round" />
                    <line x1={rx - nx} y1={ry - ny} x2={rx + nx} y2={ry + ny} stroke="#FDE68A" strokeWidth="0.72" strokeLinecap="round" />
                  </g>
                );
              })}
              <line x1={a.x - nx} y1={a.y - ny} x2={b.x - nx} y2={b.y - ny} stroke="#F59E0B" strokeWidth="0.95" strokeLinecap="round" />
              <line x1={a.x + nx} y1={a.y + ny} x2={b.x + nx} y2={b.y + ny} stroke="#F59E0B" strokeWidth="0.95" strokeLinecap="round" />
            </g>
          );
        })}

        {/* Expressive Glossy Snakes (fast offset shadow copy!) */}
        {Object.entries(state.snakes).map(([headS, tailS], idx) => {
          const h = cellCenterPct(Number(headS));
          const t = cellCenterPct(Number(tailS));
          const [bodyCol, spotCol, darkCol] = SNAKE_PALETTES[idx % SNAKE_PALETTES.length]!;
          const mx = (h.x + t.x) / 2;
          const side = idx % 2 === 0 ? 1 : -1;
          const c1x = mx + side * Math.max(7, Math.abs(h.y - t.y) * 0.28);
          const c1y = h.y + (t.y - h.y) * 0.28;
          const c2x = mx - side * Math.max(6, Math.abs(h.y - t.y) * 0.22);
          const c2y = h.y + (t.y - h.y) * 0.72;
          const d = `M ${h.x} ${h.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${t.x} ${t.y}`;
          return (
            <g key={`snk-${headS}`}>
              <path d={d} transform="translate(0.55, 0.75)" fill="none" stroke="rgba(0,0,0,0.3)" strokeWidth="3.6" strokeLinecap="round" />
              <path d={d} fill="none" stroke={darkCol} strokeWidth="3.6" strokeLinecap="round" />
              <path d={d} fill="none" stroke={bodyCol} strokeWidth="2.5" strokeLinecap="round" />
              <path d={d} fill="none" stroke={spotCol} strokeWidth="1.25" strokeDasharray="1.8 2.8" strokeLinecap="round" />
              <path
                d={`M ${h.x + side * 2.2} ${h.y + 0.6} L ${h.x + side * 4.5} ${h.y + 1.1} M ${h.x + side * 3.8} ${h.y + 0.9} L ${h.x + side * 4.8} ${h.y + 0.2}`}
                stroke="#DC2626"
                strokeWidth="0.45"
                strokeLinecap="round"
              />
              <ellipse cx={h.x} cy={h.y} rx="3.1" ry="2.4" fill={bodyCol} stroke={darkCol} strokeWidth="0.6" />
              <circle cx={h.x - 0.9} cy={h.y - 0.9} r="1.0" fill="#FFFFFF" stroke={darkCol} strokeWidth="0.25" />
              <circle cx={h.x + 1.0} cy={h.y - 0.8} r="1.0" fill="#FFFFFF" stroke={darkCol} strokeWidth="0.25" />
              <circle cx={h.x - 0.7} cy={h.y - 0.9} r="0.45" fill="#0F172A" />
              <circle cx={h.x + 1.2} cy={h.y - 0.8} r="0.45" fill="#0F172A" />
            </g>
          );
        })}
      </svg>
    ),
    [state.ladders, state.snakes],
  );

  return (
    <div className="vt-wings flex w-full flex-col items-center gap-2.5">
      <StageOptions
        inline={
          <div className="w-full max-w-[max(300px,var(--vt-board,460px))] flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-3 py-2">
            <span className="text-xs sm:text-sm font-extrabold truncate flex items-center gap-1.5">
              <span
                className="h-3 w-3 rounded-full shrink-0 border border-white shadow"
                style={{ backgroundColor: pawnPal[activeTurnIdx % pawnPal.length] }}
              />
              {state.currentTurnPlayerId.startsWith('Bot') && !state.winnerPlayerId && <Bot className="h-3.5 w-3.5 shrink-0" />}
              {myManualPending
                ? `Your Move! Tap sq ${myManualPending.landingSq}`
                : state.winnerPlayerId
                  ? `🏆 ${playerName(state.winnerPlayerId)} reached 100!`
                  : botThinking
                    ? `${curTurnName} is rolling...`
                    : isMyRollTurn
                      ? myPlayerId
                        ? 'Your Turn — Roll 3D Dice!'
                        : `${curTurnName}’s Turn`
                      : `${curTurnName}’s Turn (Locked)`}
            </span>

            <button
              type="button"
              onClick={() => setMoveMode((m) => (m === 'manual' ? 'auto' : 'manual'))}
              aria-label="Toggle manual or auto move"
              className={cn(
                'inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[10px] font-bold shrink-0',
                moveMode === 'manual'
                  ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)]/15 text-[var(--vt-primary)]'
                  : 'border-[var(--vt-border)] bg-[var(--vt-surface)] text-[var(--vt-fg-muted)]',
              )}
            >
              {moveMode === 'manual' ? <Hand className="h-3 w-3" /> : <Zap className="h-3 w-3" />}
              {moveMode === 'manual' ? 'My Tap Move' : 'Auto Hop'}
            </button>
          </div>
        }
      >
        <Switch
          label="Move my own pawn after rolling"
          checked={moveMode === 'manual'}
          onChange={(on) => setMoveMode(on ? 'manual' : 'auto')}
        />
      </StageOptions>

      {/* Board Theme Pills (hidden in Full Screen, live-switchable on Normal Screen) */}
      <BoardThemePills
        options={SNAKE_THEME_OPTIONS}
        value={boardTheme}
        onChange={setBoardTheme}
        label="Snake and Ladder board theme"
      />

      {/* Straight Flat 2D Top-Down Board — pawns float cleanly above borders with zero clipping! */}
      <div className="vt-wing-board w-full max-w-[var(--vt-board,460px)]">
        <div
          className="relative w-full aspect-square rounded-2xl p-2.5 sm:p-3 overflow-visible"
          style={{
            background: theme.frame,
            boxShadow: '0 10px 26px -8px rgba(0,0,0,0.42), inset 0 2px 3px rgba(255,255,255,0.24)',
          }}
        >
          <div className="relative h-full w-full overflow-visible">
            <div className="grid h-full w-full grid-cols-10 grid-rows-10 overflow-visible">
              {boardSquares.map((sq) => {
                const [r, c] = squareToGridCoord(sq);
                const tileIdx = (r * 3 + c) % 4;
                const tileColor = theme.tiles[tileIdx]!;
                const tileText = theme.tileText[tileIdx]!;
                const isTarget = myManualPending?.landingSq === sq;
                const isPath = manualPathSet.has(sq);
                const occupants = state.playerOrder
                  .map((pid, pIdx) => ({ pid, pIdx, pos: displayPos[pid] ?? 0 }))
                  .filter((o) => o.pos === sq);
                const cornerClass =
                  r === 0 && c === 0
                    ? 'rounded-tl-xl'
                    : r === 0 && c === 9
                      ? 'rounded-tr-xl'
                      : r === 9 && c === 0
                        ? 'rounded-bl-xl'
                        : r === 9 && c === 9
                          ? 'rounded-br-xl'
                          : '';

                return (
                  <button
                    key={sq}
                    type="button"
                    disabled={!isTarget}
                    onClick={handleConfirmManual}
                    aria-label={isTarget ? `Move my pawn to square ${sq}` : `Square ${sq}`}
                    style={{ backgroundColor: tileColor }}
                    className={cn(
                      'relative flex items-start justify-start p-[2px] border-[0.5px] text-left overflow-visible',
                      theme.isDark ? 'border-white/15' : 'border-black/15',
                      cornerClass,
                      isTarget && 'vt-target-pulse z-30 cursor-pointer',
                      isPath && 'brightness-110 ring-2 ring-inset ring-white/75',
                      occupants.length > 0 && 'z-20',
                      !isTarget && 'cursor-default',
                    )}
                  >
                    {sq === 1 && (
                      <span className={cn('absolute inset-0 flex items-center justify-center bg-gradient-to-br from-amber-300 to-amber-500 text-[9px] sm:text-[10px] font-black text-amber-950 shadow-inner', cornerClass)}>
                        GO!
                      </span>
                    )}
                    {sq === 100 && (
                      <span className={cn('absolute inset-0 flex items-center justify-center bg-gradient-to-br from-amber-300 via-yellow-400 to-orange-500', cornerClass)}>
                        <Trophy className="h-4 w-4 sm:h-5 sm:w-5 text-amber-950" />
                      </span>
                    )}
                    {sq !== 1 && sq !== 100 && (
                      <span
                        className="tabular-nums text-[9px] sm:text-[11px] font-black leading-none z-0"
                        style={{
                          color: tileText,
                          textShadow: `0 1px 1.5px ${theme.numStroke}`,
                        }}
                      >
                        {sq}
                      </span>
                    )}

                    {isTarget && (
                      <span className="absolute inset-0 flex items-center justify-center z-40 pointer-events-none">
                        <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-900 shadow border border-white">
                          TAP
                        </span>
                      </span>
                    )}

                    {occupants.length > 0 && (
                      <div className="absolute inset-0 flex items-center justify-center z-30 pointer-events-none overflow-visible">
                        {occupants.slice(0, 3).map((o, i) => (
                          <div
                            key={hoppingPid === o.pid ? `${o.pid}-${hopTick}` : o.pid}
                            className={occupants.length > 1 ? (i === 0 ? '-mr-2' : '') : ''}
                          >
                            <ConicalPawn
                              color={pawnPal[o.pIdx % pawnPal.length]!}
                              stroke={theme.pawnStroke}
                              textColor={theme.pawnText}
                              symbol={SNAKE_PLAYER_SYMBOLS[o.pIdx % SNAKE_PLAYER_SYMBOLS.length]!}
                              hopping={hoppingPid === o.pid}
                              title={playerName(o.pid)}
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="pointer-events-none absolute inset-0 rounded-xl overflow-hidden z-10">
              {staticOverlaySvg}
            </div>
          </div>
        </div>
      </div>

      {/* Controls Tray: 3D Dice Cube strictly locked to YOUR turn & YOUR moves! (Keep opacity: 1 so CSS preserve-3d never flattens!) */}
      <div
        className={cn(
          'vt-wing-l w-full max-w-[max(300px,var(--vt-board,460px))] flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 p-3 shadow-sm transition-colors',
          isMyRollTurn || myManualPending
            ? 'border-[var(--vt-primary)] bg-[var(--vt-surface)]'
            : 'border-[var(--vt-border)] bg-[var(--vt-bg)]',
        )}
      >
        <div className="flex items-center gap-3 min-w-0 flex-[1_1_170px]">
          <div
            className={cn(
              'rounded-2xl p-1 border bg-white/95 shrink-0',
              isMyRollTurn && 'ring-2 ring-amber-400',
            )}
            style={{ borderColor: rollerColor }}
          >
            <Dice3D
              value={state.lastDice}
              rollTick={diceTick}
              size={44}
              accentColor={rollerColor}
              disabled={!isMyRollTurn}
              ariaLabel={isMyRollTurn ? 'Roll my 3D dice' : `${curTurnName}'s dice (locked)`}
              onClick={isMyRollTurn ? () => onAction({ type: 'roll' }) : undefined}
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[var(--vt-fg-muted)]">
              {myManualPending
                ? `Your Roll: ${myManualPending.dice}`
                : lastRollerId
                  ? `${playerName(lastRollerId)} rolled ${state.lastDice ?? '-'}`
                  : 'Ready to Roll'}
            </p>
            <p className="text-xs font-semibold text-[var(--vt-fg)] leading-snug line-clamp-2">
              {myManualPending
                ? `Tap square ${myManualPending.landingSq} on the board or tap Move.`
                : state.lastEvent}
            </p>
          </div>
        </div>

        {myManualPending ? (
          <Button size="md" variant="accent" onClick={handleConfirmManual} className="shrink-0">
            Move +{myManualPending.dice}
          </Button>
        ) : isMyRollTurn ? (
          <Button size="md" variant="primary" onClick={() => onAction({ type: 'roll' })} className="shrink-0">
            <Dices className="h-4 w-4" /> Roll
          </Button>
        ) : !state.winnerPlayerId ? (
          <Badge tone="neutral" className="shrink-0 flex items-center gap-1">
            <Lock className="h-3 w-3" /> {botThinking ? 'Bot...' : 'Wait'}
          </Badge>
        ) : null}
      </div>

      {/* Player Score Strip */}
      <div className="vt-wing-r vt-wing-stack grid grid-cols-2 sm:grid-cols-3 gap-2 w-full max-w-[max(300px,var(--vt-board,460px))]">
        {state.playerOrder.map((pid, idx) => {
          const active = state.currentTurnPlayerId === pid && !state.winnerPlayerId;
          const isMe = myPlayerId === pid;
          const color = pawnPal[idx % pawnPal.length]!;
          return (
            <div
              key={pid}
              className={cn(
                'flex items-center gap-2 rounded-xl border-2 px-2.5 py-1.5 text-xs transition-all',
                active ? 'bg-white dark:bg-slate-900 shadow-sm' : 'border-[var(--vt-border)] bg-[var(--vt-bg)] opacity-80',
              )}
              style={{ borderColor: active ? color : undefined }}
            >
              <span
                className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black shrink-0"
                style={{ backgroundColor: color, color: theme.pawnText }}
              >
                {SNAKE_PLAYER_SYMBOLS[idx % SNAKE_PLAYER_SYMBOLS.length]}
              </span>
              <div className="min-w-0">
                <p className="font-bold truncate">
                  {isMe && playerName(pid) !== 'You' ? `${playerName(pid)} (You)` : playerName(pid)}
                </p>
                <p className="text-[10px] text-[var(--vt-fg-muted)] tabular-nums">
                  Sq {displayPos[pid] ?? 0}/100
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
