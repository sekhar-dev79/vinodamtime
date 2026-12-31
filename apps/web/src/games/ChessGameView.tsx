import React, { useEffect, useMemo, useRef, useState } from 'react';
import { audioManager } from '@vinodam/audio';
import {
  getLegalChessMoves,
  type ChessAction,
  type ChessColor,
  type ChessPieceKind,
  type ChessPromoKind,
  type ChessState,
} from '@vinodam/game-chess';
import { Button, cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { ChessPieceIcon } from './chess/ChessPiece';
import { BOARD_COLORS, CHESS_THEME_IDS, CHESS_THEME_OPTIONS, type ChessBoardTheme } from './chess/themes';
import { DuelTable, PlayerPlate } from './DuelTable';
import { useDuelTalk } from './useDuelTalk';
import { useSquareBoard, useTaken } from './useSquareBoard';
import { glideMs } from './pieceGlide';

const NAMES: Record<ChessPieceKind, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const WORTH: Record<ChessPieceKind, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const PROMOTIONS: ReadonlyArray<ChessPromoKind> = ['q', 'r', 'b', 'n'];

const clockText = (ms: number) => {
  if (ms < 10_000) return `0:0${(ms / 1000).toFixed(1)}`;
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export interface ChessGameViewProps {
  state: ChessState;
  playerName: (id: string) => string;
  /** Leave out when both players share the device */
  myPlayerId?: string;
  canAct: boolean;
  botThinking?: boolean;
  /** Show the board from Black's side. By default your own pieces are nearest you. */
  flipped?: boolean;
  clocks?: Record<ChessColor, number> | null;
  hint?: { from: number; to: number } | null;
  tools?: React.ReactNode;
  onAction: (action: ChessAction) => void;
}

export const ChessGameView: React.FC<ChessGameViewProps> = ({
  state,
  playerName,
  myPlayerId,
  canAct,
  botThinking = false,
  flipped,
  clocks,
  hint,
  tools,
  onAction,
}) => {
  const [theme, setTheme] = useBoardTheme<ChessBoardTheme>('vt_chess_theme_v1', CHESS_THEME_IDS, 'wood');
  const [selected, setSelected] = useState<number | null>(null);
  const [promo, setPromo] = useState<{ from: number; to: number } | null>(null);
  const logRef = useRef<HTMLOListElement | null>(null);
  const pal = BOARD_COLORS[theme];

  const over = Boolean(state.winnerPlayerId) || state.isDraw;
  const flip = flipped ?? (myPlayerId !== undefined && state.colors[myPlayerId] === 'b');
  const legal = useMemo(() => (canAct && !over ? getLegalChessMoves(state) : []), [canAct, over, state]);
  const from = legal.some((m) => m.from === selected) ? selected : null;
  const targets = useMemo(() => new Set(legal.filter((m) => m.from === from).map((m) => m.to)), [legal, from]);
  const checkedKing = state.inCheck ? state.board.findIndex((p) => p?.kind === 'k' && p.color === state.turn) : -1;

  // Every move is heard once, whoever made it
  const heardRef = useRef(state.history.length);
  const landRef = useRef<(then: () => void) => void>(() => {});
  const fallen = useTaken(state.board, state.history.length, state.lastMove, (p) => p.color);
  useEffect(() => {
    const n = state.history.length;
    const last = state.history[n - 1];
    if (n > heardRef.current && last) {
      landRef.current(() => {
        audioManager.playSfx(last.startsWith('O-O') ? 'chess-castle' : last.includes('x') ? 'chess-take' : 'chess-move');
        if (last.includes('=')) audioManager.playSfx('promote');
        if (last.endsWith('+')) audioManager.playSfx('chess-check');
      });
    }
    heardRef.current = n;
    setSelected(null);
    setPromo(null);
    logRef.current?.scrollTo({ left: logRef.current.scrollWidth, top: logRef.current.scrollHeight });
  }, [state.history]);

  const { squares, boardProps, squareProps, pieceMotion, onLanding } = useSquareBoard({
    flip,
    from,
    targets,
    movable: (sq) => legal.some((m) => m.from === sq),
    refuses: (sq) => canAct && state.board[sq]?.color === state.turn,
    lastMove: state.lastMove,
    moveKey: state.history.length,
    onSelect: setSelected,
    onPlay: (to) => {
      if (state.board[from!]!.kind === 'p' && (to < 8 || to > 55)) setPromo({ from: from!, to });
      else onAction({ type: 'move', from: from!, to });
    },
  });
  landRef.current = onLanding;
  const talk = useDuelTalk({ state, over, myPlayerId, moveNumber: state.fullMoveNumber, playerName, offers: !tools, onAction });

  const topColor: ChessColor = flip ? 'w' : 'b';
  const idOf = (c: ChessColor) => state.playerOrder.find((p) => state.colors[p] === c)!;
  const taken = { w: state.capturedByWhite, b: state.capturedByBlack };
  const lead = (c: ChessColor) => state.board.reduce((n, p) => n + (p ? (p.color === c ? 1 : -1) * WORTH[p.kind] : 0), 0);

  const plate = (c: ChessColor, place: 'top' | 'me') => {
    const live = !over && state.turn === c;
    const list = [...taken[c]].sort((a, b) => WORTH[b] - WORTH[a]);
    const ms = clocks?.[c];
    return (
      <PlayerPlate
        place={place}
        name={playerName(idOf(c))}
        tone="#D9A24B"
        live={live}
        thinking={botThinking && live}
        badge={<ChessPieceIcon kind="k" fill={c === 'w' ? pal.whitePiece : pal.blackPiece} className="h-8 w-8" />}
        detail={
          <span className="flex min-w-0 items-center" aria-label={list.length ? `Has taken ${list.map((k) => NAMES[k]).join(', ')}` : 'Nothing taken yet'}>
            {list.map((k, i) => (
              <span key={i} className={cn('h-5 w-3.5 shrink overflow-visible', i > 0 && list[i - 1] !== k && 'ml-1')}>
                <ChessPieceIcon kind={k} fill={c === 'w' ? pal.blackPiece : pal.whitePiece} className="h-5 w-5 max-w-none" />
              </span>
            ))}
            {lead(c) > 0 && <span className="ml-3 text-xs font-extrabold">+{lead(c)}</span>}
          </span>
        }
        side={
          ms !== undefined ? (
            <span className={cn('vt-heading rounded-xl bg-black/40 px-3 py-1.5 text-xl font-extrabold tabular-nums', ms < 20_000 && live && 'bg-red-600')} role="timer">
              {clockText(ms)}
            </span>
          ) : undefined
        }
      />
    );
  };

  const pairs = Array.from({ length: Math.ceil(state.history.length / 2) }, (_, i) => state.history.slice(i * 2, i * 2 + 2));

  return (
    <DuelTable
      skins={<BoardThemePills options={CHESS_THEME_OPTIONS} value={theme} onChange={setTheme} compact label="Chess board style" />}
      top={plate(topColor, 'top')}
      me={plate(topColor === 'w' ? 'b' : 'w', 'me')}
      note={over ? state.statusText : state.inCheck ? `Check on ${playerName(state.currentTurnPlayerId) === 'You' ? 'your' : `${playerName(state.currentTurnPlayerId)}'s`} king` : ''}
      log={
        pairs.length > 0 && (
          <ol ref={logRef} className="vt-moves" aria-label="Moves so far">
            {pairs.map((p, i) => (
              <li key={i}>
                <span className="text-white/60">{i + 1}.</span>
                {p.map((m, j) => (
                  <b key={j} className={cn(i * 2 + j === state.history.length - 1 && 'text-[var(--vt-primary)]')}>{m}</b>
                ))}
              </li>
            ))}
          </ol>
        )
      }
      tools={!over && <>{tools}{talk.buttons}</>}
      board={
        <div className="vt-cq relative rounded-2xl p-[2.2%] shadow-2xl" style={{ backgroundColor: pal.frame }}>
          <div {...boardProps} aria-label="Chess board">
            {squares.map((sq, i) => {
              const piece = state.board[sq];
              const dark = (Math.floor(sq / 8) + sq) % 2 === 1;
              const name = `${'abcdefgh'[sq % 8]}${8 - Math.floor(sq / 8)}`;
              const isTarget = targets.has(sq);
              const motion = pieceMotion(sq);
              return (
                <button
                  key={sq}
                  type="button"
                  {...squareProps(sq)}
                  aria-label={`${name}${piece ? ` ${piece.color === 'w' ? 'White' : 'Black'} ${NAMES[piece.kind]}` : ''}${isTarget ? ', can move here' : ''}`}
                  style={{ backgroundColor: dark ? pal.dark : pal.light, color: dark ? pal.light : pal.dark }}
                  className={cn('vt-sq', from === sq && 'vt-sq-from', (state.lastMove?.from === sq || state.lastMove?.to === sq) && 'vt-sq-last', sq === checkedKing && 'vt-sq-check', (hint?.from === sq || hint?.to === sq) && 'vt-sq-hint')}
                >
                  {i % 8 === 0 && <span className="vt-sq-rank">{name[1]}</span>}
                  {i > 55 && <span className="vt-sq-file">{name[0]}</span>}
                  {fallen.has(sq) && (
                    <span key={`t${state.history.length}`} className="vt-piece-taken" style={{ '--glide-ms': `${state.lastMove ? glideMs(state.lastMove) : 0}ms` } as React.CSSProperties}>
                      <ChessPieceIcon kind={fallen.get(sq)!.kind} fill={fallen.get(sq)!.color === 'w' ? pal.whitePiece : pal.blackPiece} className="h-[90%] w-[90%]" />
                    </span>
                  )}
                  {piece && (
                    <span key={motion.key} className={motion.className} style={motion.style}>
                      <ChessPieceIcon kind={piece.kind} fill={piece.color === 'w' ? pal.whitePiece : pal.blackPiece} className="h-[90%] w-[90%]" />
                    </span>
                  )}
                  {isTarget && <span className={piece ? 'vt-sq-take' : 'vt-sq-dot'} />}
                </button>
              );
            })}
          </div>
          {promo && (
            <div className="vt-duel-ask">
              <p className="font-extrabold">Your pawn becomes a</p>
              <div className="flex justify-center gap-2">
                {PROMOTIONS.map((k) => (
                  <button key={k} type="button" autoFocus={k === 'q'} aria-label={NAMES[k]} className="vt-promo" onClick={() => onAction({ type: 'move', ...promo, promotion: k })}>
                    <ChessPieceIcon kind={k} fill={state.turn === 'w' ? pal.whitePiece : pal.blackPiece} className="h-11 w-11" />
                    <span className="text-xs font-bold capitalize">{NAMES[k]}</span>
                  </button>
                ))}
              </div>
              <Button size="sm" variant="ghost" onClick={() => setPromo(null)}>Take the pawn back</Button>
            </div>
          )}
          {!promo && talk.dialog}
        </div>
      }
    />
  );
};
