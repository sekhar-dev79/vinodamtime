import React, { useEffect, useRef, useState } from 'react';
import { Dices, Star } from 'lucide-react';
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

const COLOR_HEX: Record<LudoColor, { bg: string; dark: string; light: string }> = {
  red: { bg: '#DC2626', dark: '#991B1B', light: '#FEE2E2' },
  green: { bg: '#16A34A', dark: '#166534', light: '#DCFCE7' },
  yellow: { bg: '#EAB308', dark: '#A16207', light: '#FEF9C3' },
  blue: { bg: '#2563EB', dark: '#1E40AF', light: '#DBEAFE' },
};

const DICE_PIPS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 25], [72, 25], [28, 50], [72, 50], [28, 75], [72, 75]],
};

export interface LudoGameViewProps {
  state: LudoState;
  playerName: (id: string) => string;
  canAct: boolean;
  onAction: (action: LudoAction) => void;
}

export const LudoGameView: React.FC<LudoGameViewProps> = ({ state, playerName, canAct, onAction }) => {
  const [diceAnim, setDiceAnim] = useState(0);
  const prevMovesRef = useRef(state.movesCount);
  const prevEventRef = useRef(state.lastEvent);

  useEffect(() => {
    if (state.movesCount === prevMovesRef.current) return;
    prevMovesRef.current = state.movesCount;
    if (state.lastEvent !== prevEventRef.current) {
      prevEventRef.current = state.lastEvent;
      if (state.winnerPlayerId) audioManager.playSfx('winner');
      else if (state.lastEvent.includes('captured')) audioManager.playSfx('capture');
      else if (state.lastEvent.includes('HOME')) audioManager.playSfx('correct');
      else if (state.phase === 'move') { audioManager.playSfx('dice'); setDiceAnim((k) => k + 1); }
      else audioManager.playSfx('hop');
    }
  }, [state.movesCount, state.lastEvent, state.phase, state.winnerPlayerId]);

  // Build safe-square coordinate lookup
  const safeSet = new Set(
    LUDO_SAFE_SQUARES.map((idx) => {
      const [r, c] = LUDO_TRACK_COORDS[idx]!;
      return `${r},${c}`;
    }),
  );

  // Place all tokens into cell buckets so overlapping tokens stack visibly
  const tokensByCell = new Map<string, Array<{ pid: string; color: LudoColor; idx: number; movable: boolean }>>();
  for (const pid of state.playerOrder) {
    const color = state.colors[pid]!;
    state.tokens[pid]!.forEach((relPos, idx) => {
      const [r, c] = getTokenBoardCoord(color, relPos, idx);
      const key = `${r},${c}`;
      const movable =
        canAct &&
        state.phase === 'move' &&
        state.currentTurnPlayerId === pid &&
        state.movableTokenIndices.includes(idx);
      const list = tokensByCell.get(key) ?? [];
      list.push({ pid, color, idx, movable });
      tokensByCell.set(key, list);
    });
  }

  const cellBg = (r: number, c: number): string => {
    if (r < 6 && c < 6) return COLOR_HEX.red.bg;
    if (r < 6 && c > 8) return COLOR_HEX.green.bg;
    if (r > 8 && c > 8) return COLOR_HEX.yellow.bg;
    if (r > 8 && c < 6) return COLOR_HEX.blue.bg;
    if (r === 7 && c >= 1 && c <= 5) return COLOR_HEX.red.light;
    if (c === 7 && r >= 1 && r <= 5) return COLOR_HEX.green.light;
    if (r === 7 && c >= 9 && c <= 13) return COLOR_HEX.yellow.light;
    if (c === 7 && r >= 9 && r <= 13) return COLOR_HEX.blue.light;
    if (r === 6 && c === 1) return COLOR_HEX.red.light;
    if (r === 1 && c === 8) return COLOR_HEX.green.light;
    if (r === 8 && c === 13) return COLOR_HEX.yellow.light;
    if (r === 13 && c === 6) return COLOR_HEX.blue.light;
    return '#FFFFFF';
  };

  const activeColor = state.colors[state.currentTurnPlayerId] ?? 'red';
  const curName = playerName(state.currentTurnPlayerId);

  return (
    <div className="flex flex-col items-center gap-3 w-full">
      {/* Status Banner */}
      <div className="w-full max-w-[440px] flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-3 py-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="h-4 w-4 rounded-full border-2 border-white shadow shrink-0"
            style={{ backgroundColor: COLOR_HEX[activeColor].bg }}
          />
          <span className="text-xs sm:text-sm font-extrabold truncate">
            {state.winnerPlayerId ? `${playerName(state.winnerPlayerId)} Won!` : `${curName}’s turn`}
          </span>
        </div>
        <Badge tone={state.phase === 'move' ? 'warning' : 'primary'}>
          {state.winnerPlayerId ? 'Finished' : state.phase === 'roll' ? 'Roll Dice' : 'Pick Token'}
        </Badge>
      </div>

      {/* 15×15 Classic Ludo Board */}
      <div className="relative w-full max-w-[440px] aspect-square rounded-2xl border-4 border-[#334155] bg-[#FFFFFF] overflow-hidden shadow-lg">
        <div className="grid h-full w-full grid-cols-15" style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))', gridTemplateRows: 'repeat(15, minmax(0, 1fr))' }}>
          {Array.from({ length: 15 }, (_, r) =>
            Array.from({ length: 15 }, (_, c) => {
              const isCenter = r >= 6 && r <= 8 && c >= 6 && c <= 8;
              const isYardBorder =
                (r >= 1 && r <= 4 && c >= 1 && c <= 4) ||
                (r >= 1 && r <= 4 && c >= 10 && c <= 13) ||
                (r >= 10 && r <= 13 && c >= 10 && c <= 13) ||
                (r >= 10 && r <= 13 && c >= 1 && c <= 4);
              const isSafe = safeSet.has(`${r},${c}`);
              const tokens = tokensByCell.get(`${r},${c}`) ?? [];

              return (
                <div
                  key={`${r}-${c}`}
                  className={cn(
                    'relative flex items-center justify-center',
                    !isCenter && !isYardBorder && (r >= 6 && r <= 8 || c >= 6 && c <= 8) && 'border-[0.5px] border-slate-300',
                  )}
                  style={{ backgroundColor: isCenter ? '#F8FAFC' : isYardBorder ? '#FFFFFF' : cellBg(r, c) }}
                >
                  {isSafe && tokens.length === 0 && (
                    <Star className="h-3 w-3 text-slate-400 fill-slate-200" aria-label="Safe square" />
                  )}
                  {tokens.length > 0 && (
                    <div className="flex flex-wrap items-center justify-center gap-0.5 z-10 w-full h-full p-[1px]">
                      {tokens.slice(0, 2).map((tk) => (
                        <button
                          key={`${tk.pid}-${tk.idx}`}
                          type="button"
                          disabled={!tk.movable}
                          onClick={() => onAction({ type: 'move', tokenIndex: tk.idx })}
                          aria-label={`${tk.color} token ${tk.idx + 1}${tk.movable ? ' (movable)' : ''}`}
                          className={cn(
                            'rounded-full border-2 border-white shadow-sm transition-transform flex items-center justify-center text-[8px] font-black text-white',
                            tokens.length === 1 ? 'h-[78%] w-[78%]' : 'h-[52%] w-[52%]',
                            tk.movable && 'ring-2 ring-slate-900 animate-pulse scale-110 cursor-pointer z-20',
                          )}
                          style={{ backgroundColor: COLOR_HEX[tk.color].bg }}
                        >
                          {tk.idx + 1}
                        </button>
                      ))}
                      {tokens.length > 2 && (
                        <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-slate-900 px-1 text-[7px] font-bold text-white">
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

        {/* Center colored home triangles */}
        <svg viewBox="0 0 100 100" className="pointer-events-none absolute left-[40%] top-[40%] h-[20%] w-[20%]">
          <polygon points="0,0 100,0 50,50" fill={COLOR_HEX.green.bg} />
          <polygon points="100,0 100,100 50,50" fill={COLOR_HEX.yellow.bg} />
          <polygon points="0,100 100,100 50,50" fill={COLOR_HEX.blue.bg} />
          <polygon points="0,0 0,100 50,50" fill={COLOR_HEX.red.bg} />
          <circle cx="50" cy="50" r="14" fill="#FFF" />
          <text x="50" y="55" textAnchor="middle" fontSize="14" fontWeight="900" fill="#0F172A">★</text>
        </svg>
      </div>

      {/* Controls: Animated Dice + Quick Token Selector (great for small phones!) */}
      <div className="w-full max-w-[440px] flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-surface)] p-3">
        <div className="flex items-center gap-3">
          <div
            key={diceAnim}
            className={cn(
              'flex h-12 w-12 items-center justify-center rounded-xl border-2 border-[var(--vt-border-strong)] bg-white shadow-md transition-transform',
              diceAnim > 0 && 'vt-dice-roll',
            )}
          >
            {state.lastDice ? (
              <svg viewBox="0 0 100 100" className="h-9 w-9">
                {(DICE_PIPS[state.lastDice] ?? []).map(([x, y], i) => (
                  <circle key={i} cx={x} cy={y} r="10" fill={COLOR_HEX[activeColor].dark} />
                ))}
              </svg>
            ) : (
              <Dices className="h-6 w-6 text-slate-400" />
            )}
          </div>
          <p className="text-xs font-semibold text-[var(--vt-fg-muted)] max-w-[180px] leading-snug">
            {state.lastEvent}
          </p>
        </div>

        {canAct && state.phase === 'roll' && !state.winnerPlayerId && (
          <Button size="md" variant="primary" onClick={() => onAction({ type: 'roll' })}>
            <Dices className="h-4 w-4" /> Roll Dice
          </Button>
        )}

        {canAct && state.phase === 'move' && !state.winnerPlayerId && (
          <div className="flex flex-wrap gap-1.5">
            {state.movableTokenIndices.map((idx) => (
              <Button key={idx} size="sm" variant="accent" onClick={() => onAction({ type: 'move', tokenIndex: idx })}>
                Move #{idx + 1}
              </Button>
            ))}
          </div>
        )}
      </div>

      {/* Player progress strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full max-w-[440px]">
        {state.playerOrder.map((pid) => {
          const col = state.colors[pid]!;
          const homeCnt = state.tokens[pid]!.filter((p) => p === 56).length;
          return (
            <div key={pid} className="flex items-center gap-2 rounded-xl border border-[var(--vt-border)] bg-[var(--vt-bg)] px-2.5 py-1.5 text-xs">
              <span className="h-3 w-3 rounded-full shrink-0" style={{ backgroundColor: COLOR_HEX[col].bg }} />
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
