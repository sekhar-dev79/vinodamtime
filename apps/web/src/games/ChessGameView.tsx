import React, { useMemo, useState } from 'react';
import { Bot, Lock } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import {
  getLegalChessMoves,
  type ChessAction,
  type ChessColor,
  type ChessPieceKind,
  type ChessPromoKind,
  type ChessState,
} from '@vinodam/game-chess';
import { Badge, Button, cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { useOptionalStage } from '../stage/GameStage';
import { glideFrom } from './pieceGlide';

type ChessBoardTheme = 'wood' | 'emerald' | 'slate' | 'midnight' | 'obsidian-gold' | 'rosewood' | 'sakura';

interface ChessPalette {
  label: string;
  swatch: string;
  isDark: boolean;
  light: string;
  dark: string;
  frame: string;
  whitePiece: string;
  whiteShadow: string;
  blackPiece: string;
  blackShadow: string;
  dot: string;
  lastRing: string;
}

const BOARD_COLORS: Record<ChessBoardTheme, ChessPalette> = {
  wood: {
    label: 'Walnut',
    swatch: '#A46A3D',
    isDark: false,
    light: '#F3DFC1',
    dark: '#A46A3D',
    frame: '#4A2511',
    whitePiece: '#FFFFFF',
    whiteShadow: '0 1px 2px #1E293B, 0 0 2px #0F172A',
    blackPiece: '#18181B',
    blackShadow: '0 1px 0 rgba(255,255,255,0.35)',
    dot: 'rgba(15,23,42,0.42)',
    lastRing: 'ring-amber-400/90',
  },
  emerald: {
    label: 'Emerald',
    swatch: '#4B7B54',
    isDark: false,
    light: '#EAEFDE',
    dark: '#4B7B54',
    frame: '#163A24',
    whitePiece: '#FFFDF7',
    whiteShadow: '0 1px 2px #0F172A, 0 0 2px #052E16',
    blackPiece: '#141B17',
    blackShadow: '0 1px 0 rgba(255,255,255,0.4)',
    dot: 'rgba(15,23,42,0.42)',
    lastRing: 'ring-amber-300',
  },
  slate: {
    label: 'Marble',
    swatch: '#64748B',
    isDark: false,
    light: '#E2E8F0',
    dark: '#64748B',
    frame: '#1E293B',
    whitePiece: '#FFFFFF',
    whiteShadow: '0 1px 2px #0F172A, 0 0 2px #0F172A',
    blackPiece: '#0F172A',
    blackShadow: '0 1px 0 rgba(255,255,255,0.45)',
    dot: 'rgba(15,23,42,0.45)',
    lastRing: 'ring-sky-400',
  },
  midnight: {
    label: 'Midnight',
    swatch: '#1E3A8A',
    isDark: true,
    light: '#334155',
    dark: '#0F172A',
    frame: '#020617',
    whitePiece: '#F8FAFC',
    whiteShadow: '0 0 3px #38BDF8, 0 1px 2px #020617',
    blackPiece: '#38BDF8',
    blackShadow: '0 0 3px #020617, 0 1px 2px #020617',
    dot: 'rgba(250,204,21,0.75)',
    lastRing: 'ring-amber-400',
  },
  'obsidian-gold': {
    label: 'Obsidian',
    swatch: '#D4AF37',
    isDark: true,
    light: '#27272A',
    dark: '#111113',
    frame: '#713F12',
    whitePiece: '#FEFCE8',
    whiteShadow: '0 0 3px rgba(0,0,0,0.9), 0 1px 2px #000000',
    blackPiece: '#FACC15',
    blackShadow: '0 1px 2px #000000, 0 0 3px #422006',
    dot: 'rgba(253,224,71,0.72)',
    lastRing: 'ring-sky-400',
  },
  rosewood: {
    label: 'Rosewood',
    swatch: '#881337',
    isDark: false,
    light: '#FCE7F3',
    dark: '#9F1239',
    frame: '#4C0519',
    whitePiece: '#FFFFFF',
    whiteShadow: '0 1px 2px #4C0519, 0 0 2px #1F2937',
    blackPiece: '#1E1B4B',
    blackShadow: '0 1px 0 rgba(255,255,255,0.4)',
    dot: 'rgba(255,255,255,0.72)',
    lastRing: 'ring-amber-300',
  },
  sakura: {
    label: 'Sakura',
    swatch: '#EC4899',
    isDark: false,
    light: '#FFF1F2',
    dark: '#F472B6',
    frame: '#831843',
    whitePiece: '#FFFFFF',
    whiteShadow: '0 1px 2px #831843, 0 0 2px #831843',
    blackPiece: '#312E81',
    blackShadow: '0 1px 0 rgba(255,255,255,0.55)',
    dot: 'rgba(131,24,67,0.48)',
    lastRing: 'ring-amber-400',
  },
};

const CHESS_THEME_IDS = Object.keys(BOARD_COLORS) as ChessBoardTheme[];
const CHESS_THEME_OPTIONS = CHESS_THEME_IDS.map((id) => ({
  id,
  label: BOARD_COLORS[id].label,
  swatch: BOARD_COLORS[id].swatch,
  isDark: BOARD_COLORS[id].isDark,
}));

const GLYPHS: Record<ChessColor, Record<ChessPieceKind, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

export interface ChessGameViewProps {
  state: ChessState;
  playerName: (id: string) => string;
  myPlayerId?: string;
  canAct: boolean;
  botThinking?: boolean;
  onAction: (action: ChessAction) => void;
}

// U+FE0E asks for the text glyph; without it some phones swap the pawn for a colour emoji
const TEXT_GLYPH = (kind: ChessPieceKind) => `${GLYPHS.b[kind]}\uFE0E`;

export const ChessGameView: React.FC<ChessGameViewProps> = ({
  state,
  myPlayerId,
  canAct,
  botThinking = false,
  onAction,
}) => {
  const [theme, setTheme] = useBoardTheme<ChessBoardTheme>('vt_chess_theme_v1', CHESS_THEME_IDS, 'wood');
  const onStage = useOptionalStage() !== null;
  const [selectedSq, setSelectedSq] = useState<number | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: number; to: number } | null>(null);

  const flip = myPlayerId !== undefined && state.colors[myPlayerId] === 'b';
  const legalMoves = useMemo(() => (canAct ? getLegalChessMoves(state) : []), [canAct, state]);

  const movesFromSelected = useMemo(
    () => (selectedSq === null ? [] : legalMoves.filter((m) => m.from === selectedSq)),
    [selectedSq, legalMoves],
  );
  const targets = useMemo(() => new Set(movesFromSelected.map((m) => m.to)), [movesFromSelected]);

  const kingInCheckSq = useMemo(() => {
    if (!state.inCheck) return -1;
    return state.board.findIndex((p) => p && p.color === state.turn && p.kind === 'k');
  }, [state.inCheck, state.board, state.turn]);

  const squares = useMemo(() => {
    const out: number[] = [];
    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const r = flip ? 7 - vr : vr;
        const c = flip ? 7 - vc : vc;
        out.push(r * 8 + c);
      }
    }
    return out;
  }, [flip]);

  const handleTap = (sq: number) => {
    if (!canAct || state.winnerPlayerId || state.isDraw) return;
    audioManager.unlock();

    if (selectedSq !== null && targets.has(sq)) {
      const matching = movesFromSelected.filter((m) => m.to === sq);
      if (matching.some((m) => m.promotion)) {
        setPendingPromo({ from: selectedSq, to: sq });
        return;
      }
      audioManager.playSfx(state.board[sq] ? 'capture' : 'step');
      onAction({ type: 'move', from: selectedSq, to: sq });
      setSelectedSq(null);
      return;
    }

    const piece = state.board[sq];
    if (piece && piece.color === state.turn) {
      audioManager.playSfx('mark');
      setSelectedSq(sq === selectedSq ? null : sq);
      setPendingPromo(null);
    } else {
      setSelectedSq(null);
    }
  };

  const handlePromoPick = (kind: ChessPromoKind) => {
    if (!pendingPromo) return;
    audioManager.playSfx('correct');
    onAction({ type: 'move', from: pendingPromo.from, to: pendingPromo.to, promotion: kind });
    setPendingPromo(null);
    setSelectedSq(null);
  };

  const pal = BOARD_COLORS[theme];
  const isBotTurn = state.currentTurnPlayerId.startsWith('Bot');

  return (
    <div className="vt-split">
      {!onStage && (
        <div className="w-full max-w-[440px] flex flex-wrap items-center justify-between gap-2">
          <Badge tone={state.inCheck ? 'danger' : canAct ? 'primary' : 'neutral'} className="text-xs">
            {isBotTurn && !state.winnerPlayerId && <Bot className="h-3.5 w-3.5" />}
            {!canAct && !isBotTurn && !state.winnerPlayerId && <Lock className="h-3 w-3" />}
            {botThinking ? 'Bot is thinking...' : state.statusText}
          </Badge>
        </div>
      )}
      <BoardThemePills
        options={CHESS_THEME_OPTIONS}
        value={theme}
        onChange={setTheme}
        compact
        label="Chess board style"
        className="w-full max-w-[440px]"
      />

      {/* Straight Flat 2D Chessboard */}
      <div
        className="vt-split-board vt-cq relative aspect-square rounded-2xl p-[1.8%] shadow-2xl"
        style={{ backgroundColor: pal.frame }}
      >
        <div className="grid h-full w-full grid-cols-8 grid-rows-8 rounded-lg select-none">
          {squares.map((sq) => {
            const r = Math.floor(sq / 8);
            const c = sq % 8;
            const isDark = (r + c) % 2 === 1;
            const piece = state.board[sq];
            const isSelected = selectedSq === sq;
            const isTarget = targets.has(sq);
            const isLast = state.lastMove?.from === sq || state.lastMove?.to === sq;
            const isCheck = sq === kingInCheckSq;

            return (
              <button
                key={sq}
                type="button"
                onClick={() => handleTap(sq)}
                aria-label={`${'abcdefgh'[c]}${8 - r}${piece ? ` ${piece.color === 'w' ? 'White' : 'Black'} ${piece.kind}` : ''}`}
                style={{ backgroundColor: isDark ? pal.dark : pal.light }}
                className={cn(
                  'relative flex items-center justify-center transition-colors',
                  isLast && `ring-2 ring-inset ${pal.lastRing}`,
                  isSelected && 'ring-4 ring-inset ring-sky-400 z-10',
                  isCheck && 'bg-red-500/80',
                  canAct && (piece?.color === state.turn || isTarget) ? 'cursor-pointer' : 'cursor-default',
                )}
              >
                {piece && (
                  <span
                    // A new key on the piece that just moved replays its glide from the old square
                    key={state.lastMove?.to === sq ? state.history.length : 'still'}
                    className={cn(
                      'pointer-events-none absolute inset-0 z-[1] flex select-none items-center justify-center text-[9.4cqw] font-normal leading-none',
                      state.lastMove?.to === sq && 'vt-piece-glide',
                    )}
                    style={{
                      ...(state.lastMove?.to === sq ? glideFrom(state.lastMove, flip) : undefined),
                      color: piece.color === 'w' ? pal.whitePiece : pal.blackPiece,
                      textShadow: piece.color === 'w' ? pal.whiteShadow : pal.blackShadow,
                    }}
                  >
                    {TEXT_GLYPH(piece.kind)}
                  </span>
                )}
                {isTarget && !piece && (
                  <span
                    className="h-[28%] w-[28%] rounded-full pointer-events-none"
                    style={{ backgroundColor: pal.dot }}
                  />
                )}
                {isTarget && piece && (
                  <span className="absolute inset-0.5 rounded-full border-4 border-amber-400 pointer-events-none" />
                )}
              </button>
            );
          })}
        </div>
        {pendingPromo && (
          <div className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-black/60">
            <div className="space-y-2 rounded-2xl bg-[var(--vt-surface)] p-4 text-center shadow-2xl">
              <p className="text-sm font-extrabold">Promote your pawn to</p>
              <div className="flex justify-center gap-2">
                {([
                  ['q', 'Queen'],
                  ['r', 'Rook'],
                  ['b', 'Bishop'],
                  ['n', 'Knight'],
                ] as ReadonlyArray<[ChessPromoKind, string]>).map(([k, label]) => (
                  <Button key={k} variant="primary" onClick={() => handlePromoPick(k)} aria-label={label} className="px-3 text-3xl">
                    {TEXT_GLYPH(k)}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="vt-split-side space-y-1.5">
        {([
          ['White lost', state.capturedByBlack, 'text-white'],
          ['Black lost', state.capturedByWhite, 'text-slate-950 [text-shadow:0_0_2px_#fff,0_0_1px_#fff]'],
        ] as const).map(([label, pieces, tint]) => (
          <div key={label} className="flex min-h-[28px] items-center gap-2 rounded-xl bg-[#6B6459] px-2.5 py-0.5">
            <span className="shrink-0 text-xs font-bold text-white">{label}</span>
            <span className={cn('min-w-0 flex-1 truncate text-lg leading-none', pieces.length > 0 && tint)}>
              {pieces.length === 0 ? <span className="text-xs text-white/75">nothing yet</span> : pieces.map((k, i) => <span key={i}>{TEXT_GLYPH(k)}</span>)}
            </span>
          </div>
        ))}
        {state.history.length > 0 && (
          <p className="truncate px-2.5 text-xs font-semibold tabular-nums text-[var(--vt-fg-muted)]">
            Last moves: {state.history.slice(-4).join(', ')}
          </p>
        )}
      </div>

    </div>
  );
};
