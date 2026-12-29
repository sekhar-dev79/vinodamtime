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

type ChessBoardTheme = 'wood' | 'emerald' | 'slate';

const BOARD_COLORS: Record<ChessBoardTheme, { label: string; light: string; dark: string; frame: string }> = {
  wood: { label: 'Walnut', light: '#F3DFC1', dark: '#A46A3D', frame: '#4A2511' },
  emerald: { label: 'Emerald', light: '#EAEFDE', dark: '#4B7B54', frame: '#163A24' },
  slate: { label: 'Marble', light: '#E2E8F0', dark: '#64748B', frame: '#1E293B' },
};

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

export const ChessGameView: React.FC<ChessGameViewProps> = ({
  state,
  playerName,
  myPlayerId,
  canAct,
  botThinking = false,
  onAction,
}) => {
  const [theme, setTheme] = useState<ChessBoardTheme>('wood');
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
  const curName = playerName(state.currentTurnPlayerId);
  const isBotTurn = state.currentTurnPlayerId.startsWith('Bot');

  return (
    <div className="flex flex-col items-center gap-2.5 w-full">
      {/* Compact Header & Theme Switch */}
      <div className="w-full max-w-[440px] flex flex-wrap items-center justify-between gap-2">
        <Badge tone={state.inCheck ? 'danger' : canAct ? 'primary' : 'neutral'} className="text-xs">
          {isBotTurn && !state.winnerPlayerId && <Bot className="h-3.5 w-3.5" />}
          {!canAct && !isBotTurn && !state.winnerPlayerId && <Lock className="h-3 w-3" />}
          {botThinking ? 'Bot is thinking...' : state.statusText}
        </Badge>
        <div className="flex gap-1">
          {(Object.keys(BOARD_COLORS) as ChessBoardTheme[]).map((tid) => (
            <button
              key={tid}
              type="button"
              onClick={() => setTheme(tid)}
              className={cn(
                'rounded-full border px-2 py-0.5 text-[10px] font-bold',
                theme === tid
                  ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]'
                  : 'border-[var(--vt-border)] bg-[var(--vt-surface)] text-[var(--vt-fg-muted)]',
              )}
            >
              {BOARD_COLORS[tid].label}
            </button>
          ))}
        </div>
      </div>

      {/* Captured by opponent bar */}
      <div className="w-full max-w-[440px] flex items-center justify-between text-xs text-[var(--vt-fg-muted)] px-1 min-h-[20px]">
        <span className="truncate font-bold">
          {state.capturedByBlack.map((k, i) => <span key={i} className="text-slate-700 dark:text-slate-200">{GLYPHS.w[k]}</span>)}
        </span>
        <span className="text-[11px] font-semibold">
          {canAct ? (state.turn === 'w' ? 'White' : 'Black') : curName}
        </span>
      </div>

      {/* Straight Flat 2D Chessboard */}
      <div
        className="w-full max-w-[440px] aspect-square rounded-2xl p-2 shadow-lg"
        style={{ backgroundColor: pal.frame }}
      >
        <div className="grid h-full w-full grid-cols-8 grid-rows-8 rounded-lg overflow-hidden select-none">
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
                  isLast && 'ring-2 ring-inset ring-amber-400/80',
                  isSelected && 'ring-4 ring-inset ring-sky-400 z-10',
                  isCheck && 'bg-red-500/80',
                  canAct && (piece?.color === state.turn || isTarget) ? 'cursor-pointer' : 'cursor-default',
                )}
              >
                {piece && (
                  <span
                    className={cn(
                      'text-[26px] sm:text-[34px] leading-none select-none font-normal',
                      piece.color === 'w'
                        ? 'text-white [text-shadow:0_1px_2px_#1E293B,0_0_2px_#0F172A]'
                        : 'text-[#18181B] [text-shadow:0_1px_0_rgba(255,255,255,0.35)]',
                    )}
                  >
                    {piece.color === 'w' ? GLYPHS.b[piece.kind] : GLYPHS.b[piece.kind]}
                  </span>
                )}
                {isTarget && !piece && (
                  <span className="h-3 w-3 rounded-full bg-slate-900/35 pointer-events-none" />
                )}
                {isTarget && piece && (
                  <span className="absolute inset-0.5 rounded-full border-4 border-amber-400 pointer-events-none" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Captured by White */}
      <div className="w-full max-w-[440px] flex items-center justify-between text-xs text-[var(--vt-fg-muted)] px-1 min-h-[20px]">
        <span className="truncate font-bold">
          {state.capturedByWhite.map((k, i) => <span key={i}>{GLYPHS.b[k]}</span>)}
        </span>
        <span className="font-mono text-[11px] truncate max-w-[200px]">
          {state.history.slice(-4).join(' · ')}
        </span>
      </div>

      {/* Pawn Promotion Picker */}
      {pendingPromo && (
        <div className="w-full max-w-[440px] rounded-2xl border-2 border-amber-500 bg-[var(--vt-surface)] p-3 text-center space-y-2 shadow-md">
          <p className="text-xs font-extrabold">Promote pawn to:</p>
          <div className="flex justify-center gap-2">
            {(['q', 'r', 'b', 'n'] as ChessPromoKind[]).map((k) => (
              <Button key={k} size="sm" variant="primary" onClick={() => handlePromoPick(k)} className="text-xl px-4">
                {GLYPHS.b[k]}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
