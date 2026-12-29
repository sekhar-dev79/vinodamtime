import React, { useEffect, useRef } from 'react';
import { ArrowRight, CheckCircle2, Trophy, XCircle } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import type { QuizBattleAction, QuizBattleState } from '@vinodam/game-quiz-battle';
import { Badge, Button, cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { useOptionalStage } from '../stage/GameStage';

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

export interface QuizBattleGameViewProps {
  state: QuizBattleState;
  myPlayerId: string;
  isHost: boolean;
  playerName: (id: string) => string;
  onAction: (action: QuizBattleAction) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export const QuizBattleGameView: React.FC<QuizBattleGameViewProps> = ({
  state,
  myPlayerId,
  isHost,
  playerName,
  onAction,
}) => {
  const [themeId, setThemeId] = useBoardTheme<QuizThemeId>('vt_quiz_theme_v1', QUIZ_THEME_IDS, 'classic');
  const pal = QUIZ_THEMES[themeId];
  const onStage = useOptionalStage() !== null;
  const qIdx = state.currentQuestionIndex;
  const q = state.questions[qIdx];
  const roundAnswers = state.answers[qIdx] ?? {};
  const myChoice = roundAnswers[myPlayerId];
  const isReveal = state.phase === 'reveal';
  const isFinished = state.phase === 'finished';
  const prevPhaseRef = useRef(state.phase);

  useEffect(() => {
    if (state.phase === prevPhaseRef.current) return;
    prevPhaseRef.current = state.phase;
    if (state.phase === 'finished') {
      audioManager.playSfx('winner');
    } else if (state.phase === 'reveal') {
      const right = q && myChoice === q.correctIndex;
      audioManager.playSfx(right ? 'correct' : 'wrong');
    }
  }, [state.phase, q, myChoice]);

  const ranked = state.playerOrder
    .slice()
    .sort((a, b) => (state.scores[b] ?? 0) - (state.scores[a] ?? 0));

  if (isFinished) {
    return (
      <div className="flex flex-col items-center gap-4 w-full max-w-[460px] mx-auto">
        <Trophy className="h-12 w-12 text-amber-500" />
        <h2 className="vt-heading text-2xl font-extrabold text-center">Quiz Complete!</h2>
        <div className="w-full space-y-2">
          {ranked.map((pid, idx) => (
            <div
              key={pid}
              className={cn(
                'flex items-center justify-between rounded-2xl border p-3 text-sm',
                idx === 0 ? 'border-amber-500 bg-amber-500/15 font-extrabold' : 'border-[var(--vt-border)] bg-[var(--vt-bg)] font-bold',
              )}
            >
              <span>#{idx + 1} · {playerName(pid)}</span>
              <span className="tabular-nums text-[var(--vt-primary)]">{state.scores[pid] ?? 0} pts</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!q) return null;

  const answeredCount = Object.keys(roundAnswers).length;

  return (
    <div className="flex flex-col items-center gap-3 mx-auto w-full max-w-[640px]">
      <BoardThemePills
        options={QUIZ_THEME_OPTIONS}
        value={themeId}
        onChange={setThemeId}
        compact
        label="Quiz card style"
      />

      {/* Progress & Category */}
      <div className="w-full flex items-center justify-between gap-2">
        {!onStage && <Badge tone="primary">Q {qIdx + 1} / {state.questions.length}</Badge>}
        <Badge tone="neutral" className="capitalize">{q.category}</Badge>
        <Badge tone="accent">{state.scores[myPlayerId] ?? 0} pts</Badge>
      </div>

      {/* Question Card */}
      <div
        className="w-full rounded-3xl border-2 px-5 py-[min(1.75rem,4dvh)] text-center space-y-2 shadow-2xl sm:px-8 sm:py-[min(2.5rem,5dvh)]"
        style={{ backgroundColor: pal.cardBg, borderColor: pal.cardBorder, color: pal.cardFg }}
      >
        <p className="font-display text-balance text-xl font-extrabold leading-snug sm:text-3xl">{q.prompt}</p>
        {!isReveal && state.playerOrder.length > 1 && (
          <p className="text-xs opacity-75">
            {answeredCount}/{state.playerOrder.length} answered
          </p>
        )}
      </div>

      {/* Options */}
      <div className="grid gap-2.5 sm:grid-cols-2 w-full">
        {q.options.map((opt, idx) => {
          const picked = myChoice === idx;
          const isCorrect = isReveal && q.correctIndex === idx;
          const isWrongPick = isReveal && picked && q.correctIndex !== idx;
          return (
            <button
              key={idx}
              type="button"
              disabled={isReveal || myChoice !== undefined}
              onClick={() => onAction({ type: 'answer', optionIndex: idx })}
              className={cn(
                'flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left text-base font-bold transition-colors duration-150 min-h-[60px]',
                isCorrect
                  ? 'border-emerald-600 bg-emerald-500/20 text-emerald-900 dark:text-emerald-100'
                  : isWrongPick
                    ? 'border-[#DC2626] bg-red-500/15 text-[#991B1B] dark:text-red-200'
                    : picked
                      ? 'border-[var(--vt-primary)] bg-[var(--vt-primary)]/15'
                      : 'border-[var(--vt-border-strong)] bg-[var(--vt-surface)] hover:border-[var(--vt-primary)]',
              )}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--vt-surface-muted)] text-xs font-extrabold">
                {OPTION_LETTERS[idx]}
              </span>
              <span className="flex-1 leading-snug">{opt}</span>
              {isCorrect && <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />}
              {isWrongPick && <XCircle className="h-5 w-5 text-[#DC2626] shrink-0" />}
            </button>
          );
        })}
      </div>

      {/* Reveal Fact & Next Button */}
      {isReveal && (
        <div className="w-full rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 space-y-2">
          <p className="text-xs sm:text-sm font-semibold text-emerald-900 dark:text-emerald-100">
            {q.fact}
          </p>
          {(isHost || state.playerOrder.length === 1) && (
            <Button size="md" className="w-full" onClick={() => onAction({ type: 'next' })}>
              {qIdx + 1 >= state.questions.length ? 'Show Final Scores' : 'Next Question'} <ArrowRight className="h-4 w-4" />
            </Button>
          )}
        </div>
      )}

      {/* Host Reveal Early button in multiplayer */}
      {!isReveal && isHost && state.playerOrder.length > 1 && answeredCount > 0 && (
        <Button size="sm" variant="outline" onClick={() => onAction({ type: 'next' })}>
          Lock &amp; Reveal Answer ({answeredCount}/{state.playerOrder.length})
        </Button>
      )}
    </div>
  );
};
