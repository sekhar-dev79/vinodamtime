import React, { useEffect, useRef, useState } from 'react';
import { Bot, Dices, Star } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import {
  getTokenBoardCoord,
  LUDO_SAFE_SQUARES,
  LUDO_TRACK_COORDS,
  type LudoAction,
  type LudoColor,
  type LudoState,
} from '@vinodam/game-ludo';
import { Badge, Button, cn } from '@vinodam/ui';

const COLOR_HEX: Record<LudoColor, { bg: string; dark: string; light: string; gloss: string; glow: string }> = {
  red: { bg: '#E11D48', dark: '#881337', light: '#FFE4E6', gloss: '#FDA4AF', glow: 'rgba(225, 29, 72, 0.45)' },
  green: { bg: '#16A34A', dark: '#14532D', light: '#DCFCE7', gloss: '#86EFAC', glow: 'rgba(22, 163, 74, 0.45)' },
  yellow: { bg: '#EAB308', dark: '#854D0E', light: '#FEF9C3', gloss: '#FEF08A', glow: 'rgba(234, 179, 8, 0.5)' },
  blue: { bg: '#2563EB', dark: '#1E3A8A', light: '#DBEAFE', gloss: '#93C5FD', glow: 'rgba(37, 99, 235, 0.45)' },
};

const DICE_PIPS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

export interface LudoGameViewProps {
  state: LudoState;
  playerName: (id: string) => string;
  canAct: boolean;
  botThinking?: boolean;
  onAction: (action: LudoAction) => void;
  onAnimatingChange?: (animating: boolean) => void;
}

/** Realistic 3D glossy sculpted Ludo pawn silhouette */
const LudoPawn3D: React.FC<{ color: LudoColor; idx: number; hopping: boolean; movable: boolean; compact: boolean }> = ({
  color,
  idx,
  hopping,
  movable,
  compact,
}) => {
  const c = COLOR_HEX[color];
  return (
    <div
      className={cn(
        'relative flex items-center justify-center rounded-full transition-transform select-none',
        compact ? 'h-[62%] w-[62%]' : 'h-[88%] w-[88%]',
        hopping && 'vt-pawn-hop z-30',
        movable && 'scale-110 z-20',
      )}
      style={{
        background: `radial-gradient(circle at 32% 28%, ${c.gloss} 0%, ${c.bg} 52%, ${c.dark} 100%)`,
        boxShadow: movable
          ? `0 0 0 2.5px #FFFFFF, 0 0 10px 3px ${c.bg}, 0 4px 6px rgba(0,0,0,0.45)`
          : `inset 0 2px 3px rgba(255,255,255,0.55), 0 3px 4px rgba(0,0,0,0.42)`,
        border: '1.5px solid rgba(255,255,255,0.88)',
      }}
    >
      {/* Inner crown ring + index numeral */}
      <span className="text-[8px] sm:text-[9px] font-black text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)] leading-none">
        {idx + 1}
      </span>
    </div>
  );
};

export const LudoGameView: React.FC<LudoGameViewProps> = ({
  state,
  playerName,
  canAct,
  botThinking = false,
  onAction,
  onAnimatingChange,
}) => {
  const [diceAnim, setDiceAnim] = useState(0);
  const [displayTokens, setDisplayTokens] = useState<Record<string, number[]>>(state.tokens);
  const [hoppingKey, setHoppingKey] = useState<string | null>(null);
  const [hopTick, setHopTick] = useState(0);

  const prevTokensRef = useRef<Record<string, number[]>>(state.tokens);
  const prevMovesRef = useRef(state.movesCount);
  const prevPhaseRef = useRef(state.phase);
  const prevDiceRef = useRef<number | null>(state.lastDice);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sync fresh game reset immediately when movesCount drops back to 0
  useEffect(() => {
    if (state.movesCount === 0) {
      if (timerRef.current) clearTimeout(timerRef.current);
      setDisplayTokens(state.tokens);
      prevTokensRef.current = state.tokens;
      prevMovesRef.current = 0;
      prevPhaseRef.current = state.phase;
      prevDiceRef.current = state.lastDice;
      setHoppingKey(null);
      onAnimatingChange?.(false);
    }
  }, [state.movesCount, state.tokens, state.phase, state.lastDice, onAnimatingChange]);

  // Step-by-step box-by-box hopping animation & crisp Web Audio SFX!
  useEffect(() => {
    if (state.movesCount === prevMovesRef.current) return undefined;
    const prevTokens = prevTokensRef.current;
    const nextTokens = state.tokens;
    const prevMoves = prevMovesRef.current;
    prevMovesRef.current = state.movesCount;
    prevTokensRef.current = nextTokens;

    // Detect if this update was a dice roll (movesCount advanced, dice rolled / phase changed to move or no-moves)
    const rolledThisTick =
      state.lastDice !== null && (state.phase === 'move' || state.lastDice !== prevDiceRef.current || state.lastEvent.includes('no moves') || state.lastEvent.includes('forfeits'));
    prevPhaseRef.current = state.phase;
    prevDiceRef.current = state.lastDice;

    // Check if any token actually changed position
    let moving: { pid: string; idx: number; from: number; to: number } | null = null;
    let capturedAny = false;
    for (const pid of state.playerOrder) {
      const pArr = prevTokens[pid] ?? [];
      const nArr = nextTokens[pid] ?? [];
      for (let i = 0; i < nArr.length; i++) {
        const f = pArr[i] ?? -1;
        const t = nArr[i] ?? -1;
        if (f !== t) {
          if (f >= 0 && t === -1) capturedAny = true;
          else if (t > f) moving = { pid, idx: i, from: f, to: t };
        }
      }
    }

    if (!moving && prevMoves !== state.movesCount) {
      if (rolledThisTick) {
        audioManager.playSfx('dice');
        setDiceAnim((k) => k + 1);
      }
      if (state.winnerPlayerId) audioManager.playSfx('winner');
      setDisplayTokens(nextTokens);
      return undefined;
    }

    if (moving) {
      const mv = moving;
      const steps: number[] = [];
      if (mv.from === -1 && mv.to === 0) {
        steps.push(0);
      } else {
        for (let p = mv.from + 1; p <= mv.to; p++) steps.push(p);
      }

      if (timerRef.current) clearTimeout(timerRef.current);
      onAnimatingChange?.(true);

      // Start from previous token layout and step box-by-box!
      const working: Record<string, number[]> = {};
      for (const pid of state.playerOrder) working[pid] = (prevTokens[pid] ?? nextTokens[pid]!).slice();

      let stepIdx = 0;
      const advanceStep = () => {
        if (stepIdx >= steps.length) {
          setDisplayTokens(nextTokens);
          setHoppingKey(null);
          if (capturedAny) audioManager.playSfx('capture');
          else if (mv.to === 56) audioManager.playSfx('correct');
          if (state.winnerPlayerId) audioManager.playSfx('winner');
          onAnimatingChange?.(false);
          return;
        }
        const pos = steps[stepIdx]!;
        working[mv.pid]![mv.idx] = pos;
        const clone: Record<string, number[]> = {};
        for (const pid of state.playerOrder) clone[pid] = working[pid]!.slice();
        setDisplayTokens(clone);
        setHoppingKey(`${mv.pid}-${mv.idx}`);
        setHopTick((t) => t + 1);
        audioManager.playSfx('hop');
        stepIdx++;
        timerRef.current = setTimeout(advanceStep, 180);
      };

      advanceStep();
      return () => {
        if (timerRef.current) clearTimeout(timerRef.current);
      };
    }

    return undefined;
  }, [state.movesCount, state.tokens, state.playerOrder, state.lastDice, state.phase, state.lastEvent, state.winnerPlayerId, onAnimatingChange]);

  const safeSet = new Set(
    LUDO_SAFE_SQUARES.map((idx) => {
      const [r, c] = LUDO_TRACK_COORDS[idx]!;
      return `${r},${c}`;
    }),
  );

  // Place animated displayTokens into cell buckets
  const tokensByCell = new Map<
    string,
    Array<{ pid: string; color: LudoColor; idx: number; movable: boolean; hopping: boolean }>
  >();
  for (const pid of state.playerOrder) {
    const color = state.colors[pid]!;
    const arr = displayTokens[pid] ?? state.tokens[pid]!;
    arr.forEach((relPos, idx) => {
      const [r, c] = getTokenBoardCoord(color, relPos, idx);
      const key = `${r},${c}`;
      const movable =
        canAct &&
        !hoppingKey &&
        state.phase === 'move' &&
        state.currentTurnPlayerId === pid &&
        state.movableTokenIndices.includes(idx);
      const list = tokensByCell.get(key) ?? [];
      list.push({ pid, color, idx, movable, hopping: hoppingKey === `${pid}-${idx}` });
      tokensByCell.set(key, list);
    });
  }

  const activeColor = state.colors[state.currentTurnPlayerId] ?? 'red';
  const curName = playerName(state.currentTurnPlayerId);
  const isBotTurn = state.currentTurnPlayerId.startsWith('Bot');

  const cellBg = (r: number, c: number): string => {
    if (r < 6 && c < 6) return COLOR_HEX.red.bg;
    if (r < 6 && c > 8) return COLOR_HEX.green.bg;
    if (r > 8 && c > 8) return COLOR_HEX.yellow.bg;
    if (r > 8 && c < 6) return COLOR_HEX.blue.bg;
    if (r === 7 && c >= 1 && c <= 5) return COLOR_HEX.red.light;
    if (c === 7 && r >= 1 && r <= 5) return COLOR_HEX.green.light;
    if (r === 7 && c >= 9 && c <= 13) return COLOR_HEX.yellow.light;
    if (c === 7 && r >= 9 && r <= 13) return COLOR_HEX.blue.light;
    if (r === 6 && c === 1) return COLOR_HEX.red.bg;
    if (r === 1 && c === 8) return COLOR_HEX.green.bg;
    if (r === 8 && c === 13) return COLOR_HEX.yellow.bg;
    if (r === 13 && c === 6) return COLOR_HEX.blue.bg;
    return '#FFFDF9';
  };

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {/* Turn Indicator Banner */}
      <div
        className="w-full max-w-[440px] flex items-center justify-between gap-2 rounded-2xl border-2 px-3 py-2 transition-all"
        style={{
          borderColor: COLOR_HEX[activeColor].bg,
          backgroundColor: COLOR_HEX[activeColor].light,
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={cn(
              'h-4 w-4 rounded-full border-2 border-white shadow shrink-0',
              !state.winnerPlayerId && 'animate-pulse',
            )}
            style={{ backgroundColor: COLOR_HEX[activeColor].bg }}
          />
          <span className="text-xs sm:text-sm font-extrabold text-slate-900 truncate flex items-center gap-1.5">
            {isBotTurn && !state.winnerPlayerId && <Bot className="h-3.5 w-3.5 shrink-0" />}
            {state.winnerPlayerId
              ? `🏆 ${playerName(state.winnerPlayerId)} Won!`
              : botThinking
                ? `${curName} is ${state.phase === 'roll' ? 'rolling dice...' : 'moving...'}`
                : `${curName}’s Turn`}
          </span>
        </div>
        <Badge tone={state.phase === 'move' ? 'warning' : 'primary'}>
          {state.winnerPlayerId ? 'Done' : state.phase === 'roll' ? 'Roll' : 'Move'}
        </Badge>
      </div>

      {/* Realistic 3D Framed Ludo Board */}
      <div
        className="relative w-full max-w-[440px] aspect-square rounded-2xl p-2 sm:p-2.5 shadow-[0_18px_36px_-10px_rgba(15,23,42,0.45)]"
        style={{
          background: 'linear-gradient(145deg, #7C4422 0%, #4A2511 55%, #6B3618 100%)',
          boxShadow: 'inset 0 2px 3px rgba(255,255,255,0.22), 0 18px 34px -10px rgba(0,0,0,0.48)',
        }}
      >
        <div className="relative h-full w-full rounded-xl overflow-hidden bg-white shadow-inner">
          <div
            className="grid h-full w-full"
            style={{
              gridTemplateColumns: 'repeat(15, minmax(0, 1fr))',
              gridTemplateRows: 'repeat(15, minmax(0, 1fr))',
            }}
          >
            {Array.from({ length: 15 }, (_, r) =>
              Array.from({ length: 15 }, (_, c) => {
                const isCenter = r >= 6 && r <= 8 && c >= 6 && c <= 8;
                const isYardInner =
                  (r >= 1 && r <= 4 && c >= 1 && c <= 4) ||
                  (r >= 1 && r <= 4 && c >= 10 && c <= 13) ||
                  (r >= 10 && r <= 13 && c >= 10 && c <= 13) ||
                  (r >= 10 && r <= 13 && c >= 1 && c <= 4);
                const isYardSlot =
                  ((r === 2 || r === 3) && (c === 2 || c === 3 || c === 11 || c === 12)) ||
                  ((r === 11 || r === 12) && (c === 2 || c === 3 || c === 11 || c === 12));
                const isStartColored =
                  (r === 6 && c === 1) ||
                  (r === 1 && c === 8) ||
                  (r === 8 && c === 13) ||
                  (r === 13 && c === 6);
                const isSafe = safeSet.has(`${r},${c}`);
                const isTrack = (r >= 6 && r <= 8) || (c >= 6 && c <= 8);
                const tokens = tokensByCell.get(`${r},${c}`) ?? [];

                // Active corner subtle pulse glow
                const yardColor =
                  r < 6 && c < 6 ? 'red' : r < 6 && c > 8 ? 'green' : r > 8 && c > 8 ? 'yellow' : r > 8 && c < 6 ? 'blue' : null;
                const activeYard = yardColor === activeColor && !state.winnerPlayerId;

                return (
                  <div
                    key={`${r}-${c}`}
                    className={cn(
                      'relative flex items-center justify-center',
                      !isCenter && isTrack && 'border-[0.5px] border-slate-300/90',
                      activeYard && !isYardInner && 'brightness-110',
                    )}
                    style={{
                      backgroundColor: isCenter ? '#F8FAFC' : isYardInner ? '#FFFDF9' : cellBg(r, c),
                      boxShadow: !isCenter && isTrack ? 'inset 0 1px 0 rgba(255,255,255,0.65)' : undefined,
                    }}
                  >
                    {/* Sculpted recessed circular pawn socket inside each yard */}
                    {isYardSlot && (
                      <span
                        className="absolute inset-[14%] rounded-full border"
                        style={{
                          backgroundColor: '#F1F5F9',
                          borderColor: yardColor ? COLOR_HEX[yardColor].bg : '#CBD5E1',
                          boxShadow: 'inset 0 2px 3px rgba(0,0,0,0.18)',
                        }}
                      />
                    )}
                    {isSafe && tokens.length === 0 && (
                      <Star
                        className={cn(
                          'h-3 w-3',
                          isStartColored ? 'text-white fill-white/80' : 'text-amber-500 fill-amber-200',
                        )}
                        aria-label="Safe star square"
                      />
                    )}
                    {tokens.length > 0 && (
                      <div className="relative z-10 flex h-full w-full flex-wrap items-center justify-center gap-[1px] p-[1px]">
                        {tokens.slice(0, 2).map((tk) => (
                          <button
                            key={tk.hopping ? `${tk.pid}-${tk.idx}-${hopTick}` : `${tk.pid}-${tk.idx}`}
                            type="button"
                            disabled={!tk.movable}
                            onClick={() => onAction({ type: 'move', tokenIndex: tk.idx })}
                            aria-label={`${tk.color} token ${tk.idx + 1}${tk.movable ? ' (movable)' : ''}`}
                            className={cn(
                              'flex items-center justify-center h-full w-full',
                              tokens.length > 1 && 'w-[48%] h-[75%]',
                              tk.movable ? 'cursor-pointer' : 'cursor-default',
                            )}
                          >
                            <LudoPawn3D
                              color={tk.color}
                              idx={tk.idx}
                              hopping={tk.hopping}
                              movable={tk.movable}
                              compact={tokens.length > 1}
                            />
                          </button>
                        ))}
                        {tokens.length > 2 && (
                          <span className="absolute -bottom-0.5 -right-0.5 z-30 rounded-full bg-slate-900 px-1 text-[7px] font-bold text-white">
                            +{tokens.length - 2}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              }),
            )}
          </div>

          {/* 3D Shaded Center Home Triangle */}
          <svg
            viewBox="0 0 100 100"
            className="pointer-events-none absolute left-[40%] top-[40%] h-[20%] w-[20%] drop-shadow-md"
          >
            <polygon points="0,0 100,0 50,50" fill={COLOR_HEX.green.bg} stroke="#FFFFFF" strokeWidth="1.5" />
            <polygon points="100,0 100,100 50,50" fill={COLOR_HEX.yellow.bg} stroke="#FFFFFF" strokeWidth="1.5" />
            <polygon points="0,100 100,100 50,50" fill={COLOR_HEX.blue.bg} stroke="#FFFFFF" strokeWidth="1.5" />
            <polygon points="0,0 0,100 50,50" fill={COLOR_HEX.red.bg} stroke="#FFFFFF" strokeWidth="1.5" />
            <circle cx="50" cy="50" r="16" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
            <text x="50" y="56" textAnchor="middle" fontSize="16" fontWeight="900" fill="#B45309">★</text>
          </svg>
        </div>
      </div>

      {/* Tactile 3D Dice + Player Roll Button (LOCKED during Bot turns!) */}
      <div className="w-full max-w-[440px] flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-surface)] p-3 shadow-sm">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div
            key={diceAnim}
            className={cn(
              'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 bg-gradient-to-br from-white to-slate-100 shadow-[0_4px_0_#CBD5E1,0_8px_14px_rgba(0,0,0,0.18)]',
              diceAnim > 0 && 'vt-dice-3d-roll',
            )}
            style={{ borderColor: COLOR_HEX[activeColor].bg }}
          >
            {state.lastDice ? (
              <svg viewBox="0 0 100 100" className="h-9 w-9">
                {(DICE_PIPS[state.lastDice] ?? []).map(([x, y], i) => (
                  <circle key={i} cx={x} cy={y} r="10.5" fill={COLOR_HEX[activeColor].dark} />
                ))}
              </svg>
            ) : (
              <Dices className="h-6 w-6 text-slate-400" />
            )}
          </div>
          <p className="text-xs font-semibold text-[var(--vt-fg-muted)] leading-snug line-clamp-2">
            {state.lastEvent}
          </p>
        </div>

        {canAct && !hoppingKey && state.phase === 'roll' && !state.winnerPlayerId && (
          <Button size="md" variant="primary" onClick={() => onAction({ type: 'roll' })}>
            <Dices className="h-4 w-4" /> Roll Dice
          </Button>
        )}

        {canAct && !hoppingKey && state.phase === 'move' && !state.winnerPlayerId && (
          <div className="flex flex-wrap gap-1.5">
            {state.movableTokenIndices.map((idx) => (
              <Button key={idx} size="sm" variant="accent" onClick={() => onAction({ type: 'move', tokenIndex: idx })}>
                Move #{idx + 1}
              </Button>
            ))}
          </div>
        )}

        {!canAct && !state.winnerPlayerId && (
          <Badge tone="neutral" className="shrink-0">
            {isBotTurn ? 'Bot Turn...' : 'Waiting...'}
          </Badge>
        )}
      </div>

      {/* Player Status Cards highlighting whose turn it is */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full max-w-[440px]">
        {state.playerOrder.map((pid) => {
          const col = state.colors[pid]!;
          const homeCnt = state.tokens[pid]!.filter((p) => p === 56).length;
          const active = state.currentTurnPlayerId === pid && !state.winnerPlayerId;
          return (
            <div
              key={pid}
              className={cn(
                'flex items-center gap-2 rounded-xl border-2 px-2.5 py-1.5 text-xs transition-all',
                active ? 'bg-white dark:bg-slate-900 shadow-md scale-[1.03]' : 'border-[var(--vt-border)] bg-[var(--vt-bg)] opacity-80',
              )}
              style={{ borderColor: active ? COLOR_HEX[col].bg : undefined }}
            >
              <span
                className={cn('h-3.5 w-3.5 rounded-full shrink-0 border border-white shadow', active && 'animate-pulse')}
                style={{ backgroundColor: COLOR_HEX[col].bg }}
              />
              <div className="min-w-0">
                <p className="font-bold truncate">{playerName(pid)}</p>
                <p className="text-[10px] text-[var(--vt-fg-muted)]">{homeCnt}/{state.tokensPerPlayer} home</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
