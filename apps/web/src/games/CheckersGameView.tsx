import React, { useMemo, useState } from 'react';
import { Bot, Lock } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { getLegalCheckersMoves, type CheckersAction, type CheckersState } from '@vinodam/game-checkers';
import { Badge, cn } from '@vinodam/ui';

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
  const [selectedSq, setSelectedSq] = useState<number | null>(null);
  const flip = myPlayerId !== undefined && state.colors[myPlayerId] === 'b';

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
    <div className="flex flex-col items-center gap-2.5 w-full">
      <div className="w-full max-w-[440px] flex items-center justify-between gap-2">
        <Badge tone={canAct ? 'primary' : 'neutral'}>
          {isBotTurn && !state.winnerPlayerId && <Bot className="h-3.5 w-3.5" />}
          {!canAct && !isBotTurn && !state.winnerPlayerId && <Lock className="h-3 w-3" />}
          {botThinking ? 'Bot is moving...' : state.statusText}
        </Badge>
        <div className="flex items-center gap-2 text-xs font-bold tabular-nums">
          <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-red-600" /> {redCount}</span>
          <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-full bg-slate-900 border border-white/50" /> {blackCount}</span>
        </div>
      </div>

      <div className="w-full max-w-[440px] aspect-square rounded-2xl bg-[#3B1F0F] p-2 shadow-lg">
        <div className="grid h-full w-full grid-cols-8 grid-rows-8 rounded-lg overflow-hidden select-none">
          {squares.map((sq) => {
            const r = Math.floor(sq / 8);
            const c = sq % 8;
            const isDark = (r + c) % 2 === 1;
            const piece = state.board[sq];
            const isSelected = activeFrom === sq;
            const isTarget = targets.has(sq);
            const mustMove = state.forcedPieceSq === sq || (canAct && selectable.has(sq) && legal.some((m) => Math.abs(Math.floor(m.to / 8) - Math.floor(m.from / 8)) === 2 && m.from === sq));

            return (
              <button
                key={sq}
                type="button"
                onClick={() => handleTap(sq)}
                aria-label={`Square ${r + 1},${c + 1}`}
                className={cn(
                  'relative flex items-center justify-center',
                  isDark ? 'bg-[#334155]' : 'bg-[#F1E4CF]',
                  isTarget && 'vt-target-pulse cursor-pointer',
                )}
              >
                {piece && (
                  <span
                    className={cn(
                      'flex h-[78%] w-[78%] items-center justify-center rounded-full border-2 font-black text-amber-300 shadow-md transition-transform',
                      piece.color === 'r'
                        ? 'bg-gradient-to-br from-[#F87171] via-[#DC2626] to-[#7F1D1D] border-[#FECACA]'
                        : 'bg-gradient-to-br from-[#475569] via-[#1E293B] to-[#020617] border-[#94A3B8]',
                      isSelected && 'scale-110 ring-4 ring-sky-400',
                      mustMove && !isSelected && 'ring-2 ring-amber-400',
                    )}
                  >
                    {piece.king ? '♛' : ''}
                  </span>
                )}
                {isTarget && !piece && (
                  <span className="h-3.5 w-3.5 rounded-full bg-amber-400/90 border border-white pointer-events-none" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-[11px] text-[var(--vt-fg-muted)] text-center">
        {playerName(state.currentTurnPlayerId)} — Mandatory jumps highlighted in gold.
      </p>
    </div>
  );
};
