import React, { useMemo, useState } from 'react';
import { Bot, Lock } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { getLegalCheckersMoves, type CheckersAction, type CheckersState } from '@vinodam/game-checkers';
import { Badge, cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { useOptionalStage } from '../stage/GameStage';
import { glideFrom } from './pieceGlide';

type CheckersThemeId = 'classic-slate' | 'walnut' | 'emerald' | 'obsidian-gold' | 'royal-plum' | 'ocean';

const CHECKERS_THEMES: Record<
  CheckersThemeId,
  {
    label: string;
    swatch: string;
    isDark: boolean;
    frame: string;
    light: string;
    dark: string;
    p1: string;
    p1Border: string;
    p1Crown: string;
    p1Dot: string;
    p2: string;
    p2Border: string;
    p2Crown: string;
    p2Dot: string;
  }
> = {
  'classic-slate': {
    label: 'Slate',
    swatch: '#334155',
    isDark: false,
    frame: '#3B1F0F',
    light: '#F1E4CF',
    dark: '#334155',
    p1: 'linear-gradient(135deg, #F87171, #DC2626 55%, #7F1D1D)',
    p1Border: '#FECACA',
    p1Crown: '#FDE047',
    p1Dot: '#DC2626',
    p2: 'linear-gradient(135deg, #94A3B8, #334155 55%, #0F172A)',
    p2Border: '#E2E8F0',
    p2Crown: '#FDE047',
    p2Dot: '#334155',
  },
  walnut: {
    label: 'Wood',
    swatch: '#854D27',
    isDark: false,
    frame: '#3E1C0A',
    light: '#F5DEB3',
    dark: '#7C4422',
    p1: 'linear-gradient(135deg, #FB7185, #BE123C 55%, #4C0519)',
    p1Border: '#FFE4E6',
    p1Crown: '#FDE047',
    p1Dot: '#BE123C',
    p2: 'linear-gradient(135deg, #F8FAFC, #CBD5E1 55%, #64748B)',
    p2Border: '#FFFFFF',
    p2Crown: '#B45309',
    p2Dot: '#CBD5E1',
  },
  emerald: {
    label: 'Emerald',
    swatch: '#166534',
    isDark: false,
    frame: '#064E3B',
    light: '#ECFDF5',
    dark: '#166534',
    p1: 'linear-gradient(135deg, #FDBA74, #EA580C 55%, #7C2D12)',
    p1Border: '#FFEDD5',
    p1Crown: '#FEF9C3',
    p1Dot: '#EA580C',
    p2: 'linear-gradient(135deg, #FEF9C3, #EAB308 55%, #854D0E)',
    p2Border: '#FFFFFF',
    p2Crown: '#451A03',
    p2Dot: '#EAB308',
  },
  'obsidian-gold': {
    label: 'Obsidian',
    swatch: '#D4AF37',
    isDark: true,
    frame: '#713F12',
    light: '#27272A',
    dark: '#09090B',
    p1: 'linear-gradient(135deg, #FB7185, #E11D48 55%, #881337)',
    p1Border: '#FECDD3',
    p1Crown: '#FEF08A',
    p1Dot: '#E11D48',
    p2: 'linear-gradient(135deg, #FEF08A, #EAB308 55%, #A16207)',
    p2Border: '#FFFBEB',
    p2Crown: '#422006',
    p2Dot: '#EAB308',
  },
  'royal-plum': {
    label: 'Plum',
    swatch: '#6B21A8',
    isDark: true,
    frame: '#3B0764',
    light: '#4C1D95',
    dark: '#1E1B4B',
    p1: 'linear-gradient(135deg, #F9A8D4, #DB2777 55%, #831843)',
    p1Border: '#FCE7F3',
    p1Crown: '#FDE047',
    p1Dot: '#DB2777',
    p2: 'linear-gradient(135deg, #A5F3FC, #06B6D4 55%, #0E7490)',
    p2Border: '#ECFEFF',
    p2Crown: '#083344',
    p2Dot: '#06B6D4',
  },
  ocean: {
    label: 'Ocean',
    swatch: '#0284C7',
    isDark: false,
    frame: '#0C4A6E',
    light: '#E0F2FE',
    dark: '#0369A1',
    p1: 'linear-gradient(135deg, #FDA4AF, #E11D48 55%, #881337)',
    p1Border: '#FFFFFF',
    p1Crown: '#FDE047',
    p1Dot: '#E11D48',
    p2: 'linear-gradient(135deg, #FDE68A, #F59E0B 55%, #92400E)',
    p2Border: '#FFFBEB',
    p2Crown: '#451A03',
    p2Dot: '#F59E0B',
  },
};

const CHECKERS_THEME_IDS = Object.keys(CHECKERS_THEMES) as CheckersThemeId[];
const CHECKERS_THEME_OPTIONS = CHECKERS_THEME_IDS.map((id) => ({
  id,
  label: CHECKERS_THEMES[id].label,
  swatch: CHECKERS_THEMES[id].swatch,
  isDark: CHECKERS_THEMES[id].isDark,
}));

export interface CheckersGameViewProps {
  state: CheckersState;
  playerName: (id: string) => string;
  myPlayerId?: string;
  canAct: boolean;
  botThinking?: boolean;
  onAction: (action: CheckersAction) => void;
}

export const CheckersGameView: React.FC<CheckersGameViewProps> = ({
  state,
  playerName,
  myPlayerId,
  canAct,
  botThinking = false,
  onAction,
}) => {
  const [themeId, setThemeId] = useBoardTheme<CheckersThemeId>('vt_checkers_theme_v1', CHECKERS_THEME_IDS, 'classic-slate');
  const onStage = useOptionalStage() !== null;
  const [selectedSq, setSelectedSq] = useState<number | null>(null);
  const flip = myPlayerId !== undefined && state.colors[myPlayerId] === 'b';
  const pal = CHECKERS_THEMES[themeId];

  const legal = useMemo(() => (canAct ? getLegalCheckersMoves(state, true) : []), [canAct, state]);
  const activeFrom = state.forcedPieceSq ?? selectedSq;
  const targets = useMemo(
    () => new Set(activeFrom === null ? [] : legal.filter((m) => m.from === activeFrom).map((m) => m.to)),
    [activeFrom, legal],
  );
  const selectable = useMemo(() => new Set(legal.map((m) => m.from)), [legal]);

  const squares = useMemo(() => {
    const out: number[] = [];
    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        out.push((flip ? 7 - vr : vr) * 8 + (flip ? 7 - vc : vc));
      }
    }
    return out;
  }, [flip]);

  const handleTap = (sq: number) => {
    if (!canAct || state.winnerPlayerId) return;
    audioManager.unlock();
    if (activeFrom !== null && targets.has(sq)) {
      const mv = legal.find((m) => m.from === activeFrom && m.to === sq)!;
      const isJump = Math.abs(Math.floor(mv.to / 8) - Math.floor(mv.from / 8)) === 2;
      audioManager.playSfx(isJump ? 'capture' : 'hop');
      onAction({ type: 'move', from: activeFrom, to: sq });
      setSelectedSq(null);
      return;
    }
    if (state.forcedPieceSq === null && selectable.has(sq)) {
      audioManager.playSfx('mark');
      setSelectedSq(sq === selectedSq ? null : sq);
    } else if (state.forcedPieceSq === null) {
      setSelectedSq(null);
    }
  };

  const redCount = state.board.filter((p) => p?.color === 'r').length;
  const blackCount = state.board.filter((p) => p?.color === 'b').length;
  const isBotTurn = state.currentTurnPlayerId.startsWith('Bot');

  return (
    <div className="vt-split">
      {!onStage && (
        <Badge tone={canAct ? 'primary' : 'neutral'}>
          {isBotTurn && !state.winnerPlayerId && <Bot className="h-3.5 w-3.5" />}
          {!canAct && !isBotTurn && !state.winnerPlayerId && <Lock className="h-3 w-3" />}
          {botThinking ? 'Bot is moving...' : state.statusText}
        </Badge>
      )}

      <BoardThemePills
        options={CHECKERS_THEME_OPTIONS}
        value={themeId}
        onChange={setThemeId}
        compact
        label="Checkers board style"
        className="w-full max-w-[440px]"
      />

      <div
        className="vt-split-board vt-cq aspect-square overflow-visible rounded-2xl p-[2%] shadow-2xl"
        style={{ backgroundColor: pal.frame }}
      >
        <div className="grid h-full w-full grid-cols-8 grid-rows-8 select-none overflow-visible">
          {squares.map((sq, vi) => {
            const r = Math.floor(sq / 8);
            const c = sq % 8;
            const vr = Math.floor(vi / 8);
            const vc = vi % 8;
            const isDark = (r + c) % 2 === 1;
            const piece = state.board[sq];
            const isSelected = activeFrom === sq;
            const isTarget = targets.has(sq);
            const mustMove = state.forcedPieceSq === sq || (canAct && selectable.has(sq) && legal.some((m) => Math.abs(Math.floor(m.to / 8) - Math.floor(m.from / 8)) === 2 && m.from === sq));
            const cornerClass =
              vr === 0 && vc === 0
                ? 'rounded-tl-lg'
                : vr === 0 && vc === 7
                  ? 'rounded-tr-lg'
                  : vr === 7 && vc === 0
                    ? 'rounded-bl-lg'
                    : vr === 7 && vc === 7
                      ? 'rounded-br-lg'
                      : '';

            return (
              <button
                key={sq}
                type="button"
                onClick={() => handleTap(sq)}
                aria-label={`Square ${r + 1},${c + 1}`}
                style={{ backgroundColor: isDark ? pal.dark : pal.light }}
                className={cn(
                  'relative flex items-center justify-center overflow-visible',
                  cornerClass,
                  isTarget && 'vt-target-pulse cursor-pointer',
                  isSelected && 'z-20',
                )}
              >
                {piece && (
                  <span
                    key={state.lastMove?.to === sq ? state.movesCount : 'still'}
                    className={cn(
                      'pointer-events-none absolute inset-0 z-[1] flex items-center justify-center',
                      state.lastMove?.to === sq && 'vt-piece-glide',
                    )}
                    style={state.lastMove?.to === sq ? glideFrom(state.lastMove, flip) : undefined}
                  >
                  <span
                    style={{
                      background: piece.color === 'r' ? pal.p1 : pal.p2,
                      borderColor: piece.color === 'r' ? pal.p1Border : pal.p2Border,
                      color: piece.color === 'r' ? pal.p1Crown : pal.p2Crown,
                    }}
                    className={cn(
                      'flex h-[78%] w-[78%] items-center justify-center rounded-full border-2 text-[6cqw] font-black leading-none shadow-md transition-transform',
                      isSelected && 'scale-110 ring-4 ring-sky-400',
                      mustMove && !isSelected && 'ring-2 ring-amber-400',
                    )}
                  >
                    {piece.king ? '♛\uFE0E' : ''}
                  </span>
                  </span>
                )}
                {isTarget && !piece && (
                  <span className="h-[30%] w-[30%] rounded-full bg-amber-400/90 border border-white pointer-events-none" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="vt-split-side space-y-2 text-center">
        <div className="flex justify-center gap-2 text-sm font-extrabold tabular-nums">
          {([
            [state.playerOrder.find((p) => state.colors[p] === 'r'), redCount, pal.p1Dot],
            [state.playerOrder.find((p) => state.colors[p] === 'b'), blackCount, pal.p2Dot],
          ] as const).map(([pid, count, dot]) => (
            <span key={pid} className="inline-flex items-center gap-2 rounded-full border border-[var(--vt-border)] bg-[var(--vt-surface)] px-3 py-1.5">
              <span className="h-3.5 w-3.5 rounded-full border border-white/70" style={{ backgroundColor: dot }} />
              {pid ? playerName(pid) : ''} {count}
            </span>
          ))}
        </div>
        <p className="text-xs font-semibold text-[var(--vt-fg-muted)]">
          {canAct && legal.some((m) => Math.abs(Math.floor(m.to / 8) - Math.floor(m.from / 8)) === 2)
            ? 'You must jump with a gold-ringed piece.'
            : `${playerName(state.currentTurnPlayerId)} to move.`}
        </p>
      </div>
    </div>
  );
};
