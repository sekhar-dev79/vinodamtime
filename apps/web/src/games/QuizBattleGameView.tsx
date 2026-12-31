import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Heart, X } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { QUIZ_CATEGORY_NAMES, type QuizBattleAction, type QuizBattleState } from '@vinodam/game-quiz-battle';
import { Button, cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { RaceBar, raceTones } from './RaceBar';

type QuizThemeId = 'classic' | 'midnight' | 'royal' | 'mint';

const QUIZ_THEMES: Record<
  QuizThemeId,
  { label: string; swatch: string; isDark: boolean; cardBg: string; cardBorder: string; cardFg: string }
> = {
  classic: { label: 'Classic', swatch: '#FFFFFF', isDark: false, cardBg: 'var(--vt-bg)', cardBorder: 'var(--vt-border-strong)', cardFg: 'var(--vt-fg)' },
  midnight: { label: 'Midnight', swatch: '#0F172A', isDark: true, cardBg: '#0F172A', cardBorder: '#38BDF8', cardFg: '#F8FAFC' },
  royal: { label: 'Royal', swatch: '#581C87', isDark: true, cardBg: '#2E1065', cardBorder: '#FACC15', cardFg: '#FEFCE8' },
  mint: { label: 'Mint', swatch: '#0D9488', isDark: false, cardBg: '#F0FDFA', cardBorder: '#0F766E', cardFg: '#042F2E' },
};

const QUIZ_THEME_IDS = Object.keys(QUIZ_THEMES) as QuizThemeId[];
const QUIZ_THEME_OPTIONS = QUIZ_THEME_IDS.map((id) => ({
  id,
  label: QUIZ_THEMES[id].label,
  swatch: QUIZ_THEMES[id].swatch,
  isDark: QUIZ_THEMES[id].isDark,
}));

const LETTERS = ['A', 'B', 'C', 'D'] as const;
const LEVEL_NAME = ['Easy', 'Medium', 'Hard', 'Master'] as const;

export const TimeBar: React.FC<{ endsAt: number; seconds: number; now: () => number; urgent: boolean }> = ({ endsAt, seconds, now, urgent }) => {
  const [left, setLeft] = useState(seconds);
  const clock = useRef(now);
  clock.current = now;
  useEffect(() => {
    const sync = () => setLeft(Math.max(0, (endsAt - clock.current()) / 1000));
    sync();
    const t = setInterval(sync, 100);
    return () => clearInterval(t);
  }, [endsAt]);
  const whole = Math.ceil(left);
  useEffect(() => {
    if (urgent && whole > 0 && whole <= 5) audioManager.playSfx('tick', 1 + (5 - whole) * 0.08);
  }, [urgent, whole]);
  return (
    <div className="flex items-center gap-2" role="timer" aria-label={`${whole} seconds left`}>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-black/40">
        <div className="h-full origin-left rounded-full" style={{ transform: `scaleX(${Math.min(1, left / seconds)})`, transition: 'transform 100ms linear', background: urgent && left <= 5 ? '#FF5D5D' : 'var(--vt-primary)' }} />
      </div>
      <span className={cn('w-7 text-right font-display text-lg font-extrabold tabular-nums', urgent && left <= 5 ? 'text-[#FF9B9B]' : 'text-white')}>{whole}</span>
    </div>
  );
};

export interface QuizBattleGameViewProps {
  state: QuizBattleState;
  myPlayerId: string;
  playerName: (id: string) => string;
  /** The clock that `endsAt` is measured on */
  now: () => number;
  canAct: boolean;
  onAction: (action: QuizBattleAction) => void;
}

export const QuizBattleGameView: React.FC<QuizBattleGameViewProps> = ({ state, myPlayerId, playerName, now, canAct, onAction }) => {
  const [themeId, setThemeId] = useBoardTheme<QuizThemeId>('vt_quiz_theme_v1', QUIZ_THEME_IDS, 'classic');
  const pal = QUIZ_THEMES[themeId];
  const at = state.currentQuestionIndex;
  const q = state.questions[at]!;
  const answers = state.answers[at] ?? {};
  const mine = answers[myPlayerId];
  const open = state.phase === 'answering';
  const playing = state.playerOrder.includes(myPlayerId);
  const choosing = open && canAct && playing && mine === undefined;
  const half = state.halved[myPlayerId];
  const hidden = half?.q === at ? half.hide : [];
  const doubled = state.doubled[myPlayerId] === at;
  const tones = raceTones(state.playerOrder, myPlayerId);
  const gain = state.gains[myPlayerId] ?? 0;

  const heard = useRef(state.phase);
  useEffect(() => {
    if (state.phase === heard.current) return;
    heard.current = state.phase;
    if (state.phase === 'reveal') audioManager.playSfx(mine === q.correctIndex ? 'quiz-right' : 'quiz-wrong');
  }, [state.phase, mine, q.correctIndex]);

  const answer = (i: number) => {
    if (!choosing || hidden.includes(i)) return;
    audioManager.playSfx('quiz-pick');
    onAction({ type: 'answer', optionIndex: i });
  };
  const answerRef = useRef(answer);
  answerRef.current = answer;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const i = 'abcd1234'.indexOf(e.key.toLowerCase());
      if (i >= 0 && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) answerRef.current(i % 4);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const best = Math.max(...Object.values(state.scores));
  const shown = [...state.playerOrder].sort((a, b) => Number(b === myPlayerId) - Number(a === myPlayerId) || state.scores[b]! - state.scores[a]!).slice(0, 8);
  const lost = at + (open ? 0 : 1) - (state.correct[myPlayerId] ?? 0);
  const left = state.lives - lost;
  const streak = state.streaks[myPlayerId] ?? 0;

  return (
    <div className="vt-quiz">
      <BoardThemePills options={QUIZ_THEME_OPTIONS} value={themeId} onChange={setThemeId} compact label="Quiz card style" />
      <div className="vt-quiz-head space-y-2">
        <RaceBar
          racers={shown.map((id) => ({
            id, name: playerName(id), tone: tones[id]!, value: state.scores[id] ?? 0, leading: best > 0 && state.scores[id] === best,
            done: open && answers[id] !== undefined, note: !open && state.gains[id] ? (state.gains[id]! > 0 ? `+${state.gains[id]}` : state.gains[id]) : undefined,
          }))}
        />
        {state.endsAt !== null && state.phase !== 'finished' && <TimeBar key={`${at}${state.phase}`} endsAt={state.endsAt} seconds={open ? state.answerSeconds : state.revealSeconds} now={now} urgent={choosing} />}
        <div className="flex items-center justify-between gap-2 text-sm font-bold text-white">
          <span>{QUIZ_CATEGORY_NAMES[q.category]}{q.level && open ? <span className="vt-quiz-level" data-level={q.level}>{LEVEL_NAME[q.level - 1]}</span> : null}</span>
          {state.lives > 0 && (
            <span className="flex gap-1" role="img" aria-label={`${left} lives left`}>
              {Array.from({ length: state.lives }, (_, i) => <Heart key={i} className={cn('h-5 w-5', i < left ? 'fill-[#FF5D7A] text-[#FF5D7A]' : 'text-white/45')} />)}
            </span>
          )}
          <span className="tabular-nums">{streak > 1 ? `${streak} in a row, ` : ''}{state.scores[myPlayerId] ?? 0} points</span>
        </div>
      </div>

      <div key={at} className="vt-quiz-card vt-tile-pop" style={{ backgroundColor: pal.cardBg, borderColor: pal.cardBorder, color: pal.cardFg }}>
        <p className="font-display text-balance text-xl font-extrabold leading-snug sm:text-3xl">{q.prompt}</p>
        {doubled && <p className="mt-2 font-bold">This one counts double</p>}
      </div>

      <div className="vt-quiz-options">
        {q.options.map((text, i) => {
          const right = !open && q.correctIndex === i;
          const wrong = !open && mine === i && !right;
          const others = open ? [] : state.playerOrder.filter((id) => id !== myPlayerId && answers[id] === i);
          return (
            <button
              key={`${at}${i}`}
              type="button"
              disabled={!choosing || hidden.includes(i)}
              onClick={() => answer(i)}
              className={cn(
                'vt-quiz-option vt-solid',
                right ? 'vt-quiz-right' : wrong ? 'vt-quiz-wrong vt-shake' : mine === i && 'vt-quiz-mine',
                (hidden.includes(i) || (!open && !right && !wrong)) && 'opacity-45',
              )}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-black/30 text-sm font-extrabold">{right ? <Check className="h-5 w-5" /> : wrong ? <X className="h-5 w-5" /> : LETTERS[i]}</span>
              <span className={cn('flex-1 leading-snug', hidden.includes(i) && 'line-through')}>{text}</span>
              {others.length > 0 && (
                <span className="flex -space-x-1" role="img" aria-label={`Also picked by ${others.map(playerName).join(', ')}`}>
                  {others.slice(0, 4).map((id) => <span key={id} className="h-4 w-4 rounded-full border-2 border-white" style={{ background: tones[id] }} />)}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="vt-quiz-foot" aria-live="polite">
        {open ? (
          mine !== undefined ? (
            <p className="text-center font-bold text-white">Locked in. Waiting for the others.</p>
          ) : (
            playing && (
              <div className="flex justify-center gap-2">
                <Button size="sm" variant="secondary" disabled={!choosing || Boolean(half)} onClick={() => { audioManager.playSfx('quiz-help'); onAction({ type: 'halve' }); }}>Fifty-fifty</Button>
                <Button size="sm" variant="secondary" disabled={!choosing || state.doubled[myPlayerId] !== undefined} onClick={() => { audioManager.playSfx('quiz-help', 1.26); onAction({ type: 'double' }); }}>Double or drop</Button>
              </div>
            )
          )
        ) : (
          <div className="space-y-2.5">
            <p className="text-pretty text-center text-base font-semibold text-white">
              <strong className="text-[var(--vt-primary)]">{gain > 0 ? `+${gain}. ` : gain < 0 ? `${gain}. ` : mine === undefined && playing ? 'Time ran out. ' : ''}</strong>
              {q.fact}
            </p>
            {state.phase === 'reveal' && playing && (
              <Button className="w-full" disabled={!canAct || state.ready.includes(myPlayerId)} onClick={() => onAction({ type: 'next' })}>
                {state.ready.includes(myPlayerId) ? 'Waiting for the others' : at + 1 >= state.questions.length || (state.lives > 0 && left <= 0) ? 'See the result' : 'Next question'} <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
