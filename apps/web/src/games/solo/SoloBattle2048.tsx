import React, { useState } from 'react';
import { Lightbulb, Undo2 } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { battle2048Module, choose2048Move, type Battle2048Action, type Battle2048Config, type Battle2048State, type Dir2048 } from '@vinodam/game-battle-2048';
import { Button } from '@vinodam/ui';
import { GameScreen } from '../../stage/GameScreen';
import { loadGameRecords } from '../../state/useProgress';
import { StageMore, StageOption } from '../../stage/StageOption';
import { Battle2048GameView } from '../Battle2048GameView';
import { BotLevelOption, botLevelLabel, browserRng, versusResult } from './shared';
import { around, RIVAL_OPTIONS, useSoloRace } from './useSoloRace';

const GOALS = [{ id: 512, label: '512' }, { id: 1024, label: '1024' }, { id: 2048, label: '2048' }, { id: 0, label: 'No end' }] as const;
const PACE = { easy: 1150, medium: 800, hard: 560, difficult: 420 };

export const SoloBattle2048: React.FC = () => {
  const race = useSoloRace(battle2048Module, battle2048Module.defaultConfig, (_s, _a, level) => around(PACE[level]));
  const { stage, cfg, rivals, level, state } = race;
  const [past, setPast] = useState<Battle2048State[]>([]);
  const [hint, setHint] = useState<Dir2048 | null>(null);
  const [helped, setHelped] = useState(false);
  /** The goal was reached: play on for a higher score, or stop there */
  const [after, setAfter] = useState<'ask' | 'on' | 'stop'>('ask');
  const reset = (o: Parameters<typeof race.reset>[0] = {}) => {
    setPast([]);
    setHint(null);
    setHelped(false);
    setAfter('ask');
    race.reset(o);
  };
  const set = (c: Partial<Battle2048Config>) => reset({ c: { ...cfg, ...c } });
  const mine = state.boards.You!;
  const goal = cfg.targetTile;
  const reached = goal > 0 && mine.maxTile >= goal;
  const asking = !rivals && mine.reachedTarget && after === 'ask';
  const over = rivals ? state.completed : after === 'stop' || (mine.done && !mine.reachedTarget);

  const play = (a: Battle2048Action) => {
    if (asking || over || !race.play(a)) return;
    setHint(null);
    if (!rivals) setPast((p) => [...p.slice(-49), state]);
  };
  const name = [goal ? `Goal ${goal}` : 'No end', ...(cfg.size === 5 ? ['5×5'] : []), ...(rivals ? [`${botLevelLabel(level)} bot`] : helped ? ['with help'] : [])].join(', ');
  const best = loadGameRecords()['battle-2048']?.best[name]?.value;
  const stats = [{ label: 'Score', value: mine.score.toLocaleString() }, { label: 'Biggest tile', value: mine.maxTile }, { label: 'Moves', value: mine.moves }];

  return (
    <GameScreen
      variant={name}
      status={over ? (reached ? `You made ${goal}!` : 'No moves left') : `${mine.moves} move${mine.moves === 1 ? '' : 's'}`}
      revealDelayMs={after === 'stop' ? 100 : 1500}
      setup={
        <>
          <StageOption label="Goal" options={GOALS} value={cfg.targetTile} onChange={(targetTile) => set({ targetTile })} />
          <StageOption label="Play" options={RIVAL_OPTIONS} value={rivals as 0 | 1} onChange={(n) => reset({ n })} />
          {rivals > 0 && <BotLevelOption value={level} onChange={(l) => reset({ l })} />}
          <StageMore><StageOption label="Board" options={[{ id: 4, label: '4×4' }, { id: 5, label: '5×5, easier' }]} value={cfg.size} onChange={(size) => set({ size: size as 4 | 5 })} /></StageMore>
        </>
      }
      result={
        !over
          ? null
          : rivals
            ? versusResult(state.winnerPlayerIds.length > 1 ? null : state.winnerPlayerIds[0]!, true, {
                stats,
                standings: ['You', 'Bot'].sort((a, b) => Number(state.winnerPlayerIds.includes(b)) - Number(state.winnerPlayerIds.includes(a))).map((id) => ({
                  id, name: id, metric: `${state.boards[id]!.score.toLocaleString()} points, biggest ${state.boards[id]!.maxTile}`, isWinner: state.winnerPlayerIds.includes(id),
                })),
              })
            : {
                kind: reached ? 'win' : goal ? 'loss' : 'done',
                headline: reached ? `You made ${mine.maxTile}!` : 'The board is full',
                subtitle: reached || !goal ? undefined : 'Keep your biggest tile in a corner and build towards it.',
                score: { value: mine.score, label: `${mine.score.toLocaleString()} points`, better: 'high' },
                stats,
              }
      }
      onRestart={() => reset()}
    >
      <Battle2048GameView
        state={state}
        myPlayerId="You"
        playerName={(id) => id}
        canAct={stage.active && !asking && !over}
        hint={hint}
        best={rivals ? undefined : best}
        onAction={play}
        overlay={
          asking && (
            <div className="vt-tile-pop space-y-3 text-center">
              <p className="vt-heading text-5xl font-extrabold text-white">{goal}!</p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  onClick={() => {
                    setAfter('on');
                    // From here on only a full board ends it
                    race.commit({ ...state, targetTile: 0, completed: false, winnerPlayerIds: [], boards: { You: { ...mine, done: false, reachedTarget: false } } });
                  }}
                >
                  Keep going
                </Button>
                <Button variant="secondary" onClick={() => setAfter('stop')}>Finish here</Button>
              </div>
            </div>
          )
        }
        tools={
          rivals === 0 && (
            <>
              <Button
                size="sm"
                variant="secondary"
                disabled={!stage.active || past.length === 0 || asking || over}
                onClick={() => {
                  race.commit(past[past.length - 1]!);
                  setPast(past.slice(0, -1));
                  setHint(null);
                  setHelped(true);
                  audioManager.playSfx('whoosh');
                }}
              >
                <Undo2 className="h-4 w-4" /> Undo
              </Button>
              <Button size="sm" variant="secondary" disabled={!stage.active || asking || over} onClick={() => { setHelped(true); setHint(choose2048Move(mine.grid, 'difficult', browserRng)); }}>
                <Lightbulb className="h-4 w-4" /> Hint
              </Button>
            </>
          )
        }
      />
    </GameScreen>
  );
};
