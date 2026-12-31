import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ashtaChammaModule, goalOf, type AshtaChammaAction, type AshtaChammaConfig, type AshtaChammaState } from '@vinodam/game-ashta-chamma';
import { GameScreen } from '../../stage/GameScreen';
import { useStage } from '../../stage/GameStage';
import { StageMore, StageOption } from '../../stage/StageOption';
import { AshtaChammaGameView } from '../AshtaChammaGameView';
import { ashtaLesson } from '../lessons/ashta';
import { BotLevelOption, botLevelLabel, browserRng, nowIso, versusResult, VsModeOption, type BotDifficulty, type VsMode } from './shared';
import { Lesson } from './SoloDuels';

const COUNTS = [2, 3, 4].map((n) => ({ id: n, label: String(n) }));
const SIZES = [{ id: 5, label: '5×5, four shells' }, { id: 7, label: '7×7, six shells' }] as const;

/** Fewer pawns with more people, so that a game stays about ten minutes long. The house rules can change it. */
const fair = (size: number, players: number): number => (players === 2 ? (size === 7 ? 3 : 4) : players === 3 ? 3 : 2);

export const SoloAshtaChamma: React.FC = () => {
  const stage = useStage();
  const [mode, setMode] = useState<VsMode>('bot');
  const [count, setCount] = useState(2);
  const [level, setLevel] = useState<BotDifficulty>('medium');
  const [cfg, setCfg] = useState<AshtaChammaConfig>(ashtaChammaModule.defaultConfig);
  const [animating, setAnimating] = useState(false);
  const make = (m: VsMode, n: number, c: AshtaChammaConfig): AshtaChammaState =>
    ashtaChammaModule.createInitialState(c, { playerIds: Array.from({ length: n }, (_, i) => (m === 'local' ? `Player ${i + 1}` : i === 0 ? 'You' : n === 2 ? 'Bot' : `Bot ${i}`)), rng: browserRng, nowIso: nowIso() }).state;
  const [state, setState] = useState(() => make('bot', 2, cfg));
  const reset = ({ m = mode, n = count, c = cfg } = {}) => {
    setMode(m);
    setCount(n);
    setCfg(c);
    setAnimating(false);
    setState(make(m, n, c));
  };
  const rule = (part: Partial<AshtaChammaConfig>) => reset({ c: { ...cfg, ...part } });
  const onBusy = useCallback((b: boolean) => setAnimating(b), []);
  const turn = state.currentTurnPlayerId;
  const over = Boolean(state.winnerPlayerId);
  const isBot = mode === 'bot' && !over && turn !== 'You';

  useEffect(() => {
    if (!isBot || animating || !stage.active) return undefined;
    const t = setTimeout(() => {
      const a = ashtaChammaModule.getBotAction!(state, turn, level, cfg, browserRng);
      if (a) setState(ashtaChammaModule.applyAction(state, turn, a, cfg, browserRng).state);
    }, state.phase === 'throw' ? 320 : 380);
    return () => clearTimeout(t);
  }, [isBot, animating, stage.active, state, turn, level, cfg]);
  const act = (a: AshtaChammaAction) => {
    if (isBot || animating || !stage.active || !ashtaChammaModule.validateAction(state, turn, a, cfg).valid) return;
    setState(ashtaChammaModule.applyAction(state, turn, a, cfg, browserRng).state);
  };
  const lesson = useMemo(() => () => ashtaLesson(295), []);
  const goal = goalOf(state.size);
  const home = (id: string) => state.pawns[id]!.filter((x) => x === goal).length;
  return (
    <GameScreen
      variant={`${cfg.size}×${cfg.size}, ${count} players${mode === 'bot' ? `, ${botLevelLabel(level)}` : ''}`}
      sameDevice={mode === 'local'}
      myTurn={mode === 'bot' && !isBot && !animating}
      status={over && !animating ? 'All home!' : isBot ? `${turn} is playing` : mode === 'bot' ? 'Your turn' : `${turn}'s turn`}
      learn={(start) => <Lesson make={lesson} onTry={start} render={(s: AshtaChammaState) => <div className="mx-auto w-full max-w-[min(100%,calc(var(--vt-vh,100dvh)-330px))]"><AshtaChammaGameView state={s} playerName={(id) => id} canAct={false} onAction={() => {}} bare /></div>} />}
      setup={
        <>
          <VsModeOption value={mode} onChange={(m) => reset({ m })} />
          <StageOption label="Players" options={COUNTS} value={count} onChange={(n) => reset({ n, c: { ...cfg, pawns: fair(cfg.size, n) } })} />
          {mode === 'bot' && <BotLevelOption value={level} onChange={setLevel} />}
          <StageOption label="Board" options={SIZES} value={cfg.size} onChange={(size) => rule({ size, pawns: fair(size, count) })} />
          <StageMore label="House rules">
            <StageOption label="Pawns each" options={[2, 3, 4, 6].map((n) => ({ id: n, label: String(n) }))} value={cfg.pawns} onChange={(pawns) => rule({ pawns })} />
            <StageOption label="At the start" options={[{ id: 'ready', label: 'All pawns are ready' }, { id: 'called', label: 'Chamma or ashta calls them in' }]} value={cfg.start} onChange={(start) => rule({ start: start as AshtaChammaConfig['start'] })} />
            <StageOption label="Into the inner squares" options={[{ id: 'after-hit', label: 'After your first hit' }, { id: 'open', label: 'Always open' }]} value={cfg.inner} onChange={(inner) => rule({ inner: inner as AshtaChammaConfig['inner'] })} />
            <StageOption label="Two pawns together" options={[{ id: 'no', label: 'Can be hit' }, { id: 'yes', label: 'Are safe from one' }]} value={cfg.pairs ? 'yes' : 'no'} onChange={(v) => rule({ pairs: v === 'yes' })} />
          </StageMore>
        </>
      }
      result={over && !animating ? versusResult(state.winnerPlayerId, mode === 'bot', {
        subtitle: 'First to bring every pawn to the middle.',
        standings: state.playerOrder.slice().sort((a, b) => home(b) - home(a) || Number(b === state.winnerPlayerId) - Number(a === state.winnerPlayerId)).map((id) => ({ id, name: id, metric: `${home(id)} of ${state.pawns[id]!.length} home`, isWinner: id === state.winnerPlayerId })),
        stats: [{ label: mode === 'bot' ? 'Your hits' : 'Hits', value: mode === 'bot' ? state.hits.You! : Object.values(state.hits).reduce((a, b) => a + b, 0) }],
      }) : null}
      onRestart={() => reset()}
    >
      <AshtaChammaGameView state={state} playerName={(id) => id} myPlayerId={mode === 'bot' ? 'You' : undefined} canAct={stage.active && !over && !isBot && !animating} onAction={act} onAnimatingChange={onBusy} />
    </GameScreen>
  );
};
