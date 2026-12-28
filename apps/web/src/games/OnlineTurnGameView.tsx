import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import type { Battle2048State } from '@vinodam/game-battle-2048';
import type { CarromState } from '@vinodam/game-carrom';
import type { ConnectFourState } from '@vinodam/game-connect-four';
import type { LudoState } from '@vinodam/game-ludo';
import type { MazeRaceState } from '@vinodam/game-maze-race';
import type { QuizBattleState } from '@vinodam/game-quiz-battle';
import type { SnakeLadderState } from '@vinodam/game-snake-and-ladder';
import type { TicTacToeState } from '@vinodam/game-tic-tac-toe';
import type { WordHuntState } from '@vinodam/game-word-hunt';
import { emitWithAck } from '@vinodam/multiplayer';
import type { GenericGameStateDto, RoomDto } from '@vinodam/shared-types';
import { Badge, Button, Card, cn } from '@vinodam/ui';
import { useAppStore } from '../state/useAppStore';
import { Battle2048GameView } from './Battle2048GameView';
import { CarromGameView } from './CarromGameView';
import { LudoGameView } from './LudoGameView';
import { MazeRaceGameView } from './MazeRaceGameView';
import { QuizBattleGameView } from './QuizBattleGameView';
import { SnakeLadderGameView } from './SnakeLadderGameView';
import { WordHuntGameView } from './WordHuntGameView';

const SIMULTANEOUS_GAMES = new Set(['word-hunt', 'quiz-battle', 'maze-race', 'battle-2048']);

export const OnlineTurnGameView: React.FC<{ room: RoomDto; state: GenericGameStateDto }> = ({ room, state }) => {
  const session = useAppStore((s) => s.session);
  const connectSocket = useAppStore((s) => s.connectSocket);
  const setGenericGameState = useAppStore((s) => s.setGenericGameState);
  const setRoom = useAppStore((s) => s.setRoom);
  const pushToast = useAppStore((s) => s.pushToast);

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

  return (
    <div className="mx-auto max-w-2xl px-3 sm:px-4 py-4 sm:py-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Link to={`/rooms/${room.roomCode}`}>
          <Button variant="ghost" size="sm"><ArrowLeft className="h-4 w-4" /> Lobby</Button>
        </Link>
        <Badge tone={state.status === 'COMPLETED' ? 'success' : isMyTurn ? 'primary' : 'neutral'}>
          {state.status === 'COMPLETED'
            ? state.isDraw
              ? 'Draw!'
              : `Winner: ${winnerNames}`
            : isSimultaneous
              ? 'Live Race!'
              : isMyTurn
                ? 'Your Turn!'
                : `${playerName(state.currentTurnPlayerId)}'s Turn`}
        </Badge>
      </div>

      {state.gameType === 'tic-tac-toe' && (() => {
        const s = state.state as unknown as TicTacToeState;
        return (
          <Card className="p-5 sm:p-6 flex flex-col items-center gap-4">
            <h1 className="vt-heading text-2xl font-extrabold">Tic-Tac-Toe</h1>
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
                    className={cn(
                      'aspect-square flex items-center justify-center rounded-2xl border-2 text-4xl font-extrabold transition-all',
                      winCell
                        ? 'border-emerald-600 bg-emerald-500/20 text-emerald-700'
                        : 'border-[var(--vt-border-strong)] bg-[var(--vt-bg)] hover:bg-[var(--vt-surface-muted)]',
                      sym === 'X' && 'text-[var(--vt-primary)]',
                      sym === 'O' && 'text-[var(--vt-accent)]',
                    )}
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
        return (
          <Card className="p-4 sm:p-6 flex flex-col items-center gap-4">
            <h1 className="vt-heading text-2xl font-extrabold">Connect Four</h1>
            <div className="rounded-2xl bg-[#1E40AF] p-2.5 sm:p-3 w-full max-w-[440px]">
              <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${s.cols}, minmax(0, 1fr))` }}>
                {Array.from({ length: s.cols }, (_, c) => (
                  <button
                    key={c}
                    type="button"
                    disabled={!isMyTurn}
                    onClick={() => sendAction({ col: c })}
                    className="mb-1 rounded-lg bg-white/20 py-1 text-xs font-bold text-white hover:bg-white/35 disabled:opacity-40"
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
                        className={cn(
                          'aspect-square flex items-center justify-center rounded-full border-2 text-xs font-extrabold',
                          cell === null
                            ? 'bg-[#EFF6FF] border-transparent'
                            : isP0
                              ? 'bg-[#F59E0B] border-white text-slate-900'
                              : 'bg-[#DC2626] border-white text-white',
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
        <Card className="p-3 sm:p-5 flex flex-col items-center gap-3">
          <h1 className="vt-heading text-2xl font-extrabold">Ludo</h1>
          <LudoGameView
            state={state.state as unknown as LudoState}
            playerName={playerName}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </Card>
      )}

      {state.gameType === 'snake-and-ladder' && (
        <Card className="p-3 sm:p-5 flex flex-col items-center gap-3">
          <h1 className="vt-heading text-2xl font-extrabold">Snake &amp; Ladder</h1>
          <SnakeLadderGameView
            state={state.state as unknown as SnakeLadderState}
            playerName={playerName}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </Card>
      )}

      {state.gameType === 'carrom' && (() => {
        const s = state.state as unknown as CarromState;
        return (
          <Card className="p-3 sm:p-5 flex flex-col items-center gap-3">
            <h1 className="vt-heading text-2xl font-extrabold">Carrom</h1>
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
        <Card className="p-3 sm:p-5 flex flex-col items-center gap-3">
          <h1 className="vt-heading text-2xl font-extrabold">Word Hunt</h1>
          <WordHuntGameView
            state={state.state as unknown as WordHuntState}
            playerName={playerName}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </Card>
      )}

      {state.gameType === 'quiz-battle' && (
        <Card className="p-3 sm:p-5 flex flex-col items-center gap-3">
          <h1 className="vt-heading text-2xl font-extrabold">Quiz Battle</h1>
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
        <Card className="p-3 sm:p-5 flex flex-col items-center gap-3">
          <h1 className="vt-heading text-2xl font-extrabold">Maze Race</h1>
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
        <Card className="p-3 sm:p-5 flex flex-col items-center gap-3">
          <h1 className="vt-heading text-2xl font-extrabold">2048 Battle</h1>
          <Battle2048GameView
            state={state.state as unknown as Battle2048State}
            myPlayerId={myPlayerId}
            playerName={playerName}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </Card>
      )}

      {state.status === 'COMPLETED' && isHost && (
        <Button size="lg" className="w-full" onClick={handleRematch}>
          <RotateCcw className="h-5 w-5" /> Back to Lobby / Rematch
        </Button>
      )}
    </div>
  );
};
