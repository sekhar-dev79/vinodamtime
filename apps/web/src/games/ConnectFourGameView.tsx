import React, { useEffect, useId, useRef, useState } from 'react';
import { ArrowDownToLine } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { dropRow, type ConnectFourAction, type ConnectFourState } from '@vinodam/game-connect-four';
import { cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { C4_THEME_IDS, C4_THEME_OPTIONS, C4_THEMES, type C4ThemeId } from './classicBoardThemes';
import { DuelTable, PlayerPlate } from './DuelTable';
import { roundNote, RoundLamps, useNextRound } from './RoundScore';

interface Disc {
  id: number;
  who: string;
  row: number;
  col: number;
  /** Falls in from the top when it appears, or just stands there after an undo */
  falls: boolean;
}

/** Follows each disc from one position to the next, so a popped column slides down and a cleared board empties */
function useDiscs(state: ConnectFourState) {
  const ref = useRef<{ state: ConnectFourState | null; discs: Disc[]; leaving: Disc[]; nextId: number }>({ state: null, discs: [], leaving: [], nextId: 1 });
  const cur = ref.current;
  if (cur.state === state) return cur;
  const before = cur.state;
  const last = state.lastMove;
  const step = before !== null && state.moves === before.moves + 1;
  const old = new Map(cur.discs.map((d) => [d.col * 100 + d.row, d]));
  const popped = step && last?.pop ? old.get(last.col * 100 + state.rows - 1) : undefined;
  if (popped) {
    old.delete(last!.col * 100 + state.rows - 1);
    for (let r = state.rows - 2; r >= 0; r--) {
      const d = old.get(last!.col * 100 + r);
      if (!d) continue;
      old.delete(last!.col * 100 + r);
      old.set(last!.col * 100 + r + 1, d);
    }
  }
  let { nextId } = cur;
  const discs: Disc[] = [];
  state.grid.forEach((line, row) => line.forEach((who, col) => {
    if (!who) return;
    const was = old.get(col * 100 + row);
    if (was?.who === who) discs.push({ ...was, row });
    else discs.push({ id: nextId++, who, row, col, falls: step });
  }));
  const cleared = before !== null && before.moves > 0 && state.moves === 0;
  ref.current = { state, discs, nextId, leaving: popped ? [popped] : cleared ? cur.discs : [] };
  return ref.current;
}

export interface ConnectFourGameViewProps {
  state: ConnectFourState;
  playerName: (id: string) => string;
  myPlayerId?: string;
  canAct: boolean;
  botThinking?: boolean;
  hint?: { col: number; pop?: true } | null;
  tools?: React.ReactNode;
  onAction: (action: ConnectFourAction) => void;
}

export const ConnectFourGameView: React.FC<ConnectFourGameViewProps> = ({ state, playerName, myPlayerId, canAct, botThinking = false, hint = null, tools, onAction }) => {
  const [themeId, setThemeId] = useBoardTheme<C4ThemeId>('vt_c4_theme_v1', C4_THEME_IDS, 'classic');
  const pal = C4_THEMES[themeId];
  const uid = useId().replace(/:/g, '');
  const [aim, setAim] = useState<number | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const { rows, cols, grid } = state;
  const over = Boolean(state.winnerPlayerId) || state.isDraw;
  const open = canAct && !over && !state.roundResult;
  const meId = myPlayerId ?? state.playerOrder[0];
  const first = (id: string) => id === state.playerOrder[0];
  const paint = (id: string) => (first(id) ? pal.p0Bg : pal.p1Bg);
  const { discs, leaving } = useDiscs(state);
  const won = new Set(state.winningCells?.map(([r, c]) => r * 100 + c));
  useNextRound(state, canAct, () => onAction({ next: true }));

  const drop = (col: number) => {
    if (open && dropRow(grid, col) >= 0) onAction({ col });
  };
  const dropRef = useRef(drop);
  dropRef.current = drop;
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      const col = Number(e.key) - 1;
      if (col >= 0 && col < cols) dropRef.current(col);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, cols]);

  const fallMs = (row: number) => Math.round(170 * Math.sqrt(row + 1));
  const heard = useRef(state);
  useEffect(() => {
    const was = heard.current;
    heard.current = state;
    if (was.moves > 0 && state.moves === 0) audioManager.playSfx('whoosh');
    if (state.moves !== was.moves + 1) return undefined;
    // The clack comes when the disc lands, not when it is let go
    const t = setTimeout(() => {
      audioManager.playSfx(state.lastMove!.pop ? 'disc-pop' : 'disc-drop', state.lastMove!.pop ? 1 : 0.8 + 0.05 * (rows - state.lastMove!.row));
      if (state.winningCells) audioManager.playSfx('claim');
    }, state.lastMove!.pop ? 60 : fallMs(state.lastMove!.row));
    return () => clearTimeout(t);
  }, [state]);

  const colAt = (x: number) => {
    const box = boardRef.current!.getBoundingClientRect();
    return Math.max(0, Math.min(cols - 1, Math.floor(((x - box.left) / box.width) * cols)));
  };
  const target = aim !== null && open ? dropRow(grid, aim) : -1;

  const face = (id: string) => (
    <>
      <circle r="45" fill={`url(#${uid}-${first(id) ? 'a' : 'b'})`} />
      <circle r="34" fill="none" stroke="rgba(0,0,0,0.22)" strokeWidth="4" />
      {/* Shape as well as colour, so the two sides never depend on colour alone */}
      {first(id) ? (
        <circle r="15" fill="rgba(0,0,0,0.26)" />
      ) : (
        <path d="M0-20 5.900-6.200 20.900-4.900 9.500 5 12.900 19.700 0 11.900-12.900 19.700-9.500 5-20.900-4.900-5.900-6.200Z" fill="rgba(255,255,255,0.5)" />
      )}
    </>
  );
  const holes = Array.from({ length: rows * cols }, (_, i) => {
    const x = (i % cols) * 100 + 50;
    const y = Math.floor(i / cols) * 100 + 50;
    return `M${x - 41} ${y}a41 41 0 1 0 82 0a41 41 0 1 0-82 0Z`;
  }).join('');
  const W = cols * 100;
  const H = rows * 100;

  const frame = `M16-14H${W - 16}a30 30 0 0 1 30 30V${H - 12}a30 30 0 0 1-30 30H16a30 30 0 0 1-30-30V16a30 30 0 0 1 30-30Z${holes}`;

  const board = (
    <div className={cn('mx-auto w-full select-none', state.variant === 'popout' && 'vt-c4-pop')}>
      <div className="relative" style={{ paddingInline: '2.4%' }}>
        <div
          ref={boardRef}
          className={cn('relative touch-none', open && 'cursor-pointer')}
          onPointerDown={(e) => {
            if (!open || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setAim(colAt(e.clientX));
          }}
          onPointerMove={(e) => {
            if (open && (e.pointerType === 'mouse' || aim !== null)) setAim(colAt(e.clientX));
          }}
          onPointerUp={(e) => {
            const box = boardRef.current!.getBoundingClientRect();
            // Letting go well away from the board calls the drop off
            if (open && aim !== null && e.clientY < box.bottom + 40 && e.clientY > box.top - 60) drop(aim);
            if (e.pointerType !== 'mouse') setAim(null);
          }}
          onPointerCancel={() => setAim(null)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setAim(null)}
        >
          <svg viewBox={`-20 -112 ${W + 40} ${H + 134}`} className="block w-full" style={{ marginInline: `${(-20 / W) * 100}%`, width: `${((W + 40) / W) * 100}%` }} aria-hidden="true">
            <defs>
              {([['a', pal.p0Bg], ['b', pal.p1Bg]] as const).map(([k, c]) => (
                <radialGradient key={k} id={`${uid}-${k}`} cx="0.36" cy="0.3" r="0.85">
                  <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
                  <stop offset="0.35" stopColor={c} />
                  <stop offset="1" stopColor={c} />
                </radialGradient>
              ))}
              <clipPath id={`${uid}-in`}><rect x="0" y="-110" width={W} height={H + 116} /></clipPath>
              <linearGradient id={`${uid}-sheen`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fff" stopOpacity="0.2" />
                <stop offset="0.3" stopColor="#fff" stopOpacity="0" />
                <stop offset="1" stopColor="#000" stopOpacity="0.28" />
              </linearGradient>
            </defs>
            <rect x="0" y="0" width={W} height={H} rx="20" fill={pal.slotBg} />
            <g clipPath={`url(#${uid}-in)`}>
              {[...leaving, ...discs].map((d) => {
                const gone = leaving.includes(d);
                return (
                  <g
                    key={d.id}
                    className="vt-c4-disc"
                    style={{ transform: `translate(${d.col * 100 + 50}px, ${(gone ? rows + 1 + (leaving.length > 1 ? d.row : 0) : d.row) * 100 + 50}px)` }}
                  >
                    <g className={d.falls ? 'vt-c4-fall' : undefined} style={{ '--from': `${-(d.row + 1) * 100 - 50}px`, '--fall': `${fallMs(d.row)}ms` } as React.CSSProperties}>
                      {face(d.who)}
                    </g>
                  </g>
                );
              })}
            </g>
            {aim !== null && open && (
              <g transform={`translate(${aim * 100 + 50} -62)`} opacity={target < 0 ? 0.35 : 1}>{face(state.currentTurnPlayerId)}</g>
            )}
            <path d={frame} fill={pal.frameBg} fillRule="evenodd" />
            <path d={frame} fill={`url(#${uid}-sheen)`} fillRule="evenodd" />
            {Array.from({ length: rows * cols }, (_, i) => {
              const r = Math.floor(i / cols);
              const c = i % cols;
              const win = won.has(r * 100 + c);
              const marked = (target === r && aim === c) || (hint && !hint.pop && hint.col === c && dropRow(grid, c) === r);
              const last = state.lastMove && !state.lastMove.pop && state.lastMove.row === r && state.lastMove.col === c && !state.winningCells;
              return (
                <circle
                  key={i}
                  cx={c * 100 + 50}
                  cy={r * 100 + 50}
                  r="41"
                  fill="none"
                  className={win ? 'vt-c4-win' : undefined}
                  stroke={win ? '#fff' : marked ? paint(state.currentTurnPlayerId) : last ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.3)'}
                  strokeWidth={win ? 11 : marked ? 9 : 5}
                  style={win ? { animationDelay: `${fallMs(state.lastMove?.row ?? 0)}ms` } : undefined}
                />
              );
            })}
          </svg>
          {/* One button for each column, for keyboards and screen readers */}
          <div className="pointer-events-none absolute inset-0 grid" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }} role="group" aria-label="Columns">
            {Array.from({ length: cols }, (_, c) => (
              <button
                key={c}
                type="button"
                data-cell={c}
                aria-disabled={!open || dropRow(grid, c) < 0}
                aria-label={`Column ${c + 1}, ${dropRow(grid, c) + 1} free. From the bottom: ${grid.map((r) => r[c]).reverse().filter(Boolean).map((id) => playerName(id!)).join(', ') || 'empty'}`}
                onFocus={(e) => e.currentTarget.matches(':focus-visible') && setAim(c)}
                onBlur={() => setAim(null)}
                onClick={(e) => e.detail === 0 && drop(c)}
                onKeyDown={(e) => {
                  const to = e.key === 'ArrowLeft' ? e.currentTarget.previousElementSibling : e.key === 'ArrowRight' ? e.currentTarget.nextElementSibling : null;
                  if (to) {
                    e.preventDefault();
                    (to as HTMLElement).focus();
                  }
                }}
                className="rounded-2xl focus-visible:bg-white/15 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white"
              />
            ))}
          </div>
        </div>
        {state.variant === 'popout' && (
          <div className="grid gap-1 pt-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
            {Array.from({ length: cols }, (_, c) => {
              const can = open && grid[rows - 1]![c] === state.currentTurnPlayerId;
              return (
                <button
                  key={c}
                  type="button"
                  disabled={!can}
                  onClick={() => onAction({ col: c, pop: true })}
                  aria-label={`Pop your disc out of column ${c + 1}`}
                  className={cn(
                    'flex h-11 items-center justify-center rounded-xl border-2 border-white/25 bg-black/30 text-white transition-[transform,opacity] active:scale-90 disabled:opacity-25 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white',
                    hint?.pop && hint.col === c && 'vt-target-pulse border-white',
                  )}
                  style={can ? { backgroundColor: paint(state.currentTurnPlayerId), color: first(state.currentTurnPlayerId) ? pal.p0Fg : pal.p1Fg } : undefined}
                >
                  <ArrowDownToLine className="h-5 w-5" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  const plate = (id: string, place: 'top' | 'me') => {
    const live = !over && !state.roundResult && state.currentTurnPlayerId === id;
    return (
      <PlayerPlate
        place={place}
        name={playerName(id)}
        tone={paint(id)}
        live={live}
        thinking={botThinking && live}
        badge={<svg viewBox="-48 -48 96 96" className="h-9 w-9" aria-hidden="true"><circle r="45" fill={paint(id)} />{first(id) ? <circle r="15" fill="rgba(0,0,0,0.26)" /> : <path d="M0-20 5.900-6.200 20.900-4.900 9.500 5 12.900 19.700 0 11.900-12.900 19.700-9.500 5-20.900-4.900-5.900-6.200Z" fill="rgba(255,255,255,0.5)" />}</svg>}
        detail={state.variant === 'popout' ? (state.starter === id ? 'Opened this round' : '') : `${Math.ceil((rows * cols - (id === state.starter ? 0 : 1)) / 2) - grid.flat().filter((d) => d === id).length} discs left`}
        side={<RoundLamps match={state} playerId={id} tone={paint(id)} />}
      />
    );
  };
  return (
    <DuelTable
      skins={<BoardThemePills options={C4_THEME_OPTIONS} value={themeId} onChange={setThemeId} compact label="Connect Four board style" />}
      top={plate(state.playerOrder.find((p) => p !== meId)!, 'top')}
      me={plate(meId, 'me')}
      board={board}
      note={
        over ? '' : roundNote(state, state.currentTurnPlayerId, playerName)
        ?? (state.variant === 'popout' && open && grid[rows - 1]!.includes(state.currentTurnPlayerId) ? 'Drop a disc, or pop one of yours out below' : state.connectLength === 5 && state.moves < 2 ? 'Five in a row wins' : '')
      }
      tools={<span className={over ? 'invisible' : 'contents'}>{tools}</span>}
    />
  );
};
