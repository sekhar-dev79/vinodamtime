import React, { useMemo, useState } from 'react';
import { Lightbulb, Undo2 } from 'lucide-react';
import type { GameModule } from '@vinodam/game-engine';
import { lastCardModule, type LastCardConfig, type LastCardState } from '@vinodam/game-last-card';
import { MORRIS_BOARD_IDS, MORRIS_BOARDS, morrisEndText, morrisModule, type MorrisConfig } from '@vinodam/game-morris';
import { poolModule, type PoolConfig, type PoolState } from '@vinodam/game-pool';
import { countDiscs, reversiModule, type ReversiConfig } from '@vinodam/game-reversi';
import { vamanaModule, type VamanaConfig, type VamanaState } from '@vinodam/game-vamana';
import { Button } from '@vinodam/ui';
import { formatClock, GameScreen } from '../../stage/GameScreen';
import { useStage } from '../../stage/GameStage';
import { LearnPlayer } from '../../stage/LearnPlayer';
import { StageMore, StageOption } from '../../stage/StageOption';
import { LastCardGameView } from '../LastCardGameView';
import { lastCardLesson, morrisLesson, poolLesson, reversiLesson, vamanaLesson } from '../lessons/build';
import { MorrisGameView } from '../MorrisGameView';
import { PoolGameView, shotMs } from '../PoolGameView';
import { ReversiGameView } from '../ReversiGameView';
import { sowMs, VamanaGameView } from '../VamanaGameView';
import { BotLevelOption, botLevelLabel, versusResult, VsModeOption, type VsMode } from './shared';
import { useTable } from './useTable';

const two = (m: VsMode, o: 'you' | 'bot') => (m === 'local' ? ['Player 1', 'Player 2'] : o === 'you' ? ['You', 'Bot'] : ['Bot', 'You']);
const OPENERS = [{ id: 'you', label: 'You' }, { id: 'bot', label: 'The bot' }] as const;
const id = (x: string) => x;
const noop = () => {};

type Table = Pick<ReturnType<typeof useTable>, 'mode' | 'difficulty' | 'canUndo' | 'undo' | 'canAct' | 'showHint' | 'isBotTurn' | 'over'> & { state: { currentTurnPlayerId: string } };
const Tools: React.FC<{ t: Table; hint?: boolean; undo?: boolean }> = ({ t, hint = true, undo = true }) => (
  <>
    {undo && <Button size="sm" variant="secondary" disabled={!t.canUndo} onClick={t.undo}><Undo2 className="h-4 w-4" /> Undo</Button>}
    {hint && <Button size="sm" variant="secondary" disabled={!t.canAct} onClick={t.showHint}><Lightbulb className="h-4 w-4" /> Hint</Button>}
  </>
);
const statusOf = (t: Table) => (t.over ? 'Game over' : t.isBotTurn ? `${t.state.currentTurnPlayerId.replace('-', ' ')} is thinking` : t.mode === 'bot' ? 'Your turn' : `${t.state.currentTurnPlayerId}'s turn`);
const levelOf = (t: Table) => (t.mode === 'bot' ? botLevelLabel(t.difficulty) : 'pass and play');

/* Nine Men's Morris */

const BOARDS = MORRIS_BOARD_IDS.map((b) => ({ id: b, label: MORRIS_BOARDS[b].name.replace("men's", 'men') }));
export const SoloMorris: React.FC = () => {
  const t = useTable(morrisModule, morrisModule.defaultConfig as MorrisConfig, { seats: two, botPause: (s) => (s.taking ? 900 : 700) });
  const set = (c: Partial<MorrisConfig>) => t.reset({ c: { ...t.cfg, ...c } });
  const lesson = useMemo(() => morrisLesson, []);
  return (
    <GameScreen
      variant={`${MORRIS_BOARDS[t.cfg.board].name}, ${levelOf(t)}`}
      sameDevice={t.mode === 'local'}
      myTurn={t.mode === 'bot' && t.canAct}
      status={!t.over && t.state.taking && t.canAct ? 'Take a man' : statusOf(t)}
      learn={(start) => <Lesson make={lesson} onTry={start} render={(s) => <MorrisGameView state={s} playerName={id} canAct={false} bare onAction={noop} />} />}
      setup={
        <>
          <VsModeOption value={t.mode} onChange={(m) => t.reset({ m })} />
          {t.mode === 'bot' && <BotLevelOption value={t.difficulty} onChange={t.setDifficulty} />}
          <StageOption label="Board" options={BOARDS} value={t.cfg.board} onChange={(board) => set({ board })} />
          <StageMore>
            {t.mode === 'bot' && <StageOption label="Who opens" options={OPENERS} value={t.opener} onChange={(o) => t.reset({ o })} />}
            <StageOption label="With three men left" options={[{ id: 'fly', label: 'Fly anywhere' }, { id: 'slide', label: 'Keep sliding' }]} value={t.cfg.flying ? 'fly' : 'slide'} onChange={(v) => set({ flying: v === 'fly' })} />
          </StageMore>
        </>
      }
      result={t.over ? versusResult(t.state.winnerPlayerId, t.mode === 'bot', { subtitle: morrisEndText(t.state, id), stats: [{ label: 'Moves', value: t.state.moves }, { label: 'Men taken', value: `${t.state.lost[1]} and ${t.state.lost[0]}` }] }) : null}
      onRestart={() => t.reset()}
    >
      <MorrisGameView state={t.state} playerName={id} myPlayerId={t.mode === 'bot' ? 'You' : undefined} canAct={t.canAct} botThinking={t.isBotTurn} hint={t.hint} tools={<Tools t={t} />} onAction={(a) => (a.type === 'resign' ? t.resign(a) : t.play(a))} />
    </GameScreen>
  );
};

/** Builds the steps only when somebody opens the lesson */
export function Lesson<S>({ make, render, onTry, tryLabel }: { make: () => ReadonlyArray<import('../../stage/LearnPlayer').LearnStep<S>>; render: (s: S) => React.ReactNode; onTry: () => void; tryLabel?: string }): React.ReactElement {
  const [steps] = useState(make);
  return <LearnPlayer steps={steps} render={(step) => render(step.state)} onTry={onTry} tryLabel={tryLabel} />;
}

/* Reversi */

export const SoloReversi: React.FC = () => {
  const t = useTable(reversiModule, reversiModule.defaultConfig as ReversiConfig, { seats: two, botPause: (s) => 650 + Math.min(700, (s.last?.flipped.length ?? 0) * 60) });
  const [d, l] = [countDiscs(t.state.cells, 0), countDiscs(t.state.cells, 1)];
  return (
    <GameScreen
      variant={`${t.cfg.size}×${t.cfg.size}, ${levelOf(t)}`}
      sameDevice={t.mode === 'local'}
      myTurn={t.mode === 'bot' && t.canAct}
      status={statusOf(t)}
      learn={(start) => <Lesson make={reversiLesson} onTry={start} render={(s) => <ReversiGameView state={s} playerName={id} canAct={false} bare onAction={noop} />} />}
      setup={
        <>
          <VsModeOption value={t.mode} onChange={(m) => t.reset({ m })} />
          {t.mode === 'bot' && <BotLevelOption value={t.difficulty} onChange={t.setDifficulty} />}
          <StageOption label="Board" options={[{ id: 6, label: '6×6, quick' }, { id: 8, label: '8×8' }, { id: 10, label: '10×10' }]} value={t.cfg.size} onChange={(size) => t.reset({ c: { size: size as 6 | 8 | 10 } })} />
          {t.mode === 'bot' && <StageMore><StageOption label="Who opens" options={OPENERS} value={t.opener} onChange={(o) => t.reset({ o })} /></StageMore>}
        </>
      }
      revealDelayMs={1500}
      result={t.over ? versusResult(t.state.winnerPlayerId, t.mode === 'bot', { subtitle: t.state.resigned ? 'The game was given up.' : `${Math.max(d, l)} discs to ${Math.min(d, l)}.`, stats: [{ label: 'Dark', value: d }, { label: 'Light', value: l }] }) : null}
      onRestart={() => t.reset()}
    >
      <ReversiGameView state={t.state} playerName={id} myPlayerId={t.mode === 'bot' ? 'You' : undefined} canAct={t.canAct} botThinking={t.isBotTurn} hint={t.hint} tools={<Tools t={t} />} onAction={(a) => (a.type === 'resign' ? t.resign(a) : t.play(a))} />
    </GameScreen>
  );
};

/* Vamana Guntalu */

export const SoloVamana: React.FC = () => {
  const t = useTable(vamanaModule, vamanaModule.defaultConfig as VamanaConfig, { seats: two, botPause: (s) => (s.roundResult ? sowMs(s) + 2600 : sowMs(s) + 650) });
  const [busy, setBusy] = useState(false);
  const set = (c: Partial<VamanaConfig>) => t.reset({ c: { ...t.cfg, ...c } });
  const { store } = t.state;
  return (
    <GameScreen
      variant={`${t.cfg.rules === 'kalah' ? 'Kalah' : 'Vamana Guntalu'}, ${levelOf(t)}`}
      sameDevice={t.mode === 'local'}
      myTurn={t.mode === 'bot' && t.canAct && !busy}
      status={busy ? 'Sowing' : statusOf(t)}
      learn={(start) => <Lesson make={() => vamanaLesson(sowMs)} onTry={start} render={(s: VamanaState) => <VamanaGameView state={s} playerName={id} myPlayerId="You" canAct={false} bare onAction={noop} />} />}
      setup={
        <>
          <VsModeOption value={t.mode} onChange={(m) => t.reset({ m })} />
          {t.mode === 'bot' && <BotLevelOption value={t.difficulty} onChange={t.setDifficulty} />}
          <StageOption label="Rules" options={[{ id: 'vamana', label: 'Vamana Guntalu' }, { id: 'kalah', label: 'Kalah, with stores' }]} value={t.cfg.rules} onChange={(rules) => set({ rules, seeds: rules === 'kalah' ? 4 : 5 })} />
          <StageOption label="Seeds in each pit" options={[4, 5, 6].map((n) => ({ id: n, label: String(n) }))} value={t.cfg.seeds} onChange={(seeds) => set({ seeds })} />
          <StageMore>
            {t.cfg.rules === 'vamana' && (
              <>
                <StageOption label="Rounds" options={[{ id: 1, label: 'One' }, { id: 3, label: 'Up to three' }]} value={t.cfg.rounds} onChange={(rounds) => set({ rounds })} />
                <StageOption label="A pit that reaches four" options={[{ id: 'yes', label: 'Goes to its owner' }, { id: 'no', label: 'Stays' }]} value={t.cfg.fours ? 'yes' : 'no'} onChange={(v) => set({ fours: v === 'yes' })} />
              </>
            )}
            {t.mode === 'bot' && <StageOption label="Who opens" options={OPENERS} value={t.opener} onChange={(o) => t.reset({ o })} />}
          </StageMore>
        </>
      }
      revealDelayMs={sowMs(t.state) + 700}
      result={t.over ? versusResult(t.state.winnerPlayerId, t.mode === 'bot', { subtitle: t.state.resigned ? 'The game was given up.' : `${Math.max(...store)} seeds to ${Math.min(...store)}.`, stats: [{ label: 'Turns', value: t.state.moves }] }) : null}
      onRestart={() => t.reset()}
    >
      <VamanaGameView state={t.state} playerName={id} myPlayerId={t.mode === 'bot' ? 'You' : undefined} canAct={t.canAct} botThinking={t.isBotTurn} hint={t.hint} tools={<Tools t={t} />} onBusy={setBusy} onAction={(a) => (a.type === 'resign' ? t.resign(a) : t.play(a))} />
    </GameScreen>
  );
};

/* Last Card */

const NAMES = ['Bot-Asha', 'Bot-Ravi', 'Bot-Meera', 'Bot-Kabir', 'Bot-Tara'];
const say = (x: string) => x.replace('Bot-', '');
export const SoloLastCard: React.FC = () => {
  const [count, setCount] = useState(4);
  const stage = useStage();
  const seats = (m: VsMode) => (m === 'local' ? Array.from({ length: count }, (_, i) => `Player ${i + 1}`) : ['You', ...NAMES.slice(0, count - 1)]);
  const t = useTable(lastCardModule as GameModule<LastCardConfig, LastCardState, import('@vinodam/game-last-card').LastCardAction>, lastCardModule.defaultConfig, { seats, botPause: (s) => (s.roundResult ? 3400 : s.events.some((e) => e.kind !== 'play') ? 1700 : 1150) });
  const [seen, setSeen] = useState<string | null>(null);
  const set = (c: Partial<LastCardConfig>) => t.reset({ c: { ...t.cfg, ...c } });
  const turn = t.state.currentTurnPlayerId;
  // On a shared phone nobody sees a hand before its owner says so
  const cover = t.mode === 'local' && !t.over && stage.active && seen !== `${turn}` && !t.state.roundResult;
  const s = t.state;
  const left = s.playerOrder.filter((p) => p !== s.winnerPlayerId).map((p) => `${say(p)} ${s.counts[p]}`).join(', ');
  return (
    <GameScreen
      variant={`${count} players, ${levelOf(t)}`}
      sameDevice={t.mode === 'local'}
      myTurn={t.mode === 'bot' && t.canAct && !s.roundResult}
      status={s.roundResult ? `Round ${s.round} done` : t.over ? 'Game over' : t.mode === 'bot' && !t.isBotTurn ? 'Your turn' : `${say(turn)}'s turn`}
      learn={(start) => <Lesson make={lastCardLesson} onTry={start} render={(st: LastCardState) => <LastCardGameView state={st} playerName={id} myPlayerId="You" canAct={false} bare onAction={noop} />} />}
      setup={
        <>
          <VsModeOption value={t.mode} onChange={(m) => t.reset({ m })} />
          <StageOption label="Players" options={[2, 3, 4, 5, 6].map((n) => ({ id: n, label: String(n) }))} value={count} onChange={(n) => setCount(n)} />
          {t.mode === 'bot' && <BotLevelOption value={t.difficulty} onChange={t.setDifficulty} />}
          <StageOption label="Match" options={[{ id: 0, label: 'One round' }, { id: 200, label: 'To 200' }, { id: 500, label: 'To 500' }]} value={t.cfg.target} onChange={(v) => set({ target: v as 0 | 200 | 500 })} />
          <StageMore label="House rules">
            <StageOption label="Plus cards" options={[{ id: 'no', label: 'Are drawn at once' }, { id: 'yes', label: 'Can be answered' }]} value={t.cfg.stacking ? 'yes' : 'no'} onChange={(v) => set({ stacking: v === 'yes' })} />
            <StageOption label="Sevens and zeros" options={[{ id: 'no', label: 'Plain numbers' }, { id: 'yes', label: 'Swap hands' }]} value={t.cfg.sevenZero ? 'yes' : 'no'} onChange={(v) => set({ sevenZero: v === 'yes' })} />
            <StageOption label="Calling your last card" options={[{ id: 'yes', label: 'Or draw two' }, { id: 'no', label: 'Not needed' }]} value={t.cfg.callRule ? 'yes' : 'no'} onChange={(v) => set({ callRule: v === 'yes' })} />
          </StageMore>
        </>
      }
      revealDelayMs={1200}
      result={t.over ? versusResult(s.winnerPlayerId && say(s.winnerPlayerId), t.mode === 'bot', {
        subtitle: t.cfg.target ? undefined : `Cards left: ${left}.`,
        standings: t.cfg.target ? [...s.playerOrder].sort((a, b) => s.scores[b]! - s.scores[a]!).map((p) => ({ id: p, name: say(p), metric: `${s.scores[p]} points`, isWinner: p === s.winnerPlayerId })) : undefined,
        stats: t.cfg.target ? [{ label: 'Rounds', value: s.round }] : [{ label: 'Points', value: s.scores[s.winnerPlayerId!]! }],
      }) : null}
      onRestart={() => { setSeen(null); t.reset(); }}
    >
      {cover ? (
        <div className="vt-lc-cover">
          <p className="vt-heading text-3xl font-extrabold text-white">{turn}</p>
          <p className="font-semibold text-white/80">Pass the phone. Nobody else should look.</p>
          <Button size="lg" onClick={() => setSeen(turn)}>Show my cards</Button>
        </div>
      ) : (
        <LastCardGameView state={s} playerName={say} myPlayerId={t.mode === 'bot' ? 'You' : turn} canAct={t.canAct} hint={t.hint} tools={t.mode === 'bot' && !s.roundResult && !t.over ? <Tools t={t} undo={false} /> : undefined} onAction={(a) => t.play(a)} />
      )}
    </GameScreen>
  );
};

/* 8 Ball Pool */

export const SoloPool: React.FC = () => {
  const stage = useStage();
  const [finalMs, setFinalMs] = useState(0);
  const [busy, setBusy] = useState(false);
  const t = useTable(poolModule, poolModule.defaultConfig as PoolConfig, { seats: (m, o) => two(m, o), botPause: (s) => shotMs(s) + (s.last ? 1100 : 900) });
  const set = (c: Partial<PoolConfig>) => t.reset({ c: { ...t.cfg, ...c } });
  const alone = t.cfg.rules === 'clear';
  const s = t.state;
  const name = { eight: 'Eight ball', nine: 'Nine ball', clear: 'Clear the table' }[t.cfg.rules];
  return (
    <GameScreen
      variant={alone ? name : `${name}, ${levelOf(t)}`}
      sameDevice={!alone && t.mode === 'local'}
      myTurn={t.mode === 'bot' && t.canAct && !busy}
      status={t.over ? 'Game over' : busy ? 'Balls are rolling' : alone ? `${s.balls.filter((b) => b.n > 0 && !b.potted).length} balls left` : statusOf(t)}
      learn={(start) => <Lesson make={() => poolLesson(shotMs)} onTry={start} render={(st: PoolState) => <PoolGameView state={st} playerName={id} myPlayerId="You" canAct={false} bare onAction={noop} />} />}
      setup={
        <>
          <StageOption label="Game" options={[{ id: 'eight', label: 'Eight ball' }, { id: 'nine', label: 'Nine ball' }, { id: 'clear', label: 'Alone, on time' }]} value={t.cfg.rules} onChange={(rules) => set({ rules })} />
          {!alone && <VsModeOption value={t.mode} onChange={(m) => t.reset({ m })} />}
          {!alone && t.mode === 'bot' && <BotLevelOption value={t.difficulty} onChange={t.setDifficulty} />}
          {!alone && (
            <StageMore>
              {t.cfg.rules === 'eight' && <StageOption label="The eight" options={[{ id: 'any', label: 'Any pocket' }, { id: 'call', label: 'Name the pocket' }]} value={t.cfg.callEight ? 'call' : 'any'} onChange={(v) => set({ callEight: v === 'call' })} />}
              {t.mode === 'bot' && <StageOption label="Who breaks" options={OPENERS} value={t.opener} onChange={(o) => t.reset({ o })} />}
            </StageMore>
          )}
        </>
      }
      revealDelayMs={shotMs(s) + 500}
      result={
        !t.over ? null
        : alone ? { kind: 'done', headline: 'Table cleared!', score: { value: finalMs, label: formatClock(finalMs), better: 'low' }, stats: [{ label: 'Time', value: formatClock(finalMs) }, { label: 'Shots', value: s.shots }] }
        : versusResult(s.winnerPlayerId, t.mode === 'bot', { subtitle: s.resigned ? 'The game was given up.' : s.last?.text, stats: [{ label: 'Shots', value: s.shots }] })
      }
      onRestart={() => t.reset()}
    >
      <PoolGameView
        state={s}
        playerName={id}
        myPlayerId={alone ? 'Player 1' : t.mode === 'bot' ? 'You' : undefined}
        canAct={t.canAct}
        botThinking={t.isBotTurn}
        onBusy={setBusy}
        onAction={(a) => {
          if (a.type === 'resign') { t.resign(a); return; }
          if (alone) setFinalMs(stage.clockMs());
          t.play(a);
        }}
      />
    </GameScreen>
  );
};
