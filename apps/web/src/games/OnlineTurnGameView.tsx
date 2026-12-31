import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Maximize2, Minimize2 } from 'lucide-react';
import type { Battle2048State } from '@vinodam/game-battle-2048';
import type { CarromState } from '@vinodam/game-carrom';
import type { CheckersState } from '@vinodam/game-checkers';
import type { ChessState } from '@vinodam/game-chess';
import type { ConnectFourState } from '@vinodam/game-connect-four';
import { getLudoGeometry, type LudoState } from '@vinodam/game-ludo';
import type { DrawGuessState, InkMark, InkOp } from '@vinodam/game-draw-guess';
import type { MazeRaceState } from '@vinodam/game-maze-race';
import type { QuizBattleState } from '@vinodam/game-quiz-battle';
import type { SnakeLadderState } from '@vinodam/game-snake-and-ladder';
import type { LastCardState } from '@vinodam/game-last-card';
import type { MorrisState } from '@vinodam/game-morris';
import type { PoolState } from '@vinodam/game-pool';
import type { ReversiState } from '@vinodam/game-reversi';
import { goalOf, type AshtaChammaState } from '@vinodam/game-ashta-chamma';
import type { VamanaState } from '@vinodam/game-vamana';
import type { TicTacToeState } from '@vinodam/game-tic-tac-toe';
import type { WordHuntState } from '@vinodam/game-word-hunt';
import { audioManager } from '@vinodam/audio';
import { GAME_CATALOG } from '@vinodam/config';
import { createIdempotencyKey, emitWithAck } from '@vinodam/multiplayer';
import type { GameId, GenericGameStateDto, RoomDto } from '@vinodam/shared-types';
import { cn } from '@vinodam/ui';
import { toggleAppFullscreen } from '../components/FullscreenGameButton';
import { GameResultsCard, type ResultStanding } from '../components/GameResultsCard';
import { ReactionBar } from '../components/ReactionBar';
import { useAppStore } from '../state/useAppStore';
import { GameArena } from '../stage/GameArena';
import { HudButton } from '../stage/GameScreen';
import { BackdropPicker, LooksIcon, LooksMenu, useLooksMenu } from '../stage/looks';
import { LeaveRoom } from '../stage/LeaveRoom';
import { GAME_SOUNDS } from '../stage/gameSounds';
import { GAME_MOODS, GAME_TRACK } from '../stage/moods';
import { useStagePrefs } from '../stage/useStagePrefs';
import { useStageRoom } from '../stage/useStageRoom';
import { CHEER_MS, WinnerCheer } from '../stage/WinnerCheer';
import { StyleSlotContext } from '../stage/GameStage';
import { Battle2048GameView } from './Battle2048GameView';
import { CarromGameView, type LiveAim, type LiveAims } from './CarromGameView';
import { CheckersGameView } from './CheckersGameView';
import { ChessGameView } from './ChessGameView';
import { ConnectFourGameView } from './ConnectFourGameView';
import { TicTacToeGameView } from './TicTacToeGameView';
import { LudoGameView } from './LudoGameView';
import { MazeRaceGameView } from './MazeRaceGameView';
import { DrawGuessGameView, type InkChannel } from './DrawGuessGameView';
import { QuizBattleGameView } from './QuizBattleGameView';
import { SnakeLadderGameView } from './SnakeLadderGameView';
import { countPlay } from '../lib/visits';
import { usePrediction } from './usePrediction';
import { WordHuntGameView } from './WordHuntGameView';
import { LastCardGameView } from './LastCardGameView';
import { MorrisGameView } from './MorrisGameView';
import { PoolGameView } from './PoolGameView';
import { ReversiGameView } from './ReversiGameView';
import { AshtaChammaGameView } from './AshtaChammaGameView';
import { VamanaGameView } from './VamanaGameView';

/** Games whose last move takes a while to play out on screen */
/** Games where everybody plays at the same time, as fast as they can */
const ALL_AT_ONCE = new Set<string>(['word-hunt', 'quiz-battle', 'draw-and-guess', 'maze-race', 'battle-2048', 'jaldi-five']);
const LAST_MOVE_MS: Partial<Record<string, number>> = { carrom: 4200, '8-ball-pool': 5200, ludo: 2600, 'ashta-chamma': 2400, 'snake-and-ladder': 3200, 'vamana-guntalu': 3600 };

const SIMULTANEOUS_GAMES = new Set(['word-hunt', 'draw-and-guess', 'quiz-battle', 'maze-race', 'battle-2048']);

/** Shows only when a turn will not wait forever: a time limit, or a player who has dropped out */
const TurnClock: React.FC<{ state: GenericGameStateDto; mine: boolean; name: string }> = ({ state, mine, name }) => {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (!state.turnEndsAt) {
      setLeft(null);
      return undefined;
    }
    // Compare against the server's clock, because a phone's own clock can be minutes off
    const end = performance.now() + (state.turnEndsAt - (state.serverNow ?? Date.now()));
    const sync = () => setLeft(Math.max(0, Math.ceil((end - performance.now()) / 1000)));
    sync();
    const t = setInterval(sync, 250);
    return () => clearInterval(t);
  }, [state]);
  useEffect(() => {
    if (mine && left !== null && left > 0 && left <= 5) audioManager.playSfx('tick');
  }, [mine, left]);
  const away = state.currentTurnPlayerId !== null && state.awayPlayerIds?.includes(state.currentTurnPlayerId);
  if (left === null && !away) return null;
  return (
    <span className={cn('ml-1.5 rounded-full px-2 py-0.5 font-bold tabular-nums', mine && left !== null && left <= 5 ? 'bg-[var(--vt-accent)] text-black' : 'bg-black/40 text-white')}>
      {left === null ? `${name} is away, the computer plays` : `${left > 60 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : `${left} s`} left`}
    </span>
  );
};

export const OnlineTurnGameView: React.FC<{ room: RoomDto; state: GenericGameStateDto }> = ({ room, state }) => {
  const session = useAppStore((s) => s.session);
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const connectSocket = useAppStore((s) => s.connectSocket);
  const setGenericGameState = useAppStore((s) => s.setGenericGameState);
  const setRoom = useAppStore((s) => s.setRoom);
  const pushToast = useAppStore((s) => s.pushToast);
  const setGameFullscreen = useAppStore((s) => s.setGameFullscreen);
  const setPreferences = useAppStore((s) => s.setPreferences);
  const sfxEnabled = useAppStore((s) => s.preferences.sfxEnabled);
  const navigate = useNavigate();
  const looks = useLooksMenu();
  const boardRef = useRef<HTMLDivElement>(null);
  useStageRoom(boardRef);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const menu = useMemo(() => ({ slot }), [slot]);

  const { music, musicVolume, setStagePrefs } = useStagePrefs();
  const inPlay = state.status === 'IN_PROGRESS';
  const musicOn = music && musicVolume > 0 && inPlay;
  useEffect(() => audioManager.setMusicVolume(musicVolume), [musicVolume]);
  useEffect(() => {
    if (!musicOn) return undefined;
    audioManager.startAmbience(GAME_MOODS[state.gameType].music, GAME_TRACK[state.gameType]);
    return () => audioManager.stopAmbience();
  }, [musicOn, state.gameType]);
  // The host counts the match, so it is counted once
  const hosting = room.hostPlayerId === session?.playerId;
  useEffect(() => {
    if (inPlay && hosting) countPlay(state.gameType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.gameId]);
  useEffect(() => audioManager.prepare(GAME_SOUNDS[state.gameType]), [state.gameType]);

  const cardCls = 'flex w-full flex-col items-center gap-3';

  const endRef = useRef<{ kind: 'win' | 'loss' | 'draw' | 'done' }>({ kind: 'done' });
  // Someone watching the match end should see the winning move before the result covers it
  const completed = state.status === 'COMPLETED';
  const wasLiveRef = useRef(!completed);
  const [showResult, setShowResult] = useState(completed);
  const [cheering, setCheering] = useState(false);
  const triggerCelebration = useAppStore((s) => s.triggerCelebration);
  useEffect(() => {
    if (!completed) {
      wasLiveRef.current = true;
      setShowResult(false);
      setCheering(false);
      return undefined;
    }
    if (!wasLiveRef.current) {
      setShowResult(true);
      return undefined;
    }
    const rolled = state.gameType === 'carrom' ? (state.state as unknown as CarromState).lastShot?.ms : undefined;
    const lastMove = rolled !== undefined ? rolled + 1500 : LAST_MOVE_MS[state.gameType] ?? 1100;
    const cheer = setTimeout(() => {
      const { kind } = endRef.current;
      setCheering(true);
      audioManager.playSfx(kind === 'loss' ? 'defeat' : kind === 'draw' ? 'complete' : 'fanfare');
      if (kind === 'win' || kind === 'done') triggerCelebration();
    }, lastMove);
    const card = setTimeout(() => {
      setCheering(false);
      setShowResult(true);
    }, lastMove + CHEER_MS);
    return () => {
      clearTimeout(cheer);
      clearTimeout(card);
    };
  }, [completed, state.gameType, triggerCelebration]);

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

  const onItsWay = useRef(false);
  const sendAction = async (action: Record<string, unknown>) => {
    // In turn games a second tap before the server has answered is the same move again
    if (onItsWay.current) return false;
    onItsWay.current = !ALL_AT_ONCE.has(state.gameType);
    try {
      const next = await emitWithAck<GenericGameStateDto>((cb) =>
        sock.emit('game:action', { roomCode: room.roomCode, gameId: state.gameId, action }, cb),
      );
      setGenericGameState(next);
      return true;
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Move rejected.', 'warning');
      return false;
    } finally {
      onItsWay.current = false;
    }
  };
  const live = usePrediction(state, myPlayerId, sendAction);
  // The server's clock, because a phone's own can be minutes off
  const heardAt = useMemo(() => ({ server: state.serverNow ?? Date.now(), local: performance.now() }), [state]);
  const serverNow = () => heardAt.server + performance.now() - heardAt.local;

  const drawGame = state.gameType === 'draw-and-guess' ? (state.state as unknown as DrawGuessState) : null;
  // Strokes go past the game state, straight from pen to screens
  const ink = useMemo<InkChannel>(() => ({
    send: (turn, ops) => { sock.emit('draw:ink', { roomCode: room.roomCode, gameId: state.gameId, turn, ops }); },
    listen: (fn) => {
      const hear = (m: { gameId: string; turn: number; ops: unknown[] }) => { if (m.gameId === state.gameId) fn(m.turn, m.ops as InkOp[]); };
      sock.on('draw:ink', hear);
      return () => { sock.off('draw:ink', hear); };
    },
    sheet: (fn) => {
      const ask = () => sock.emit('draw:sheet', { roomCode: room.roomCode, gameId: state.gameId }, (r) => { if (r.ok) fn(r.data.turn, r.data.marks as InkMark[]); });
      ask();
      sock.on('connect', ask);
      return () => { sock.off('connect', ask); };
    },
  }), [sock, room.roomCode, state.gameId]);

  const aims = useMemo<LiveAims>(() => ({
    send: (aim) => { sock.volatile.emit('game:aim', { roomCode: room.roomCode, gameId: state.gameId, ...aim }); },
    listen: (fn) => {
      const hear = ({ gameId, ...aim }: LiveAim & { gameId: string; playerId: string }) => { if (gameId === state.gameId) fn(aim); };
      sock.on('game:aim', hear);
      return () => { sock.off('game:aim', hear); };
    },
  }), [sock, room.roomCode, state.gameId]);

  // Straight into the next match with the same rules. Only if that cannot start does the lobby open.
  const [starting, setStarting] = useState(false);
  const handleRematch = async () => {
    if (starting) return;
    setStarting(true);
    try {
      setRoom(await emitWithAck<RoomDto>((cb) => sock.emit('game:rematch', { roomCode: room.roomCode }, cb)));
      setGenericGameState(
        await emitWithAck<GenericGameStateDto>((cb) => sock.emit('game:start', { roomCode: room.roomCode, idempotencyKey: createIdempotencyKey('start') }, cb as never)),
      );
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'The rematch could not start.', 'warning');
      navigate(`/rooms/${room.roomCode}`);
    } finally {
      setStarting(false);
    }
  };

  const iWon = state.winnerPlayerIds.includes(myPlayerId);
  const winnerNames = state.winnerPlayerIds.map((id) => playerName(id)).join(', ');
  const endKind = state.isDraw ? 'draw' : iWon ? 'win' : state.playerOrder.includes(myPlayerId) ? 'loss' : 'done';
  const endLine = state.isDraw ? "It's a draw" : iWon ? 'You win!' : `${winnerNames} ${state.winnerPlayerIds.length > 1 ? 'win' : 'wins'}!`;
  endRef.current = { kind: endKind };

  if (completed && showResult) {
    const gameName = GAME_CATALOG.find((g) => g.id === state.gameType)?.name ?? state.gameType;

    // Build ranked standings based on each game's real score/progress
    let standings: ResultStanding[] = [];
    if (state.gameType === 'carrom') {
      const s = state.state as unknown as CarromState;
      standings = s.playerOrder
        .slice()
        .sort((a, b) => (s.scores[b] ?? 0) - (s.scores[a] ?? 0))
        .map((id) => ({ id, name: playerName(id), metric: `${s.scores[id] ?? 0} pts`, isWinner: state.winnerPlayerIds.includes(id) }));
    } else if (state.gameType === 'quiz-battle' || state.gameType === 'draw-and-guess') {
      const s = state.state as unknown as QuizBattleState | DrawGuessState;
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
        .sort((a, b) => Number(b === s.winnerPlayerId) - Number(a === s.winnerPlayerId) || (s.steps[a] ?? 0) - (s.steps[b] ?? 0))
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
    } else if (state.gameType === 'ashta-chamma') {
      const s = state.state as unknown as AshtaChammaState;
      const home = (id: string) => s.pawns[id]!.filter((p) => p === goalOf(s.size)).length;
      standings = [...s.playerOrder].sort((a, b) => home(b) - home(a)).map((id) => ({ id, name: playerName(id), metric: `${home(id)} of ${s.pawns[id]!.length} home`, isWinner: state.winnerPlayerIds.includes(id) }));
    } else if (state.gameType === 'last-card') {
      const s = state.state as unknown as LastCardState;
      standings = [...s.playerOrder]
        .sort((a, b) => (s.config.target ? s.scores[b]! - s.scores[a]! : s.counts[a]! - s.counts[b]!))
        .map((id) => ({ id, name: playerName(id), metric: s.config.target ? `${s.scores[id]} pts` : `${s.counts[id]} cards left`, isWinner: state.winnerPlayerIds.includes(id) }));
    } else {
      const won = (id: string) => Number(state.winnerPlayerIds.includes(id));
      standings = [...state.playerOrder].sort((a, b) => won(b) - won(a)).map((id) => ({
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
          headline={endLine}
          celebrate={false}
          subtitle={`Room ${room.roomCode}`}
          kind={endKind}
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
    <GameArena gameId={state.gameType as GameId} className="vt-stage">
      <StyleSlotContext.Provider value={menu}>
      <div className={cn('vt-online', isMyTurn && !isSimultaneous && 'vt-stage-myturn')}>
      <header className="vt-stage-hud">
        <HudButton onClick={() => navigate(`/rooms/${room.roomCode}`, { replace: true, state: { stay: true } })} aria-label="Back to the lobby" title="Back to the lobby">
          <ArrowLeft className="h-5 w-5" />
        </HudButton>
        <div className="min-w-0 flex-1 text-center leading-tight text-white">
          <h1 aria-live="polite" className={cn('truncate text-base font-extrabold', isMyTurn && !isSimultaneous && 'text-[var(--vt-primary)]')}>
            {completed ? 'Game over' : drawGame ? `${drawGame.drawerId === myPlayerId ? 'You draw' : `${playerName(drawGame.drawerId)} draws`}, ${drawGame.turn} of ${drawGame.turns}` : isSimultaneous ? 'Everyone plays at once' : isMyTurn ? 'Your turn' : `${playerName(state.currentTurnPlayerId)}'s turn`}
          </h1>
          <p className="truncate text-xs font-semibold text-[var(--vt-fg-muted)]">
            {GAME_CATALOG.find((g) => g.id === state.gameType)?.name}
            {!completed && state.gameType !== 'quiz-battle' && !drawGame && <TurnClock state={state} mine={isMyTurn} name={playerName(state.currentTurnPlayerId)} />}
          </p>
        </div>
        <HudButton onClick={looks.toggle} aria-expanded={looks.open} aria-label="Colours and sound" title="Colours and sound">
          {LooksIcon}
        </HudButton>
        <HudButton
          onClick={() => {
            setGameFullscreen(!gameFullscreen);
            void toggleAppFullscreen(!gameFullscreen);
          }}
          aria-label={gameFullscreen ? 'Leave full screen' : 'Full screen'}
          title="Full screen"
        >
          {gameFullscreen ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}
        </HudButton>
        <LeaveRoom gameId={state.gameType} roomCode={room.roomCode} live={inPlay && state.playerOrder.includes(myPlayerId)} note={isSimultaneous ? 'The others play on without you. From the lobby you can come back to this game.' : 'From the lobby you can come back to this game. If you leave the room, the computer plays on for you.'} />
      </header>
      <LooksMenu open={looks.open} slot={setSlot}>
        <BackdropPicker gameId={state.gameType} mood={GAME_MOODS[state.gameType]} noun="Background" />
      </LooksMenu>
      <div ref={boardRef} className="vt-stage-board" onPointerDownCapture={looks.touched}>
      <div className="my-auto w-full">
      {state.gameType === 'tic-tac-toe' && (
        <div className={cardCls}>
          <TicTacToeGameView
            state={state.state as unknown as TicTacToeState}
            canAct={isMyTurn}
            playerName={playerName}
            myPlayerId={myPlayerId}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </div>
      )}

      {state.gameType === 'connect-four' && (
        <div className={cardCls}>
          <ConnectFourGameView
            state={state.state as unknown as ConnectFourState}
            canAct={isMyTurn}
            playerName={playerName}
            myPlayerId={myPlayerId}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </div>
      )}

      {state.gameType === 'ludo' && (
        <div className={cardCls}>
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
            <CarromGameView
              state={s}
              playerName={playerName}
              myPlayerId={myPlayerId}
              canAct={isMyTurn}
              onAction={(a) => sendAction(a as unknown as Record<string, unknown>)}
              aims={aims}
            />
          </div>
        );
      })()}

      {state.gameType === 'word-hunt' && (
        <div className={cardCls}>
          <WordHuntGameView
            key={state.gameId}
            state={state.state as unknown as WordHuntState}
            playerName={playerName}
            myPlayerId={myPlayerId}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </div>
      )}

      {state.gameType === 'quiz-battle' && (
        <div className={cardCls}>
          <QuizBattleGameView
            key={state.gameId}
            state={state.state as unknown as QuizBattleState}
            myPlayerId={myPlayerId}
            now={serverNow}
            canAct={isMyTurn}
            playerName={playerName}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </div>
      )}

      {drawGame && (
        <div className={cardCls}>
          <DrawGuessGameView key={state.gameId} state={drawGame} myPlayerId={myPlayerId} playerName={playerName} now={serverNow} ink={ink} onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)} />
        </div>
      )}

      {state.gameType === 'maze-race' && (
        <div className={cardCls}>
          <MazeRaceGameView
            key={state.gameId}
            state={live.state as unknown as MazeRaceState}
            myPlayerId={myPlayerId}
            playerName={playerName}
            canAct={isMyTurn}
            onAction={(a) => live.act(a as unknown as Record<string, unknown>)}
          />
        </div>
      )}

      {state.gameType === 'battle-2048' && (
        <div className={cardCls}>
          <Battle2048GameView
            key={state.gameId}
            state={live.state as unknown as Battle2048State}
            myPlayerId={myPlayerId}
            playerName={playerName}
            canAct={isMyTurn}
            onAction={(a) => live.act(a as unknown as Record<string, unknown>)}
          />
        </div>
      )}

      {state.gameType === 'chess' && (
        <div className={cardCls}>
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
          <CheckersGameView
            state={state.state as unknown as CheckersState}
            playerName={playerName}
            myPlayerId={myPlayerId}
            canAct={isMyTurn}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </div>
      )}

      {state.gameType === 'nine-mens-morris' && (
        <div className={cardCls}>
          <MorrisGameView key={state.gameId} state={state.state as unknown as MorrisState} playerName={playerName} myPlayerId={myPlayerId} canAct={isMyTurn} onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)} />
        </div>
      )}

      {state.gameType === 'reversi' && (
        <div className={cardCls}>
          <ReversiGameView key={state.gameId} state={state.state as unknown as ReversiState} playerName={playerName} myPlayerId={myPlayerId} canAct={isMyTurn} onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)} />
        </div>
      )}

      {state.gameType === 'ashta-chamma' && (
        <div className={cardCls}>
          <AshtaChammaGameView
            state={state.state as unknown as AshtaChammaState}
            canAct={isMyTurn}
            playerName={playerName}
            myPlayerId={myPlayerId}
            onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)}
          />
        </div>
      )}

      {state.gameType === 'vamana-guntalu' && (
        <div className={cardCls}>
          <VamanaGameView key={state.gameId} state={state.state as unknown as VamanaState} playerName={playerName} myPlayerId={myPlayerId} canAct={isMyTurn} onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)} />
        </div>
      )}

      {state.gameType === 'last-card' && (
        <div className={cardCls}>
          <LastCardGameView key={state.gameId} state={state.state as unknown as LastCardState} playerName={playerName} myPlayerId={myPlayerId} canAct={isMyTurn} onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)} />
        </div>
      )}

      {state.gameType === '8-ball-pool' && (
        <div className={cardCls}>
          <PoolGameView key={state.gameId} state={state.state as unknown as PoolState} playerName={playerName} myPlayerId={myPlayerId} canAct={isMyTurn} onAction={(a) => void sendAction(a as unknown as Record<string, unknown>)} />
        </div>
      )}
      </div>
      </div>
      {cheering && <WinnerCheer kind={endKind} headline={endLine} avatarId={room.players.find((p) => p.playerId === state.winnerPlayerIds[0])?.avatarId} />}
      <div className="vt-online-react"><ReactionBar roomCode={room.roomCode} /></div>
      </div>
      </StyleSlotContext.Provider>
    </GameArena>
  );
};
