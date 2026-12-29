import React, { useEffect, useRef, useState } from 'react';
import type { ConnectFourState } from '@vinodam/game-connect-four';
import type { TicTacToeState } from '@vinodam/game-tic-tac-toe';
import { cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import {
  C4_THEME_IDS,
  C4_THEME_OPTIONS,
  C4_THEMES,
  TTT_THEME_IDS,
  TTT_THEME_OPTIONS,
  TTT_THEMES,
  type C4ThemeId,
  type TttThemeId,
} from './classicBoardThemes';

/** Tic-Tac-Toe board with hand-drawn strokes. Shared by solo and online play. */
export const TicTacToeBoard: React.FC<{
  state: TicTacToeState;
  canAct: boolean;
  onPlay: (cellIndex: number) => void;
}> = ({ state, canAct, onPlay }) => {
  const [themeId, setThemeId] = useBoardTheme<TttThemeId>('vt_ttt_theme_v1', TTT_THEME_IDS, 'classic');
  const pal = TTT_THEMES[themeId];
  const nextIsX = state.symbols[state.currentTurnPlayerId] === 'X';

  return (
    <div className="flex w-full flex-col items-center gap-2.5">
      <BoardThemePills options={TTT_THEME_OPTIONS} value={themeId} onChange={setThemeId} compact label="Tic-Tac-Toe board style" />
      <div
        className="grid w-full gap-2 sm:gap-3"
        style={{
          maxWidth: 'min(520px, var(--vt-board, 340px))',
          gridTemplateColumns: `repeat(${state.boardSize}, minmax(0, 1fr))`,
        }}
      >
        {state.board.map((cell, i) => {
          const isWin = state.winningLine?.includes(i) ?? false;
          const isX = cell ? state.symbols[cell] === 'X' : nextIsX;
          const color = isWin ? pal.winText : isX ? pal.xColor : pal.oColor;
          return (
            <button
              key={i}
              type="button"
              aria-label={`Row ${Math.floor(i / state.boardSize) + 1}, column ${(i % state.boardSize) + 1}: ${cell ? state.symbols[cell] : 'empty'}`}
              disabled={!canAct || cell !== null}
              onClick={() => onPlay(i)}
              style={{ backgroundColor: isWin ? pal.winBg : pal.cellBg, borderColor: isWin ? pal.winBorder : pal.cellBorder }}
              className={cn(
                'group flex aspect-square items-center justify-center rounded-2xl border-2 transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white',
                isWin && 'vt-win-cell',
              )}
            >
              {(cell || canAct) && (
                <svg
                  viewBox="0 0 48 48"
                  aria-hidden="true"
                  className={cn('h-[68%] w-[68%]', !cell && 'opacity-0 transition-opacity group-hover:opacity-20')}
                  fill="none"
                  stroke={color}
                  strokeWidth="6.5"
                  strokeLinecap="round"
                >
                  {isX ? (
                    <>
                      <path pathLength={100} className={cell ? 'vt-stroke-draw' : undefined} d="M10 10 L38 38" />
                      <path pathLength={100} className={cell ? 'vt-stroke-draw' : undefined} style={{ animationDelay: '150ms' }} d="M38 10 L10 38" />
                    </>
                  ) : (
                    <circle pathLength={100} className={cell ? 'vt-stroke-draw' : undefined} cx="24" cy="24" r="15" transform="rotate(-90 24 24)" />
                  )}
                </svg>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

/** Connect Four board with falling discs, column preview and 1-7 keys. Shared by solo and online play. */
export const ConnectFourBoard: React.FC<{
  state: ConnectFourState;
  canAct: boolean;
  onDrop: (col: number) => void;
}> = ({ state, canAct, onDrop }) => {
  const [themeId, setThemeId] = useBoardTheme<C4ThemeId>('vt_c4_theme_v1', C4_THEME_IDS, 'classic');
  const pal = C4_THEMES[themeId];
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const turnIsP0 = state.currentTurnPlayerId === state.playerOrder[0];
  const onDropRef = useRef(onDrop);
  onDropRef.current = onDrop;

  useEffect(() => {
    if (!canAct) return undefined;
    const onKey = (e: KeyboardEvent) => {
      const col = Number(e.key) - 1;
      if (Number.isInteger(col) && col >= 0 && col < state.cols) onDropRef.current(col);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canAct, state.cols]);

  return (
    <div className="flex w-full flex-col items-center gap-2.5">
      <BoardThemePills options={C4_THEME_OPTIONS} value={themeId} onChange={setThemeId} compact label="Connect Four board style" />
      <div className="w-full" style={{ maxWidth: 'min(600px, var(--vt-board, 440px))' }}>
        {/* Next disc hovers over the column it would fall into */}
        <div
          aria-hidden="true"
          className="grid gap-1.5 px-2.5 pb-1.5 sm:px-3"
          style={{ gridTemplateColumns: `repeat(${state.cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: state.cols }, (_, c) => (
            <span
              key={c}
              className="aspect-square rounded-full border-2 border-white/70 transition-opacity duration-150"
              style={{ backgroundColor: turnIsP0 ? pal.p0Bg : pal.p1Bg, opacity: canAct && hoverCol === c ? 1 : 0 }}
            />
          ))}
        </div>
        <div className="rounded-3xl p-2.5 shadow-2xl sm:p-3" style={{ backgroundColor: pal.frameBg }}>
          <div
            className="grid gap-1.5 overflow-hidden rounded-xl"
            style={{ gridTemplateColumns: `repeat(${state.cols}, minmax(0, 1fr))` }}
            onPointerLeave={() => setHoverCol(null)}
          >
            {Array.from({ length: state.cols }, (_, c) => (
              <button
                key={c}
                type="button"
                aria-label={`Drop disc in column ${c + 1}`}
                disabled={!canAct || state.grid[0]?.[c] !== null}
                onClick={() => onDrop(c)}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') setHoverCol(c);
                }}
                onFocus={() => setHoverCol(c)}
                className="grid gap-1.5 rounded-full transition-colors hover:bg-white/10 focus-visible:bg-white/20 focus-visible:outline-none disabled:cursor-default disabled:hover:bg-transparent"
              >
                {state.grid.map((row, r) => {
                  const cell = row[c] ?? null;
                  const isP0 = cell === state.playerOrder[0];
                  const isWin = state.winningCells?.some(([wr, wc]) => wr === r && wc === c) ?? false;
                  return (
                    <span key={r} className="relative block aspect-square rounded-full shadow-inner" style={{ backgroundColor: pal.slotBg }}>
                      {cell !== null && (
                        <span
                          className="vt-disc-drop absolute inset-0"
                          style={{ '--drop-from': `${-(r + 1) * 112}%`, '--drop-ms': `${150 + r * 55}ms` } as React.CSSProperties}
                        >
                          <span
                            className={cn(
                              'flex h-full w-full items-center justify-center rounded-full border-2 border-white/70 text-sm font-extrabold',
                              isWin && 'vt-win-cell ring-4 ring-white',
                            )}
                            style={{
                              backgroundColor: isP0 ? pal.p0Bg : pal.p1Bg,
                              color: isP0 ? pal.p0Fg : pal.p1Fg,
                              boxShadow: 'inset 0 -5px 0 rgba(0,0,0,0.16), inset 0 5px 0 rgba(255,255,255,0.22)',
                            }}
                          >
                            {isP0 ? '●' : '▲'}
                          </span>
                        </span>
                      )}
                    </span>
                  );
                })}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
