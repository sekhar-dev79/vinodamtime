import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarCheck, Lightbulb, Redo2, Undo2, Wand2 } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { MIND_LEVELS, seededSource, seedOf, type MindHint, type MindLevel } from '@vinodam/game-mind';
import { Button } from '@vinodam/ui';
import { doneToday, keepDaily, today } from '../../lib/daily';
import { GameScreen } from '../../stage/GameScreen';
import { useStage } from '../../stage/GameStage';
import type { LearnStep } from '../../stage/LearnPlayer';
import { StageOption } from '../../stage/StageOption';
import { formatTenths, StageTimer } from '../../stage/StageTimer';
import { browserRng } from '../solo/shared';
import { Lesson } from '../solo/SoloDuels';
import { makePuzzle } from './makePuzzle';
import type { MindDef } from './types';

const LEVEL_NAME: Record<MindLevel, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard', expert: 'Master' };
const NONE: ReadonlySet<number> = new Set();

interface LessonState<P, S> { p: P; s: S; look: number[]; done: boolean }

/** Plays a puzzle through with nothing but its own hints, so the lesson can never say one thing and do another */
function lessonOf<P, S>(def: MindDef<P, S>): Array<LearnStep<LessonState<P, S>>> {
  const p = def.make(def.lesson.level, seededSource(def.lesson.seed));
  let s = def.start(p);
  const steps: Array<LearnStep<LessonState<P, S>>> = [{ state: { p, s, look: [], done: false }, title: 'The rules', text: def.rules, ms: 3200 }];
  for (let i = 1; i < 90; i++) {
    const h = def.hint(p, s, []);
    if (!h) break;
    // First the reason on the board as it is, then the move it leads to
    steps.push({ state: { p, s, look: h.look, done: false }, title: `Step ${i}`, text: h.text, ms: 900 });
    s = h.state;
    const done = def.done(p, s);
    steps.push({ state: { p, s, look: [], done }, title: done ? 'Solved' : `Step ${i}`, text: done ? `${h.text} And that solves it.` : h.text, ms: 1000, sound: () => audioManager.playSfx(done ? 'complete' : 'letter') });
    if (done) break;
  }
  return steps;
}

export function MindGame<P, S>({ def }: { def: MindDef<P, S> }): React.ReactElement {
  const stage = useStage();
  const [params] = useSearchParams();
  const [daily, setDaily] = useState(params.has('daily'));
  const [level, setLevel] = useState<MindLevel>('medium');
  const [round, setRound] = useState(0);
  const [game, setGame] = useState<{ p: P; key: string } | null>(null);
  const [s, setS] = useState<S | null>(null);
  const [past, setPast] = useState<S[]>([]);
  const [future, setFuture] = useState<S[]>([]);
  const [hint, setHint] = useState<MindHint<S> | null>(null);
  const [hints, setHints] = useState(0);
  const [again, setAgain] = useState(false);
  const [auto, setAuto] = useState(false);
  const [note, setNote] = useState('');
  const [finalMs, setFinalMs] = useState(0);
  const [solved, setSolved] = useState(false);
  const [dailyDone, setDailyDone] = useState(() => doneToday()[def.id]);
  const seen = useRef(false);

  const clear = (first: S | null) => {
    setS(first);
    setPast([]);
    setFuture([]);
    setHint(null);
    setHints(0);
    setAuto(false);
    setNote('');
    setSolved(false);
  };

  const wanted = daily ? `daily-${today()}` : `${level}-${round}`;
  useEffect(() => {
    setGame(null);
    clear(null);
    seen.current = false;
    setAgain(Boolean(daily && doneToday()[def.id]));
    let live = true;
    void makePuzzle({ id: def.id, level: daily ? 'medium' : level, seed: daily ? seedOf(`${def.id} ${today()}`) : browserRng.int(0, 2 ** 31), seen: daily ? [] : def.seen?.() ?? [] }).then((made) => {
      if (!live) return;
      const p = made as P;
      setGame({ p, key: wanted });
      setS(def.start(p));
    });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, def]);

  useEffect(() => {
    if (stage.active) seen.current = true;
  }, [stage.active]);
  useEffect(() => {
    if (!note) return undefined;
    const t = setTimeout(() => setNote(''), 2600);
    return () => clearTimeout(t);
  }, [note]);

  const change = (next: S, same = false) => {
    if (!game || !s || solved || !stage.active || next === s) return;
    if (!same) setPast((h) => [...h, s]);
    setFuture([]);
    setHint(null);
    setNote('');
    setS(next);
    if (def.done(game.p, next)) {
      const ms = stage.clockMs();
      setFinalMs(ms);
      setSolved(true);
      setAuto(false);
      def.onSolved?.(game.p);
      if (daily && !again) keepDaily(def.id, hints ? '' : formatTenths(ms));
      audioManager.playSfx('winner');
    }
  };
  const think = () => (game && s ? def.hint(game.p, s, past) : null);
  const takeHint = (h: MindHint<S>) => {
    if (h.back) audioManager.playSfx('rub');
    else audioManager.playSfx('letter');
    // Going back several moves is a real step back, not one more on top
    const at = h.back ? past.indexOf(h.state) : -1;
    if (at >= 0) {
      setPast(past.slice(0, at));
      setFuture([]);
      setHint(null);
      setS(h.state);
    } else change(h.state);
  };
  const help = () => {
    audioManager.unlock();
    if (hint) { takeHint(hint); return; }
    const h = think();
    setHints((n) => n + 1);
    if (h) setHint(h);
    else setNote('Nothing more to say here');
  };

  // Watching it solve itself is a lesson, not a result
  const autoRef = useRef(() => {});
  autoRef.current = () => {
    if (hint) takeHint(hint);
    else { const h = think(); if (h) setHint(h); else setAuto(false); }
  };
  useEffect(() => {
    if (!auto || !stage.active || solved) return undefined;
    const t = setTimeout(() => autoRef.current(), hint ? 1100 : 260);
    return () => clearTimeout(t);
  }, [auto, stage.active, solved, hint, s]);

  const restart = () => {
    setDailyDone(doneToday()[def.id]);
    if (solved) {
      // A finished puzzle has no surprises left
      if (daily) setDaily(false);
      setRound((n) => n + 1);
      return;
    }
    if (seen.current) setAgain(true);
    if (game) clear(def.start(game.p));
  };

  const undo = () => { setFuture([s!, ...future]); setS(past[past.length - 1]!); setPast(past.slice(0, -1)); setHint(null); };
  const redo = () => { setPast([...past, s!]); setS(future[0]!); setFuture(future.slice(1)); setHint(null); };
  const look = useMemo(() => (hint ? new Set(hint.look) : NONE), [hint]);
  const lesson = useMemo(() => () => lessonOf(def), [def]);
  const { Board } = def;
  const playing = stage.active && !solved && Boolean(s);
  const variant = `${daily ? 'Daily' : LEVEL_NAME[level]}${hints ? ', with hints' : again ? ', again' : ''}`;

  return (
    <GameScreen
      variant={variant}
      status={solved ? 'Solved!' : game && s ? def.status(game.p, s) : 'Laying it out'}
      learn={(start) => (
        <Lesson
          make={lesson}
          onTry={start}
          render={(x: LessonState<P, S>) => <div className="vt-split-board mx-auto"><Board p={x.p} s={x.s} look={new Set(x.look)} active={false} done={x.done} onChange={() => {}} say={() => {}} /></div>}
        />
      )}
      setup={
        <>
          <StageOption label="Puzzle" options={[{ id: 'daily', label: "Today's puzzle" }, { id: 'new', label: 'A new one' }]} value={daily ? 'daily' : 'new'} onChange={(v) => setDaily(v === 'daily')} />
          {daily ? (
            <p className="flex items-center gap-2 px-1 text-sm font-semibold leading-snug text-[var(--vt-fg-muted)]">
              <CalendarCheck className="h-5 w-5 shrink-0 text-[var(--vt-primary)]" />
              {dailyDone !== undefined ? `Done today${dailyDone ? ` in ${dailyDone}` : ''}. A new one comes at midnight.` : 'The same one for everybody today. Your first time goes to the ranks.'}
            </p>
          ) : (
            <div>
              <StageOption label="Level" options={MIND_LEVELS.map((l) => ({ id: l, label: LEVEL_NAME[l] }))} value={level} onChange={setLevel} />
              <p className="mt-1.5 px-1 text-sm font-semibold text-[var(--vt-fg-muted)]">{def.levels[level]}</p>
            </div>
          )}
        </>
      }
      revealDelayMs={game && solved ? 900 : 700}
      result={
        solved && game
          ? {
              kind: hints ? 'done' : 'win',
              headline: def.headline?.(game.p) ?? (hints ? 'Solved, with a little help' : 'Solved!'),
              subtitle: daily ? `Today's puzzle in ${formatTenths(finalMs)}.` : hints ? 'Try the next one on your own.' : undefined,
              score: { value: Math.round(finalMs), label: formatTenths(finalMs), better: 'low' },
              stats: [{ label: 'Time', value: formatTenths(finalMs) }, { label: 'Moves', value: past.length }, ...(hints ? [{ label: 'Hints', value: hints }] : [])],
            }
          : null
      }
      onRestart={restart}
    >
      <div className="vt-split vt-mind">
        <div className="vt-split-board">
          {game && s ? <Board key={game.key} p={game.p} s={s} look={look} active={playing && !auto} done={solved} onChange={change} say={setNote} /> : <div className="vt-mb-board vt-mb-wait" role="status">Laying it out</div>}
        </div>
        <div className="vt-split-side space-y-2">
          <StageTimer />
          <p className="vt-mb-note" aria-live="polite">{note || hint?.text || (past.length === 0 && !solved ? def.tip : '')}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button size="sm" variant="secondary" disabled={!playing || auto || past.length === 0} onClick={undo}><Undo2 className="h-4 w-4" /> Undo</Button>
            <Button size="sm" variant="secondary" disabled={!playing || auto || future.length === 0} onClick={redo} aria-label="Redo"><Redo2 className="h-4 w-4" /></Button>
            <Button size="sm" variant={hint ? 'primary' : 'secondary'} disabled={!playing || auto} onClick={help}><Lightbulb className="h-4 w-4" /> {hint ? 'Do it' : 'Hint'}</Button>
            <Button size="sm" variant="secondary" disabled={!playing} onClick={() => { audioManager.unlock(); setHints((n) => n + (auto ? 0 : 1)); setAuto(!auto); }}><Wand2 className="h-4 w-4" /> {auto ? 'Stop' : 'Show me'}</Button>
          </div>
        </div>
      </div>
    </GameScreen>
  );
}
