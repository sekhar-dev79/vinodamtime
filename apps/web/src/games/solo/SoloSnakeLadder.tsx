import React, { useCallback, useEffect, useState } from 'react';
import { snakeLadderModule, type SnakeLadderConfig, type SnakeLadderState } from '@vinodam/game-snake-and-ladder';
import { GameScreen } from '../../stage/GameScreen';
import { useStage } from '../../stage/GameStage';
import { StageMore, StageOption } from '../../stage/StageOption';
import { SnakeLadderGameView } from '../SnakeLadderGameView';
import { browserRng, nowIso, versusResult, VsModeOption, type VsMode } from './shared';

const COUNTS = [2, 3, 4, 5, 6].map((n) => ({ id: n, label: String(n) }));
const BOARDS = [{ id: 'classic', label: 'Classic' }, { id: 'towers', label: 'Big swings' }, { id: 'surprise', label: 'New each time' }] as const;

export const SoloSnakeLadder: React.FC = () => {
  const stage = useStage();
  const [mode, setMode] = useState<VsMode>('bot');
  const [count, setCount] = useState(2);
  const [cfg, setCfg] = useState<SnakeLadderConfig>(snakeLadderModule.defaultConfig);
  const [animating, setAnimating] = useState(false);
  const makeState = (m: VsMode, n: number, c: SnakeLadderConfig): SnakeLadderState =>
    snakeLadderModule.createInitialState(c, {
      playerIds: Array.from({ length: n }, (_, i) => (m === 'local' ? `Player ${i + 1}` : i === 0 ? 'You' : n === 2 ? 'Bot' : `Bot ${i}`)),
      rng: browserRng,
      nowIso: nowIso(),
    }).state;
  const [state, setState] = useState(() => makeState('bot', 2, cfg));
  const reset = ({ m = mode, n = count, c = cfg } = {}) => {
    setMode(m);
    setCount(n);
    setCfg(c);
    setAnimating(false);
    setState(makeState(m, n, c));
  };
  const rule = (part: Partial<SnakeLadderConfig>) => reset({ c: { ...cfg, ...part } });
  const handleAnimatingChange = useCallback((busy: boolean) => setAnimating(busy), []);

  const turn = state.currentTurnPlayerId;
  const over = Boolean(state.winnerPlayerId);
  const isBotTurn = mode === 'bot' && !over && turn !== 'You';
  const roll = useCallback(() => {
    setState((s) => (s.winnerPlayerId ? s : snakeLadderModule.applyAction(s, s.currentTurnPlayerId, { type: 'roll' }, cfg, browserRng).state));
  }, [cfg]);

  useEffect(() => {
    if (!isBotTurn || animating || !stage.active) return undefined;
    const t = setTimeout(roll, count > 3 ? 220 : 420);
    return () => clearTimeout(t);
  }, [isBotTurn, animating, stage.active, state, roll, count]);

  return (
    <GameScreen
      variant={`${BOARDS.find((b) => b.id === cfg.board)!.label}, ${count} players`}
      sameDevice={mode === 'local'}
      myTurn={mode === 'bot' && !isBotTurn && !animating}
      status={over && !animating ? 'Square 100!' : animating ? 'On the move' : isBotTurn ? `${turn} is rolling` : mode === 'bot' ? 'Your roll' : `${turn} to roll`}
      setup={
        <>
          <VsModeOption value={mode} onChange={(m) => reset({ m })} />
          <StageOption label="Players" options={COUNTS} value={count} onChange={(n) => reset({ n })} />
          <StageOption label="Snakes and ladders" options={BOARDS} value={cfg.board} onChange={(board) => rule({ board })} />
          <StageMore>
            <StageOption
              label="Rolling past 100"
              options={[{ id: 'stay', label: 'Stay' }, { id: 'bounce', label: 'Count back' }, { id: 'finish', label: 'Finish' }]}
              value={cfg.overshoot}
              onChange={(v) => rule({ overshoot: v as SnakeLadderConfig['overshoot'] })}
            />
            <StageOption
              label="Start on"
              options={[{ id: 'any', label: 'Any roll' }, { id: 'six', label: 'A six' }]}
              value={cfg.startOn}
              onChange={(v) => rule({ startOn: v as SnakeLadderConfig['startOn'] })}
            />
            <StageOption
              label="A six"
              options={[{ id: 'yes', label: 'Rolls again' }, { id: 'no', label: 'Is just a six' }]}
              value={cfg.bonusOnSix ? 'yes' : 'no'}
              onChange={(v) => rule({ bonusOnSix: v === 'yes' })}
            />
          </StageMore>
        </>
      }
      result={
        over && !animating
          ? versusResult(state.winnerPlayerId, mode === 'bot', {
              subtitle: 'First to square 100.',
              standings: state.playerOrder
                .slice()
                .sort((a, b) => state.positions[b]! - state.positions[a]!)
                .map((id) => ({ id, name: id, metric: `Square ${state.positions[id]}`, isWinner: id === state.winnerPlayerId })),
              stats: [
                { label: 'Rolls', value: state.movesCount },
                { label: mode === 'bot' ? 'Your ladders' : 'Ladders', value: mode === 'bot' ? state.climbs.You! : Object.values(state.climbs).reduce((a, b) => a + b, 0) },
                { label: mode === 'bot' ? 'Your snakes' : 'Snakes', value: mode === 'bot' ? state.slides.You! : Object.values(state.slides).reduce((a, b) => a + b, 0) },
              ],
            })
          : null
      }
      onRestart={() => reset()}
    >
      <SnakeLadderGameView
        state={state}
        playerName={(id) => id}
        myPlayerId={mode === 'bot' ? 'You' : undefined}
        canAct={stage.active && !over && !isBotTurn && !animating}
        onAction={roll}
        onAnimatingChange={handleAnimatingChange}
      />
    </GameScreen>
  );
};
