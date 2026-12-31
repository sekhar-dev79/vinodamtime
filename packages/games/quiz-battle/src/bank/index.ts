import type { QuizQuestion } from '../index.js';
import { CINEMA, EPICS, WORDS } from './culture.js';
import { BIOLOGY, CHEMISTRY, COMPUTERS, PHYSICS, SCIENCE, SPACE } from './science.js';
import { FESTIVALS, GENERAL, GEOGRAPHY, HISTORY, INDIA, SPORTS } from './world.js';

export { makeMaths } from './maths.js';

/** The number of a question never changes, so the ones a player has had stay known */
const read = (category: QuizQuestion['category'], tag: string, text: string): QuizQuestion[] =>
  text.trim().split('\n').map((line, i) => {
    const [prompt, right, b, c, d, fact] = line.slice(2).split('|') as [string, string, string, string, string, string];
    return { id: `${tag}${i + 201}`, category, level: Number(line[0]) as 1 | 2 | 3 | 4, prompt, options: [right, b, c, d], correctIndex: 0, fact };
  });

export const BANK: ReadonlyArray<QuizQuestion> = [
  ...read('physics', 'ph', PHYSICS), ...read('chemistry', 'ch', CHEMISTRY), ...read('biology', 'bi', BIOLOGY), ...read('space', 'sa', SPACE), ...read('science', 'sc', SCIENCE), ...read('computers', 'co', COMPUTERS),
  ...read('geography', 'ge', GEOGRAPHY), ...read('history', 'hi', HISTORY), ...read('india', 'in', INDIA), ...read('festivals', 'fe', FESTIVALS), ...read('sports', 'sp', SPORTS), ...read('fun', 'fn', GENERAL),
  ...read('cinema', 'ci', CINEMA), ...read('epics', 'ep', EPICS), ...read('words', 'wo', WORDS),
];
