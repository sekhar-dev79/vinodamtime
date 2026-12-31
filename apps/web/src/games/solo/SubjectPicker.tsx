import React from 'react';
import { Atom, BookOpen, Calculator, Clapperboard, Dna, FlaskConical, Globe2, Landmark, Lightbulb, Medal, Microscope, MonitorSmartphone, PartyPopper, Rocket, ScrollText, Shuffle, Swords, type LucideIcon } from 'lucide-react';
import { QUIZ_CATEGORIES, QUIZ_CATEGORY_NAMES, type QuizCategory } from '@vinodam/game-quiz-battle';

const ICON: Record<QuizCategory, LucideIcon> = {
  all: Shuffle, fun: Lightbulb, india: Landmark, history: ScrollText, geography: Globe2, science: Microscope, physics: Atom, chemistry: FlaskConical, biology: Dna, space: Rocket,
  maths: Calculator, computers: MonitorSmartphone, sports: Medal, cinema: Clapperboard, epics: Swords, festivals: PartyPopper, words: BookOpen,
};

/** What the quiz is about, chosen before it starts */
export const SubjectPicker: React.FC<{ value: QuizCategory; onChange: (c: QuizCategory) => void }> = ({ value, onChange }) => (
  <div className="space-y-1.5">
    <p className="px-1 text-xs font-bold text-[var(--vt-fg-muted)]">What is it about?</p>
    <div role="group" aria-label="Subject" className="vt-subjects">
      {QUIZ_CATEGORIES.map((c) => {
        const Icon = ICON[c];
        return (
          <button key={c} type="button" aria-pressed={value === c} onClick={() => onChange(c)}>
            <Icon className="h-6 w-6" aria-hidden="true" /> <span>{QUIZ_CATEGORY_NAMES[c]}</span>
          </button>
        );
      })}
    </div>
  </div>
);
