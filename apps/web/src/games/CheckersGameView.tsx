import React, { useEffect, useMemo, useRef, useState } from 'react';
import { audioManager } from '@vinodam/audio';
import { getLegalCheckersMoves, type CheckersAction, type CheckersColor, type CheckersState } from '@vinodam/game-checkers';
import { cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { CHECKERS_THEME_IDS, CHECKERS_THEME_OPTIONS, CHECKERS_THEMES, type CheckersThemeId } from './checkers/themes';
import { DuelTable, PlayerPlate } from './DuelTable';
import { useDuelTalk } from './useDuelTalk';
import { glideMs } from './pieceGlide';
import { useSquareBoard, useTaken } from './useSquareBoard';

type Theme = (typeof CHECKERS_THEMES)[CheckersThemeId];

/** A turned wooden draught. A king is two stacked, with a crown on top. */
const Draught: React.FC<{ color: CheckersColor; king: boolean; pal: Theme; className?: string }> = ({ color, king, pal, className }) => (
  <span
    className={cn('vt-draught', king && 'vt-draught-king', className)}
    style={{
      '--face': color === 'r' ? pal.p1 : pal.p2,
      '--rim': color === 'r' ? pal.p1Border : pal.p2Border,
      '--side': color === 'r' ? pal.p1Dot : pal.p2Dot,
      color: color === 'r' ? pal.p1Crown : pal.p2Crown,
    } as React.CSSProperties}
  >
    {king && (
      <svg viewBox="0 0 24 24" className="h-[52%] w-[52%]" fill="currentColor" stroke="rgba(0,0,0,0.45)" strokeWidth="0.8" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 18.5 2.8 7.6l5 4.2L12 5l4.2 6.800 5-4.200L20 18.500z" />
      </svg>
    )}
  </span>
);

export interface CheckersGameViewProps {
  state: CheckersState;
  playerName: (id: string) => string;
  /** Leave out when both players share the device */
  myPlayerId?: string;
  canAct: boolean;
  botThinking?: boolean;
  flipped?: boolean;
  hint?: { from: number; to: number } | null;
  tools?: React.ReactNode;
  onAction: (action: CheckersAction) => void;
}

export const CheckersGameView: React.FC<CheckersGameViewProps> = ({ state, playerName, myPlayerId, canAct, botThinking = false, flipped, hint, tools, onAction }) => {
  const [themeId, setThemeId] = useBoardTheme<CheckersThemeId>('vt_checkers_theme_v1', CHECKERS_THEME_IDS, 'classic-slate');
  const pal = CHECKERS_THEMES[themeId];
  const [selected, setSelected] = useState<number | null>(null);
  const over = Boolean(state.winnerPlayerId) || state.isDraw;
  const flip = flipped ?? (myPlayerId !== undefined && state.colors[myPlayerId] === 'b');

  const legal = useMemo(() => (canAct && !over ? getLegalCheckersMoves(state) : []), [canAct, over, state]);
  const starts = useMemo(() => new Set(legal.map((m) => m.from)), [legal]);
  const from = state.forcedPieceSq ?? (selected !== null && starts.has(selected) ? selected : null);
  const targets = useMemo(() => new Set(legal.filter((m) => m.from === from).map((m) => m.to)), [legal, from]);
  const mustJump = legal.length > 0 && legal.every((m) => m.capturedSq !== null);

  const heardRef = useRef(state);
  const landRef = useRef<(then: () => void) => void>(() => {});
  const fallen = useTaken(state.board, state.movesCount, state.lastMove, (p) => p.color);
  const leapt = Boolean(state.lastMove && Math.abs(Math.floor(state.lastMove.from / 8) - Math.floor(state.lastMove.to / 8)) > 1);
  useEffect(() => {
    const was = heardRef.current;
    heardRef.current = state;
    if (state.movesCount !== was.movesCount + 1) return;
    const men = (s: CheckersState) => s.board.filter(Boolean).length - s.jumped.length;
    landRef.current(() => {
      audioManager.playSfx(men(state) < men(was) ? 'disc-jump' : 'disc-move', state.jumped.length ? 1 + state.jumped.length * 0.12 : 1);
      if (state.crowned) audioManager.playSfx('crown');
    });
    setSelected(null);
  }, [state]);

  const { squares, boardProps, squareProps, pieceMotion, onLanding } = useSquareBoard({
    flip,
    from,
    targets,
    movable: (sq) => starts.has(sq),
    refuses: (sq) => canAct && state.board[sq]?.color === state.turn,
    lastMove: state.lastMove,
    moveKey: state.movesCount,
    onSelect: setSelected,
    onPlay: (to) => onAction({ type: 'move', from: from!, to }),
  });
  landRef.current = onLanding;
  const talk = useDuelTalk({ state, over, myPlayerId, moveNumber: Math.floor(state.turns / 2), playerName, offers: !tools, onAction });

  const plate = (c: CheckersColor, place: 'top' | 'me') => {
    const id = state.playerOrder.find((p) => state.colors[p] === c)!;
    const rival: CheckersColor = c === 'r' ? 'b' : 'r';
    const left = (who: CheckersColor) => state.board.filter((p, sq) => p?.color === who && !state.jumped.includes(sq)).length;
    const taken = 12 - left(rival);
    const live = !over && state.turn === c;
    return (
      <PlayerPlate
        place={place}
        name={playerName(id)}
        tone={c === 'r' ? pal.p1Dot : pal.p2Dot}
        live={live}
        thinking={botThinking && live}
        badge={<Draught color={c} king={false} pal={pal} className="h-8 w-8" />}
        detail={
          <span className="flex items-center" aria-label={`Has taken ${taken}`}>
            {Array.from({ length: taken }, (_, i) => (
              <span key={i} className="-mr-1.5 h-4 w-4 rounded-full border" style={{ background: rival === 'r' ? pal.p1 : pal.p2, borderColor: rival === 'r' ? pal.p1Border : pal.p2Border }} />
            ))}
          </span>
        }
        side={<span className="vt-heading text-2xl font-extrabold tabular-nums" aria-label={`${left(c)} pieces left`}>{left(c)}</span>}
      />
    );
  };

  const topColor: CheckersColor = flip ? 'r' : 'b';
  return (
    <DuelTable
      skins={<BoardThemePills options={CHECKERS_THEME_OPTIONS} value={themeId} onChange={setThemeId} compact label="Checkers board style" />}
      top={plate(topColor, 'top')}
      me={plate(topColor === 'r' ? 'b' : 'r', 'me')}
      note={
        over ? state.statusText
        : state.forcedPieceSq !== null ? (canAct ? 'Keep jumping with the same piece' : `${playerName(state.currentTurnPlayerId)} jumps again`)
        : mustJump ? 'You can jump, so you must'
        : ''
      }
      tools={!over && <>{tools}{talk.buttons}</>}
      board={
        <div className="vt-cq relative rounded-2xl p-[2.2%] shadow-2xl" style={{ backgroundColor: pal.frame }}>
          <div {...boardProps} aria-label="Checkers board">
            {squares.map((sq) => {
              const piece = state.board[sq];
              const row = Math.floor(sq / 8);
              const dark = (row + sq) % 2 === 1;
              const motion = pieceMotion(sq);
              return (
                <button
                  key={sq}
                  type="button"
                  {...squareProps(sq)}
                  tabIndex={dark ? 0 : -1}
                  aria-label={`${'abcdefgh'[sq % 8]}${8 - row}${piece ? ` ${piece.color === 'r' ? 'Red' : 'Black'} ${piece.king ? 'king' : 'man'}` : ''}${targets.has(sq) ? ', can move here' : ''}`}
                  style={{ backgroundColor: dark ? pal.dark : pal.light }}
                  className={cn('vt-sq', from === sq && 'vt-sq-from', (state.lastMove?.from === sq || state.lastMove?.to === sq) && 'vt-sq-last', (hint?.from === sq || hint?.to === sq) && 'vt-sq-hint')}
                >
                  {fallen.has(sq) && !piece && (
                    <span key={`t${state.movesCount}`} className="vt-piece-taken" style={{ '--glide-ms': `${state.lastMove ? glideMs(state.lastMove) : 0}ms` } as React.CSSProperties}>
                      <Draught color={fallen.get(sq)!.color} king={fallen.get(sq)!.king} pal={pal} />
                    </span>
                  )}
                  {piece && (
                    // A jump goes higher than a step
                    <span key={motion.key} className={cn(motion.className, state.jumped.includes(sq) && 'opacity-30')} style={{ ...motion.style, '--lift': leapt ? 1.34 : 1.12 } as React.CSSProperties}>
                      <Draught color={piece.color} king={piece.king} pal={pal} className={cn(mustJump && starts.has(sq) && 'vt-draught-must')} />
                    </span>
                  )}
                  {targets.has(sq) && <span className="vt-sq-dot" />}
                </button>
              );
            })}
          </div>
          {talk.dialog}
        </div>
      }
    />
  );
};
