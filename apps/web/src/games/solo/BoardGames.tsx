import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { carromModule, type CarromAction, type CarromBoardSpeed, type CarromGameStyle, type CarromState } from '@vinodam/game-carrom';
import { getLudoGeometry, ludoModule, type LudoAction, type LudoMode, type LudoState } from '@vinodam/game-ludo';
import { GameScreen, type MatchResult } from '../../stage/GameScreen';
import { useStage } from '../../stage/GameStage';
import { StageMore, StageOption } from '../../stage/StageOption';
import { CarromGameView } from '../CarromGameView';
import { LudoGameView } from '../LudoGameView';
import {
  BotLevelOption,
  botLevelLabel,
  browserRng,
  nowIso,
  versusResult,
  VsModeOption,
  type BotDifficulty,
  type VsMode,
} from './shared';

const spaced = (id: string) => id.replace('-', ' ');

/* --- Ludo --- */
const LUDO_MODES = [
  { id: 'classic', label: 'Classic' },
  { id: 'quick', label: 'Quick' },
  { id: 'master', label: 'Master' },
  { id: 'team', label: '2v2' },
] as const satisfies ReadonlyArray<{ id: LudoMode; label: string }>;
const LUDO_COUNTS = [2, 3, 4, 5, 6, 7, 8].map((n) => ({ id: n, label: String(n) }));

export const SoloLudo: React.FC = () => {
  const stage = useStage();
  const [ludoMode, setLudoMode] = useState<LudoMode>('classic');
  const [playerCount, setPlayerCount] = useState(4);
  const [opponent, setOpponent] = useState<VsMode>('bot');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [animating, setAnimating] = useState(false);
  const [finish, setFinish] = useState<'first' | 'places'>('first');
  const [exitOn, setExitOn] = useState<'six' | 'one-or-six'>('six');
  const vsBots = opponent === 'bot';

  const makeState = (mode: LudoMode, count: number, opp: VsMode): LudoState =>
    ludoModule.createInitialState(
      { ...ludoModule.defaultConfig, mode },
      {
        playerIds:
          opp === 'bot'
            ? ['You', ...Array.from({ length: count - 1 }, (_, i) => `Bot-${i + 1}`)]
            : Array.from({ length: count }, (_, i) => `Player ${i + 1}`),
        rng: browserRng,
        nowIso: nowIso(),
      },
    ).state;

  const [state, setState] = useState(() => makeState('classic', 4, 'bot'));
  const reset = ({ mode = ludoMode, count = playerCount, opp = opponent } = {}) => {
    const effectiveCount = mode === 'team' ? 4 : count;
    setLudoMode(mode);
    setPlayerCount(effectiveCount);
    setOpponent(opp);
    setAnimating(false);
    setState(makeState(mode, effectiveCount, opp));
  };

  const handleAnimatingChange = useCallback((busy: boolean) => setAnimating(busy), []);
  const racing = ludoMode === 'classic' || ludoMode === 'master';
  const isBotTurn = vsBots && !state.winnerPlayerId && state.currentTurnPlayerId.startsWith('Bot');
  const cfg = useMemo(() => ({ ...ludoModule.defaultConfig, mode: ludoMode, finish, exitOn }), [ludoMode, finish, exitOn]);

  // One bot action at a time, so every roll and hop is visible
  useEffect(() => {
    if (!isBotTurn || animating || !stage.active) return undefined;
    const delayMs = state.phase === 'roll' ? 420 : 480;
    const t = setTimeout(() => {
      const botId = state.currentTurnPlayerId;
      const act = ludoModule.getBotAction?.(state, botId, difficulty, cfg, browserRng);
      if (!act || !ludoModule.validateAction(state, botId, act, cfg).valid) return;
      setState(ludoModule.applyAction(state, botId, act, cfg, browserRng).state);
    }, delayMs);
    return () => clearTimeout(t);
  }, [isBotTurn, animating, stage.active, state, difficulty, cfg]);

  const runAction = (action: LudoAction) => {
    if (isBotTurn || animating || !stage.active) return;
    if (!ludoModule.validateAction(state, state.currentTurnPlayerId, action, cfg).valid) return;
    setState(ludoModule.applyAction(state, state.currentTurnPlayerId, action, cfg, browserRng).state);
  };

  const buildResult = (): MatchResult | null => {
    if (!state.winnerPlayerId || animating) return null;
    const { finishedPos } = getLudoGeometry(state.boardVariant ?? 'cross4');
    const home = (id: string) => state.tokens[id]!.filter((p) => p === finishedPos).length;
    const teams = state.mode === 'team' ? state.teams : undefined;
    const won = (id: string) => (teams ? teams[id] === state.winningTeam : id === state.winnerPlayerId);
    const standings = state.playerOrder
      .slice()
      .sort((a, b) => {
        if (won(a) !== won(b)) return won(a) ? -1 : 1;
        const ra = state.rankings.indexOf(a);
        const rb = state.rankings.indexOf(b);
        if (ra >= 0 || rb >= 0) return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb);
        return home(b) - home(a);
      })
      .map((id) => ({
        id,
        name: teams ? `${spaced(id)} (Team ${teams[id]! + 1})` : spaced(id),
        metric: `${home(id)}/${state.tokensPerPlayer} home`,
        isWinner: won(id),
      }));
    const base = versusResult(state.winnerPlayerId, vsBots, {
      standings,
      stats: [{ label: 'Total rolls', value: state.movesCount }],
    });
    if (!teams) return base;
    const headline = `Team ${state.winningTeam === 0 ? '1 (Red and Yellow)' : '2 (Green and Blue)'} wins!`;
    return { ...base, headline, kind: vsBots ? (won('You') ? 'win' : 'loss') : 'done' };
  };

  const modeLabel = LUDO_MODES.find((m) => m.id === ludoMode)!.label;
  return (
    <GameScreen
      variant={`${modeLabel}, ${playerCount} players${vsBots ? `, ${botLevelLabel(difficulty)}` : ''}`}
      sameDevice={!vsBots}
      myTurn={vsBots && !isBotTurn && !animating}
      status={state.winnerPlayerId ? 'Game over' : isBotTurn ? `${spaced(state.currentTurnPlayerId)} is playing` : vsBots ? 'Your turn' : `${spaced(state.currentTurnPlayerId)}'s turn`}
      setup={
        <>
          <StageOption label="Rules" options={LUDO_MODES} value={ludoMode} onChange={(mode) => reset({ mode })} />
          {ludoMode !== 'team' && (
            <StageOption label="Players" options={LUDO_COUNTS} value={playerCount} onChange={(count) => reset({ count })} />
          )}
          <VsModeOption value={opponent} onChange={(opp) => reset({ opp })} />
          {vsBots && <BotLevelOption value={difficulty} onChange={setDifficulty} />}
          <StageMore>
            <StageOption
              label="Leave the yard on"
              options={[{ id: 'six', label: 'A 6' }, { id: 'one-or-six', label: 'A 1 or a 6' }]}
              value={exitOn}
              onChange={setExitOn}
            />
            {racing && playerCount > 2 && (
              <StageOption
                label="Match ends"
                options={[{ id: 'first', label: 'First player home' }, { id: 'places', label: 'Play for places' }]}
                value={finish}
                onChange={setFinish}
              />
            )}
          </StageMore>
        </>
      }
      result={buildResult()}
      onRestart={() => reset()}
    >
      <LudoGameView
        state={state}
        playerName={spaced}
        myPlayerId={vsBots ? 'You' : undefined}
        canAct={stage.active && !state.winnerPlayerId && !isBotTurn && !animating}
        onAction={runAction}
        onAnimatingChange={handleAnimatingChange}
      />
    </GameScreen>
  );
};

/* --- Carrom --- */
const CARROM_STYLES = [
  { id: 'classic', label: 'Classic' },
  { id: 'freestyle', label: 'Free style' },
  { id: 'disc-pool', label: 'Disc pool' },
] as const satisfies ReadonlyArray<{ id: CarromGameStyle; label: string }>;
const BOARD_SPEEDS = [
  { id: 'slow', label: 'Slow' },
  { id: 'normal', label: 'Normal' },
  { id: 'fast', label: 'Fast' },
] as const satisfies ReadonlyArray<{ id: CarromBoardSpeed; label: string }>;

export const SoloCarrom: React.FC = () => {
  const stage = useStage();
  const [gameStyle, setGameStyle] = useState<CarromGameStyle>('classic');
  const [boardSpeed, setBoardSpeed] = useState<CarromBoardSpeed>('normal');
  const [mode, setMode] = useState<VsMode>('bot');
  const [count, setCount] = useState<2 | 4>(2);
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [animating, setAnimating] = useState(false);

  const makeState = (m: VsMode, st: CarromGameStyle, n: 2 | 4, speed: CarromBoardSpeed): CarromState =>
    carromModule.createInitialState(
      { ...carromModule.defaultConfig, gameStyle: st, boardSpeed: speed },
      {
        playerIds: Array.from({ length: n }, (_, i) => (m === 'local' ? `Player ${i + 1}` : i === 0 ? 'You' : n === 2 ? 'Bot' : i === 2 ? 'Bot partner' : `Bot ${(i + 1) / 2}`)),
        rng: browserRng,
        nowIso: nowIso(),
      },
    ).state;
  const [state, setState] = useState(() => makeState('bot', 'classic', 2, 'normal'));
  const reset = ({ m = mode, st = gameStyle, n = count, speed = boardSpeed } = {}) => {
    setMode(m);
    setGameStyle(st);
    setCount(n);
    setBoardSpeed(speed);
    setAnimating(false);
    setState(makeState(m, st, n, speed));
  };
  const handleAnimatingChange = useCallback((busy: boolean) => setAnimating(busy), []);
  const cfg = useMemo(() => ({ ...carromModule.defaultConfig, gameStyle, boardSpeed }), [gameStyle, boardSpeed]);
  const turn = state.currentTurnPlayerId;
  const isBotTurn = mode === 'bot' && !state.winnerPlayerId && turn !== 'You';

  // The board shows the bot sliding, aiming and drawing back before its shot plays
  useEffect(() => {
    if (!isBotTurn || animating || !stage.active) return undefined;
    const t = setTimeout(() => {
      const act = carromModule.getBotAction?.(state, turn, difficulty, cfg, browserRng);
      if (act) setState(carromModule.applyAction(state, turn, act, cfg, browserRng).state);
    }, 350);
    return () => clearTimeout(t);
  }, [isBotTurn, animating, stage.active, state, turn, difficulty, cfg]);

  const runAction = (action: CarromAction) => {
    if (isBotTurn || animating || !stage.active) return;
    if (!carromModule.validateAction(state, turn, action, cfg).valid) return;
    setState(carromModule.applyAction(state, turn, action, cfg, browserRng).state);
  };

  const styleLabel = CARROM_STYLES.find((s) => s.id === gameStyle)!.label;
  const winners = state.winnerPlayerIds;
  const won = mode === 'local' || winners.includes('You');
  const queenBy = state.queenOwner && winners.includes(state.queenOwner);
  return (
    <GameScreen
      variant={`${styleLabel}, ${mode === 'bot' ? botLevelLabel(difficulty) : 'pass and play'}`}
      sameDevice={mode === 'local'}
      myTurn={mode === 'bot' && !isBotTurn && !animating}
      status={animating ? 'Shot in play' : state.winnerPlayerId ? 'Board cleared' : isBotTurn ? `${turn}'s shot` : mode === 'bot' ? 'Your shot' : `${turn}'s shot`}
      setup={
        <>
          <StageOption label="Rules" options={CARROM_STYLES} value={gameStyle} onChange={(st) => reset({ st })} />
          <VsModeOption value={mode} onChange={(m) => reset({ m })} />
          <StageOption
            label="Players"
            options={[{ id: 2, label: 'One on one' }, { id: 4, label: gameStyle === 'freestyle' ? 'Four players' : 'Doubles' }]}
            value={count}
            onChange={(n) => reset({ n: n as 2 | 4 })}
          />
          {mode === 'bot' && <BotLevelOption value={difficulty} onChange={setDifficulty} />}
          <StageMore>
            <StageOption label="Board speed" options={BOARD_SPEEDS} value={boardSpeed} onChange={(speed) => reset({ speed })} />
          </StageMore>
        </>
      }
      result={
        state.winnerPlayerId && !animating
          ? versusResult(mode === 'bot' && won ? 'You' : state.winnerPlayerId, mode === 'bot', {
              subtitle:
                gameStyle === 'freestyle'
                  ? undefined
                  : `${winners.length > 1 ? `${winners.join(' and ')} take` : 'Worth'} ${state.boardPoints} point${state.boardPoints === 1 ? '' : 's'}${queenBy ? ', queen included' : ''}.`,
              standings: state.playerOrder
                .slice()
                .sort((a, b) => Number(winners.includes(b)) - Number(winners.includes(a)) || (state.scores[b] ?? 0) - (state.scores[a] ?? 0))
                .map((id) => ({
                  id,
                  name: id,
                  metric: gameStyle === 'freestyle' ? `${state.scores[id] ?? 0} pts` : `${state.scores[id] ?? 0} of 9`,
                  isWinner: winners.includes(id),
                })),
              stats: [{ label: 'Shots taken', value: state.shotsCount }],
            })
          : null
      }
      onRestart={() => reset()}
    >
      <CarromGameView
        state={state}
        playerName={(id) => id}
        myPlayerId={mode === 'bot' ? 'You' : undefined}
        canAct={stage.active && !state.winnerPlayerId && !isBotTurn && !animating}
        onAnimatingChange={handleAnimatingChange}
        onAction={runAction}
      />
    </GameScreen>
  );
};
