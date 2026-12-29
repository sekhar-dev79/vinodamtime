import React, { useEffect, useRef, useState } from 'react';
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
import type { GameId, GenericGameStateDto, RoomDto } from '@vinodam/shared-types';
import { Badge, Button, cn } from '@vinodam/ui';
import { FullscreenGameButton } from '../components/FullscreenGameButton';
import { GameResultsCard, type ResultStanding } from '../components/GameResultsCard';
import { useAppStore } from '../state/useAppStore';
import { GameArena } from '../stage/GameArena';
import { Battle2048GameView } from './Battle2048GameView';
import { CarromGameView } from './CarromGameView';
import { CheckersGameView } from './CheckersGameView';
import { ChessGameView } from './ChessGameView';
import { ConnectFourBoard, TicTacToeBoard } from './ClassicBoards';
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

  const cardCls = 'flex w-full flex-col items-center gap-3';

  // Someone watching the match end should see the winning move before the result covers it
  const completed = state.status === 'COMPLETED';
  const wasLiveRef = useRef(!completed);
  const [showResult, setShowResult] = useState(completed);
  useEffect(() => {
    if (!completed) {
      wasLiveRef.current = true;
      setShowResult(false);
      return undefined;
    }
    const t = setTimeout(() => setShowResult(true), wasLiveRef.current ? 1600 : 0);
    return () => clearTimeout(t);
  }, [completed]);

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

  const iWon = state.winnerPlayerIds.includes(myPlayerId);
  const winnerNames = state.winnerPlayerIds.map((id) => playerName(id)).join(', ');

  if (completed && showResult) {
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
      <GameArena gameId={state.gameType as GameId} className="flex min-h-[100dvh] items-center justify-center px-3 py-6">
        <GameResultsCard
          gameName={gameName}
          headline={state.isDraw ? "It's a draw" : iWon ? 'You win!' : `${winnerNames} ${state.winnerPlayerIds.length > 1 ? 'win' : 'wins'}!`}
          subtitle={`Room ${room.roomCode}`}
          kind={state.isDraw ? 'draw' : iWon ? 'win' : state.playerOrder.includes(myPlayerId) ? 'loss' : 'done'}
          standings={standings}
          onPlayAgain={isHost ? handleRematch : undefined}
          playAgainLabel="Rematch"
          secondaryLinkTo={`/rooms/${room.roomCode}`}
          secondaryLinkLabel="Back to lobby"
        />
      </GameArena>
    );
  }

  return (
    <GameArena gameId={state.gameType as GameId} className="min-h-[100dvh]">
    <div
      className={cn(
        'relative mx-auto flex min-h-[100dvh] w-full max-w-3xl flex-col gap-3 px-3 pb-4 sm:px-4',
        gameFullscreen ? 'justify-center pt-12' : 'pt-4',
      )}
    >
      {gameFullscreen ? (
        <>
          <FullscreenGameButton />
          <div className="flex justify-center">
            <Badge tone={isMyTurn ? 'primary' : 'neutral'}>
              {completed
                ? 'Game over'
                : isSimultaneous
                ? 'Live race!'
                : isMyTurn
                  ? 'Your turn!'
                  : `${playerName(state.currentTurnPlayerId)}'s turn`}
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
              {completed
                ? 'Game over'
                : isSimultaneous
                ? 'Live race!'
                : isMyTurn
                  ? 'Your turn!'
                  : `${playerName(state.currentTurnPlayerId)}'s turn`}
            </Badge>
            <FullscreenGameButton compact />
          </div>
        </div>
      )}

      {state.gameType === 'tic-tac-toe' && (
        <div className={cardCls}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Tic-Tac-Toe</h1>}
          <TicTacToeBoard
            state={state.state as unknown as TicTacToeState}
            canAct={isMyTurn}
            onPlay={(cellIndex) => void sendAction({ cellIndex })}
          />
        </div>
      )}

      {state.gameType === 'connect-four' && (
        <div className={cardCls}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Connect Four</h1>}
          <ConnectFourBoard
            state={state.state as unknown as ConnectFourState}
            canAct={isMyTurn}
            onDrop={(col) => void sendAction({ col })}
          />
        </div>
      )}

      {state.gameType === 'ludo' && (
        <div className={cardCls}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Ludo</h1>}
          <LudoGameView
            state={state.state as unknown as LudoState}
            playerName={playerName}
            myPlayerId={myPlayerId}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </div>
      )}

      {state.gameType === 'snake-and-ladder' && (
        <div className={cardCls}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Snake &amp; Ladder</h1>}
          <SnakeLadderGameView
            state={state.state as unknown as SnakeLadderState}
            playerName={playerName}
            myPlayerId={myPlayerId}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </div>
      )}

      {state.gameType === 'carrom' && (() => {
        const s = state.state as unknown as CarromState;
        return (
          <div className={cardCls}>
            {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Carrom</h1>}
            <CarromGameView
              state={s}
              playerName={playerName}
              mySide={s.sides[myPlayerId] ?? 'white'}
              canAct={isMyTurn}
              onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
            />
          </div>
        );
      })()}

      {state.gameType === 'word-hunt' && (
        <div className={cardCls}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Word Hunt</h1>}
          <WordHuntGameView
            state={state.state as unknown as WordHuntState}
            playerName={playerName}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </div>
      )}

      {state.gameType === 'quiz-battle' && (
        <div className={cardCls}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Quiz Battle</h1>}
          <QuizBattleGameView
            state={state.state as unknown as QuizBattleState}
            myPlayerId={myPlayerId}
            isHost={isHost}
            playerName={playerName}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </div>
      )}

      {state.gameType === 'maze-race' && (
        <div className={cardCls}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Maze Race</h1>}
          <MazeRaceGameView
            state={state.state as unknown as MazeRaceState}
            myPlayerId={myPlayerId}
            playerName={playerName}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </div>
      )}

      {state.gameType === 'battle-2048' && (
        <div className={cardCls}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">2048 Battle</h1>}
          <Battle2048GameView
            state={state.state as unknown as Battle2048State}
            myPlayerId={myPlayerId}
            playerName={playerName}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </div>
      )}

      {state.gameType === 'chess' && (
        <div className={cardCls}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Chess</h1>}
          <ChessGameView
            state={state.state as unknown as ChessState}
            playerName={playerName}
            myPlayerId={myPlayerId}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </div>
      )}

      {state.gameType === 'checkers' && (
        <div className={cardCls}>
          {!gameFullscreen && <h1 className="vt-heading text-2xl font-extrabold">Checkers</h1>}
          <CheckersGameView
            state={state.state as unknown as CheckersState}
            playerName={playerName}
            myPlayerId={myPlayerId}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </div>
      )}
    </div>
    </GameArena>
  );
};
