/** What a quiz can be about. `fun` is general knowledge; its name stays so that saved rules keep working. */
export const QUIZ_CATEGORIES = ['all', 'fun', 'india', 'history', 'geography', 'science', 'physics', 'chemistry', 'biology', 'space', 'maths', 'computers', 'sports', 'cinema', 'epics', 'festivals', 'words'] as const;
export type QuizCategory = (typeof QUIZ_CATEGORIES)[number];
export const QUIZ_CATEGORY_NAMES: Record<QuizCategory, string> = {
  all: 'Everything', fun: 'General knowledge', india: 'India', history: 'History', geography: 'Geography', science: 'Science', physics: 'Physics', chemistry: 'Chemistry', biology: 'Biology', space: 'Space',
  maths: 'Maths', computers: 'Computers', sports: 'Sports', cinema: 'Films and music', epics: 'Epics', festivals: 'Festivals and food', words: 'Words and books',
};
export const QUIZ_LEVELS = ['mixed', 'easy', 'medium', 'hard', 'master'] as const;
export type QuizLevel = (typeof QUIZ_LEVELS)[number];
