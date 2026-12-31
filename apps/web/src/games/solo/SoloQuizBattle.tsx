import React from 'react';
import { QUIZ_CATEGORY_NAMES, quizBattleModule, type QuizBattleConfig, type QuizLevel } from '@vinodam/game-quiz-battle';
import { GameScreen } from '../../stage/GameScreen';
import { StageMore, StageOption } from '../../stage/StageOption';
import { QuizBattleGameView } from '../QuizBattleGameView';
import { SubjectPicker } from './SubjectPicker';
import { BotLevelOption, botLevelLabel, versusResult } from './shared';
import { useSoloRace } from './useSoloRace';

const LEVELS = [{ id: 'mixed', label: 'Getting harder' }, { id: 'easy', label: 'Easy' }, { id: 'medium', label: 'Medium' }, { id: 'hard', label: 'Hard' }, { id: 'master', label: 'Master' }] as const satisfies ReadonlyArray<{ id: QuizLevel; label: string }>;
const LENGTHS = [{ id: 6, label: '6' }, { id: 10, label: '10' }, { id: 15, label: '15' }, { id: 60, label: 'Until three misses' }] as const;
const TIMES = [{ id: 20, label: '20 seconds' }, { id: 10, label: '10 seconds' }, { id: 0, label: 'No limit' }] as const;
const RIVALS = [{ id: 0, label: 'None' }, { id: 1, label: 'One bot' }, { id: 3, label: 'Three bots' }] as const;

const SEEN_KEY = 'vt_quiz_seen_v1';
const loadSeen = (): string[] => {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};
/** Remembers the last questions asked, so a new round starts with ones you have not met lately */
const saveSeen = (ids: string[]) => {
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...new Set([...ids, ...loadSeen()])].slice(0, 400)));
  } catch { /* private mode: questions may repeat sooner */ }
};
const FIRST: QuizBattleConfig = { ...quizBattleModule.defaultConfig, revealSeconds: 0 };

export const SoloQuizBattle: React.FC = () => {
  const race = useSoloRace(quizBattleModule, FIRST, (s, a) => (a.type === 'next' ? 250 : (0.12 + Math.random() * 0.5) * (s.answerSeconds || 14) * 1000));
  const { stage, cfg, rivals, level, state } = race;
  const reset = (o: { c?: QuizBattleConfig; n?: number; l?: typeof level } = {}) => race.reset({ ...o, c: { ...(o.c ?? cfg), seen: loadSeen() } });
  const set = (c: Partial<QuizBattleConfig>) => reset({ c: { ...cfg, ...c } });
  const survival = cfg.lives > 0;
  const score = state.scores.You ?? 0;
  const correct = state.correct.You ?? 0;
  const asked = state.currentQuestionIndex + 1;
  const over = state.phase === 'finished';
  const details = {
    stats: [{ label: 'Right answers', value: `${correct} of ${asked}` }, { label: 'Points', value: score }],
    score: rivals ? undefined : { value: score, label: `${score} points`, better: 'high' as const },
  };
  const name = [QUIZ_CATEGORY_NAMES[cfg.category], LEVELS.find((l) => l.id === cfg.level)!.label.toLowerCase(), survival ? 'three lives' : `${cfg.questionCount} questions`, ...(cfg.answerSeconds === 20 ? [] : [cfg.answerSeconds ? '10 seconds' : 'no limit']), ...(rivals ? [`${rivals === 1 ? 'a' : 'three'} ${botLevelLabel(level)} bot${rivals === 1 ? '' : 's'}`] : [])].join(', ');

  return (
    <GameScreen
      variant={name}
      status={over ? 'That is the quiz!' : survival ? `Question ${asked}` : `Question ${asked} of ${state.questions.length}`}
      setup={
        <>
          <SubjectPicker value={cfg.category} onChange={(category) => set({ category })} />
          <StageOption label="How hard are the questions?" options={LEVELS} value={cfg.level} onChange={(l) => set({ level: l })} />
          <StageOption label="Questions" options={LENGTHS} value={cfg.questionCount as 6} onChange={(questionCount) => set({ questionCount, lives: (questionCount as number) === 60 ? 3 : 0 })} />
          <StageOption label="Rivals" options={RIVALS} value={rivals as 0} onChange={(n) => reset({ n })} />
          {rivals > 0 && <BotLevelOption label="How good are the bots?" value={level} onChange={(l) => reset({ l })} />}
          <StageMore><StageOption label="Time to answer" options={TIMES} value={cfg.answerSeconds as 20} onChange={(answerSeconds) => set({ answerSeconds })} /></StageMore>
        </>
      }
      revealDelayMs={300}
      result={
        !over
          ? null
          : rivals
            ? {
                ...versusResult(state.winnerPlayerIds.length > 1 && state.winnerPlayerIds.includes('You') ? null : state.winnerPlayerIds[0]!, true, details),
                standings: state.playerOrder.slice().sort((a, b) => state.scores[b]! - state.scores[a]!).map((id) => ({ id, name: id, metric: `${state.scores[id]} points`, isWinner: state.winnerPlayerIds.includes(id) })),
              }
            : { ...details, kind: 'done', headline: correct === asked ? 'A perfect round!' : survival ? `${correct} right before the third miss` : `${correct} of ${asked} right` }
      }
      onRestart={() => reset()}
    >
      <QuizBattleGameView
        state={state}
        myPlayerId="You"
        playerName={(id) => id}
        now={stage.clockMs}
        canAct={stage.active}
        onAction={(a) => {
          if (race.play(a) && a.type === 'answer') saveSeen([state.questions[state.currentQuestionIndex]!.id]);
        }}
      />
    </GameScreen>
  );
};
