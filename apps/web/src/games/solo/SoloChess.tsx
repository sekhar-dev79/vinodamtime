import React, { useEffect, useRef, useState } from 'react';
import { Handshake, Lightbulb, RefreshCw, Undo2 } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { chessBalance, chessModule, type ChessAction, type ChessColor, type ChessState } from '@vinodam/game-chess';
import { Button } from '@vinodam/ui';
import { GameScreen } from '../../stage/GameScreen';
import { useStage } from '../../stage/GameStage';
import { StageOption } from '../../stage/StageOption';
import { useAppStore } from '../../state/useAppStore';
import { ChessGameView } from '../ChessGameView';
import { thinkChess } from '../chess/think';
import { BotLevelOption, botLevelLabel, browserRng, nowIso, versusResult, VsModeOption, type BotDifficulty, type VsMode } from './shared';

const SIDES = [{ id: 'w', label: 'White' }, { id: 'b', label: 'Black' }, { id: 'any', label: 'Random' }] as const;
/** Minutes each, and seconds added after every move */
const CLOCKS = [
  { id: 'off', label: 'No clock', min: 0, add: 0 },
  { id: '3+2', label: '3 min', min: 3, add: 2 },
  { id: '5+3', label: '5 min', min: 5, add: 3 },
  { id: '10+5', label: '10 min', min: 10, add: 5 },
] as const;
type Side = (typeof SIDES)[number]['id'];
type ClockId = (typeof CLOCKS)[number]['id'];

export const SoloChess: React.FC = () => {
  const stage = useStage();
  const pushToast = useAppStore((s) => s.pushToast);
  const cfg = chessModule.defaultConfig;
  const [mode, setMode] = useState<VsMode>('bot');
  const [side, setSide] = useState<Side>('w');
  const [clockId, setClockId] = useState<ClockId>('off');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [turnBoard, setTurnBoard] = useState(false);
  const [hint, setHint] = useState<{ from: number; to: number } | null>(null);
  const [past, setPast] = useState<Array<{ state: ChessState; clocks: Record<ChessColor, number> }>>([]);
  const [helped, setHelped] = useState(false);

  const clock = (id: ClockId) => CLOCKS.find((c) => c.id === id)!;
  const fullClocks = (id: ClockId) => ({ w: clock(id).min * 60_000, b: clock(id).min * 60_000 });
  const makeState = (m: VsMode, s: Side): ChessState => {
    const white = s === 'any' ? browserRng.int(0, 2) === 0 : s === 'w';
    const playerIds = m === 'local' ? ['White', 'Black'] : white ? ['You', 'Bot'] : ['Bot', 'You'];
    return chessModule.createInitialState(cfg, { playerIds, rng: browserRng, nowIso: nowIso() }).state;
  };
  const [state, setState] = useState(() => makeState('bot', 'w'));
  const [clocks, setClocks] = useState(() => fullClocks('off'));
  const reset = ({ m = mode, s = side, c = clockId } = {}) => {
    setMode(m);
    setSide(s);
    setClockId(c);
    setClocks(fullClocks(c));
    setPast([]);
    setHint(null);
    setHelped(false);
    setState(makeState(m, s));
  };

  const over = Boolean(state.winnerPlayerId || state.isDraw);
  const isBotTurn = mode === 'bot' && !over && state.currentTurnPlayerId === 'Bot';
  const timed = clock(clockId).min > 0;

  const act = (playerId: string, action: ChessAction) => {
    if (!chessModule.validateAction(state, playerId, action, cfg).valid) return;
    const next = chessModule.applyAction(state, playerId, action, cfg, browserRng);
    if (action.type === 'move') {
      setPast((p) => [...p, { state, clocks }]);
      if (timed) setClocks((c) => ({ ...c, [state.turn]: c[state.turn] + clock(clockId).add * 1000 }));
    }
    setHint(null);
    setState(next.state);
  };
  const actRef = useRef(act);
  actRef.current = act;

  useEffect(() => {
    if (!isBotTurn || !stage.active) return undefined;
    let live = true;
    // Quick answers still take a moment, so your own move can be seen first
    const pause = new Promise((r) => setTimeout(r, 550));
    void Promise.all([thinkChess(state, difficulty), pause]).then(([action]) => {
      if (live && action) actRef.current('Bot', action);
    });
    return () => {
      live = false;
    };
  }, [isBotTurn, stage.active, state, difficulty]);

  // The clock of whoever is to move runs only while the match does
  useEffect(() => {
    if (!timed || over || !stage.active) return undefined;
    let last = performance.now();
    const t = setInterval(() => {
      const now = performance.now();
      const spent = now - last;
      last = now;
      setClocks((c) => ({ ...c, [state.turn]: Math.max(0, c[state.turn] - spent) }));
    }, 100);
    return () => clearInterval(t);
  }, [timed, over, stage.active, state.turn]);
  const flagged = timed && !over && clocks[state.turn] <= 0;
  useEffect(() => {
    if (flagged) actRef.current(state.currentTurnPlayerId, { type: 'resign', onTime: true });
  }, [flagged, state.currentTurnPlayerId]);

  const undo = () => {
    // Against the bot, go back to your own last move, not the bot's
    const at = mode === 'local' ? past.length - 1 : past.map((p) => p.state.currentTurnPlayerId).lastIndexOf('You');
    if (at < 0) return;
    setState(past[at]!.state);
    setClocks(past[at]!.clocks);
    setPast(past.slice(0, at));
    setHint(null);
    setHelped(true);
  };
  const canUndo = !isBotTurn && past.some((p) => mode === 'local' || p.state.currentTurnPlayerId === 'You');

  const showHint = () => {
    setHelped(true);
    void thinkChess(state, 'hard').then((a) => {
      if (a?.type === 'move') setHint({ from: a.from, to: a.to });
    });
  };
  const offerDraw = () => {
    // The bot agrees when it is worse, or when a level game is going nowhere
    const bal = chessBalance(state, state.colors.Bot!);
    const agrees = bal < -120 || (Math.abs(bal) < 60 && state.fullMoveNumber > 40);
    if (!agrees) {
      pushToast('The bot wants to play on.', 'info');
      return;
    }
    const offered = chessModule.applyAction(state, 'You', { type: 'offer-draw' }, cfg, browserRng).state;
    setState(chessModule.applyAction(offered, 'Bot', { type: 'answer-draw', accept: true }, cfg, browserRng).state);
  };

  const canAct = stage.active && !over && !isBotTurn;
  return (
    <GameScreen
      variant={`${mode === 'bot' ? botLevelLabel(difficulty) : 'Pass and play'}${timed ? `, ${clock(clockId).label}` : ''}`}
      sameDevice={mode === 'local'}
      myTurn={mode === 'bot' && !isBotTurn}
      showClock={!timed}
      status={over ? 'Game over' : isBotTurn ? 'Bot is thinking' : state.inCheck ? 'Check!' : mode === 'bot' ? 'Your move' : `${state.currentTurnPlayerId} to move`}
      setup={
        <>
          <VsModeOption value={mode} onChange={(m) => reset({ m })} />
          {mode === 'bot' && <BotLevelOption value={difficulty} onChange={setDifficulty} />}
          {mode === 'bot' && <StageOption label="You play" options={SIDES} value={side} onChange={(s) => reset({ s })} />}
          <StageOption label="Clock for each player" options={CLOCKS} value={clockId} onChange={(c) => reset({ c })} />
          {mode === 'local' && (
            <StageOption
              label="Board"
              options={[{ id: 'still', label: 'Stays put' }, { id: 'turn', label: 'Turns to face each player' }]}
              value={turnBoard ? 'turn' : 'still'}
              onChange={(v) => setTurnBoard(v === 'turn')}
            />
          )}
        </>
      }
      result={
        over
          ? versusResult(state.winnerPlayerId, mode === 'bot', {
              subtitle: `${state.statusText}.`,
              stats: [
                { label: 'Moves', value: Math.ceil(state.history.length / 2) },
                { label: 'Last move', value: state.history.at(-1) ?? 'none' },
                ...(mode === 'bot' ? [{ label: 'Help used', value: helped ? 'Yes' : 'None' }] : []),
              ],
            })
          : null
      }
      revealDelayMs={1900}
      onRestart={() => reset()}
    >
      <ChessGameView
        state={state}
        playerName={(id) => id}
        myPlayerId={mode === 'bot' ? 'You' : undefined}
        flipped={mode === 'local' ? turnBoard && state.turn === 'b' : undefined}
        canAct={canAct}
        botThinking={isBotTurn}
        clocks={timed ? clocks : null}
        hint={hint}
        tools={
          <>
            <Button size="sm" variant="secondary" disabled={!canUndo || !stage.active} onClick={undo}><Undo2 className="h-4 w-4" /> Undo</Button>
            <Button size="sm" variant="secondary" disabled={!canAct} onClick={showHint}><Lightbulb className="h-4 w-4" /> Hint</Button>
            {mode === 'bot' ? (
              <Button size="sm" variant="secondary" disabled={!canAct || state.fullMoveNumber < 2} onClick={offerDraw}><Handshake className="h-4 w-4" /> Draw</Button>
            ) : (
              <Button size="sm" variant="secondary" onClick={() => setTurnBoard((v) => !v)}><RefreshCw className="h-4 w-4" /> {turnBoard ? 'Keep board still' : 'Turn board'}</Button>
            )}
          </>
        }
        onAction={(a) => {
          audioManager.unlock();
          // On a shared device whoever is to move is the one resigning; against the bot it is always you
          act(mode === 'bot' ? 'You' : state.currentTurnPlayerId, a);
        }}
      />
    </GameScreen>
  );
};
