import React, { useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { wordHuntModule, type WordHuntCategory, type WordHuntConfig, type WordHuntLanguage, type WordHuntLevel } from '@vinodam/game-word-hunt';
import { Button } from '@vinodam/ui';
import { formatClock, GameScreen } from '../../stage/GameScreen';
import { StageMore, StageOption } from '../../stage/StageOption';
import { WordHuntGameView } from '../WordHuntGameView';
import { BotLevelOption, botLevelLabel, versusResult } from './shared';
import { around, RIVAL_OPTIONS, useSoloRace } from './useSoloRace';

const LANGS = [{ id: 'en', label: 'English' }, { id: 'te', label: 'తెలుగు' }, { id: 'hi', label: 'हिन्दी' }] as const satisfies ReadonlyArray<{ id: WordHuntLanguage; label: string }>;
const TOPICS = [
  { id: 'mixed', label: 'Everything' }, { id: 'festivals', label: 'Festivals' }, { id: 'family', label: 'Family' }, { id: 'nature', label: 'Nature' },
  { id: 'india', label: 'India' }, { id: 'food', label: 'Food' }, { id: 'animals', label: 'Animals' },
] as const satisfies ReadonlyArray<{ id: WordHuntCategory; label: string }>;
const SIZES = [{ id: 8, label: '8×8, 6 words' }, { id: 10, label: '10×10, 9' }, { id: 12, label: '12×12, 12' }] as const;
const LEVELS = [{ id: 'easy', label: 'Across and down' }, { id: 'normal', label: 'And diagonally' }, { id: 'hard', label: 'Backwards too' }] as const satisfies ReadonlyArray<{ id: WordHuntLevel; label: string }>;
const PACE = { easy: 17_000, medium: 11_500, hard: 7500, difficult: 4800 };

export const SoloWordHunt: React.FC = () => {
  const race = useSoloRace(wordHuntModule, wordHuntModule.defaultConfig, (_s, _a, level) => around(PACE[level]));
  const { stage, cfg, rivals, level, state } = race;
  const [hint, setHint] = useState<number | null>(null);
  const [hints, setHints] = useState(0);
  const [finalMs, setFinalMs] = useState(0);
  const reset = (o: Parameters<typeof race.reset>[0] = {}) => {
    setHint(null);
    setHints(0);
    race.reset(o);
  };
  const set = (c: Partial<WordHuntConfig>) => reset({ c: { ...cfg, ...c } });
  const mine = state.words.filter((w) => w.foundBy === 'You').length;
  const name = [`${cfg.gridSize}×${cfg.gridSize}`, LANGS.find((l) => l.id === cfg.language)!.label, ...(cfg.level === 'normal' ? [] : [cfg.level === 'easy' ? 'straight' : 'backwards']), ...(rivals ? [`${botLevelLabel(level)} bot`] : hints ? ['with hints'] : [])].join(', ');

  return (
    <GameScreen
      variant={name}
      status={state.completed ? 'All found!' : rivals ? `${mine} of ${state.words.length} are yours` : `${state.foundCount} of ${state.words.length} words`}
      setup={
        <>
          <StageOption label="Language" options={LANGS} value={cfg.language} onChange={(language) => set({ language })} />
          <StageOption label="Words about" options={TOPICS} value={cfg.category} onChange={(category) => set({ category })} />
          <StageOption label="Grid" options={SIZES} value={cfg.gridSize} onChange={(gridSize) => set({ gridSize })} />
          <StageOption label="Play" options={RIVAL_OPTIONS} value={rivals as 0 | 1} onChange={(n) => reset({ n })} />
          {rivals > 0 && <BotLevelOption value={level} onChange={(l) => reset({ l })} />}
          <StageMore><StageOption label="Words run" options={LEVELS} value={cfg.level} onChange={(lv) => set({ level: lv })} /></StageMore>
        </>
      }
      result={
        !state.completed
          ? null
          : rivals
            ? versusResult(state.winnerPlayerIds.length > 1 ? null : state.winnerPlayerIds[0]!, true, {
                standings: ['You', 'Bot'].sort((a, b) => state.scores[b]! - state.scores[a]!).map((id) => ({ id, name: id, metric: `${state.scores[id]} points`, isWinner: state.winnerPlayerIds.includes(id) })),
                stats: [{ label: 'Your words', value: `${mine} of ${state.words.length}` }],
              })
            : {
                kind: 'done',
                headline: 'Every word found!',
                score: { value: finalMs, label: formatClock(finalMs), better: 'low' },
                stats: [{ label: 'Time', value: formatClock(finalMs) }, { label: 'For each word', value: `${(finalMs / 1000 / state.words.length).toFixed(1)} s` }, ...(hints ? [{ label: 'Hints', value: hints }] : [])],
              }
      }
      onRestart={() => reset()}
    >
      <WordHuntGameView
        state={state}
        playerName={(id) => id}
        myPlayerId="You"
        canAct={stage.active && !state.completed}
        hint={hint}
        onAction={(a) => {
          if (!race.play(a)) return;
          setHint(null);
          setFinalMs(stage.clockMs());
        }}
        tools={
          <Button
            size="sm"
            variant="secondary"
            disabled={!stage.active || state.completed || hint !== null}
            onClick={() => {
              setHint(state.words.find((w) => !w.foundBy)!.cells[0]!);
              setHints(hints + 1);
            }}
          >
            <Lightbulb className="h-4 w-4" /> Hint
          </Button>
        }
      />
    </GameScreen>
  );
};
