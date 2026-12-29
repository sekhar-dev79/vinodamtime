import React, { useEffect, useRef, useState } from 'react';
import { Flame } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { COLOR_MISS_MS, COLOR_RUSH_MS, createColorRushPrompt, pointsFor, streakMultiplier, type ColorRushLevel } from '@vinodam/game-color-rush';
import { cn } from '@vinodam/ui';
import { GameScreen } from '../../stage/GameScreen';
import { useStage } from '../../stage/GameStage';
import { StageMore, StageOption } from '../../stage/StageOption';
import { browserRng } from './shared';

const LEVELS = [{ id: 'easy', label: 'Easy' }, { id: 'medium', label: 'Medium' }, { id: 'hard', label: 'Hard' }] as const;
const ABOUT: Record<ColorRushLevel, string> = {
  easy: 'Four colours. Answer with the colour of the ink.',
  medium: 'Five colours, and the word lies more often.',
  hard: 'The question changes between ink and word, and the buttons move.',
};
const LENGTHS = [{ id: 'rush', label: '45 seconds' }, { id: 'twenty', label: '20 signs, no rush' }] as const;

interface Answer {
  right: boolean;
  ms: number;
  fooled: boolean;
  agreed: boolean;
}

export const SoloColorRush: React.FC = () => {
  const stage = useStage();
  const [level, setLevel] = useState<ColorRushLevel>('medium');
  const [length, setLength] = useState<(typeof LENGTHS)[number]['id']>('rush');
  const [shapes, setShapes] = useState<'off' | 'on'>('off');
  const [prompt, setPrompt] = useState(() => createColorRushPrompt('medium', browserRng));
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [timeUp, setTimeUp] = useState(false);
  const [left, setLeft] = useState(COLOR_RUSH_MS);
  const shownAt = useRef(0);
  const right = answers.filter((a) => a.right).length;
  const misses = answers.length - right;
  const over = length === 'rush' ? timeUp : answers.length >= 20;

  const reset = ({ lv = level, len = length } = {}) => {
    setLevel(lv);
    setLength(len);
    setPrompt(createColorRushPrompt(lv, browserRng));
    setAnswers([]);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setTimeUp(false);
    setLeft(COLOR_RUSH_MS);
    shownAt.current = 0;
  };

  useEffect(() => {
    if (!stage.active || length !== 'rush' || over) return undefined;
    let lastSecond = 99;
    const tick = () => {
      const ms = Math.max(0, COLOR_RUSH_MS - misses * COLOR_MISS_MS - stage.clockMs());
      setLeft(ms);
      const second = Math.ceil(ms / 1000);
      if (second <= 5 && second < lastSecond && second > 0) audioManager.playSfx('tick');
      lastSecond = second;
      if (ms === 0) {
        audioManager.playSfx('complete');
        setTimeUp(true);
      }
    };
    tick();
    const t = setInterval(tick, 100);
    return () => clearInterval(t);
  }, [stage, stage.active, length, over, misses]);

  const choose = (id: string) => {
    if (over || !stage.active) return;
    const now = stage.clockMs();
    const ok = id === prompt.answer;
    const lure = prompt.rule === 'ink' ? prompt.word.id : prompt.ink.id;
    audioManager.playSfx(ok ? 'correct' : 'wrong', ok ? 1 + Math.min(streak, 20) * 0.02 : 1);
    if (ok) {
      setScore(score + pointsFor(streak));
      setStreak(streak + 1);
      setBestStreak(Math.max(bestStreak, streak + 1));
    } else setStreak(0);
    setAnswers([...answers, { right: ok, ms: now - shownAt.current, fooled: !ok && id === lure, agreed: prompt.word === prompt.ink }]);
    shownAt.current = now;
    setPrompt(createColorRushPrompt(level, browserRng, prompt));
  };
  const chooseRef = useRef(choose);
  chooseRef.current = choose;
  const optionsRef = useRef(prompt.options);
  optionsRef.current = prompt.options;
  useEffect(() => {
    if (!stage.active) return undefined;
    const onKey = (e: KeyboardEvent) => {
      const opt = optionsRef.current[Number(e.key) - 1];
      if (opt) chooseRef.current(opt.id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage.active]);

  const mean = (list: Answer[]) => (list.length ? list.reduce((s, a) => s + a.ms, 0) / list.length : 0);
  const correct = answers.filter((a) => a.right);
  const drag = Math.round(mean(correct.filter((a) => !a.agreed)) - mean(correct.filter((a) => a.agreed)));
  const fooled = answers.filter((a) => a.fooled).length;
  const last = answers[answers.length - 1];
  const times = streakMultiplier(streak);

  return (
    <GameScreen
      variant={`${LEVELS.find((l) => l.id === level)!.label}, ${length === 'rush' ? '45 seconds' : '20 signs'}${shapes === 'on' ? ', with shapes' : ''}`}
      showClock={false}
      status={over ? 'Time!' : length === 'rush' ? <span className="text-xl leading-none tabular-nums">{Math.ceil(left / 1000)}s</span> : `Sign ${answers.length + 1} of 20`}
      setup={
        <>
          <div>
            <StageOption label="Level" options={LEVELS} value={level} onChange={(lv) => reset({ lv })} />
            <p className="pt-1.5 text-sm font-semibold text-white/85">{ABOUT[level]}</p>
          </div>
          <StageOption label="Length" options={LENGTHS} value={length} onChange={(len) => reset({ len })} />
          <StageMore>
            <StageOption label="Colour-blind help: a shape for each colour" options={[{ id: 'off', label: 'Off' }, { id: 'on', label: 'On' }]} value={shapes} onChange={setShapes} />
          </StageMore>
        </>
      }
      revealDelayMs={600}
      result={
        over
          ? {
              kind: 'done',
              headline: `${score.toLocaleString()} points`,
              subtitle: fooled === 0 ? 'The signs never fooled you.' : `The ${level === 'hard' ? 'signs' : 'words'} fooled you ${fooled === 1 ? 'once' : `${fooled} times`}.`,
              score: { value: score, label: `${score.toLocaleString()} pts`, better: 'high' },
              stats: [
                { label: 'Right', value: `${right} of ${answers.length}` },
                { label: 'Best streak', value: bestStreak },
                { label: 'Each answer', value: `${(mean(answers) / 1000).toFixed(2)}s` },
                ...(drag > 0 ? [{ label: 'Slower when the word lied', value: `${(drag / 1000).toFixed(2)}s` }] : []),
              ],
            }
          : null
      }
      onRestart={() => reset()}
    >
      <div className="vt-rush mx-auto w-full max-w-xl text-center">
        <div className="vt-rush-sign">
          <div className="flex items-end justify-between gap-3 text-white">
            <p className="font-display text-3xl font-extrabold leading-none tabular-nums" aria-label={`${score} points`}>{score.toLocaleString()}</p>
            <p className={cn('flex items-center gap-1 rounded-full px-3 py-1 text-base font-extrabold tabular-nums', times > 1 ? 'bg-[#FFE66D] text-[#3B0764]' : 'bg-black/30')}>
              <Flame className="h-4 w-4" aria-hidden="true" /> {streak} <span key={times} className={cn(times > 1 && 'vt-tile-pop')}>×{times}</span>
            </p>
          </div>
          {length === 'rush' && (
            <div className="h-2.5 overflow-hidden rounded-full bg-black/35" aria-hidden="true">
              <div className={cn('h-full origin-left rounded-full transition-transform duration-100 ease-linear', left < 8000 ? 'bg-red-400' : 'bg-[var(--vt-primary)]')} style={{ transform: `scaleX(${left / COLOR_RUSH_MS})` }} />
            </div>
          )}
          <div
            className={cn('relative flex min-h-[min(200px,30dvh)] w-full flex-1 flex-col items-center justify-center rounded-3xl bg-white px-4 pt-10 shadow-2xl transition-shadow', last && (last.right ? 'vt-rush-ok' : 'vt-rush-no'))}
            key={`${answers.length}`}
          >
            <p className={cn('absolute left-1/2 top-3 w-max -translate-x-1/2 rounded-full px-4 py-1.5 text-base font-extrabold', prompt.rule === 'ink' ? 'bg-slate-900 text-white' : 'border-2 border-slate-900 bg-white text-slate-900')}>
              {prompt.rule === 'ink' ? 'What colour is the ink?' : 'What does the word say?'}
            </p>
            <p className="vt-tile-pop font-display font-extrabold leading-tight" style={{ fontSize: 'clamp(2.5rem, min(16vw, 15dvh), 6rem)', color: prompt.ink.hex }}>
              {prompt.word.label}{shapes === 'on' && <span className="ml-3 align-middle text-[0.7em]">{prompt.ink.shape}</span>}
            </p>
          </div>
        </div>
        <div className="vt-rush-keys" data-n={prompt.options.length}>
          {prompt.options.map((opt, i) => (
            <button
              key={opt.id}
              type="button"
              onPointerDown={() => choose(opt.id)}
              onClick={(e) => e.detail === 0 && choose(opt.id)}
              className="min-h-[60px] touch-none rounded-2xl border-2 border-white/50 text-xl font-extrabold text-white shadow-lg transition-transform [text-shadow:0_1px_2px_rgba(0,0,0,0.55)] active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white"
              style={{ backgroundColor: opt.hex }}
              aria-keyshortcuts={`${i + 1}`}
            >
              {shapes === 'on' && `${opt.shape} `}{opt.label}
            </button>
          ))}
        </div>
      </div>
    </GameScreen>
  );
};
