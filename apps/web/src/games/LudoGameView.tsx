import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Lock, Star } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import {
  getLudoGeometry,
  getTokenBoardCoord,
  LUDO_SAFE_SQUARES,
  LUDO_TRACK_COORDS,
  type LudoAction,
  type LudoColor,
  type LudoState,
} from '@vinodam/game-ludo';
import { Badge, Button, cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { Dice3D } from '../components/Dice3D';
import { useAppStore } from '../state/useAppStore';
import { LudoRadialBoard } from './LudoRadialBoard';

type LudoBoardThemeId =
  | 'classic'
  | 'velvet'
  | 'heritage'
  | 'neon-arcade'
  | 'midnight-gold'
  | 'emerald-royal'
  | 'festival'
  | 'crystal';

interface LudoTokenStyle {
  bg: string;
  dark: string;
  light: string;
  gloss: string;
  text: string;
  pinBody: string;
}

const DEFAULT_COLOR_HEX: Record<LudoColor, LudoTokenStyle> = {
  red: { bg: '#EF4444', dark: '#991B1B', light: '#FEE2E2', gloss: '#FCA5A5', text: '#FFFFFF', pinBody: '#FFFFFF' },
  green: { bg: '#16A34A', dark: '#14532D', light: '#DCFCE7', gloss: '#86EFAC', text: '#FFFFFF', pinBody: '#FFFFFF' },
  yellow: { bg: '#EAB308', dark: '#854D0E', light: '#FEF9C3', gloss: '#FEF08A', text: '#422006', pinBody: '#FFFFFF' },
  blue: { bg: '#2563EB', dark: '#1E3A8A', light: '#DBEAFE', gloss: '#93C5FD', text: '#FFFFFF', pinBody: '#FFFFFF' },
  pink: { bg: '#EC4899', dark: '#9D174D', light: '#FCE7F3', gloss: '#F9A8D4', text: '#FFFFFF', pinBody: '#FFFFFF' },
  orange: { bg: '#F97316', dark: '#9A3412', light: '#FFEDD5', gloss: '#FDBA74', text: '#FFFFFF', pinBody: '#FFFFFF' },
  purple: { bg: '#9333EA', dark: '#581C87', light: '#F3E8FF', gloss: '#D8B4FE', text: '#FFFFFF', pinBody: '#FFFFFF' },
  teal: { bg: '#0D9488', dark: '#115E59', light: '#CCFBF1', gloss: '#5EEAD4', text: '#FFFFFF', pinBody: '#FFFFFF' },
};

const LUDO_THEMES: Record<
  LudoBoardThemeId,
  {
    label: string;
    swatch: string;
    isDark: boolean;
    frame: string;
    frameRing: string;
    boardBg: string;
    yardInner: string;
    track: string;
    gridLine: string;
    centerBg: string;
    centerStarBg: string;
    centerStarFg: string;
    palette?: Record<LudoColor, LudoTokenStyle>;
  }
> = {
  classic: {
    label: 'Classic',
    swatch: '#1E3A8A',
    isDark: false,
    frame: 'linear-gradient(145deg, #1E3A8A 0%, #0A1D3B 55%, #1D4ED8 100%)',
    frameRing: 'rgba(147, 197, 253, 0.35)',
    boardBg: '#FFFFFF',
    yardInner: '#FFFFFF',
    track: '#FFFDF9',
    gridLine: 'rgba(148, 163, 184, 0.72)',
    centerBg: '#F8FAFC',
    centerStarBg: '#FFFBEB',
    centerStarFg: '#B45309',
  },
  velvet: {
    label: 'Velvet',
    swatch: '#7E22CE',
    isDark: false,
    frame: 'linear-gradient(145deg, #6B21A8 0%, #2E1065 55%, #7E22CE 100%)',
    frameRing: 'rgba(216, 180, 254, 0.35)',
    boardBg: '#FAF5FF',
    yardInner: '#FFFFFF',
    track: '#FFFFFF',
    gridLine: 'rgba(167, 139, 250, 0.48)',
    centerBg: '#F5F3FF',
    centerStarBg: '#FEF3C7',
    centerStarFg: '#92400E',
  },
  heritage: {
    label: 'Wood',
    swatch: '#854D27',
    isDark: false,
    frame: 'linear-gradient(145deg, #854D27 0%, #3E1C0A 55%, #7C4422 100%)',
    frameRing: 'rgba(253, 230, 138, 0.32)',
    boardBg: '#FFFBEB',
    yardInner: '#FFFDF5',
    track: '#FFF8E7',
    gridLine: 'rgba(146, 64, 14, 0.35)',
    centerBg: '#FEF3C7',
    centerStarBg: '#FFFBEB',
    centerStarFg: '#92400E',
  },
  'neon-arcade': {
    label: 'Neon',
    swatch: '#0EA5E9',
    isDark: true,
    frame: 'linear-gradient(145deg, #0F172A 0%, #020617 55%, #1E1B4B 100%)',
    frameRing: 'rgba(56, 189, 248, 0.45)',
    boardBg: '#0B1120',
    yardInner: '#0F172A',
    track: '#1E293B',
    gridLine: 'rgba(125, 211, 252, 0.35)',
    centerBg: '#0F172A',
    centerStarBg: '#020617',
    centerStarFg: '#38BDF8',
    palette: {
      red: { bg: '#FB7185', dark: '#FFE4E6', light: '#4C0519', gloss: '#FFF1F2', text: '#4C0519', pinBody: '#FFF1F2' },
      green: { bg: '#34D399', dark: '#D1FAE5', light: '#064E3B', gloss: '#ECFDF5', text: '#022C22', pinBody: '#ECFDF5' },
      yellow: { bg: '#FDE047', dark: '#FEF9C3', light: '#422006', gloss: '#FFFFFF', text: '#422006', pinBody: '#FEFCE8' },
      blue: { bg: '#38BDF8', dark: '#E0F2FE', light: '#0C4A6E', gloss: '#F0F9FF', text: '#082F49', pinBody: '#F0F9FF' },
      pink: { bg: '#F472B6', dark: '#FCE7F3', light: '#500724', gloss: '#FDF2F8', text: '#500724', pinBody: '#FDF2F8' },
      orange: { bg: '#FB923C', dark: '#FFEDD5', light: '#431407', gloss: '#FFF7ED', text: '#431407', pinBody: '#FFF7ED' },
      purple: { bg: '#C084FC', dark: '#F3E8FF', light: '#3B0764', gloss: '#FAF5FF', text: '#3B0764', pinBody: '#FAF5FF' },
      teal: { bg: '#2DD4BF', dark: '#CCFBF1', light: '#042F2E', gloss: '#F0FDFA', text: '#042F2E', pinBody: '#F0FDFA' },
    },
  },
  'midnight-gold': {
    label: 'Midnight',
    swatch: '#D4AF37',
    isDark: true,
    frame: 'linear-gradient(145deg, #78350F 0%, #1C1917 50%, #B45309 100%)',
    frameRing: 'rgba(250, 204, 21, 0.55)',
    boardBg: '#111827',
    yardInner: '#18181B',
    track: '#1F2937',
    gridLine: 'rgba(250, 204, 21, 0.28)',
    centerBg: '#09090B',
    centerStarBg: '#451A03',
    centerStarFg: '#FDE047',
    palette: {
      red: { bg: '#F43F5E', dark: '#FECDD3', light: '#4C0519', gloss: '#FFE4E6', text: '#FFFFFF', pinBody: '#FEF3C7' },
      green: { bg: '#10B981', dark: '#A7F3D0', light: '#022C22', gloss: '#D1FAE5', text: '#FFFFFF', pinBody: '#FEF3C7' },
      yellow: { bg: '#FACC15', dark: '#FEF08A', light: '#451A03', gloss: '#FFFFFF', text: '#422006', pinBody: '#FEF3C7' },
      blue: { bg: '#60A5FA', dark: '#DBEAFE', light: '#172554', gloss: '#EFF6FF', text: '#0F172A', pinBody: '#FEF3C7' },
      pink: { bg: '#EC4899', dark: '#FBCFE8', light: '#500724', gloss: '#FCE7F3', text: '#FFFFFF', pinBody: '#FEF3C7' },
      orange: { bg: '#F97316', dark: '#FED7AA', light: '#431407', gloss: '#FFEDD5', text: '#FFFFFF', pinBody: '#FEF3C7' },
      purple: { bg: '#A855F7', dark: '#E9D5FF', light: '#2E1065', gloss: '#F3E8FF', text: '#FFFFFF', pinBody: '#FEF3C7' },
      teal: { bg: '#14B8A6', dark: '#99F6E4', light: '#042F2E', gloss: '#CCFBF1', text: '#042F2E', pinBody: '#FEF3C7' },
    },
  },
  'emerald-royal': {
    label: 'Royal',
    swatch: '#065F46',
    isDark: true,
    frame: 'linear-gradient(145deg, #CA8A04 0%, #064E3B 45%, #A16207 100%)',
    frameRing: 'rgba(254, 240, 138, 0.5)',
    boardBg: '#063B2B',
    yardInner: '#052E22',
    track: '#0B513B',
    gridLine: 'rgba(253, 224, 71, 0.26)',
    centerBg: '#052E22',
    centerStarBg: '#422006',
    centerStarFg: '#FACC15',
    palette: {
      red: { bg: '#F87171', dark: '#FEE2E2', light: '#450A0A', gloss: '#FFF1F2', text: '#450A0A', pinBody: '#FFFBEB' },
      green: { bg: '#4ADE80', dark: '#DCFCE7', light: '#052E16', gloss: '#F0FDF4', text: '#052E16', pinBody: '#FFFBEB' },
      yellow: { bg: '#FDE047', dark: '#FEF9C3', light: '#422006', gloss: '#FFFFFF', text: '#422006', pinBody: '#FFFBEB' },
      blue: { bg: '#7DD3FC', dark: '#E0F2FE', light: '#0C4A6E', gloss: '#F0F9FF', text: '#0C4A6E', pinBody: '#FFFBEB' },
      pink: { bg: '#F9A8D4', dark: '#FCE7F3', light: '#500724', gloss: '#FDF2F8', text: '#500724', pinBody: '#FFFBEB' },
      orange: { bg: '#FDBA74', dark: '#FFEDD5', light: '#431407', gloss: '#FFF7ED', text: '#431407', pinBody: '#FFFBEB' },
      purple: { bg: '#D8B4FE', dark: '#F3E8FF', light: '#3B0764', gloss: '#FAF5FF', text: '#3B0764', pinBody: '#FFFBEB' },
      teal: { bg: '#5EEAD4', dark: '#CCFBF1', light: '#042F2E', gloss: '#F0FDFA', text: '#042F2E', pinBody: '#FFFBEB' },
    },
  },
  festival: {
    label: 'Festival',
    swatch: '#C2410C',
    isDark: false,
    frame: 'linear-gradient(145deg, #C2410C 0%, #7C2D12 55%, #B45309 100%)',
    frameRing: 'rgba(253, 186, 116, 0.4)',
    boardBg: '#FFF7ED',
    yardInner: '#FFFBF5',
    track: '#FFFBEB',
    gridLine: 'rgba(217, 119, 6, 0.32)',
    centerBg: '#FFEDD5',
    centerStarBg: '#FEF3C7',
    centerStarFg: '#B45309',
    palette: {
      red: { bg: '#BE185D', dark: '#831843', light: '#FCE7F3', gloss: '#F9A8D4', text: '#FFFFFF', pinBody: '#FFFFFF' },
      green: { bg: '#0F766E', dark: '#115E59', light: '#CCFBF1', gloss: '#5EEAD4', text: '#FFFFFF', pinBody: '#FFFFFF' },
      yellow: { bg: '#D97706', dark: '#78350F', light: '#FEF3C7', gloss: '#FDE68A', text: '#FFFFFF', pinBody: '#FFFFFF' },
      blue: { bg: '#6D28D9', dark: '#4C1D95', light: '#EDE9FE', gloss: '#C4B5FD', text: '#FFFFFF', pinBody: '#FFFFFF' },
      pink: { bg: '#E11D48', dark: '#9F1239', light: '#FFE4E6', gloss: '#FDA4AF', text: '#FFFFFF', pinBody: '#FFFFFF' },
      orange: { bg: '#C2410C', dark: '#7C2D12', light: '#FFEDD5', gloss: '#FDBA74', text: '#FFFFFF', pinBody: '#FFFFFF' },
      purple: { bg: '#7E22CE', dark: '#581C87', light: '#F3E8FF', gloss: '#D8B4FE', text: '#FFFFFF', pinBody: '#FFFFFF' },
      teal: { bg: '#047857', dark: '#064E3B', light: '#D1FAE5', gloss: '#6EE7B7', text: '#FFFFFF', pinBody: '#FFFFFF' },
    },
  },
  crystal: {
    label: 'Crystal',
    swatch: '#475569',
    isDark: false,
    frame: 'linear-gradient(145deg, #475569 0%, #1E293B 55%, #64748B 100%)',
    frameRing: 'rgba(226, 232, 240, 0.45)',
    boardBg: '#F1F5F9',
    yardInner: '#FFFFFF',
    track: '#FFFFFF',
    gridLine: 'rgba(100, 116, 139, 0.32)',
    centerBg: '#E2E8F0',
    centerStarBg: '#FFFFFF',
    centerStarFg: '#0284C7',
    palette: {
      red: { bg: '#E11D48', dark: '#9F1239', light: '#FFE4E6', gloss: '#FDA4AF', text: '#FFFFFF', pinBody: '#FFFFFF' },
      green: { bg: '#0D9488', dark: '#115E59', light: '#CCFBF1', gloss: '#5EEAD4', text: '#FFFFFF', pinBody: '#FFFFFF' },
      yellow: { bg: '#F59E0B', dark: '#92400E', light: '#FEF3C7', gloss: '#FDE68A', text: '#422006', pinBody: '#FFFFFF' },
      blue: { bg: '#0284C7', dark: '#075985', light: '#E0F2FE', gloss: '#7DD3FC', text: '#FFFFFF', pinBody: '#FFFFFF' },
      pink: { bg: '#DB2777', dark: '#9D174D', light: '#FCE7F3', gloss: '#F9A8D4', text: '#FFFFFF', pinBody: '#FFFFFF' },
      orange: { bg: '#EA580C', dark: '#9A3412', light: '#FFEDD5', gloss: '#FDBA74', text: '#FFFFFF', pinBody: '#FFFFFF' },
      purple: { bg: '#7C3AED', dark: '#5B21B6', light: '#EDE9FE', gloss: '#C4B5FD', text: '#FFFFFF', pinBody: '#FFFFFF' },
      teal: { bg: '#0F766E', dark: '#134E4A', light: '#CCFBF1', gloss: '#5EEAD4', text: '#FFFFFF', pinBody: '#FFFFFF' },
    },
  },
};

const LUDO_THEME_IDS = Object.keys(LUDO_THEMES) as LudoBoardThemeId[];
const LUDO_THEME_OPTIONS = LUDO_THEME_IDS.map((id) => ({
  id,
  label: LUDO_THEMES[id].label,
  swatch: LUDO_THEMES[id].swatch,
  isDark: LUDO_THEMES[id].isDark,
}));

/** Contrast-matched glossy 3D map-pin pawn — NEVER clips at board edges! */
const LudoMapPinPawn: React.FC<{
  style: LudoTokenStyle;
  idx: number;
  hopping: boolean;
  movable: boolean;
  compact: boolean;
  inYard?: boolean;
  isTopRow?: boolean;
  isDarkBoard?: boolean;
}> = ({ style, idx, hopping, movable, compact, inYard = false, isTopRow = false, isDarkBoard = false }) => {
  return (
    <div
      className={cn(
        'relative flex items-center justify-center transition-transform select-none',
        compact
          ? 'h-[86%] w-[86%]'
          : inYard
            ? 'h-[104%] w-[104%] -mt-[4%]'
            : isTopRow
              ? 'h-[112%] w-[106%] -mt-[6%]'
              : 'h-[116%] w-[106%] -mt-[22%]',
        hopping && 'vt-pawn-hop z-40',
        movable && 'scale-110 z-30',
      )}
    >
      <svg viewBox="0 0 36 46" className="h-full w-full overflow-visible">
        <ellipse cx="18" cy="42.5" rx="10.5" ry="3.4" fill={isDarkBoard ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,0,0.34)'} />
        {movable && (
          <circle cx="18" cy="17" r="14.5" fill="rgba(250, 204, 21, 0.36)" stroke="#FACC15" strokeWidth="2.4" />
        )}
        <path
          d="M18 3 C9.5 3, 4 9.2, 4 17 C4 26.5, 18 40, 18 40 C18 40, 32 26.5, 32 17 C32 9.2, 26.5 3, 18 3 Z"
          fill={style.pinBody}
          stroke={movable ? '#CA8A04' : style.dark}
          strokeWidth={movable ? '2.8' : isDarkBoard ? '2.2' : '2'}
        />
        <circle cx="18" cy="17" r="9.5" fill={style.bg} stroke={isDarkBoard ? '#0F172A' : style.dark} strokeWidth="1.2" />
        <ellipse cx="14.8" cy="13.2" rx="3.5" ry="2.2" fill={style.gloss} opacity="0.88" />
        <text x="18" y="20.6" textAnchor="middle" fill={style.text} fontSize="10" fontWeight="900">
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
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [boardTheme, setBoardTheme] = useBoardTheme<LudoBoardThemeId>(
    'vt_ludo_theme_v1',
    LUDO_THEME_IDS,
    'classic',
  );
  const [autoMoveSingle, setAutoMoveSingle] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vt_ludo_automove_v1') !== 'false';
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('vt_ludo_automove_v1', String(autoMoveSingle));
    } catch {
      // ignore
    }
  }, [autoMoveSingle]);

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
    const finishedPos = getLudoGeometry(cur.boardVariant ?? 'cross4').finishedPos;
    const finishedHome = mv.to === finishedPos;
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
  const colorMap = theme.palette ?? DEFAULT_COLOR_HEX;
  const variant = state.boardVariant ?? (state.playerOrder.length > 6 ? 'radial8' : state.playerOrder.length > 4 ? 'radial6' : 'cross4');
  const isRadial = variant !== 'cross4';
  const finishedPos = getLudoGeometry(variant).finishedPos;
  const controlledPid = state.actingForPlayerId ?? state.currentTurnPlayerId;
  const activeColor = state.colors[state.currentTurnPlayerId] ?? 'red';
  const curName = playerName(state.currentTurnPlayerId);
  const isBotTurn = state.currentTurnPlayerId.startsWith('Bot');
  const isAnimating = hoppingKey !== null;
  const rollUnlocked = canAct && !isAnimating && state.phase === 'roll' && !state.winnerPlayerId;

  // Auto-move when enabled and ONLY ONE token can legally move (after dice finishes tumbling!)
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;
  useEffect(() => {
    if (
      !autoMoveSingle ||
      !canAct ||
      isAnimating ||
      state.winnerPlayerId ||
      state.phase !== 'move' ||
      state.movableTokenIndices.length !== 1
    ) {
      return undefined;
    }
    const onlyIdx = state.movableTokenIndices[0]!;
    const t = setTimeout(() => {
      onActionRef.current({ type: 'move', tokenIndex: onlyIdx });
    }, 640);
    return () => clearTimeout(t);
  }, [autoMoveSingle, canAct, isAnimating, state.winnerPlayerId, state.phase, state.movesCount, state.movableTokenIndices]);

  const targetCellToToken = useMemo(() => {
    const map = new Map<string, number>();
    if (isRadial || !canAct || isAnimating || state.phase !== 'move' || state.winnerPlayerId) return map;
    const pid = controlledPid;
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
  }, [isRadial, canAct, isAnimating, state.phase, state.winnerPlayerId, controlledPid, state.colors, state.lastDice, state.tokens, state.movableTokenIndices]);

  const tokensByCell = new Map<
    string,
    Array<{ pid: string; color: LudoColor; idx: number; movable: boolean; hopping: boolean }>
  >();
  if (!isRadial) {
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
          controlledPid === pid &&
          state.movableTokenIndices.includes(idx);
        const list = tokensByCell.get(key) ?? [];
        list.push({ pid, color, idx, movable, hopping: hoppingKey === `${pid}-${idx}` });
        tokensByCell.set(key, list);
      });
    }
  }

  const playerByColor = (color: LudoColor) =>
    state.playerOrder.find((pid) => state.colors[pid] === color) ?? null;

  const renderCornerDock = (color: LudoColor, side: 'left' | 'right') => {
    const pid = playerByColor(color);
    const c = colorMap[color];
    const active = pid !== null && state.currentTurnPlayerId === pid && !state.winnerPlayerId;
    const homeCnt = pid ? (state.tokens[pid] ?? []).filter((p) => p === finishedPos).length : 0;
    const killCnt = pid ? (state.captures?.[pid] ?? 0) : 0;
    const teamTag = pid && state.mode === 'team' && state.teams ? `T${state.teams[pid]! + 1}` : null;
    const isRollReady = active && rollUnlocked;
    const isBot = pid?.startsWith('Bot') ?? false;
    const isMe = pid !== null && myPlayerId === pid;
    const dockIsDark = active && theme.isDark;

    return (
      <div
        className={cn(
          'flex items-center gap-2 rounded-2xl border-2 px-2.5 py-1.5 transition-colors min-w-0',
          side === 'right' && 'flex-row-reverse text-right',
          active ? 'shadow-sm' : 'border-[var(--vt-border)] bg-[var(--vt-bg)]',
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
              accentColor={theme.isDark ? '#0F172A' : c.dark}
              disabled={!isRollReady}
              ariaLabel={isRollReady ? `Roll dice for ${playerName(pid!)}` : 'Dice (locked)'}
              onClick={isRollReady ? () => onAction({ type: 'roll' }) : undefined}
            />
          ) : (
            <span className="h-4 w-4 rounded-full border border-white shadow" style={{ backgroundColor: c.bg }} />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p
            className={cn(
              'text-xs font-extrabold truncate flex items-center gap-1',
              dockIsDark ? 'text-white' : 'text-slate-900',
              side === 'right' && 'justify-end',
            )}
          >
            {isBot && <Bot className="h-3 w-3 shrink-0" />}
            <span className="truncate">
              {pid ? (isMe && playerName(pid) !== 'You' ? `${playerName(pid)} (You)` : playerName(pid)) : ''}
            </span>
          </p>
          <p
            className={cn(
              'text-[10px] font-bold tabular-nums',
              dockIsDark ? 'text-white/80' : 'text-slate-700',
            )}
          >
            {active
              ? botThinking
                ? state.phase === 'roll'
                  ? 'Rolling...'
                  : 'Moving...'
                : !canAct
                  ? 'Rolling...'
                  : state.phase === 'roll'
                    ? bonusBanner ? 'Bonus Roll!' : 'Tap dice!'
                    : controlledPid !== pid
                      ? `Move ${state.colors[controlledPid]}!`
                      : 'Move pawn!'
              : `${teamTag ? `${teamTag} · ` : ''}${homeCnt}/${state.tokensPerPlayer} home${(state.mode === 'quick' || state.mode === 'master') ? ` · ⚔${killCnt}` : ''}`}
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
      {/* Compact Board Theme Pills (hidden in Full Screen, live-switchable on Normal Screen) */}
      <BoardThemePills
        options={LUDO_THEME_OPTIONS}
        value={boardTheme}
        onChange={setBoardTheme}
        label="Ludo board theme"
        className="w-full max-w-[460px]"
      />

      {/* Prominent Bonus Roll Pill */}
      {bonusBanner && canAct && !state.winnerPlayerId && (
        <div className="w-full max-w-[460px] rounded-xl border-2 border-amber-500 bg-amber-400/20 px-3 py-1.5 text-center text-xs font-extrabold text-amber-900 dark:text-amber-200">
          {bonusBanner}
        </div>
      )}

      {/* Mode Badge (Team / Quick / Master) */}
      {(state.mode === 'team' || state.mode === 'quick' || state.mode === 'master' || isRadial) && (
        <div className="flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-extrabold">
          {state.mode === 'team' && (
            <>
              <Badge tone="primary">Team 1: Red + Yellow</Badge>
              <Badge tone="accent">Team 2: Green + Blue</Badge>
            </>
          )}
          {state.mode === 'quick' && <Badge tone="warning">Quick Mode: 1 Kill + 1 Home Wins</Badge>}
          {state.mode === 'master' && <Badge tone="danger">Master: Blockades + Kill to Enter Home</Badge>}
          {isRadial && <Badge tone="neutral">{state.playerOrder.length}P {variant === 'radial6' ? 'Hex' : 'Octagon'} Board</Badge>}
        </div>
      )}

      {/* Top Corner Docks (2-4P Cross) OR Active Dice Dock (5-8P Radial) */}
      {!isRadial ? (
        <div className="grid grid-cols-2 gap-2 w-full max-w-[460px]">
          {renderCornerDock('red', 'left')}
          {renderCornerDock('green', 'right')}
        </div>
      ) : (
        <div className="w-full max-w-[460px] flex items-center justify-between gap-2 rounded-2xl border-2 px-3 py-1.5"
          style={{
            borderColor: colorMap[activeColor].bg,
            backgroundColor: theme.isDark ? colorMap[activeColor].light : colorMap[activeColor].light,
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-4 w-4 rounded-full border border-white shrink-0" style={{ backgroundColor: colorMap[activeColor].bg }} />
            <span className={cn('text-xs font-extrabold truncate', theme.isDark ? 'text-white' : 'text-slate-900')}>
              {curName} ({activeColor.toUpperCase()})
            </span>
          </div>
          <div className={cn('flex h-10 w-10 items-center justify-center rounded-xl border bg-white/95', rollUnlocked && 'ring-2 ring-amber-400')}>
            <Dice3D
              value={state.lastDice}
              rollTick={diceTick}
              size={32}
              accentColor={theme.isDark ? '#0F172A' : colorMap[activeColor].dark}
              disabled={!rollUnlocked}
              onClick={rollUnlocked ? () => onAction({ type: 'roll' }) : undefined}
            />
          </div>
        </div>
      )}

      {/* Board: Authentic 5-8P Radial SVG OR Classic 2-4P Cross */}
      {isRadial ? (
        <div className={cn('w-full max-w-[460px]', gameFullscreen && 'max-w-[min(460px,100vw-16px)]')}>
          <LudoRadialBoard
            arms={variant === 'radial6' ? 6 : 8}
            state={state}
            displayTokens={displayTokens}
            colorMap={colorMap}
            isDark={theme.isDark}
            frameBg={theme.frame}
            boardBg={theme.boardBg}
            trackBg={theme.track}
            gridLine={theme.gridLine}
            centerBg={theme.centerBg}
            centerStarBg={theme.centerStarBg}
            centerStarFg={theme.centerStarFg}
            canAct={canAct}
            isAnimating={isAnimating}
            hoppingKey={hoppingKey}
            controlledPlayerId={controlledPid}
            onMoveToken={(idx) => onAction({ type: 'move', tokenIndex: idx })}
          />
        </div>
      ) : (
      <div className={cn('w-full max-w-[460px]', gameFullscreen && 'max-w-[min(460px,100vw-16px)]')}>
        <div
          className="relative w-full aspect-square rounded-2xl p-2.5 sm:p-3 overflow-visible"
          style={{
            background: theme.frame,
            boxShadow: `0 12px 28px -8px rgba(0,0,0,0.45), inset 0 2px 3px ${theme.frameRing}`,
          }}
        >
          {/* Rounded board surface layer sits behind cells & tokens so edge pawns NEVER get clipped under border! */}
          <div
            className="pointer-events-none absolute inset-2.5 sm:inset-3 rounded-xl shadow-inner"
            style={{ backgroundColor: theme.boardBg }}
          />
          <div className="relative h-full w-full overflow-visible">
            <div
              className="grid h-full w-full overflow-visible"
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
                  const cornerClass =
                    r === 0 && c === 0
                      ? 'rounded-tl-xl'
                      : r === 0 && c === 14
                        ? 'rounded-tr-xl'
                        : r === 14 && c === 0
                          ? 'rounded-bl-xl'
                          : r === 14 && c === 14
                            ? 'rounded-br-xl'
                            : '';

                  return (
                    <div
                      key={`${r}-${c}`}
                      onClick={
                        targetTokenIdx !== undefined
                          ? () => onAction({ type: 'move', tokenIndex: targetTokenIdx })
                          : undefined
                      }
                      className={cn(
                        'relative flex items-center justify-center overflow-visible',
                        cornerClass,
                        !isCenter && isTrack && 'border-[0.5px]',
                        activeYard && !isYardInner && 'brightness-105',
                        targetTokenIdx !== undefined && 'vt-target-pulse cursor-pointer z-20',
                        tokens.length > 0 && 'z-20',
                      )}
                      style={{
                        borderColor: !isCenter && isTrack ? (isHomeLane ? 'rgba(255,255,255,0.45)' : theme.gridLine) : undefined,
                        backgroundColor: isCenter ? theme.centerBg : isYardInner ? theme.yardInner : cellBg(r, c),
                      }}
                    >
                      {isYardSlot && (
                        <span
                          className="absolute inset-[10%] rounded-full border-2"
                          style={{
                            backgroundColor: yardColor ? colorMap[yardColor].bg : '#CBD5E1',
                            borderColor: yardColor ? (theme.isDark ? '#FFFFFF' : colorMap[yardColor].dark) : '#94A3B8',
                            boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.28)',
                            opacity: 0.92,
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
                            isStartColored
                              ? theme.isDark
                                ? 'text-slate-950 fill-white/90'
                                : 'text-white fill-white/85'
                              : theme.isDark
                                ? 'text-amber-200/85 fill-amber-200/20'
                                : 'text-slate-400 fill-slate-100',
                          )}
                          aria-label="Safe star square"
                        />
                      )}

                      {tokens.length > 0 && (
                        <div className="relative z-30 flex h-full w-full items-center justify-center overflow-visible">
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
                                'flex items-center justify-center overflow-visible',
                                tokens.length > 1 ? 'w-[54%] h-full -mx-[4px]' : 'w-full h-full',
                                tk.movable ? 'cursor-pointer' : 'cursor-default',
                              )}
                            >
                              <LudoMapPinPawn
                                style={colorMap[tk.color]}
                                idx={tk.idx}
                                hopping={tk.hopping}
                                movable={tk.movable}
                                compact={tokens.length > 1}
                                inYard={isYardSlot}
                                isTopRow={r === 0}
                                isDarkBoard={theme.isDark}
                              />
                            </button>
                          ))}
                          {tokens.length > 2 && (
                            <span className="absolute -bottom-0.5 -right-0.5 z-40 rounded-full bg-slate-900 px-1 text-[7px] font-bold text-white border border-white/60">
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
              className="pointer-events-none absolute left-[40%] top-[40%] z-10 h-[20%] w-[20%]"
            >
              <polygon points="0,0 100,0 50,50" fill={colorMap.green.bg} stroke={theme.isDark ? '#0F172A' : '#FFFFFF'} strokeWidth="1.5" />
              <polygon points="100,0 100,100 50,50" fill={colorMap.yellow.bg} stroke={theme.isDark ? '#0F172A' : '#FFFFFF'} strokeWidth="1.5" />
              <polygon points="0,100 100,100 50,50" fill={colorMap.blue.bg} stroke={theme.isDark ? '#0F172A' : '#FFFFFF'} strokeWidth="1.5" />
              <polygon points="0,0 0,100 50,50" fill={colorMap.red.bg} stroke={theme.isDark ? '#0F172A' : '#FFFFFF'} strokeWidth="1.5" />
              <circle cx="50" cy="50" r="15" fill={theme.centerStarBg} stroke="#D97706" strokeWidth="2.5" />
              <text x="50" y="56" textAnchor="middle" fontSize="15" fontWeight="900" fill={theme.centerStarFg}>★</text>
            </svg>
          </div>
        </div>
      </div>
      )}

      {/* Bottom Corner Docks (2-4P Cross) OR Compact Player Chips (5-8P Radial) */}
      {!isRadial ? (
        <div className="grid grid-cols-2 gap-2 w-full max-w-[460px]">
          {renderCornerDock('blue', 'left')}
          {renderCornerDock('yellow', 'right')}
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 w-full max-w-[460px]">
          {state.playerOrder.map((pid) => {
            const col = state.colors[pid]!;
            const p = colorMap[col];
            const active = pid === state.currentTurnPlayerId && !state.winnerPlayerId;
            const homeCnt = (state.tokens[pid] ?? []).filter((v) => v === finishedPos).length;
            return (
              <div
                key={pid}
                className={cn(
                  'flex items-center gap-1 rounded-xl border px-2 py-1 text-[10px] font-bold min-w-0',
                  active ? 'border-amber-400 bg-[var(--vt-surface)] shadow-sm' : 'border-[var(--vt-border)] bg-[var(--vt-bg)] opacity-80',
                )}
              >
                <span className="h-2.5 w-2.5 rounded-full shrink-0 border border-white" style={{ backgroundColor: p.bg }} />
                <span className="truncate flex-1">{playerName(pid)}</span>
                <span className="tabular-nums text-[var(--vt-fg-muted)]">{homeCnt}/{state.tokensPerPlayer}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Compact Event & Action Bar (always shows exact last rolled number!) */}
      <div className="w-full max-w-[460px] flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-surface)] px-3 py-2.5 shadow-sm">
        <div className="flex items-center gap-2 flex-1 min-w-[140px]">
          {state.lastDice !== null && (
            <span
              aria-label={`Last rolled ${state.lastDice}`}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-[var(--vt-border-strong)] bg-white text-base font-black text-slate-900 shadow-inner tabular-nums"
            >
              {state.lastDice}
            </span>
          )}
          <p className="text-xs font-semibold text-[var(--vt-fg-muted)] leading-snug">
            {state.winnerPlayerId ? `🏆 ${playerName(state.winnerPlayerId)} wins Ludo!` : state.lastEvent}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!gameFullscreen && (
            <button
              type="button"
              aria-pressed={autoMoveSingle}
              onClick={() => setAutoMoveSingle((v) => !v)}
              title="Automatically move when only one token can move"
              className={cn(
                'rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors',
                autoMoveSingle
                  ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)]/15 text-[var(--vt-primary)]'
                  : 'border-[var(--vt-border)] bg-[var(--vt-bg)] text-[var(--vt-fg-muted)]',
              )}
            >
              Auto-Move: {autoMoveSingle ? 'ON' : 'OFF'}
            </button>
          )}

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
    </div>
  );
};
