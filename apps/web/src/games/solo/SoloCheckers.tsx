import React, { useEffect, useRef, useState } from 'react';
import { Handshake, Lightbulb, Undo2 } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { checkersModule, checkersStanding, type CheckersAction, type CheckersConfig, type CheckersState } from '@vinodam/game-checkers';
import { Button } from '@vinodam/ui';
import { GameScreen } from '../../stage/GameScreen';
import { useStage } from '../../stage/GameStage';
import { StageMore, StageOption } from '../../stage/StageOption';
import { useAppStore } from '../../state/useAppStore';
import { CheckersGameView } from '../CheckersGameView';
import { BotLevelOption, botLevelLabel, browserRng, nowIso, versusResult, VsModeOption, type BotDifficulty, type VsMode } from './shared';

const RULES = [{ id: 'american', label: 'American' }, { id: 'russian', label: 'Russian, flying kings' }] as const;
const SIDES = [{ id: 'r', label: 'Red, first' }, { id: 'b', label: 'Black, second' }] as const;

export const SoloCheckers: React.FC = () => {
  const stage = useStage();
  const pushToast = useAppStore((s) => s.pushToast);
  const [mode, setMode] = useState<VsMode>('bot');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [side, setSide] = useState<'r' | 'b'>('r');
  const [cfg, setCfg] = useState<CheckersConfig>(checkersModule.defaultConfig);
  const [past, setPast] = useState<CheckersState[]>([]);
  const [hint, setHint] = useState<{ from: number; to: number } | null>(null);

  const makeState = (m: VsMode, s: 'r' | 'b', c: CheckersConfig): CheckersState =>
    checkersModule.createInitialState(c, {
      playerIds: m === 'local' ? ['Red', 'Black'] : s === 'r' ? ['You', 'Bot'] : ['Bot', 'You'],
      rng: browserRng,
      nowIso: nowIso(),
    }).state;
  const [state, setState] = useState(() => makeState('bot', 'r', cfg));
  const reset = ({ m = mode, s = side, c = cfg } = {}) => {
    setMode(m);
    setSide(s);
    setCfg(c);
    setPast([]);
    setHint(null);
    setState(makeState(m, s, c));
  };
  const over = Boolean(state.winnerPlayerId) || state.isDraw;
  const isBotTurn = mode === 'bot' && !over && state.currentTurnPlayerId === 'Bot';

  const act = (playerId: string, action: CheckersAction) => {
    if (!checkersModule.validateAction(state, playerId, action, cfg).valid) return;
    // A chain of jumps is one move, so undo goes back to before the first jump
    if (action.type === 'move' && state.forcedPieceSq === null) setPast((p) => [...p, state]);
    setHint(null);
    setState(checkersModule.applyAction(state, playerId, action, cfg, browserRng).state);
  };
  const actRef = useRef(act);
  actRef.current = act;

  useEffect(() => {
    if (!isBotTurn || !stage.active) return undefined;
    const t = setTimeout(() => {
      const action = checkersModule.getBotAction!(state, 'Bot', difficulty, cfg, browserRng);
      if (action) actRef.current('Bot', action);
    }, state.forcedPieceSq === null ? 650 : 480);
    return () => clearTimeout(t);
  }, [isBotTurn, stage.active, state, difficulty, cfg]);

  const undoTo = mode === 'local' ? past.length - 1 : past.map((p) => p.currentTurnPlayerId).lastIndexOf('You');
  const undo = () => {
    setState(past[undoTo]!);
    setPast(past.slice(0, undoTo));
    setHint(null);
  };
  const showHint = () => {
    const a = checkersModule.getBotAction!(state, state.currentTurnPlayerId, 'hard', cfg, browserRng);
    if (a?.type === 'move') setHint({ from: a.from, to: a.to });
  };
  const offerDraw = () => {
    const standing = checkersStanding(state, state.colors.Bot!);
    if (standing > -60 && !(Math.abs(standing) < 40 && state.quietTurns > 16)) {
      pushToast('The bot wants to play on.', 'info');
      return;
    }
    const offered = checkersModule.applyAction(state, 'You', { type: 'offer-draw' }, cfg, browserRng).state;
    setState(checkersModule.applyAction(offered, 'Bot', { type: 'answer-draw', accept: true }, cfg, browserRng).state);
  };

  const canAct = stage.active && !over && !isBotTurn;
  return (
    <GameScreen
      variant={`${mode === 'bot' ? botLevelLabel(difficulty) : 'Pass and play'}${cfg.variant === 'russian' ? ', Russian' : ''}`}
      sameDevice={mode === 'local'}
      myTurn={mode === 'bot' && !isBotTurn}
      status={over ? 'Game over' : isBotTurn ? 'Bot is thinking' : mode === 'bot' ? 'Your move' : `${state.currentTurnPlayerId} to move`}
      setup={
        <>
          <VsModeOption value={mode} onChange={(m) => reset({ m })} />
          {mode === 'bot' && <BotLevelOption value={difficulty} onChange={setDifficulty} />}
          <StageOption label="Rules" options={RULES} value={cfg.variant} onChange={(variant) => reset({ c: { ...cfg, variant } })} />
          <StageMore>
            {mode === 'bot' && <StageOption label="You play" options={SIDES} value={side} onChange={(s) => reset({ s })} />}
            <StageOption
              label="Jumps"
              options={[{ id: 'must', label: 'Must be taken' }, { id: 'may', label: 'Are optional' }]}
              value={cfg.mandatoryCapture ? 'must' : 'may'}
              onChange={(v) => reset({ c: { ...cfg, mandatoryCapture: v === 'must' } })}
            />
          </StageMore>
        </>
      }
      result={
        over
          ? versusResult(state.winnerPlayerId, mode === 'bot', {
              subtitle: `${state.statusText}.`,
              stats: [
                { label: 'Moves', value: Math.ceil(state.turns / 2) },
                { label: 'Pieces left', value: `${state.board.filter((p) => p?.color === 'r').length} red, ${state.board.filter((p) => p?.color === 'b').length} black` },
              ],
            })
          : null
      }
      onRestart={() => reset()}
    >
      <CheckersGameView
        state={state}
        playerName={(id) => id}
        myPlayerId={mode === 'bot' ? 'You' : undefined}
        canAct={canAct}
        botThinking={isBotTurn}
        hint={hint}
        tools={
          <>
            <Button size="sm" variant="secondary" disabled={isBotTurn || undoTo < 0 || !stage.active} onClick={undo}><Undo2 className="h-4 w-4" /> Undo</Button>
            <Button size="sm" variant="secondary" disabled={!canAct} onClick={showHint}><Lightbulb className="h-4 w-4" /> Hint</Button>
            {mode === 'bot' && <Button size="sm" variant="secondary" disabled={!canAct || state.turns < 4} onClick={offerDraw}><Handshake className="h-4 w-4" /> Draw</Button>}
          </>
        }
        onAction={(a) => {
          audioManager.unlock();
          act(mode === 'bot' ? 'You' : state.currentTurnPlayerId, a);
        }}
      />
    </GameScreen>
  );
};
