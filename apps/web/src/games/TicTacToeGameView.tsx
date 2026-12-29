import React, { useEffect, useRef } from 'react';
import { audioManager } from '@vinodam/audio';
import { fadingCell, type TicTacToeAction, type TicTacToeState } from '@vinodam/game-tic-tac-toe';
import { cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { TTT_THEME_IDS, TTT_THEME_OPTIONS, TTT_THEMES, type TttThemeId } from './classicBoardThemes';
import { DuelTable, gridKeyDown, PlayerPlate } from './DuelTable';
import { roundNote, RoundLamps, useNextRound } from './RoundScore';

type Theme = (typeof TTT_THEMES)[TttThemeId];

const Mark: React.FC<{ x: boolean; color: string; draw?: boolean; className?: string }> = ({ x, color, draw = false, className }) => {
  const line = draw ? 'vt-stroke-draw' : undefined;
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={className} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round">
      {x ? (
        <>
          <path pathLength={100} className={line} d="M10 11 Q23 23 38 38" />
          <path pathLength={100} className={line} style={{ animationDelay: '140ms' }} d="M38 10 Q25 24 11 38" />
        </>
      ) : (
        <path pathLength={100} className={line} d="M25 9 C15 8 8 16 9 25 C10 34 17 39 25 39 C34 39 40 32 39 23 C38 15 33 9 24 9" />
      )}
    </svg>
  );
};

/** Ruled by hand: each line overshoots a little and is not quite straight */
const Rules: React.FC<{ n: number; color: string; width?: number }> = ({ n, color, width = 1.3 }) => (
  <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round">
    {Array.from({ length: n - 1 }, (_, k) => {
      const at = ((k + 1) * 100) / n;
      const bow = k % 2 ? 0.8 : -0.8;
      return (
        <React.Fragment key={k}>
          <path d={`M${at} 3 Q${at + bow} 50 ${at - bow / 2} 97`} />
          <path d={`M3 ${at} Q50 ${at - bow} 97 ${at + bow / 2}`} />
        </React.Fragment>
      );
    })}
  </svg>
);

/** The stroke through a finished line */
const Strike: React.FC<{ line: number[]; n: number; color: string }> = ({ line, n, color }) => {
  const mid = (i: number) => [((i % n) + 0.5) * (100 / n), (Math.floor(i / n) + 0.5) * (100 / n)] as const;
  const [x1, y1] = mid(line[0]!);
  const [x2, y2] = mid(line[line.length - 1]!);
  const over = 34 / n / Math.hypot(x2 - x1, y2 - y1);
  const dx = (x2 - x1) * over;
  const dy = (y2 - y1) * over;
  return (
    <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 z-10 h-full w-full" aria-hidden="true">
      <path pathLength={100} className="vt-stroke-draw" style={{ animationDelay: '320ms', animationDuration: '420ms' }} d={`M${x1 - dx} ${y1 - dy} L${x2 + dx} ${y2 + dy}`} stroke={color} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
};

export interface TicTacToeGameViewProps {
  state: TicTacToeState;
  playerName: (id: string) => string;
  /** Leave out when both players share the device */
  myPlayerId?: string;
  canAct: boolean;
  botThinking?: boolean;
  hint?: number | null;
  tools?: React.ReactNode;
  onAction: (action: TicTacToeAction) => void;
}

export const TicTacToeGameView: React.FC<TicTacToeGameViewProps> = ({ state, playerName, myPlayerId, canAct, botThinking = false, hint = null, tools, onAction }) => {
  const [themeId, setThemeId] = useBoardTheme<TttThemeId>('vt_ttt_theme_v1', TTT_THEME_IDS, 'classic');
  const pal: Theme = TTT_THEMES[themeId];
  const over = Boolean(state.winnerPlayerId) || state.isDraw;
  const open = canAct && !over && !state.roundResult;
  const isX = (id: string) => state.symbols[id] === 'X';
  const ink = (id: string) => (isX(id) ? pal.xColor : pal.oColor);
  const fading = fadingCell(state);
  const n = state.boardSize;
  useNextRound(state, canAct, () => onAction({ next: true }));

  const heard = useRef(state);
  useEffect(() => {
    const was = heard.current;
    heard.current = state;
    if (state.moves !== was.moves + 1) return;
    audioManager.playSfx(isX(state.board[state.lastCell!] ?? state.playerOrder[0]) ? 'chalk-x' : 'chalk-o');
    const taken = state.localWinners?.filter(Boolean).length ?? 0;
    if (state.winningLine) audioManager.playSfx('chalk-line');
    else if (taken > (was.localWinners?.filter(Boolean).length ?? 0)) audioManager.playSfx('chalk-line', 0.8);
  }, [state]);

  const cell = (i: number, where: string, taken: boolean) => {
    const who = state.board[i];
    const playable = open && !who && !taken;
    return (
      <button
        key={i}
        type="button"
        data-cell={i}
        aria-label={`${where}: ${who ? state.symbols[who] : 'empty'}${i === fading ? ', fades next' : ''}`}
        aria-disabled={!playable}
        onClick={() => playable && onAction({ cellIndex: i })}
        className={cn(
          'group relative flex aspect-square items-center justify-center rounded-[14%] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[var(--vt-primary)]',
          playable ? 'cursor-pointer active:bg-black/10' : 'cursor-default',
          hint === i && 'vt-target-pulse',
        )}
        style={hint === i ? { backgroundColor: `${ink(state.currentTurnPlayerId)}38` } : undefined}
      >
        {who ? (
          <span key={who} className={cn('flex h-[74%] w-[74%] transition-opacity duration-300', i === fading && 'opacity-35')}>
            <Mark x={isX(who)} color={ink(who)} draw className="h-full w-full" />
          </span>
        ) : (
          playable && <Mark x={isX(state.currentTurnPlayerId)} color={ink(state.currentTurnPlayerId)} className="h-[74%] w-[74%] opacity-0 transition-opacity group-hover:opacity-20" />
        )}
      </button>
    );
  };

  const paper: React.CSSProperties = { backgroundColor: pal.cellBg, borderColor: pal.winBorder };
  const board = state.localWinners ? (
    <div className="grid aspect-square grid-cols-3 gap-[1.6%] rounded-3xl border-4 p-[1.8%] shadow-2xl" style={{ ...paper, borderColor: pal.cellBorder, backgroundColor: pal.cellBorder }} role="group" aria-label="Nine small boards">
      {state.localWinners.map((won, b) => {
        const lit = !over && !state.roundResult && !won && (state.nextBoard === null || state.nextBoard === b);
        const inLine = state.winningLine?.includes(b);
        const small = state.board.slice(b * 9, b * 9 + 9);
        return (
          <div
            key={b}
            className={cn('relative grid grid-cols-3 rounded-xl p-[4%] transition-[opacity,box-shadow] duration-200', inLine && 'vt-win-cell z-10')}
            style={{
              backgroundColor: inLine ? pal.winBg : pal.cellBg,
              boxShadow: lit ? `inset 0 0 0 4px ${ink(state.currentTurnPlayerId)}` : undefined,
              opacity: over || state.roundResult || lit || inLine ? 1 : 0.62,
            }}
            onKeyDown={gridKeyDown(3)}
          >
            <Rules n={3} color={pal.cellBorder} width={1.8} />
            {small.map((_, k) => cell(b * 9 + k, `Board ${b + 1}, square ${k + 1}`, !lit))}
            {won && won !== 'draw' && (
              <span className="vt-tile-pop absolute inset-0 flex items-center justify-center rounded-xl" style={{ backgroundColor: `${pal.cellBg}D9` }}>
                <Mark x={isX(won)} color={ink(won)} draw className="h-[84%] w-[84%]" />
              </span>
            )}
            {won === 'draw' && (
              <span className="absolute inset-0 flex items-center justify-center rounded-xl text-sm font-extrabold sm:text-base" style={{ backgroundColor: `${pal.cellBg}D9`, color: pal.winText }}>Drawn</span>
            )}
          </div>
        );
      })}
    </div>
  ) : (
    <div className="relative rounded-3xl border-4 p-[3.5%] shadow-2xl" style={{ ...paper, borderColor: pal.cellBorder }}>
      <div className="relative grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }} onKeyDown={gridKeyDown(n)} role="group" aria-label="Tic-Tac-Toe board">
        <Rules n={n} color={pal.cellBorder} />
        {state.board.map((_, i) => cell(i, `Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}`, false))}
        {state.winningLine && <Strike line={state.winningLine} n={n} color={pal.winBorder} />}
      </div>
    </div>
  );

  const meId = myPlayerId ?? state.playerOrder[0];
  const plate = (id: string, place: 'top' | 'me') => {
    const live = !over && !state.roundResult && state.currentTurnPlayerId === id;
    return (
      <PlayerPlate
        place={place}
        name={playerName(id)}
        tone={ink(id)}
        live={live}
        thinking={botThinking && live}
        badge={<span className="flex h-9 w-9 items-center justify-center rounded-lg" style={{ backgroundColor: pal.cellBg }}><Mark x={isX(id)} color={ink(id)} className="h-7 w-7" /></span>}
        detail={state.localWinners ? `${state.localWinners.filter((w) => w === id).length} small boards` : `Plays ${state.symbols[id]}`}
        side={<RoundLamps match={state} playerId={id} tone={ink(id)} />}
      />
    );
  };
  const free = state.localWinners && open && state.moves > 0;
  return (
    <DuelTable
      skins={<BoardThemePills options={TTT_THEME_OPTIONS} value={themeId} onChange={setThemeId} compact label="Tic-Tac-Toe board style" />}
      top={plate(state.playerOrder.find((p) => p !== meId)!, 'top')}
      me={plate(meId, 'me')}
      board={board}
      note={
        over ? '' : roundNote(state, state.currentTurnPlayerId, playerName)
        ?? (free ? (state.nextBoard === null ? 'Free choice: play in any open board' : 'Play in the lit board')
          : fading !== null && open && state.board[fading] === state.currentTurnPlayerId ? 'Your faded mark goes when you move'
          : state.boardSize > 3 && state.moves < 2 ? `${state.winLength} in a row wins` : '')
      }
      tools={<span className={over ? 'invisible' : 'contents'}>{tools}</span>}
    />
  );
};
