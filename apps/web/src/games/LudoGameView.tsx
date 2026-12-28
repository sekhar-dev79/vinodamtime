import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Lock, Star } from 'lucide-react';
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
import { Dice3D } from '../components/Dice3D';

type LudoBoardThemeId = 'classic' | 'velvet' | 'heritage' | 'neon-arcade' | 'festival' | 'crystal';

const LUDO_THEMES: Record<
  LudoBoardThemeId,
  {
    label: string;
    frame: string;
    boardBg: string;
    track: string;
    gridLine: string;
    palette?: Record<LudoColor, { bg: string; dark: string; light: string; gloss: string }>;
  }
> = {
  classic: {
    label: 'Classic',
    frame: 'linear-gradient(145deg, #1E3A8A 0%, #0A1D3B 55%, #1D4ED8 100%)',
    boardBg: '#FFFFFF',
    track: '#FFFDF9',
    gridLine: 'rgba(148, 163, 184, 0.72)',
  },
  velvet: {
    label: 'Velvet',
    frame: 'linear-gradient(145deg, #6B21A8 0%, #2E1065 55%, #7E22CE 100%)',
    boardBg: '#FAF5FF',
    track: '#FFFFFF',
    gridLine: 'rgba(167, 139, 250, 0.48)',
  },
  heritage: {
    label: 'Wood',
    frame: 'linear-gradient(145deg, #854D27 0%, #3E1C0A 55%, #7C4422 100%)',
    boardBg: '#FFFBEB',
    track: '#FFF8E7',
    gridLine: 'rgba(146, 64, 14, 0.35)',
  },
  'neon-arcade': {
    label: 'Neon',
    frame: 'linear-gradient(145deg, #0F172A 0%, #020617 55%, #1E1B4B 100%)',
    boardBg: '#0F172A',
    track: '#1E293B',
    gridLine: 'rgba(56, 189, 248, 0.28)',
    palette: {
      red: { bg: '#F43F5E', dark: '#881337', light: '#4C0519', gloss: '#FDA4AF' },
      green: { bg: '#10B981', dark: '#064E3B', light: '#022C22', gloss: '#6EE7B7' },
      yellow: { bg: '#FACC15', dark: '#713F12', light: '#422006', gloss: '#FEF08A' },
      blue: { bg: '#38BDF8', dark: '#0C4A6E', light: '#082F49', gloss: '#BAE6FD' },
    },
  },
  festival: {
    label: 'Festival',
    frame: 'linear-gradient(145deg, #C2410C 0%, #7C2D12 55%, #B45309 100%)',
    boardBg: '#FFF7ED',
    track: '#FFFBEB',
    gridLine: 'rgba(217, 119, 6, 0.32)',
    palette: {
      red: { bg: '#BE185D', dark: '#831843', light: '#FCE7F3', gloss: '#F9A8D4' },
      green: { bg: '#0F766E', dark: '#115E59', light: '#CCFBF1', gloss: '#5EEAD4' },
      yellow: { bg: '#D97706', dark: '#78350F', light: '#FEF3C7', gloss: '#FDE68A' },
      blue: { bg: '#6D28D9', dark: '#4C1D95', light: '#EDE9FE', gloss: '#C4B5FD' },
    },
  },
  crystal: {
    label: 'Crystal',
    frame: 'linear-gradient(145deg, #475569 0%, #1E293B 55%, #64748B 100%)',
    boardBg: '#F1F5F9',
    track: '#FFFFFF',
    gridLine: 'rgba(100, 116, 139, 0.32)',
    palette: {
      red: { bg: '#E11D48', dark: '#9F1239', light: '#FFE4E6', gloss: '#FDA4AF' },
      green: { bg: '#0D9488', dark: '#115E59', light: '#CCFBF1', gloss: '#5EEAD4' },
      yellow: { bg: '#F59E0B', dark: '#92400E', light: '#FEF3C7', gloss: '#FDE68A' },
      blue: { bg: '#0284C7', dark: '#075985', light: '#E0F2FE', gloss: '#7DD3FC' },
    },
  },
};

const COLOR_HEX: Record<LudoColor, { bg: string; dark: string; light: string; gloss: string }> = {
  red: { bg: '#EF4444', dark: '#991B1B', light: '#FEE2E2', gloss: '#FCA5A5' },
  green: { bg: '#16A34A', dark: '#14532D', light: '#DCFCE7', gloss: '#86EFAC' },
  yellow: { bg: '#EAB308', dark: '#854D0E', light: '#FEF9C3', gloss: '#FEF08A' },
  blue: { bg: '#2563EB', dark: '#1E3A8A', light: '#DBEAFE', gloss: '#93C5FD' },
};

/** Classic Ludo King glossy 3D map-pin pawn (zero CSS drop-shadow filters for crisp 60fps mobile rendering!) */
const LudoMapPinPawn: React.FC<{
  color: LudoColor;
  idx: number;
  hopping: boolean;
  movable: boolean;
  compact: boolean;
  inYard?: boolean;
}> = ({ color, idx, hopping, movable, compact, inYard = false }) => {
  const c = COLOR_HEX[color];
  return (
    <div
      className={cn(
        'relative flex items-center justify-center transition-transform select-none',
        compact ? 'h-[82%] w-[82%]' : inYard ? 'h-[104%] w-[104%] -mt-[8%]' : 'h-[118%] w-[108%] -mt-[26%]',
        hopping && 'vt-pawn-hop z-30',
        movable && 'scale-110 z-20',
      )}
    >
      <svg viewBox="0 0 36 46" className="h-full w-full">
        <ellipse cx="18" cy="42.5" rx="10.5" ry="3.4" fill="rgba(0,0,0,0.34)" />
        {movable && (
          <circle cx="18" cy="17" r="14.5" fill="rgba(250, 204, 21, 0.36)" stroke="#FACC15" strokeWidth="2.2" />
        )}
        <path
          d="M18 3 C9.5 3, 4 9.2, 4 17 C4 26.5, 18 40, 18 40 C18 40, 32 26.5, 32 17 C32 9.2, 26.5 3, 18 3 Z"
          fill="#FFFFFF"
          stroke={movable ? '#CA8A04' : c.dark}
          strokeWidth={movable ? '2.8' : '2'}
        />
        <circle cx="18" cy="17" r="9.5" fill={c.bg} stroke={c.dark} strokeWidth="1.2" />
        <ellipse cx="14.8" cy="13.2" rx="3.5" ry="2.2" fill={c.gloss} opacity="0.85" />
        <text x="18" y="20.6" textAnchor="middle" fill="#FFFFFF" fontSize="10" fontWeight="900">
          {idx + 1}
        </text>
      </svg>
    </div>
  );
};

export interface LudoGameViewProps {
  state: LudoState;
  playerName: (id: string) => string;
  myPlayerId?: string;
  canAct: boolean;
  botThinking?: boolean;
  onAction: (action: LudoAction) => void;
  onAnimatingChange?: (animating: boolean) => void;
}

const SAFE_SET = new Set(
  LUDO_SAFE_SQUARES.map((idx) => {
    const [r, c] = LUDO_TRACK_COORDS[idx]!;
    return `${r},${c}`;
  }),
);

export const LudoGameView: React.FC<LudoGameViewProps> = ({
  state,
  playerName,
  myPlayerId,
  canAct,
  botThinking = false,
  onAction,
  onAnimatingChange,
}) => {
  const [boardTheme, setBoardTheme] = useState<LudoBoardThemeId>('classic');
  const [diceTick, setDiceTick] = useState(0);
  const [displayTokens, setDisplayTokens] = useState<Record<string, number[]>>(state.tokens);
  const [hoppingKey, setHoppingKey] = useState<string | null>(null);
  const [hopTick, setHopTick] = useState(0);
  const [bonusBanner, setBonusBanner] = useState<string | null>(null);

  const prevTokensRef = useRef<Record<string, number[]>>(state.tokens);
  const prevMovesRef = useRef(state.movesCount);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animRunIdRef = useRef(0);
  const stateRef = useRef(state);
  const onAnimatingRef = useRef(onAnimatingChange);

  stateRef.current = state;
  onAnimatingRef.current = onAnimatingChange;

  // Release timer cleanly ONLY on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      onAnimatingRef.current?.(false);
    };
  }, []);

  // Sync cleanly when game resets
  useEffect(() => {
    if (state.movesCount === 0) {
      animRunIdRef.current++;
      if (timerRef.current) clearTimeout(timerRef.current);
      setDisplayTokens(state.tokens);
      prevTokensRef.current = state.tokens;
      prevMovesRef.current = 0;
      setHoppingKey(null);
      setBonusBanner(null);
      onAnimatingRef.current?.(false);
    }
  }, [state.movesCount, state.tokens]);

  // Step-by-step box-by-box hopping animation triggered STRICTLY by `state.movesCount`
  // Parent re-renders (StrictMode, socket updates, botThinking toggles) can NEVER stall `hoppingKey` or block bonus rolls!
  useEffect(() => {
    const cur = stateRef.current;
    if (cur.movesCount === prevMovesRef.current || cur.movesCount === 0) return;

    const prevTokens = prevTokensRef.current;
    const nextTokens = cur.tokens;
    prevMovesRef.current = cur.movesCount;
    prevTokensRef.current = nextTokens;

    let moving: { pid: string; idx: number; from: number; to: number } | null = null;
    let capturedAny = false;
    for (const pid of cur.playerOrder) {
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

    // No token moved => this tick was a dice roll! Spin the 3D dice cube every single roll!
    if (!moving) {
      if (cur.lastDice !== null) {
        audioManager.playSfx('dice');
        setDiceTick((k) => k + 1);
      }
      if (cur.winnerPlayerId) audioManager.playSfx('winner');
      setDisplayTokens(nextTokens);
      setHoppingKey(null);
      onAnimatingRef.current?.(false);
      return;
    }

    const mv = moving;
    const finishedHome = mv.to === 56;
    const gotBonus = !cur.winnerPlayerId && cur.phase === 'roll' && cur.currentTurnPlayerId === mv.pid;
    if (gotBonus) {
      if (capturedAny) setBonusBanner('💥 Capture! Bonus Roll — Roll Again!');
      else if (finishedHome) setBonusBanner('🏁 Home! Bonus Roll — Roll Again!');
      else if (cur.lastDice === 6) setBonusBanner('🎉 Rolled 6! Bonus Roll — Roll Again!');
      else setBonusBanner('Bonus Roll — Roll Again!');
    } else {
      setBonusBanner(null);
    }

    const steps: number[] = [];
    if (mv.from === -1 && mv.to === 0) steps.push(0);
    else for (let p = mv.from + 1; p <= mv.to; p++) steps.push(p);

    const runId = ++animRunIdRef.current;
    if (timerRef.current) clearTimeout(timerRef.current);
    onAnimatingRef.current?.(true);

    const working: Record<string, number[]> = {};
    for (const pid of cur.playerOrder) working[pid] = (prevTokens[pid] ?? nextTokens[pid]!).slice();

    let stepIdx = 0;
    const advanceStep = () => {
      if (animRunIdRef.current !== runId) return;
      if (stepIdx >= steps.length) {
        setDisplayTokens(nextTokens);
        setHoppingKey(null);
        if (capturedAny) audioManager.playSfx('capture');
        else if (finishedHome) audioManager.playSfx('correct');
        if (cur.winnerPlayerId) audioManager.playSfx('winner');
        onAnimatingRef.current?.(false);
        return;
      }
      working[mv.pid]![mv.idx] = steps[stepIdx]!;
      const clone: Record<string, number[]> = {};
      for (const pid of cur.playerOrder) clone[pid] = working[pid]!.slice();
      setDisplayTokens(clone);
      setHoppingKey(`${mv.pid}-${mv.idx}`);
      setHopTick((t) => t + 1);
      audioManager.playSfx('hop');
      stepIdx++;
      timerRef.current = setTimeout(advanceStep, 125);
    };

    advanceStep();
  }, [state.movesCount]);

  // Clear bonus banner once player rolls their bonus turn
  useEffect(() => {
    if (state.phase === 'move') setBonusBanner(null);
  }, [state.phase]);

  const theme = LUDO_THEMES[boardTheme];
  const colorMap = theme.palette ?? COLOR_HEX;
  const activeColor = state.colors[state.currentTurnPlayerId] ?? 'red';
  const curName = playerName(state.currentTurnPlayerId);
  const isBotTurn = state.currentTurnPlayerId.startsWith('Bot');
  const isAnimating = hoppingKey !== null;
  const rollUnlocked = canAct && !isAnimating && state.phase === 'roll' && !state.winnerPlayerId;

  const targetCellToToken = useMemo(() => {
    const map = new Map<string, number>();
    if (!canAct || isAnimating || state.phase !== 'move' || state.winnerPlayerId) return map;
    const pid = state.currentTurnPlayerId;
    const col = state.colors[pid]!;
    const dice = state.lastDice ?? 1;
    const arr = state.tokens[pid] ?? [];
    for (const idx of state.movableTokenIndices) {
      const cur = arr[idx] ?? -1;
      const dest = cur === -1 ? 0 : cur + dice;
      const [dr, dc] = getTokenBoardCoord(col, dest, idx);
      map.set(`${dr},${dc}`, idx);
    }
    return map;
  }, [canAct, isAnimating, state.phase, state.winnerPlayerId, state.currentTurnPlayerId, state.colors, state.lastDice, state.tokens, state.movableTokenIndices]);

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
        !isAnimating &&
        state.phase === 'move' &&
        state.currentTurnPlayerId === pid &&
        state.movableTokenIndices.includes(idx);
      const list = tokensByCell.get(key) ?? [];
      list.push({ pid, color, idx, movable, hopping: hoppingKey === `${pid}-${idx}` });
      tokensByCell.set(key, list);
    });
  }

  const playerByColor = (color: LudoColor) =>
    state.playerOrder.find((pid) => state.colors[pid] === color) ?? null;

  const renderCornerDock = (color: LudoColor, side: 'left' | 'right') => {
    const pid = playerByColor(color);
    const c = COLOR_HEX[color];
    const active = pid !== null && state.currentTurnPlayerId === pid && !state.winnerPlayerId;
    const homeCnt = pid ? (state.tokens[pid] ?? []).filter((p) => p === 56).length : 0;
    const isRollReady = active && rollUnlocked;
    const isBot = pid?.startsWith('Bot') ?? false;
    const isMe = pid !== null && myPlayerId === pid;

    return (
      <div
        className={cn(
          'flex items-center gap-2 rounded-2xl border-2 px-2.5 py-1.5 transition-colors min-w-0',
          side === 'right' && 'flex-row-reverse text-right',
          active ? 'shadow-sm' : 'border-[var(--vt-border)] bg-[var(--vt-bg)] opacity-65',
          !pid && 'invisible',
        )}
        style={{
          borderColor: active ? c.bg : undefined,
          backgroundColor: active ? c.light : undefined,
        }}
      >
        <div
          className={cn(
            'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border bg-white/95 shadow-inner',
            isRollReady && 'ring-2 ring-amber-400',
          )}
          style={{ borderColor: active ? c.bg : '#CBD5E1' }}
        >
          {active ? (
            <Dice3D
              value={state.lastDice}
              rollTick={diceTick}
              size={34}
              accentColor={c.dark}
              disabled={!isRollReady}
              ariaLabel={isRollReady ? `Roll dice for ${playerName(pid!)}` : 'Dice (locked)'}
              onClick={isRollReady ? () => onAction({ type: 'roll' }) : undefined}
            />
          ) : (
            <span className="h-4 w-4 rounded-full border border-white shadow" style={{ backgroundColor: c.bg }} />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className={cn('text-xs font-extrabold truncate text-slate-900 flex items-center gap-1', side === 'right' && 'justify-end')}>
            {isBot && <Bot className="h-3 w-3 shrink-0" />}
            <span className="truncate">
              {pid ? (isMe && playerName(pid) !== 'You' ? `${playerName(pid)} (You)` : playerName(pid)) : ''}
            </span>
          </p>
          <p className="text-[10px] font-bold text-slate-700 tabular-nums">
            {active
              ? botThinking
                ? state.phase === 'roll'
                  ? 'Rolling...'
                  : 'Moving...'
                : !canAct
                  ? 'Rolling...'
                  : state.phase === 'roll'
                    ? bonusBanner ? 'Bonus Roll!' : 'Tap dice!'
                    : 'Move pawn!'
              : `${homeCnt}/${state.tokensPerPlayer} home`}
          </p>
        </div>
      </div>
    );
  };

  const cellBg = (r: number, c: number): string => {
    if (r < 6 && c < 6) return colorMap.red.bg;
    if (r < 6 && c > 8) return colorMap.green.bg;
    if (r > 8 && c > 8) return colorMap.yellow.bg;
    if (r > 8 && c < 6) return colorMap.blue.bg;
    if (r === 7 && c >= 1 && c <= 5) return colorMap.red.bg;
    if (c === 7 && r >= 1 && r <= 5) return colorMap.green.bg;
    if (r === 7 && c >= 9 && c <= 13) return colorMap.yellow.bg;
    if (c === 7 && r >= 9 && r <= 13) return colorMap.blue.bg;
    if (r === 6 && c === 1) return colorMap.red.bg;
    if (r === 1 && c === 8) return colorMap.green.bg;
    if (r === 8 && c === 13) return colorMap.yellow.bg;
    if (r === 13 && c === 6) return colorMap.blue.bg;
    return theme.track;
  };

  const arrowChar = (r: number, c: number): { glyph: string; color: string } | null => {
    if (r === 7 && c === 0) return { glyph: '→', color: colorMap.red.bg };
    if (r === 0 && c === 7) return { glyph: '↓', color: colorMap.green.bg };
    if (r === 7 && c === 14) return { glyph: '←', color: colorMap.yellow.bg };
    if (r === 14 && c === 7) return { glyph: '↑', color: colorMap.blue.bg };
    return null;
  };

  return (
    <div className="flex flex-col items-center gap-2.5 w-full">
      {/* Compact Board Theme Pills */}
      <div className="w-full max-w-[460px] flex flex-wrap justify-center gap-1.5">
        {(Object.keys(LUDO_THEMES) as LudoBoardThemeId[]).map((tid) => (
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
            {LUDO_THEMES[tid].label}
          </button>
        ))}
      </div>

      {/* Prominent Bonus Roll Pill */}
      {bonusBanner && canAct && !state.winnerPlayerId && (
        <div className="w-full max-w-[460px] rounded-xl border-2 border-amber-500 bg-amber-400/20 px-3 py-1.5 text-center text-xs font-extrabold text-amber-900 dark:text-amber-200">
          {bonusBanner}
        </div>
      )}

      {/* Top Corner Docks (Red & Green) */}
      <div className="grid grid-cols-2 gap-2 w-full max-w-[460px]">
        {renderCornerDock('red', 'left')}
        {renderCornerDock('green', 'right')}
      </div>

      {/* Straight Flat 2D Top-Down Ludo Board with Rich 3D Shading & Glossy Pawns */}
      <div className="w-full max-w-[460px]">
        <div
          className="relative w-full aspect-square rounded-2xl p-2 sm:p-2.5"
          style={{
            background: theme.frame,
            boxShadow: '0 10px 26px -8px rgba(0,0,0,0.42), inset 0 2px 3px rgba(255,255,255,0.24)',
          }}
        >
          <div
            className="relative h-full w-full rounded-xl overflow-hidden shadow-inner"
            style={{ backgroundColor: theme.boardBg }}
          >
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
                  const isSafe = SAFE_SET.has(`${r},${c}`);
                  const isTrack = (r >= 6 && r <= 8) || (c >= 6 && c <= 8);
                  const isHomeLane =
                    (r === 7 && c >= 1 && c <= 5) ||
                    (c === 7 && r >= 1 && r <= 5) ||
                    (r === 7 && c >= 9 && c <= 13) ||
                    (c === 7 && r >= 9 && r <= 13);
                  const arrow = arrowChar(r, c);
                  const targetTokenIdx = targetCellToToken.get(`${r},${c}`);
                  const tokens = tokensByCell.get(`${r},${c}`) ?? [];

                  const yardColor: LudoColor | null =
                    r < 6 && c < 6 ? 'red' : r < 6 && c > 8 ? 'green' : r > 8 && c > 8 ? 'yellow' : r > 8 && c < 6 ? 'blue' : null;
                  const activeYard = yardColor === activeColor && !state.winnerPlayerId;

                  return (
                    <div
                      key={`${r}-${c}`}
                      onClick={
                        targetTokenIdx !== undefined
                          ? () => onAction({ type: 'move', tokenIndex: targetTokenIdx })
                          : undefined
                      }
                      className={cn(
                        'relative flex items-center justify-center',
                        !isCenter && isTrack && 'border-[0.5px]',
                        activeYard && !isYardInner && 'brightness-105',
                        targetTokenIdx !== undefined && 'vt-target-pulse cursor-pointer z-20',
                      )}
                      style={{
                        borderColor: !isCenter && isTrack ? (isHomeLane ? 'rgba(255,255,255,0.45)' : theme.gridLine) : undefined,
                        backgroundColor: isCenter ? '#F8FAFC' : isYardInner ? (boardTheme === 'neon-arcade' ? '#0B1120' : '#FFFFFF') : cellBg(r, c),
                      }}
                    >
                      {isYardSlot && (
                        <span
                          className="absolute inset-[10%] rounded-full border-2"
                          style={{
                            backgroundColor: yardColor ? colorMap[yardColor].bg : '#CBD5E1',
                            borderColor: yardColor ? colorMap[yardColor].dark : '#94A3B8',
                            boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.28)',
                            opacity: 0.9,
                          }}
                        />
                      )}

                      {arrow && tokens.length === 0 && (
                        <span className="text-[10px] sm:text-xs font-black leading-none" style={{ color: arrow.color }}>
                          {arrow.glyph}
                        </span>
                      )}

                      {isSafe && tokens.length === 0 && (
                        <Star
                          className={cn(
                            'h-3 w-3 sm:h-3.5 sm:w-3.5',
                            isStartColored ? 'text-white fill-white/85' : 'text-slate-400 fill-slate-100',
                          )}
                          aria-label="Safe star square"
                        />
                      )}

                      {tokens.length > 0 && (
                        <div className="relative z-10 flex h-full w-full items-center justify-center">
                          {tokens.slice(0, 2).map((tk) => (
                            <button
                              key={tk.hopping ? `${tk.pid}-${tk.idx}-${hopTick}` : `${tk.pid}-${tk.idx}`}
                              type="button"
                              disabled={!tk.movable}
                              onClick={(e) => {
                                e.stopPropagation();
                                onAction({ type: 'move', tokenIndex: tk.idx });
                              }}
                              aria-label={`${tk.color} token ${tk.idx + 1}${tk.movable ? ' (movable)' : ''}`}
                              className={cn(
                                'flex items-center justify-center',
                                tokens.length > 1 ? 'w-[54%] h-full -mx-[4px]' : 'w-full h-full',
                                tk.movable ? 'cursor-pointer' : 'cursor-default',
                              )}
                            >
                              <LudoMapPinPawn
                                color={tk.color}
                                idx={tk.idx}
                                hopping={tk.hopping}
                                movable={tk.movable}
                                compact={tokens.length > 1}
                                inYard={isYardSlot}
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

            <svg
              viewBox="0 0 100 100"
              className="pointer-events-none absolute left-[40%] top-[40%] h-[20%] w-[20%]"
            >
              <polygon points="0,0 100,0 50,50" fill={colorMap.green.bg} stroke="#FFFFFF" strokeWidth="1.5" />
              <polygon points="100,0 100,100 50,50" fill={colorMap.yellow.bg} stroke="#FFFFFF" strokeWidth="1.5" />
              <polygon points="0,100 100,100 50,50" fill={colorMap.blue.bg} stroke="#FFFFFF" strokeWidth="1.5" />
              <polygon points="0,0 0,100 50,50" fill={colorMap.red.bg} stroke="#FFFFFF" strokeWidth="1.5" />
              <circle cx="50" cy="50" r="15" fill="#FFFBEB" stroke="#D97706" strokeWidth="2.5" />
              <text x="50" y="56" textAnchor="middle" fontSize="15" fontWeight="900" fill="#B45309">★</text>
            </svg>
          </div>
        </div>
      </div>

      {/* Bottom Corner Docks (Blue & Yellow) */}
      <div className="grid grid-cols-2 gap-2 w-full max-w-[460px]">
        {renderCornerDock('blue', 'left')}
        {renderCornerDock('yellow', 'right')}
      </div>

      {/* Compact Event & Action Bar */}
      <div className="w-full max-w-[460px] flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-surface)] px-3 py-2.5 shadow-sm">
        <p className="text-xs font-semibold text-[var(--vt-fg-muted)] leading-snug flex-1 min-w-[140px]">
          {state.winnerPlayerId ? `🏆 ${playerName(state.winnerPlayerId)} wins Ludo!` : state.lastEvent}
        </p>

        {rollUnlocked && (
          <Button size="sm" variant="primary" onClick={() => onAction({ type: 'roll' })}>
            {bonusBanner ? 'Roll Again!' : `Roll (${curName})`}
          </Button>
        )}

        {canAct && !isAnimating && state.phase === 'move' && !state.winnerPlayerId && (
          <div className="flex flex-wrap gap-1.5">
            {state.movableTokenIndices.map((idx) => (
              <Button key={idx} size="sm" variant="accent" onClick={() => onAction({ type: 'move', tokenIndex: idx })}>
                Move #{idx + 1}
              </Button>
            ))}
          </div>
        )}

        {!canAct && !state.winnerPlayerId && (
          <Badge tone="neutral" className="flex items-center gap-1">
            <Lock className="h-3 w-3" /> {isBotTurn ? 'Bot...' : 'Wait'}
          </Badge>
        )}
      </div>
    </div>
  );
};
