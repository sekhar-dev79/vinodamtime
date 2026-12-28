import React, { useEffect, useRef, useState } from 'react';
import { Bot, Box, Dices, Hand, Layers, Trophy, Zap } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import {
  SNAKE_PLAYER_COLORS,
  SNAKE_PLAYER_SYMBOLS,
  squareToGridCoord,
  type SnakeLadderAction,
  type SnakeLadderState,
} from '@vinodam/game-snake-and-ladder';
import { Badge, Button, cn } from '@vinodam/ui';
import { Dice3D } from '../components/Dice3D';

type SnakeBoardThemeId = 'classic-vibrant' | 'royal-wood' | 'pastel' | 'jungle' | 'ocean' | 'jaipur';

const BOARD_THEMES: Record<
  SnakeBoardThemeId,
  { label: string; frame: string; tiles: [string, string, string, string]; text: string; numStroke: string }
> = {
  'classic-vibrant': {
    label: 'Classic',
    frame: 'linear-gradient(145deg, #065F46 0%, #064E3B 55%, #047857 100%)',
    tiles: ['#2563EB', '#16A34A', '#FACC15', '#DC2626'],
    text: '#FFFFFF',
    numStroke: 'rgba(15, 23, 42, 0.72)',
  },
  'royal-wood': {
    label: 'Wood',
    frame: 'linear-gradient(145deg, #7C4422 0%, #4A2511 55%, #6B3618 100%)',
    tiles: ['#FEF3C7', '#FDE68A', '#FFFBEB', '#FCD34D'],
    text: '#451A03',
    numStroke: 'rgba(255, 255, 255, 0.65)',
  },
  pastel: {
    label: 'Pastel',
    frame: 'linear-gradient(145deg, #7C3AED 0%, #5B21B6 55%, #6D28D9 100%)',
    tiles: ['#BAE6FD', '#BBF7D0', '#FEF08A', '#FECDD3'],
    text: '#1E293B',
    numStroke: 'rgba(255, 255, 255, 0.75)',
  },
  jungle: {
    label: 'Jungle',
    frame: 'linear-gradient(145deg, #431407 0%, #270C04 55%, #713F12 100%)',
    tiles: ['#3F6212', '#15803D', '#CA8A04', '#4D7C0F'],
    text: '#FEFCE8',
    numStroke: 'rgba(15, 23, 42, 0.68)',
  },
  ocean: {
    label: 'Ocean',
    frame: 'linear-gradient(145deg, #075985 0%, #0C4A6E 55%, #0284C7 100%)',
    tiles: ['#0EA5E9', '#06B6D4', '#FDE68A', '#FB7185'],
    text: '#FFFFFF',
    numStroke: 'rgba(15, 23, 42, 0.65)',
  },
  jaipur: {
    label: 'Jaipur',
    frame: 'linear-gradient(145deg, #9A3412 0%, #7C2D12 55%, #B45309 100%)',
    tiles: ['#C2410C', '#0F766E', '#F59E0B', '#FEF3C7'],
    text: '#1E293B',
    numStroke: 'rgba(255, 255, 255, 0.72)',
  },
};

const SNAKE_PALETTES: Array<[string, string, string]> = [
  ['#16A34A', '#4ADE80', '#14532D'], // emerald
  ['#9333EA', '#C084FC', '#581C87'], // purple
  ['#EC4899', '#F472B6', '#831843'], // pink
  ['#F59E0B', '#FCD34D', '#78350F'], // golden
  ['#0EA5E9', '#7DD3FC', '#0C4A6E'], // cyan
  ['#EF4444', '#FCA5A5', '#7F1D1D'], // crimson
  ['#14B8A6', '#5EEAD4', '#115E59'], // teal
  ['#F97316', '#FDBA74', '#7C2D12'], // coral orange
];

const cellCenterPct = (sq: number) => {
  const [r, c] = squareToGridCoord(sq);
  return { x: c * 10 + 5, y: r * 10 + 5 };
};

/** 3D glossy teardrop pawn piece for Snake & Ladder */
const ConicalPawn: React.FC<{ color: string; symbol: string; hopping: boolean; title: string }> = ({
  color,
  symbol,
  hopping,
  title,
}) => (
  <svg
    viewBox="0 0 36 44"
    className={cn('h-6 w-5 sm:h-7 sm:w-6 drop-shadow-[0_3px_2px_rgba(0,0,0,0.48)]', hopping && 'vt-pawn-hop')}
    role="img"
    aria-label={title}
  >
    <ellipse cx="18" cy="40" rx="11" ry="3.5" fill="rgba(0,0,0,0.34)" />
    <path
      d="M18 14 C11 22, 7 31, 9 36 C10 39, 26 39, 27 36 C29 31, 25 22, 18 14 Z"
      fill={color}
      stroke="#FFFFFF"
      strokeWidth="2.2"
    />
    <circle cx="18" cy="11" r="8" fill={color} stroke="#FFFFFF" strokeWidth="2.2" />
    <ellipse cx="15" cy="8.5" rx="2.8" ry="1.8" fill="rgba(255,255,255,0.6)" />
    <text x="18" y="33" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="900">
      {symbol}
    </text>
  </svg>
);

export interface SnakeLadderGameViewProps {
  state: SnakeLadderState;
  playerName: (id: string) => string;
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
  canAct,
  botThinking = false,
  onAction,
  onAnimatingChange,
}) => {
  const [boardTheme, setBoardTheme] = useState<SnakeBoardThemeId>('classic-vibrant');
  const [tilt3D, setTilt3D] = useState(true);
  const [moveMode, setMoveMode] = useState<'manual' | 'auto'>('manual');
  const [diceTick, setDiceTick] = useState(0);

  const [displayPos, setDisplayPos] = useState<Record<string, number>>(state.positions);
  const [hoppingPid, setHoppingPid] = useState<string | null>(null);
  const [hopTick, setHopTick] = useState(0);
  const [pendingManual, setPendingManual] = useState<PendingManualMove | null>(null);

  const prevPosRef = useRef<Record<string, number>>(state.positions);
  const prevMovesRef = useRef(state.movesCount);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Reset cleanly on new game
  useEffect(() => {
    if (state.movesCount === 0) {
      if (timerRef.current) clearTimeout(timerRef.current);
      setDisplayPos(state.positions);
      prevPosRef.current = state.positions;
      prevMovesRef.current = 0;
      setPendingManual(null);
      setHoppingPid(null);
      onAnimatingChange?.(false);
    }
  }, [state.movesCount, state.positions, onAnimatingChange]);

  const animateStepPath = (move: PendingManualMove, finalPositions: Record<string, number>) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    onAnimatingChange?.(true);
    setPendingManual(null);

    const steps: number[] = [];
    for (let s = move.from + 1; s <= move.landingSq; s++) steps.push(s);

    const working = { ...prevPosRef.current };
    let idx = 0;

    const tick = () => {
      if (idx >= steps.length) {
        if (move.finalSq !== move.landingSq) {
          // Climb ladder or slide down snake!
          working[move.pid] = move.finalSq;
          setDisplayPos({ ...working });
          setHoppingPid(move.pid);
          setHopTick((k) => k + 1);
          audioManager.playSfx(move.finalSq > move.landingSq ? 'ladder' : 'snake');
          timerRef.current = setTimeout(() => {
            setDisplayPos(finalPositions);
            setHoppingPid(null);
            if (move.eventKind === 'finish') audioManager.playSfx('winner');
            onAnimatingChange?.(false);
          }, 420);
        } else {
          setDisplayPos(finalPositions);
          setHoppingPid(null);
          if (move.eventKind === 'finish') audioManager.playSfx('winner');
          onAnimatingChange?.(false);
        }
        return;
      }
      working[move.pid] = steps[idx]!;
      setDisplayPos({ ...working });
      setHoppingPid(move.pid);
      setHopTick((k) => k + 1);
      audioManager.playSfx('hop');
      idx++;
      timerRef.current = setTimeout(tick, 155);
    };

    tick();
  };

  // Watch dice rolls & either queue a Manual Move (human!) or auto-animate step-by-step
  useEffect(() => {
    if (state.movesCount === prevMovesRef.current) return undefined;
    const before = prevPosRef.current;
    const after = state.positions;
    prevMovesRef.current = state.movesCount;
    prevPosRef.current = after;

    setDiceTick((k) => k + 1);
    audioManager.playSfx('dice');

    // Find which player rolled
    let mover: string | null = null;
    for (const pid of state.playerOrder) {
      if ((before[pid] ?? 0) !== (after[pid] ?? 0)) {
        mover = pid;
        break;
      }
    }

    if (!mover) {
      // Bounce / forfeit (position didn't change)
      if (state.lastEventKind === 'bounce' || state.lastEventKind === 'forfeit') {
        audioManager.playSfx('wrong');
      }
      setDisplayPos(after);
      return undefined;
    }

    const from = before[mover] ?? 0;
    const dice = state.lastDice ?? 1;
    const landingSq = Math.min(100, from + dice);
    const finalSq = after[mover] ?? landingSq;
    const mv: PendingManualMove = {
      pid: mover,
      from,
      landingSq,
      finalSq,
      dice,
      eventKind: state.lastEventKind,
    };

    const isHumanManual = moveMode === 'manual' && !mover.startsWith('Bot');
    if (isHumanManual) {
      onAnimatingChange?.(true);
      // Keep visual pawn at `before` so the player manually taps target square to move!
      setDisplayPos(before);
      setPendingManual(mv);
      return undefined;
    }

    // Auto / Bot: start step-by-step hop after brief dice settle
    timerRef.current = setTimeout(() => {
      animateStepPath(mv, after);
    }, 340);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [state.movesCount, state.positions, state.playerOrder, state.lastDice, state.lastEventKind, moveMode, onAnimatingChange]);

  const theme = BOARD_THEMES[boardTheme];
  const curTurnName = playerName(state.currentTurnPlayerId);

  const boardSquares: number[] = [];
  for (let r = 0; r < 10; r++) {
    const rowFromBottom = 9 - r;
    for (let c = 0; c < 10; c++) {
      const colInRow = rowFromBottom % 2 === 0 ? c : 9 - c;
      boardSquares.push(rowFromBottom * 10 + colInRow + 1);
    }
  }

  const manualPathSet = new Set<number>();
  if (pendingManual) {
    for (let s = pendingManual.from + 1; s < pendingManual.landingSq; s++) manualPathSet.add(s);
  }

  const handleConfirmManual = () => {
    if (!pendingManual) return;
    animateStepPath(pendingManual, state.positions);
  };

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {/* Top Toolbar: Turn Status + 3D Toggle + Theme + Manual/Auto Move */}
      <div className="w-full max-w-[460px] flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-3 py-2">
        <span className="text-xs sm:text-sm font-extrabold truncate flex items-center gap-1.5">
          {state.currentTurnPlayerId.startsWith('Bot') && !state.winnerPlayerId && <Bot className="h-3.5 w-3.5 shrink-0" />}
          {pendingManual
            ? `Tap square ${pendingManual.landingSq} to move!`
            : state.winnerPlayerId
              ? `🏆 ${playerName(state.winnerPlayerId)} reached 100!`
              : botThinking
                ? `${curTurnName} is rolling...`
                : `${curTurnName}’s Turn`}
        </span>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setMoveMode((m) => (m === 'manual' ? 'auto' : 'manual'))}
            aria-label="Toggle manual or auto move"
            className={cn(
              'inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[10px] font-bold',
              moveMode === 'manual'
                ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)]/15 text-[var(--vt-primary)]'
                : 'border-[var(--vt-border)] bg-[var(--vt-surface)] text-[var(--vt-fg-muted)]',
            )}
          >
            {moveMode === 'manual' ? <Hand className="h-3 w-3" /> : <Zap className="h-3 w-3" />}
            {moveMode === 'manual' ? 'Manual' : 'Auto'}
          </button>
          <button
            type="button"
            onClick={() => setTilt3D((v) => !v)}
            aria-label="Toggle 3D board tilt"
            className={cn(
              'inline-flex h-7 items-center gap-1 rounded-lg border px-2 text-[10px] font-bold',
              tilt3D
                ? 'border-[var(--vt-accent)] bg-[var(--vt-accent)]/15 text-[var(--vt-accent)]'
                : 'border-[var(--vt-border)] bg-[var(--vt-surface)] text-[var(--vt-fg-muted)]',
            )}
          >
            {tilt3D ? <Box className="h-3 w-3" /> : <Layers className="h-3 w-3" />}
            {tilt3D ? '3D' : '2D'}
          </button>
        </div>
      </div>

      {/* Board Theme Pills */}
      <div className="flex flex-wrap justify-center gap-1.5">
        {(Object.keys(BOARD_THEMES) as SnakeBoardThemeId[]).map((tid) => (
          <button
            key={tid}
            type="button"
            onClick={() => setBoardTheme(tid)}
            className={cn(
              'rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-all',
              boardTheme === tid
                ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]'
                : 'border-[var(--vt-border)] bg-[var(--vt-surface)] text-[var(--vt-fg-muted)]',
            )}
          >
            {BOARD_THEMES[tid].label}
          </button>
        ))}
      </div>

      {/* 3D Framed Classic 10×10 Board */}
      <div className={cn('w-full max-w-[460px]', tilt3D && 'vt-board-3d-wrap pb-2')}>
        <div
          className={cn(
            'relative w-full aspect-square rounded-2xl p-2 sm:p-2.5',
            tilt3D ? 'vt-board-3d-tilt' : 'vt-board-3d-flat',
          )}
          style={{
            background: theme.frame,
            boxShadow: tilt3D
              ? '0 10px 0 rgba(15,23,42,0.45), 0 24px 36px -12px rgba(0,0,0,0.52), inset 0 2px 3px rgba(255,255,255,0.28)'
              : '0 12px 28px -8px rgba(0,0,0,0.38), inset 0 2px 3px rgba(255,255,255,0.22)',
          }}
        >
          <div className="relative h-full w-full rounded-xl overflow-hidden bg-white shadow-inner">
            <div className="grid h-full w-full grid-cols-10 grid-rows-10">
              {boardSquares.map((sq) => {
                const [r, c] = squareToGridCoord(sq);
                const tileColor = theme.tiles[(r * 3 + c) % 4]!;
                const isTarget = pendingManual?.landingSq === sq;
                const isPath = manualPathSet.has(sq);
                const occupants = state.playerOrder
                  .map((pid, pIdx) => ({ pid, pIdx, pos: displayPos[pid] ?? 0 }))
                  .filter((o) => o.pos === sq);

                return (
                  <button
                    key={sq}
                    type="button"
                    disabled={!isTarget}
                    onClick={handleConfirmManual}
                    aria-label={isTarget ? `Move pawn to square ${sq}` : `Square ${sq}`}
                    style={{ backgroundColor: tileColor }}
                    className={cn(
                      'relative flex items-start justify-start p-[2px] border-[0.5px] border-black/15 text-left',
                      isTarget && 'vt-target-pulse z-30 cursor-pointer',
                      isPath && 'brightness-110 ring-2 ring-inset ring-white/75',
                      !isTarget && 'cursor-default',
                    )}
                  >
                    {sq === 1 && (
                      <span className="absolute inset-0 flex items-center justify-center rounded-sm bg-gradient-to-br from-amber-300 to-amber-500 text-[9px] sm:text-[10px] font-black text-amber-950 shadow-inner">
                        GO!
                      </span>
                    )}
                    {sq === 100 && (
                      <span className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-amber-300 via-yellow-400 to-orange-500">
                        <Trophy className="h-4 w-4 sm:h-5 sm:w-5 text-amber-950 drop-shadow" />
                      </span>
                    )}
                    {sq !== 1 && sq !== 100 && (
                      <span
                        className="tabular-nums text-[9px] sm:text-[11px] font-black leading-none z-0"
                        style={{
                          color: theme.text,
                          textShadow: `0 1px 2px ${theme.numStroke}, 0 0 1px ${theme.numStroke}`,
                        }}
                      >
                        {sq}
                      </span>
                    )}

                    {/* Target Pulse Arrow Badge */}
                    {isTarget && (
                      <span className="absolute inset-0 flex items-center justify-center z-40 pointer-events-none">
                        <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-900 shadow-lg border border-white">
                          TAP
                        </span>
                      </span>
                    )}

                    {/* Glossy 3D Sculpted Pawns */}
                    {occupants.length > 0 && (
                      <div className="absolute inset-0 flex items-center justify-center z-20 pointer-events-none">
                        {occupants.slice(0, 3).map((o, i) => (
                          <div
                            key={hoppingPid === o.pid ? `${o.pid}-${hopTick}` : o.pid}
                            className={occupants.length > 1 ? (i === 0 ? '-mr-2' : '') : ''}
                          >
                            <ConicalPawn
                              color={SNAKE_PLAYER_COLORS[o.pIdx % SNAKE_PLAYER_COLORS.length]!}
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

            {/* Expressive Glossy 3D SVG Ladders & Snakes */}
            <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full z-10">
              <defs>
                <filter id="sl-shadow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0.4" dy="0.7" stdDeviation="0.55" floodOpacity="0.42" />
                </filter>
              </defs>

              {/* Chunky 3D Wooden Ladders */}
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
                  <g key={`lad-${fromS}`} filter="url(#sl-shadow)">
                    {/* Dark outline rails */}
                    <line x1={a.x - nx} y1={a.y - ny} x2={b.x - nx} y2={b.y - ny} stroke="#451A03" strokeWidth="1.9" strokeLinecap="round" />
                    <line x1={a.x + nx} y1={a.y + ny} x2={b.x + nx} y2={b.y + ny} stroke="#451A03" strokeWidth="1.9" strokeLinecap="round" />
                    {/* Rungs */}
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
                    {/* Inner bright wood rail sheen */}
                    <line x1={a.x - nx} y1={a.y - ny} x2={b.x - nx} y2={b.y - ny} stroke="#F59E0B" strokeWidth="0.95" strokeLinecap="round" />
                    <line x1={a.x + nx} y1={a.y + ny} x2={b.x + nx} y2={b.y + ny} stroke="#F59E0B" strokeWidth="0.95" strokeLinecap="round" />
                  </g>
                );
              })}

              {/* Playful Glossy 3D Snakes with eyes, spots & forked tongues! */}
              {Object.entries(state.snakes).map(([headS, tailS], idx) => {
                const h = cellCenterPct(Number(headS));
                const t = cellCenterPct(Number(tailS));
                const [bodyCol, spotCol, darkCol] = SNAKE_PALETTES[idx % SNAKE_PALETTES.length]!;
                const mx = (h.x + t.x) / 2;
                const my = (h.y + t.y) / 2;
                const side = idx % 2 === 0 ? 1 : -1;
                const c1x = mx + side * Math.max(7, Math.abs(h.y - t.y) * 0.28);
                const c1y = h.y + (t.y - h.y) * 0.28;
                const c2x = mx - side * Math.max(6, Math.abs(h.y - t.y) * 0.22);
                const c2y = h.y + (t.y - h.y) * 0.72;
                const d = `M ${h.x} ${h.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${t.x} ${t.y}`;
                return (
                  <g key={`snk-${headS}`} filter="url(#sl-shadow)">
                    {/* Dark outline */}
                    <path d={d} fill="none" stroke={darkCol} strokeWidth="3.6" strokeLinecap="round" />
                    {/* Rich colored body */}
                    <path d={d} fill="none" stroke={bodyCol} strokeWidth="2.5" strokeLinecap="round" />
                    {/* Playful striped spots along body */}
                    <path d={d} fill="none" stroke={spotCol} strokeWidth="1.25" strokeDasharray="1.8 2.8" strokeLinecap="round" />
                    {/* Forked red tongue */}
                    <path
                      d={`M ${h.x + side * 2.2} ${h.y + 0.6} L ${h.x + side * 4.5} ${h.y + 1.1} M ${h.x + side * 3.8} ${h.y + 0.9} L ${h.x + side * 4.8} ${h.y + 0.2}`}
                      stroke="#DC2626"
                      strokeWidth="0.45"
                      strokeLinecap="round"
                    />
                    {/* Expressive cartoon head */}
                    <ellipse cx={h.x} cy={h.y} rx="3.1" ry="2.4" fill={bodyCol} stroke={darkCol} strokeWidth="0.6" />
                    <circle cx={h.x - 0.9} cy={h.y - 0.9} r="1.0" fill="#FFFFFF" stroke={darkCol} strokeWidth="0.25" />
                    <circle cx={h.x + 1.0} cy={h.y - 0.8} r="1.0" fill="#FFFFFF" stroke={darkCol} strokeWidth="0.25" />
                    <circle cx={h.x - 0.7} cy={h.y - 0.9} r="0.45" fill="#0F172A" />
                    <circle cx={h.x + 1.2} cy={h.y - 0.8} r="0.45" fill="#0F172A" />
                  </g>
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      {/* Controls Tray with Real 3D Dice Cube + Manual Move Action */}
      <div className="w-full max-w-[460px] flex items-center justify-between gap-3 rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-surface)] p-3 shadow-sm">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <Dice3D
            value={state.lastDice}
            rollTick={diceTick}
            size={46}
            accentColor="#0F172A"
            disabled={!canAct || Boolean(pendingManual) || Boolean(state.winnerPlayerId)}
            onClick={() => {
              if (canAct && !pendingManual && !state.winnerPlayerId) onAction({ type: 'roll' });
            }}
          />
          <p className="text-xs font-semibold text-[var(--vt-fg)] leading-snug line-clamp-2">
            {pendingManual
              ? `Rolled ${pendingManual.dice}! Tap square ${pendingManual.landingSq} on board or Move.`
              : state.lastEvent}
          </p>
        </div>

        {pendingManual ? (
          <Button size="md" variant="accent" onClick={handleConfirmManual}>
            Move +{pendingManual.dice}
          </Button>
        ) : canAct && !state.winnerPlayerId ? (
          <Button size="md" variant="primary" onClick={() => onAction({ type: 'roll' })}>
            <Dices className="h-4 w-4" /> Roll
          </Button>
        ) : !state.winnerPlayerId ? (
          <Badge tone="neutral" className="shrink-0">Bot Turn...</Badge>
        ) : null}
      </div>

      {/* Player Score Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 w-full max-w-[460px]">
        {state.playerOrder.map((pid, idx) => {
          const active = state.currentTurnPlayerId === pid && !state.winnerPlayerId;
          const color = SNAKE_PLAYER_COLORS[idx % SNAKE_PLAYER_COLORS.length]!;
          return (
            <div
              key={pid}
              className={cn(
                'flex items-center gap-2 rounded-xl border-2 px-2.5 py-1.5 text-xs transition-all',
                active ? 'bg-white dark:bg-slate-900 shadow-md scale-[1.02]' : 'border-[var(--vt-border)] bg-[var(--vt-bg)] opacity-85',
              )}
              style={{ borderColor: active ? color : undefined }}
            >
              <span
                className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black text-white shrink-0 shadow"
                style={{ backgroundColor: color }}
              >
                {SNAKE_PLAYER_SYMBOLS[idx % SNAKE_PLAYER_SYMBOLS.length]}
              </span>
              <div className="min-w-0">
                <p className="font-bold truncate">{playerName(pid)}</p>
                <p className="text-[10px] text-[var(--vt-fg-muted)] tabular-nums">Sq {displayPos[pid] ?? 0}/100</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
