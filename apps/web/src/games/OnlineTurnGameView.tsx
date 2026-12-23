import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { emitWithAck } from '@vinodam/multiplayer';
import type { ConnectFourState } from '@vinodam/game-connect-four';
import type { TicTacToeState } from '@vinodam/game-tic-tac-toe';
import type { GenericGameStateDto, RoomDto } from '@vinodam/shared-types';
import { Badge, Button, Card, cn } from '@vinodam/ui';
import { useAppStore } from '../state/useAppStore';

export const OnlineTurnGameView: React.FC<{ room: RoomDto; state: GenericGameStateDto }> = ({ room, state }) => {
  const session = useAppStore((s) => s.session);
  const connectSocket = useAppStore((s) => s.connectSocket);
  const setGenericGameState = useAppStore((s) => s.setGenericGameState);
  const setRoom = useAppStore((s) => s.setRoom);
  const pushToast = useAppStore((s) => s.pushToast);

  const sock = connectSocket();
  const isMyTurn = state.status === 'IN_PROGRESS' && state.currentTurnPlayerId === session?.playerId;
  const playerName = (id: string | null) => room.players.find((p) => p.playerId === id)?.nickname ?? 'Player';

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
    <div className="mx-auto max-w-2xl px-4 py-6 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <Link to={`/rooms/${room.roomCode}`}>
          <Button variant="ghost" size="sm"><ArrowLeft className="h-4 w-4" /> Lobby</Button>
        </Link>
        <Badge tone={state.status === 'COMPLETED' ? 'success' : isMyTurn ? 'primary' : 'neutral'}>
          {state.status === 'COMPLETED'
            ? state.isDraw
              ? 'Draw!'
              : `Winner: ${winnerNames}`
            : isMyTurn
              ? 'Your Turn!'
              : `${playerName(state.currentTurnPlayerId)}'s Turn`}
        </Badge>
      </div>

      {state.gameType === 'tic-tac-toe' && (() => {
        const s = state.state as unknown as TicTacToeState;
        return (
          <Card className="p-6 flex flex-col items-center gap-4">
            <h1 className="font-display text-2xl font-extrabold">Tic-Tac-Toe</h1>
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
            <h1 className="font-display text-2xl font-extrabold">Connect Four</h1>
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

      {state.status === 'COMPLETED' && room.hostPlayerId === session?.playerId && (
        <Button size="lg" className="w-full" onClick={handleRematch}>
          <RotateCcw className="h-5 w-5" /> Back to Lobby / Rematch
        </Button>
      )}
    </div>
  );
};
