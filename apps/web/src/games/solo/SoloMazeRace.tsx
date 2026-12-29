import React, { useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { mazePath, mazeRaceModule, mazeRun, type MazeRaceConfig } from '@vinodam/game-maze-race';
import { Button } from '@vinodam/ui';
import { formatClock, GameScreen } from '../../stage/GameScreen';
import { StageMore, StageOption } from '../../stage/StageOption';
import { MazeRaceGameView } from '../MazeRaceGameView';
import { BotLevelOption, botLevelLabel, versusResult } from './shared';
import { RIVAL_OPTIONS, useSoloRace } from './useSoloRace';

const SIZES = [{ id: 9, label: 'Small' }, { id: 13, label: 'Medium' }, { id: 17, label: 'Large' }, { id: 21, label: 'Huge' }] as const;
const CELL_MS = { easy: 330, medium: 300, hard: 270, difficult: 300 };

export const SoloMazeRace: React.FC = () => {
  // A rival needs time for every cell it walks, and a moment to choose
  const race = useSoloRace(mazeRaceModule, { ...mazeRaceModule.defaultConfig, size: 13 } as MazeRaceConfig, (s, a, level) => {
    const id = s.playerOrder[1]!;
    return 260 + CELL_MS[level] * mazeRun(s.walls, s.size, s.positions[id]!, a.dir, s.goalIdx).length;
  });
  const { stage, cfg, rivals, level, state } = race;
  const [hint, setHint] = useState<number[]>([]);
  const [hints, setHints] = useState(0);
  const [finalMs, setFinalMs] = useState(0);
  const reset = (o: Parameters<typeof race.reset>[0] = {}) => {
    setHint([]);
    setHints(0);
    race.reset(o);
  };
  const set = (c: Partial<MazeRaceConfig>) => reset({ c: { ...cfg, ...c } });
  const over = state.winnerPlayerId !== null;
  const steps = state.steps.You!;
  const stats = [{ label: 'Time', value: formatClock(finalMs) }, { label: 'Your steps', value: steps }, { label: 'Shortest way', value: state.shortest }, ...(hints ? [{ label: 'Hints', value: hints }] : [])];
  const name = [SIZES.find((s) => s.id === cfg.size)!.label, ...(cfg.torch ? ['torchlight'] : []), ...(cfg.loops ? ['many ways'] : []), ...(rivals ? [`${botLevelLabel(level)} bot`] : hints ? ['with hints'] : [])].join(', ');

  return (
    <GameScreen
      variant={name}
      status={over ? (state.winnerPlayerId === 'You' ? 'You made it!' : 'The bot got there first') : `${steps} step${steps === 1 ? '' : 's'}`}
      revealDelayMs={1500}
      setup={
        <>
          <StageOption label="Maze" options={SIZES} value={cfg.size as 9} onChange={(size) => set({ size })} />
          <StageOption label="Light" options={[{ id: 'day', label: 'Whole maze' }, { id: 'torch', label: 'Torch only' }]} value={cfg.torch ? 'torch' : 'day'} onChange={(v) => set({ torch: v === 'torch' })} />
          <StageOption label="Play" options={RIVAL_OPTIONS} value={rivals as 0 | 1} onChange={(n) => reset({ n })} />
          {rivals > 0 && <BotLevelOption value={level} onChange={(l) => reset({ l })} />}
          <StageMore>
            <StageOption label="Ways to the flag" options={[{ id: 'one', label: 'Only one' }, { id: 'many', label: 'More than one' }]} value={cfg.loops ? 'many' : 'one'} onChange={(v) => set({ loops: v === 'many' })} />
          </StageMore>
        </>
      }
      result={
        !over
          ? null
          : rivals
            ? versusResult(state.winnerPlayerId, true, { stats: state.winnerPlayerId === 'You' ? stats : stats.slice(1) })
            : {
                kind: 'done',
                headline: steps === state.shortest ? 'The perfect way through!' : 'You found the flag!',
                score: { value: finalMs, label: formatClock(finalMs), better: 'low' },
                stats,
              }
      }
      onRestart={() => reset()}
    >
      <MazeRaceGameView
        key={race.match}
        state={state}
        myPlayerId="You"
        playerName={(id) => id}
        canAct={stage.active && !over}
        hint={hint}
        onAction={(a) => {
          if (!race.play(a)) return;
          setFinalMs(stage.clockMs());
          setHint([]);
        }}
        tools={
          <Button
            size="sm"
            variant="secondary"
            disabled={!stage.active || over}
            onClick={() => {
              setHint(mazePath(state.walls, state.size, state.positions.You!, state.goalIdx).slice(0, state.size));
              setHints(hints + 1);
            }}
          >
            <Lightbulb className="h-4 w-4" /> Show the way
          </Button>
        }
      />
    </GameScreen>
  );
};
