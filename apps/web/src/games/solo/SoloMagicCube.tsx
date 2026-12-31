import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, Lightbulb, RefreshCcw, Undo2, Wand2 } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import {
  cubeShape, guideCube, invertTurn, isCubeSolved, METHODS, nameTurn, parseMove, sameTurn, scrambleCube,
  type CubeMethod, type Face, type GuideStep, type LayerTurn,
} from '@vinodam/game-magic-cube';
import { Button } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../../components/BoardThemePills';
import { formatClock, GameScreen } from '../../stage/GameScreen';
import { StageOptions, useStage } from '../../stage/GameStage';
import { StageOption } from '../../stage/StageOption';
import { StageTimer } from '../../stage/StageTimer';
import { CUBE_SKINS, CubeView, type CubeHandle, type CubeSkinId } from '../cube/CubeView';
import { FormulaBook } from '../cube/FormulaBook';
import { cubeLesson, type CubeLessonState } from '../lessons/build';
import { browserRng } from './shared';
import { Lesson } from './SoloDuels';

const SKIN_IDS = Object.keys(CUBE_SKINS) as CubeSkinId[];
const SKIN_OPTIONS = SKIN_IDS.map((id) => ({ id, label: CUBE_SKINS[id].label, swatch: CUBE_SKINS[id].swatch, isDark: CUBE_SKINS[id].isDark }));
const SIZES = [{ id: 2, label: '2×2' }, { id: 3, label: '3×3' }, { id: 4, label: '4×4' }, { id: 5, label: '5×5' }] as const;
const MIXES = [{ id: 'few', label: '4 turns' }, { id: 'some', label: '10 turns' }, { id: 'full', label: 'Fully mixed' }] as const;
type Mix = (typeof MIXES)[number]['id'];
const WAYS = METHODS.filter((m) => m.n === 3).map((m) => ({ id: m.id, label: m.name }));
/** One step of the method, and how far into it we are */
interface Plan { step: GuideStep; all: LayerTurn[]; at: number }
const KEYS: Record<string, string> = { u: 'U', d: 'D', l: 'L', r: 'R', f: 'F', b: 'B' };

export const SoloMagicCube: React.FC = () => {
  const stage = useStage();
  const cube = useRef<CubeHandle>(null);
  const [skin, setSkin] = useBoardTheme<CubeSkinId>('vt_cube_skin_v1', SKIN_IDS, 'classic');
  const [n, setN] = useState(3);
  const [mix, setMix] = useState<Mix>('full');
  const mixed = (size: number, m: Mix): Face[] => {
    const shape = cubeShape(size);
    const length = m === 'few' ? 4 : m === 'some' ? 10 : [0, 0, 12, 24, 40, 60][size]!;
    for (;;) {
      let c = shape.solved();
      for (const t of scrambleCube(size, length, (a, b) => browserRng.int(a, b))) c = shape.turn(c, t);
      if (!isCubeSolved(size, c)) return c;
    }
  };
  const [stickers, setStickers] = useState(() => mixed(3, 'full'));
  const [turned, setTurned] = useState<{ turn: LayerTurn; key: number } | null>(null);
  const [past, setPast] = useState<LayerTurn[]>([]);
  const [moves, setMoves] = useState(0);
  const [hints, setHints] = useState(0);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [way, setWay] = useBoardTheme<CubeMethod>('vt_cube_method_v1', WAYS.map((w) => w.id), 'layers');
  const [book, setBook] = useState(false);
  /** A formula from the book, being done on this cube */
  const [queue, setQueue] = useState<LayerTurn[]>([]);
  const method: CubeMethod = n === 2 ? 'ortega' : way;
  const [auto, setAuto] = useState(false);
  const [finalMs, setFinalMs] = useState(0);
  const [over, setOver] = useState(false);

  const reset = ({ size = n, m = mix } = {}) => {
    setN(size);
    setMix(m);
    setStickers(mixed(size, m));
    setTurned(null);
    setPast([]);
    setMoves(0);
    setHints(0);
    setPlan(null);
    setQueue([]);
    setAuto(false);
    setOver(false);
    cube.current?.lookHome();
  };
  const turn = (t: LayerTurn, back = false) => {
    if (!stage.active || over) return;
    const next = cubeShape(n).turn(stickers, t);
    setStickers(next);
    setTurned((was) => ({ turn: t, key: (was?.key ?? 0) + 1 }));
    setPast((p) => (back ? p.slice(0, -1) : [...p, t]));
    setMoves((k) => k + (back ? 0 : 1));
    // Following the guide moves it on to the next turn. Anything else, and it has to look again.
    setPlan(plan && !back && sameTurn(plan.all[plan.at]!, t) && plan.at + 1 < plan.all.length ? { ...plan, at: plan.at + 1 } : null);
    if (isCubeSolved(n, next)) {
      setFinalMs(stage.clockMs());
      setOver(true);
      setAuto(false);
      setPlan(null);
    }
  };
  const turnRef = useRef(turn);
  turnRef.current = turn;

  const canHelp = n <= 3;
  const think = (): Plan | null => {
    const [step] = guideCube(n as 2 | 3, stickers, method);
    return step ? { step, all: [...step.setup, ...step.moves], at: 0 } : null;
  };
  useEffect(() => { setPlan(null); }, [method]);
  // Letting it solve itself is a way to see how, not a result
  useEffect(() => {
    if (!auto || !stage.active || over) return undefined;
    const t = setTimeout(() => {
      const p = plan ?? think();
      if (!p) return;
      if (!plan) setPlan(p);
      else turnRef.current(p.all[p.at]!);
      // Long enough to read what a new step is for
    }, plan ? (plan.at === 0 ? 1500 : 380) : 60);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, stage.active, over, stickers, plan]);

  useEffect(() => {
    if (!queue.length || !stage.active || over) return undefined;
    const t = setTimeout(() => { turnRef.current(queue[0]!); setQueue((q) => q.slice(1)); }, 330);
    return () => clearTimeout(t);
  }, [queue, stage.active, over]);

  useEffect(() => {
    if (!stage.active || book) return undefined;
    const onKey = (e: KeyboardEvent) => {
      const face = KEYS[e.key.toLowerCase()];
      if (!face || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      // F also means full screen and is taken by the stage, so only with Shift or after a turn has been made
      e.stopPropagation();
      turnRef.current(parseMove(face + (e.shiftKey ? "'" : ''), n));
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [stage.active, n, book]);

  const next = plan?.all[plan.at] ?? null;
  const helped = hints > 0;
  const lesson = useMemo(() => () => cubeLesson(n === 2 ? 2 : 3, method), [n, method]);
  return (
    <GameScreen
      variant={`${n}×${n}, ${MIXES.find((x) => x.id === mix)!.label.toLowerCase()}${helped ? ', with help' : ''}`}
      status={over ? 'Solved!' : `${moves} ${moves === 1 ? 'turn' : 'turns'}`}
      learn={(start) => <Lesson make={lesson} onTry={start} render={(s: CubeLessonState) => <CubeView n={n === 2 ? 2 : 3} stickers={s.stickers} turned={s.turned} skin={skin} canTurn={false} turnMs={330} />} />}
      setup={
        <>
          <StageOption label="Cube" options={SIZES} value={n as 2 | 3 | 4 | 5} onChange={(size) => reset({ size })} />
          <StageOption label="Mixed with" options={MIXES} value={mix} onChange={(m) => reset({ m })} />
          {n === 3 && <StageOption label="Method for hints and the lesson" options={WAYS} value={way} onChange={setWay} />}
          <button type="button" onClick={() => setBook(true)} className="vt-stage-learn">
            <BookOpen className="h-6 w-6 shrink-0 text-[var(--vt-primary)]" />
            <span><span className="block font-extrabold text-white">Formulas</span> Every method with its steps, all formulas, each one shown on a cube</span>
          </button>
        </>
      }
      revealDelayMs={700}
      result={over ? {
        kind: helped ? 'done' : 'win',
        headline: helped ? 'Solved, with a little help' : 'You solved it!',
        subtitle: helped ? 'Try the next one on your own.' : undefined,
        score: { value: finalMs, label: formatClock(finalMs), better: 'low' },
        stats: [{ label: 'Time', value: formatClock(finalMs) }, { label: 'Turns', value: moves }, ...(helped ? [{ label: 'Hints', value: hints }] : [])],
      } : null}
      onRestart={() => reset()}
    >
      {book && createPortal(
        <FormulaBook
          skin={skin}
          n={n}
          start={n === 2 ? 'ortega' : n > 3 ? 'big' : way}
          onClose={() => setBook(false)}
          onUse={stage.active && !over ? (list) => { setBook(false); setHints((k) => k + 1); setPlan(null); cube.current?.lookHome(); setQueue(list); } : undefined}
        />, document.querySelector('.vt-stage') ?? document.body)}
      {n === 3 && stage.phase !== 'title' && <StageOptions><StageOption label="Method for hints" options={WAYS} value={way} onChange={setWay} /></StageOptions>}
      <BoardThemePills options={SKIN_OPTIONS} value={skin} onChange={setSkin} label="Cube colours" noun="Colours" />
      <div className="vt-split">
        <div className="vt-split-board"><CubeView ref={cube} n={n} stickers={stickers} turned={turned} skin={skin} hint={next} zooms canTurn={stage.active && !over && !auto && queue.length === 0} onTurn={(t) => turn(t)} /></div>
        <div className="vt-split-side space-y-2">
          <StageTimer />
          {plan && next ? (
            <div className="vt-guide space-y-2" aria-live="polite">
              <p className="text-center font-extrabold leading-tight text-[var(--vt-primary)]">{plan.step.title}{plan.step.formula ? `: ${plan.step.formula.name}` : ''}</p>
              <p className="text-balance text-center text-sm font-semibold leading-snug text-white">{plan.step.text}</p>
              <p className="vt-alg">{plan.all.map((t, i) => <span key={i} data-setup={i < plan.step.setup.length || undefined} data-on={i === plan.at || undefined} data-past={i < plan.at || undefined}>{nameTurn(t, n)}</span>)}</p>
            </div>
          ) : <p className="min-h-[2.75rem] text-balance text-center text-[0.9375rem] font-bold leading-snug text-white" aria-live="polite">{moves === 0 ? 'Drag on the cube to turn a layer. Drag beside it to look round, pinch to come closer' : ''}</p>}
          <div className="flex flex-wrap justify-center gap-2">
            <Button size="sm" variant="secondary" disabled={!stage.active || over || auto || past.length === 0} onClick={() => turn(invertTurn(past[past.length - 1]!), true)}><Undo2 className="h-4 w-4" /> Undo</Button>
            <Button size="sm" variant="secondary" onClick={() => cube.current?.lookHome()}><RefreshCcw className="h-4 w-4" /> View</Button>
            {canHelp && (
              <>
                <Button size="sm" variant="secondary" disabled={!stage.active || over || auto} onClick={() => { audioManager.unlock(); if (next) turn(next); else { setHints(hints + 1); setPlan(think()); } }}><Lightbulb className="h-4 w-4" /> {next ? 'Next turn' : 'Hint'}</Button>
                <Button size="sm" variant="secondary" disabled={!stage.active || over} onClick={() => { audioManager.unlock(); setHints(hints + 1); setAuto(!auto); }}><Wand2 className="h-4 w-4" /> {auto ? 'Stop' : 'Show me'}</Button>
              </>
            )}
            <Button size="sm" variant="secondary" disabled={over} onClick={() => { audioManager.unlock(); setAuto(false); setBook(true); }}><BookOpen className="h-4 w-4" /> Formulas</Button>
          </div>
        </div>
      </div>
    </GameScreen>
  );
};
