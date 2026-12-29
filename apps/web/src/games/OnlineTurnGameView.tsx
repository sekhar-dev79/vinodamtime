import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import type { Battle2048State } from '@vinodam/game-battle-2048';
import type { CarromState } from '@vinodam/game-carrom';
import type { CheckersState } from '@vinodam/game-checkers';
import type { ChessState } from '@vinodam/game-chess';
import type { ConnectFourState } from '@vinodam/game-connect-four';
import { getLudoGeometry, type LudoState } from '@vinodam/game-ludo';
import type { MazeRaceState } from '@vinodam/game-maze-race';
import type { QuizBattleState } from '@vinodam/game-quiz-battle';
import type { SnakeLadderState } from '@vinodam/game-snake-and-ladder';
import type { TicTacToeState } from '@vinodam/game-tic-tac-toe';
import type { WordHuntState } from '@vinodam/game-word-hunt';
import { emitWithAck } from '@vinodam/multiplayer';
import type { GenericGameStateDto, RoomDto } from '@vinodam/shared-types';
import { Badge, Button, Card, cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { FullscreenGameButton } from '../components/FullscreenGameButton';
import { GameResultsCard, type ResultStanding } from '../components/GameResultsCard';
import { useAppStore } from '../state/useAppStore';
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
import { Battle2048GameView } from './Battle2048GameView';
import { CarromGameView } from './CarromGameView';
import { CheckersGameView } from './CheckersGameView';
import { ChessGameView } from './ChessGameView';
import { LudoGameView } from './LudoGameView';
import { MazeRaceGameView } from './MazeRaceGameView';
import { QuizBattleGameView } from './QuizBattleGameView';
import { SnakeLadderGameView } from './SnakeLadderGameView';
import { WordHuntGameView } from './WordHuntGameView';

const SIMULTANEOUS_GAMES = new Set(['word-hunt', 'quiz-battle', 'maze-race', 'battle-2048']);

export const OnlineTurnGameView: React.FC<{ room: RoomDto; state: GenericGameStateDto }> = ({ room, state }) => {
  const session = useAppStore((s) => s.session);
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const connectSocket = useAppStore((s) => s.connectSocket);
  const setGenericGameState = useAppStore((s) => s.setGenericGameState);
  const setRoom = useAppStore((s) => s.setRoom);
  const pushToast = useAppStore((s) => s.pushToast);

  const [tttThemeId, setTttThemeId] = useBoardTheme<TttThemeId>('vt_ttt_theme_v1', TTT_THEME_IDS, 'classic');
  const [c4ThemeId, setC4ThemeId] = useBoardTheme<C4ThemeId>('vt_c4_theme_v1', C4_THEME_IDS, 'classic');
  const cardCls = gameFullscreen
    ? 'p-1.5 sm:p-3 flex flex-col items-center gap-2 border-0 shadow-none bg-transparent'
    : 'p-3 sm:p-5 flex flex-col items-center gap-3';
  const sock = connectSocket();
  const myPlayerId = session?.playerId ?? '';
  const isHost = room.hostPlayerId === myPlayerId;
  const isSimultaneous = SIMULTANEOUS_GAMES.has(state.gameType);
  const isMyTurn =
    state.status === 'IN_PROGRESS' && (isSimultaneous || state.currentTurnPlayerId === myPlayerId);
  const playerName = (id: string | null) => {
    if (!id) return 'Player';
    if (id.startsWith('Bot')) return id.replace('-', ' ');
    return room.players.find((p) => p.playerId === id)?.nickname ?? 'Player';
  };

  const sendAction = async (action: Record<string, unknown>) => {
    try {
      const next = await emitWithAck<GenericGameStateDto>((cb) =>
        sock.emit('game:action', { roomCode: room.roomCode, gameId: state.gameId, action }, cb),
      );
      setGenericGameState(next);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Move rejected.', 'warning');
    }
  };

  const handleRematch = async () => {
    const updated = await emitWithAck<RoomDto>((cb) =>
      sock.emit('game:rematch', { roomCode: room.roomCode }, cb),
    );
    setRoom(updated);
    setGenericGameState(null);
  };

  const winnerNames = state.winnerPlayerIds.map((id) => playerName(id)).join(', ');

  // IMMEDIATELY replace the finished game board with celebratory Results!
  if (state.status === 'COMPLETED') {
    const gameLabelMap: Record<string, string> = {
      'tic-tac-toe': 'Tic-Tac-Toe',
      'connect-four': 'Connect Four',
      ludo: 'Ludo',
      'snake-and-ladder': 'Snake & Ladder',
      carrom: 'Carrom',
      'word-hunt': 'Word Hunt',
      'quiz-battle': 'Quiz Battle',
      'maze-race': 'Maze Race',
      'battle-2048': '2048 Battle',
      chess: 'Chess',
      checkers: 'Checkers',
    };
    const gameName = gameLabelMap[state.gameType] ?? state.gameType;

    // Build ranked standings based on each game's real score/progress
    let standings: ResultStanding[] = [];
    if (state.gameType === 'carrom') {
      const s = state.state as unknown as CarromState;
      standings = s.playerOrder
        .slice()
        .sort((a, b) => (s.scores[b] ?? 0) - (s.scores[a] ?? 0))
        .map((id) => ({ id, name: playerName(id), metric: `${s.scores[id] ?? 0} pts`, isWinner: state.winnerPlayerIds.includes(id) }));
    } else if (state.gameType === 'quiz-battle') {
      const s = state.state as unknown as QuizBattleState;
      standings = s.playerOrder
        .slice()
        .sort((a, b) => (s.scores[b] ?? 0) - (s.scores[a] ?? 0))
        .map((id) => ({ id, name: playerName(id), metric: `${s.scores[id] ?? 0} pts`, isWinner: state.winnerPlayerIds.includes(id) }));
    } else if (state.gameType === 'word-hunt') {
      const s = state.state as unknown as WordHuntState;
      standings = s.playerOrder
        .slice()
        .sort((a, b) => (s.scores[b] ?? 0) - (s.scores[a] ?? 0))
        .map((id) => ({ id, name: playerName(id), metric: `${s.scores[id] ?? 0} pts`, isWinner: state.winnerPlayerIds.includes(id) }));
    } else if (state.gameType === 'battle-2048') {
      const s = state.state as unknown as Battle2048State;
      standings = s.playerOrder
        .slice()
        .sort((a, b) => (s.boards[b]?.score ?? 0) - (s.boards[a]?.score ?? 0))
        .map((id) => ({ id, name: playerName(id), metric: `${s.boards[id]?.score ?? 0} pts`, isWinner: state.winnerPlayerIds.includes(id) }));
    } else if (state.gameType === 'snake-and-ladder') {
      const s = state.state as unknown as SnakeLadderState;
      standings = s.playerOrder
        .slice()
        .sort((a, b) => (s.positions[b] ?? 0) - (s.positions[a] ?? 0))
        .map((id) => ({ id, name: playerName(id), metric: `Sq ${s.positions[id] ?? 0}/100`, isWinner: state.winnerPlayerIds.includes(id) }));
    } else if (state.gameType === 'maze-race') {
      const s = state.state as unknown as MazeRaceState;
      standings = s.playerOrder
        .slice()
        .sort((a, b) => (s.steps[a] ?? 0) - (s.steps[b] ?? 0))
        .map((id) => ({ id, name: playerName(id), metric: `${s.steps[id] ?? 0} steps`, isWinner: state.winnerPlayerIds.includes(id) }));
    } else if (state.gameType === 'ludo') {
      const s = state.state as unknown as LudoState;
      const fin = getLudoGeometry(s.boardVariant ?? 'cross4').finishedPos;
      standings = s.playerOrder
        .slice()
        .sort((a, b) => {
          const ra = s.rankings.indexOf(a);
          const rb = s.rankings.indexOf(b);
          if (ra >= 0 || rb >= 0) return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb);
          return s.tokens[b]!.filter((p) => p === fin).length - s.tokens[a]!.filter((p) => p === fin).length;
        })
        .map((id) => ({
          id,
          name: playerName(id),
          metric: `${s.tokens[id]!.filter((p) => p === fin).length}/${s.tokensPerPlayer} home`,
          isWinner: state.winnerPlayerIds.includes(id),
        }));
    } else {
      standings = state.playerOrder.map((id) => ({
        id,
        name: playerName(id),
        metric: state.isDraw ? 'Draw' : state.winnerPlayerIds.includes(id) ? 'Winner' : 'Played',
        isWinner: state.winnerPlayerIds.includes(id),
      }));
    }

    return (
      <div className="mx-auto max-w-2xl px-3 sm:px-4 py-6 sm:py-10">
        <GameResultsCard
          gameName={gameName}
          headline={state.isDraw ? "It's a Draw!" : `${winnerNames} Wins!`}
          subtitle={state.isDraw ? 'Close match — rematch to break the tie!' : `Room ${room.roomCode} Champion`}
          isDraw={state.isDraw}
          standings={standings}
          onPlayAgain={isHost ? handleRematch : undefined}
          playAgainLabel="Play Again / Rematch"
          secondaryLinkTo={`/rooms/${room.roomCode}`}
          secondaryLinkLabel="Back to Lobby"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'mx-auto w-full space-y-3',
        gameFullscreen ? 'min-h-[100dvh] max-w-2xl px-2 sm:px-4 pt-12 pb-4 flex flex-col justify-center' : 'max-w-2xl px-3 sm:px-4 py-4 sm:py-6',
      )}
    >
      {gameFullscreen ? (
        <>
          <FullscreenGameButton />
          <div className="flex justify-center">
            <Badge tone={isMyTurn ? 'primary' : 'neutral'}>
              {isSimultaneous
                ? 'Live Race!'
                : isMyTurn
                  ? 'Your Turn!'
                  : `${playerName(state.currentTurnPlayerId)}'s Turn`}
            </Badge>
          </div>
        </>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <Link to={`/rooms/${room.roomCode}`}>
            <Button variant="ghost" size="sm"><ArrowLeft className="h-4 w-4" /> Lobby</Button>
          </Link>
          <div className="flex items-center gap-1.5">
            <Badge tone={isMyTurn ? 'primary' : 'neutral'}>
              {isSimultaneous
                ? 'Live Race!'
                : isMyTurn
                  ? 'Your Turn!'
                  : `${playerName(state.currentTurnPlayerId)}'s Turn`}
            </Badge>
            <FullscreenGameButton compact />
          </div>
        </div>
      )}

      {state.gameType === 'tic-tac-toe' && (() => {
        const s = state.state as unknown as TicTacToeState;
        const pal = TTT_THEMES[tttThemeId];
        return (
          <Card className={cardCls}>
            {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Tic-Tac-Toe</h1>}
            <BoardThemePills options={TTT_THEME_OPTIONS} value={tttThemeId} onChange={setTttThemeId} compact label="Tic-Tac-Toe board style" />
            <div
              className="grid gap-2 w-full max-w-[340px]"
              style={{ gridTemplateColumns: `repeat(${s.boardSize}, minmax(0, 1fr))` }}
            >
              {s.board.map((cell, idx) => {
                const sym = cell ? s.symbols[cell] : '';
                const winCell = s.winningLine?.includes(idx);
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={!isMyTurn || cell !== null}
                    onClick={() => sendAction({ cellIndex: idx })}
                    style={{
                      backgroundColor: winCell ? pal.winBg : pal.cellBg,
                      borderColor: winCell ? pal.winBorder : pal.cellBorder,
                      color: winCell ? pal.winText : sym === 'X' ? pal.xColor : pal.oColor,
                    }}
                    className="aspect-square flex items-center justify-center rounded-2xl border-2 text-4xl font-extrabold transition-all"
                  >
                    {sym}
                  </button>
                );
              })}
            </div>
          </Card>
        );
      })()}

      {state.gameType === 'connect-four' && (() => {
        const s = state.state as unknown as ConnectFourState;
        const pal = C4_THEMES[c4ThemeId];
        return (
          <Card className={cardCls}>
            {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Connect Four</h1>}
            <BoardThemePills options={C4_THEME_OPTIONS} value={c4ThemeId} onChange={setC4ThemeId} compact label="Connect Four board style" />
            <div className="rounded-2xl p-2.5 sm:p-3 w-full max-w-[440px] shadow-lg" style={{ backgroundColor: pal.frameBg }}>
              <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${s.cols}, minmax(0, 1fr))` }}>
                {Array.from({ length: s.cols }, (_, c) => (
                  <button
                    key={c}
                    type="button"
                    disabled={!isMyTurn}
                    onClick={() => sendAction({ col: c })}
                    style={{ backgroundColor: pal.btnBg }}
                    className="mb-1 rounded-lg py-1 text-xs font-bold text-white hover:brightness-110 disabled:opacity-40"
                    aria-label={`Drop disc in column ${c + 1}`}
                  >
                    ▼
                  </button>
                ))}
                {s.grid.flatMap((row, rIdx) =>
                  row.map((cell, cIdx) => {
                    const isP0 = cell === s.playerOrder[0];
                    const isWin = s.winningCells?.some(([wr, wc]) => wr === rIdx && wc === cIdx);
                    return (
                      <div
                        key={`${rIdx}-${cIdx}`}
                        style={{
                          backgroundColor: cell === null ? pal.slotBg : isP0 ? pal.p0Bg : pal.p1Bg,
                          color: cell === null ? 'transparent' : isP0 ? pal.p0Fg : pal.p1Fg,
                        }}
                        className={cn(
                          'aspect-square flex items-center justify-center rounded-full border-2 text-xs font-extrabold',
                          cell === null ? 'border-transparent' : 'border-white/75',
                          isWin && 'ring-4 ring-emerald-400',
                        )}
                      >
                        {cell === null ? '' : isP0 ? '●' : '▲'}
                      </div>
                    );
                  }),
                )}
              </div>
            </div>
          </Card>
        );
      })()}

      {state.gameType === 'ludo' && (
        <Card className={cardCls}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Ludo</h1>}
          <LudoGameView
            state={state.state as unknown as LudoState}
            playerName={playerName}
            myPlayerId={myPlayerId}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </Card>
      )}

      {state.gameType === 'snake-and-ladder' && (
        <Card className={cardCls}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Snake &amp; Ladder</h1>}
          <SnakeLadderGameView
            state={state.state as unknown as SnakeLadderState}
            playerName={playerName}
            myPlayerId={myPlayerId}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </Card>
      )}

      {state.gameType === 'carrom' && (() => {
        const s = state.state as unknown as CarromState;
        return (
          <Card className={cardCls}>
            {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Carrom</h1>}
            <CarromGameView
              state={s}
              playerName={playerName}
              mySide={s.sides[myPlayerId] ?? 'white'}
              canAct={isMyTurn}
              onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
            />
          </Card>
        );
      })()}

      {state.gameType === 'word-hunt' && (
        <Card className={cardCls}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Word Hunt</h1>}
          <WordHuntGameView
            state={state.state as unknown as WordHuntState}
            playerName={playerName}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </Card>
      )}

      {state.gameType === 'quiz-battle' && (
        <Card className={cardCls}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Quiz Battle</h1>}
          <QuizBattleGameView
            state={state.state as unknown as QuizBattleState}
            myPlayerId={myPlayerId}
            isHost={isHost}
            playerName={playerName}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </Card>
      )}

      {state.gameType === 'maze-race' && (
        <Card className={cardCls}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Maze Race</h1>}
          <MazeRaceGameView
            state={state.state as unknown as MazeRaceState}
            myPlayerId={myPlayerId}
            playerName={playerName}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </Card>
      )}

      {state.gameType === 'battle-2048' && (
        <Card className={cardCls}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">2048 Battle</h1>}
          <Battle2048GameView
            state={state.state as unknown as Battle2048State}
            myPlayerId={myPlayerId}
            playerName={playerName}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </Card>
      )}

      {state.gameType === 'chess' && (
        <Card className={cardCls}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Chess</h1>}
          <ChessGameView
            state={state.state as unknown as ChessState}
            playerName={playerName}
            myPlayerId={myPlayerId}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </Card>
      )}

      {state.gameType === 'checkers' && (
        <Card className={cardCls}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Checkers</h1>}
          <CheckersGameView
            state={state.state as unknown as CheckersState}
            playerName={playerName}
            myPlayerId={myPlayerId}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </Card>
      )}
    </div>
  );
};
