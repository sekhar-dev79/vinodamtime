import React, { useEffect, useRef, useState } from 'react';
import { Bot, Dices } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import {
  SNAKE_PLAYER_COLORS,
  SNAKE_PLAYER_SYMBOLS,
  squareToGridCoord,
  type SnakeLadderAction,
  type SnakeLadderState,
} from '@vinodam/game-snake-and-ladder';
import { Badge, Button, cn } from '@vinodam/ui';

export interface SnakeLadderGameViewProps {
  state: SnakeLadderState;
  playerName: (id: string) => string;
  canAct: boolean;
  botThinking?: boolean;
  onAction: (action: SnakeLadderAction) => void;
}

const cellCenterPct = (sq: number) => {
  const [r, c] = squareToGridCoord(sq);
  return { x: c * 10 + 5, y: r * 10 + 5 };
};

export const SnakeLadderGameView: React.FC<SnakeLadderGameViewProps> = ({
  state,
  playerName,
  canAct,
  botThinking = false,
  onAction,
}) => {
  const [diceKey, setDiceKey] = useState(0);
  const prevMovesRef = useRef(state.movesCount);

  useEffect(() => {
    if (state.movesCount === prevMovesRef.current) return;
    prevMovesRef.current = state.movesCount;
    setDiceKey((k) => k + 1);
    if (state.lastEventKind === 'finish') audioManager.playSfx('winner');
    else if (state.lastEventKind === 'ladder') audioManager.playSfx('ladder');
    else if (state.lastEventKind === 'snake') audioManager.playSfx('snake');
    else if (state.lastEventKind === 'bounce' || state.lastEventKind === 'forfeit') audioManager.playSfx('wrong');
    else audioManager.playSfx('dice');
  }, [state.movesCount, state.lastEventKind]);

  const curTurnName = playerName(state.currentTurnPlayerId);

  // Build 10×10 cells top-left to bottom-right
  const boardSquares: number[] = [];
  for (let r = 0; r < 10; r++) {
    const rowFromBottom = 9 - r;
    for (let c = 0; c < 10; c++) {
      const colInRow = rowFromBottom % 2 === 0 ? c : 9 - c;
      boardSquares.push(rowFromBottom * 10 + colInRow + 1);
    }
  }

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      <div className="w-full max-w-[440px] flex items-center justify-between gap-2 rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-3 py-2">
        <span className="text-xs sm:text-sm font-extrabold truncate flex items-center gap-1.5">
          {state.currentTurnPlayerId.startsWith('Bot') && !state.winnerPlayerId && <Bot className="h-3.5 w-3.5 shrink-0" />}
          {state.winnerPlayerId
            ? `🏆 ${playerName(state.winnerPlayerId)} reached 100!`
            : botThinking
              ? `${curTurnName} is rolling...`
              : `${curTurnName}’s turn`}
        </span>
        <Badge
          key={diceKey}
          className={diceKey > 0 ? 'vt-dice-roll' : ''}
          tone={state.lastEventKind === 'ladder' ? 'success' : state.lastEventKind === 'snake' ? 'danger' : 'primary'}
        >
          {state.lastDice ? `Rolled ${state.lastDice}` : 'Ready'}
        </Badge>
      </div>

      {/* Classic 10×10 Board with SVG Snakes & Ladders overlay */}
      <div className="relative w-full max-w-[440px] aspect-square rounded-2xl border-4 border-[#15803D] bg-[#FFFBEB] overflow-hidden shadow-lg">
        <div className="grid h-full w-full grid-cols-10 grid-rows-10">
          {boardSquares.map((sq) => {
            const [r, c] = squareToGridCoord(sq);
            const alt = (r + c) % 2 === 0;
            const occupants = state.playerOrder
              .map((pid, pIdx) => ({ pid, pIdx, pos: state.positions[pid] ?? 0 }))
              .filter((o) => o.pos === sq);

            return (
              <div
                key={sq}
                className={cn(
                  'relative flex items-end justify-start p-0.5 text-[8px] sm:text-[9px] font-bold border-[0.5px] border-amber-900/15',
                  sq === 100
                    ? 'bg-emerald-200 text-emerald-900'
                    : sq === 1
                      ? 'bg-sky-200 text-sky-900'
                      : alt
                        ? 'bg-[#FEF3C7]/70 text-amber-900/70'
                        : 'bg-[#FFFDF5] text-amber-900/60',
                )}
              >
                <span className="tabular-nums leading-none">{sq}</span>
                {occupants.length > 0 && (
                  <div className="absolute inset-0 flex flex-wrap items-center justify-center gap-0.5 z-20">
                    {occupants.map((o) => (
                      <span
                        key={o.pid}
                        title={playerName(o.pid)}
                        className="flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-full border border-white text-[8px] sm:text-[10px] font-black text-white shadow"
                        style={{ backgroundColor: SNAKE_PLAYER_COLORS[o.pIdx % SNAKE_PLAYER_COLORS.length] }}
                      >
                        {SNAKE_PLAYER_SYMBOLS[o.pIdx % SNAKE_PLAYER_SYMBOLS.length]}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* SVG Ladders & Snakes overlay */}
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full z-10">
          {Object.entries(state.ladders).map(([fromS, toS]) => {
            const a = cellCenterPct(Number(fromS));
            const b = cellCenterPct(Number(toS));
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const len = Math.hypot(dx, dy) || 1;
            const nx = (-dy / len) * 1.4;
            const ny = (dx / len) * 1.4;
            const steps = Math.max(3, Math.floor(len / 5));
            return (
              <g key={`lad-${fromS}`} opacity="0.88">
                <line x1={a.x - nx} y1={a.y - ny} x2={b.x - nx} y2={b.y - ny} stroke="#92400E" strokeWidth="1" />
                <line x1={a.x + nx} y1={a.y + ny} x2={b.x + nx} y2={b.y + ny} stroke="#92400E" strokeWidth="1" />
                {Array.from({ length: steps }, (_, i) => {
                  const t = (i + 1) / (steps + 1);
                  return (
                    <line
                      key={i}
                      x1={a.x + dx * t - nx}
                      y1={a.y + dy * t - ny}
                      x2={a.x + dx * t + nx}
                      y2={a.y + dy * t + ny}
                      stroke="#B45309"
                      strokeWidth="0.9"
                    />
                  );
                })}
              </g>
            );
          })}
          {Object.entries(state.snakes).map(([headS, tailS]) => {
            const h = cellCenterPct(Number(headS));
            const t = cellCenterPct(Number(tailS));
            const mx = (h.x + t.x) / 2;
            const my = (h.y + t.y) / 2;
            const cx1 = mx + (h.y - t.y) * 0.25;
            const cy1 = my - (h.x - t.x) * 0.15;
            return (
              <g key={`snk-${headS}`} opacity="0.85">
                <path
                  d={`M ${h.x} ${h.y} Q ${cx1} ${cy1}, ${t.x} ${t.y}`}
                  fill="none"
                  stroke="#DC2626"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
                <circle cx={h.x} cy={h.y} r="2.2" fill="#991B1B" />
                <circle cx={h.x - 0.6} cy={h.y - 0.5} r="0.5" fill="#FFF" />
                <circle cx={h.x + 0.6} cy={h.y - 0.5} r="0.5" fill="#FFF" />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Controls */}
      <div className="w-full max-w-[440px] flex items-center justify-between gap-3 rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-surface)] p-3">
        <p className="text-xs sm:text-sm font-semibold text-[var(--vt-fg)] leading-snug flex-1">{state.lastEvent}</p>
        {canAct && !state.winnerPlayerId ? (
          <Button size="md" variant="primary" onClick={() => onAction({ type: 'roll' })}>
            <Dices className="h-4 w-4" /> Roll
          </Button>
        ) : !state.winnerPlayerId ? (
          <Badge tone="neutral">Bot Turn...</Badge>
        ) : null}
      </div>

      {/* Score Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 w-full max-w-[440px]">
        {state.playerOrder.map((pid, idx) => (
          <div key={pid} className="flex items-center gap-2 rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-2.5 py-1.5 text-xs">
            <span
              className="flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-black text-white shrink-0"
              style={{ backgroundColor: SNAKE_PLAYER_COLORS[idx % SNAKE_PLAYER_COLORS.length] }}
            >
              {SNAKE_PLAYER_SYMBOLS[idx % SNAKE_PLAYER_SYMBOLS.length]}
            </span>
            <div className="min-w-0">
              <p className="font-bold truncate">{playerName(pid)}</p>
              <p className="text-[10px] text-[var(--vt-fg-muted)] tabular-nums">Square {state.positions[pid] ?? 0}/100</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
