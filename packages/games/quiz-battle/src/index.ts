import { z } from 'zod';
import { fisherYatesShuffle } from '@vinodam/fairness';
import type { GameModule } from '@vinodam/game-engine';

export type QuizCategory = 'all' | 'india' | 'festivals' | 'science' | 'sports' | 'fun';

export interface QuizQuestion {
  id: string;
  category: Exclude<QuizCategory, 'all'>;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  fact: string;
}

/** Hand-verified, accurate family-friendly question bank */
export const QUIZ_QUESTION_BANK: ReadonlyArray<QuizQuestion> = [
  // India & Culture
  { id: 'in1', category: 'india', prompt: 'What is the capital city of Telangana?', options: ['Hyderabad', 'Warangal', 'Vijayawada', 'Visakhapatnam'], correctIndex: 0, fact: 'Hyderabad is known as the City of Pearls.' },
  { id: 'in2', category: 'india', prompt: 'Which iconic monument in Agra was built by Emperor Shah Jahan?', options: ['Taj Mahal', 'Hawa Mahal', 'Charminar', 'Qutub Minar'], correctIndex: 0, fact: 'Completed in 1653, it is a UNESCO World Heritage Site.' },
  { id: 'in3', category: 'india', prompt: 'Which river is known as the longest river flowing primarily within India?', options: ['Ganga', 'Yamuna', 'Godavari', 'Kaveri'], correctIndex: 0, fact: 'The Ganga stretches roughly 2,525 km through northern India.' },
  { id: 'in4', category: 'india', prompt: 'Charminar is a famous landmark in which Indian city?', options: ['Hyderabad', 'Chennai', 'Mumbai', 'Pune'], correctIndex: 0, fact: 'Built in 1591, it has four grand minarets.' },
  { id: 'in5', category: 'india', prompt: 'Which Indian state is famous for backwaters and houseboats?', options: ['Kerala', 'Goa', 'Rajasthan', 'Gujarat'], correctIndex: 0, fact: 'Alleppey and Kumarakom are famous Kerala backwater hubs.' },
  { id: 'in6', category: 'india', prompt: 'Which city is called the Pink City of India?', options: ['Jaipur', 'Udaipur', 'Jodhpur', 'Bikaner'], correctIndex: 0, fact: 'Jaipur painted its buildings terracotta pink in 1876.' },
  { id: 'in7', category: 'india', prompt: 'What is the national animal of India?', options: ['Bengal Tiger', 'Asian Elephant', 'Indian Lion', 'Leopard'], correctIndex: 0, fact: 'The Royal Bengal Tiger became the national animal in 1973.' },
  { id: 'in8', category: 'india', prompt: 'What is the national bird of India?', options: ['Indian Peacock', 'Sarus Crane', 'Kingfisher', 'Sparrow'], correctIndex: 0, fact: 'The peacock is widely featured in Indian art and folklore.' },
  { id: 'in9', category: 'india', prompt: 'Which Indian classical dance originated in Andhra Pradesh?', options: ['Kuchipudi', 'Kathakali', 'Bharatanatyam', 'Manipuri'], correctIndex: 0, fact: 'Named after the village of Kuchipudi in Krishna district.' },
  { id: 'in10', category: 'india', prompt: 'How many spokes are there in the Ashoka Chakra on India’s national flag?', options: ['24', '16', '20', '32'], correctIndex: 0, fact: 'Each spoke represents a principle of dharma.' },
  // Festivals & Traditions
  { id: 'fe1', category: 'festivals', prompt: 'Which festival is famously known as the Festival of Lights?', options: ['Diwali', 'Holi', 'Baisakhi', 'Onam'], correctIndex: 0, fact: 'Homes are lit with earthen diyas and decorated with rangoli.' },
  { id: 'fe2', category: 'festivals', prompt: 'Which Telugu New Year festival is celebrated with Ugadi Pachadi?', options: ['Ugadi', 'Sankranti', 'Bonalu', 'Bathukamma'], correctIndex: 0, fact: 'Ugadi Pachadi combines six tastes symbolizing life’s experiences.' },
  { id: 'fe3', category: 'festivals', prompt: 'Which festival is known as the Festival of Colors?', options: ['Holi', 'Diwali', 'Navratri', 'Lohri'], correctIndex: 0, fact: 'Holi welcomes the arrival of spring.' },
  { id: 'fe4', category: 'festivals', prompt: 'Which floral festival is celebrated enthusiastically by women in Telangana?', options: ['Bathukamma', 'Onam', 'Pongal', 'Bihu'], correctIndex: 0, fact: 'Colorful concentric stacks of seasonal flowers are crafted.' },
  { id: 'fe5', category: 'festivals', prompt: 'Kite flying is a signature tradition across India during which harvest festival?', options: ['Makar Sankranti', 'Raksha Bandhan', 'Ugadi', 'Dussehra'], correctIndex: 0, fact: 'Known as Uttarayan in Gujarat and Pongal in Tamil Nadu.' },
  { id: 'fe6', category: 'festivals', prompt: 'Boat races (Vallam Kali) are associated with which harvest festival?', options: ['Onam', 'Pongal', 'Bihu', 'Holi'], correctIndex: 0, fact: 'Snake boats race across Kerala’s waterways during Onam.' },
  { id: 'fe7', category: 'festivals', prompt: 'Which sweet flatbread stuffed with jaggery and lentils is classic during Ugadi?', options: ['Bobbatlu / Puran Poli', 'Jalebi', 'Rasgulla', 'Barfi'], correctIndex: 0, fact: 'Also called Holige or Obbattu in Karnataka.' },
  { id: 'fe8', category: 'festivals', prompt: 'How many nights does the festival of Navratri celebrate?', options: ['9', '5', '7', '12'], correctIndex: 0, fact: 'Navratri literally means "nine nights" in Sanskrit.' },
  // Science & Space
  { id: 'sc1', category: 'science', prompt: 'Which planet in our solar system is called the Red Planet?', options: ['Mars', 'Venus', 'Jupiter', 'Mercury'], correctIndex: 0, fact: 'Iron oxide dust on its surface gives Mars its reddish color.' },
  { id: 'sc2', category: 'science', prompt: 'What gas do green plants absorb from the air during photosynthesis?', options: ['Carbon dioxide', 'Oxygen', 'Nitrogen', 'Helium'], correctIndex: 0, fact: 'Plants release oxygen while converting CO₂ and sunlight into food.' },
  { id: 'sc3', category: 'science', prompt: 'Which is the largest planet in our solar system?', options: ['Jupiter', 'Saturn', 'Neptune', 'Earth'], correctIndex: 0, fact: 'Jupiter is more than twice as massive as all other planets combined.' },
  { id: 'sc4', category: 'science', prompt: 'Which part of the human body pumps blood?', options: ['Heart', 'Lungs', 'Liver', 'Brain'], correctIndex: 0, fact: 'The heart beats roughly 100,000 times every day.' },
  { id: 'sc5', category: 'science', prompt: 'What is the chemical symbol for water?', options: ['H₂O', 'CO₂', 'O₂', 'NaCl'], correctIndex: 0, fact: 'Two hydrogen atoms bonded to one oxygen atom.' },
  { id: 'sc6', category: 'science', prompt: 'Which Indian lunar mission landed softly near the Moon’s south pole in 2023?', options: ['Chandrayaan-3', 'Mangalyaan', 'Aditya-L1', 'Chandrayaan-1'], correctIndex: 0, fact: 'Vikram lander touched down safely on August 23, 2023.' },
  { id: 'sc7', category: 'science', prompt: 'Which force pulls objects toward the Earth?', options: ['Gravity', 'Magnetism', 'Friction', 'Inertia'], correctIndex: 0, fact: 'Gravity also keeps the Moon orbiting Earth.' },
  { id: 'sc8', category: 'science', prompt: 'How many legs does a butterfly have?', options: ['6', '4', '8', '10'], correctIndex: 0, fact: 'Like all insects, butterflies have six legs.' },
  // Sports & Games
  { id: 'sp1', category: 'sports', prompt: 'How many players per side are on the field in a standard cricket team?', options: ['11', '9', '10', '12'], correctIndex: 0, fact: 'Each team fields 11 players during play.' },
  { id: 'sp2', category: 'sports', prompt: 'How many squares are on a standard chessboard?', options: ['64', '49', '81', '100'], correctIndex: 0, fact: 'Arranged in an 8×8 alternating grid.' },
  { id: 'sp3', category: 'sports', prompt: 'What color is the valuable Queen coin on a standard Carrom board?', options: ['Red / Pink', 'Gold', 'Blue', 'Green'], correctIndex: 0, fact: 'You must cover the Queen with one of your own coins.' },
  { id: 'sp4', category: 'sports', prompt: 'How many numbers are on a traditional 90-ball Tambola/Housie ticket?', options: ['15', '12', '18', '20'], correctIndex: 0, fact: '3 rows × 5 numbers per row = 15 unique numbers.' },
  { id: 'sp5', category: 'sports', prompt: 'Which Indian javelin thrower won Olympic gold at Tokyo 2020?', options: ['Neeraj Chopra', 'Abhinav Bindra', 'Milkha Singh', 'PV Sindhu'], correctIndex: 0, fact: 'Neeraj Chopra threw 87.58m to win athletics gold.' },
  { id: 'sp6', category: 'sports', prompt: 'In Ludo, which roll typically lets you move a token out of the yard?', options: ['6', '1', '3', '5'], correctIndex: 0, fact: 'Rolling a 6 also grants an extra turn!' },
  // Fun & General Knowledge
  { id: 'fn1', category: 'fun', prompt: 'How many colors appear in a classic rainbow?', options: ['7', '5', '6', '8'], correctIndex: 0, fact: 'VIBGYOR: Violet, Indigo, Blue, Green, Yellow, Orange, Red.' },
  { id: 'fn2', category: 'fun', prompt: 'Which ocean is the largest on Earth?', options: ['Pacific Ocean', 'Indian Ocean', 'Atlantic Ocean', 'Arctic Ocean'], correctIndex: 0, fact: 'The Pacific covers more area than all landmasses combined.' },
  { id: 'fn3', category: 'fun', prompt: 'Which musical instrument has 88 black and white keys?', options: ['Piano', 'Sitar', 'Tabla', 'Flute'], correctIndex: 0, fact: '52 white keys and 36 black keys make up a standard piano.' },
  { id: 'fn4', category: 'fun', prompt: 'How many days are there in a leap year?', options: ['366', '365', '364', '367'], correctIndex: 0, fact: 'February gets a 29th day every leap year.' },
  { id: 'fn5', category: 'fun', prompt: 'What is the tallest land animal in the world?', options: ['Giraffe', 'Elephant', 'Camel', 'Ostrich'], correctIndex: 0, fact: 'Giraffes can grow up to 5.5 meters tall.' },
  { id: 'fn6', category: 'fun', prompt: 'Which continent has the largest human population?', options: ['Asia', 'Africa', 'Europe', 'South America'], correctIndex: 0, fact: 'Asia is home to more than half of the world’s people.' },
];

export const quizBattleConfigSchema = z.object({
  category: z.enum(['all', 'india', 'festivals', 'science', 'sports', 'fun']).default('all'),
  questionCount: z.number().int().min(3).max(15).default(6),
});

export type QuizBattleConfig = z.infer<typeof quizBattleConfigSchema>;

export interface QuizRoundQuestion {
  id: string;
  category: Exclude<QuizCategory, 'all'>;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  fact: string;
}

export interface QuizBattleState {
  playerOrder: string[];
  questions: QuizRoundQuestion[];
  currentQuestionIndex: number;
  phase: 'answering' | 'reveal' | 'finished';
  /** Map: questionIndex -> playerId -> chosen option index */
  answers: Record<number, Record<string, number>>;
  scores: Record<string, number>;
  streaks: Record<string, number>;
  winnerPlayerIds: string[];
}

export type QuizBattleAction =
  | { type: 'answer'; optionIndex: number }
  | { type: 'next' };

export const quizBattleModule: GameModule<QuizBattleConfig, QuizBattleState, QuizBattleAction> = {
  id: 'quiz-battle',
  name: 'Quiz Battle',
  description: 'Family-friendly trivia packs spanning festivals, India, science, sports, and fun.',
  version: '1.0.0',
  supportedModes: ['online_private', 'solo', 'offline'],
  minPlayers: 1,
  maxPlayers: 30,
  offlineCapable: true,
  instructions: [
    'Answer each multiple-choice trivia question accurately.',
    'Correct answers award +100 points plus a streak bonus (+25 per consecutive hit).',
    'In multiplayer, answers remain hidden until everyone locks in or the host advances!',
  ],
  defaultConfig: { category: 'all', questionCount: 6 },
  configSchema: quizBattleConfigSchema,
  createInitialState(config, ctx) {
    const pool =
      config.category === 'all'
        ? [...QUIZ_QUESTION_BANK]
        : QUIZ_QUESTION_BANK.filter((q) => q.category === config.category);
    const chosen = fisherYatesShuffle(pool, ctx.rng).slice(0, Math.min(config.questionCount, pool.length));

    // Shuffle options deterministically so correct answer isn't always index 0!
    const questions: QuizRoundQuestion[] = chosen.map((q) => {
      const tagged = q.options.map((text, idx) => ({ text, correct: idx === q.correctIndex }));
      const mixed = fisherYatesShuffle(tagged, ctx.rng);
      return {
        id: q.id,
        category: q.category,
        prompt: q.prompt,
        options: mixed.map((m) => m.text) as [string, string, string, string],
        correctIndex: mixed.findIndex((m) => m.correct),
        fact: q.fact,
      };
    });

    const scores: Record<string, number> = {};
    const streaks: Record<string, number> = {};
    ctx.playerIds.forEach((p) => {
      scores[p] = 0;
      streaks[p] = 0;
    });

    return {
      state: {
        playerOrder: [...ctx.playerIds],
        questions,
        currentQuestionIndex: 0,
        phase: 'answering',
        answers: {},
        scores,
        streaks,
        winnerPlayerIds: [],
      },
      currentTurnPlayerId: null,
    };
  },
  validateAction(state, playerId, action) {
    if (state.phase === 'finished') return { valid: false, reason: 'Quiz already completed.' };
    if (action.type === 'answer') {
      if (state.phase !== 'answering') return { valid: false, reason: 'Question already locked.' };
      if (!Number.isInteger(action.optionIndex) || action.optionIndex < 0 || action.optionIndex > 3) {
        return { valid: false, reason: 'Invalid option.' };
      }
      if (state.answers[state.currentQuestionIndex]?.[playerId] !== undefined) {
        return { valid: false, reason: 'You already answered this question.' };
      }
      return { valid: true };
    }
    if (action.type === 'next') {
      return { valid: true };
    }
    return { valid: false, reason: 'Unknown quiz action.' };
  },
  applyAction(state, playerId, action) {
    const qIdx = state.currentQuestionIndex;
    const q = state.questions[qIdx]!;

    if (action.type === 'answer') {
      const roundAns = { ...(state.answers[qIdx] ?? {}), [playerId]: action.optionIndex };
      const allAnswered = state.playerOrder.every((pid) => roundAns[pid] !== undefined);
      const answers = { ...state.answers, [qIdx]: roundAns };

      if (!allAnswered) {
        return {
          state: { ...state, answers },
          winnerPlayerIds: [],
          isDraw: false,
          completed: false,
          currentTurnPlayerId: null,
        };
      }

      // Score everyone once all answered
      const scores = { ...state.scores };
      const streaks = { ...state.streaks };
      for (const pid of state.playerOrder) {
        if (roundAns[pid] === q.correctIndex) {
          const streak = (streaks[pid] ?? 0) + 1;
          streaks[pid] = streak;
          scores[pid] = (scores[pid] ?? 0) + 100 + Math.min(3, streak - 1) * 25;
        } else {
          streaks[pid] = 0;
        }
      }

      return {
        state: { ...state, answers, scores, streaks, phase: 'reveal' },
        winnerPlayerIds: [],
        isDraw: false,
        completed: false,
        currentTurnPlayerId: null,
      };
    }

    // action.type === 'next': if still answering, score whoever answered & reveal first
    if (state.phase === 'answering') {
      const roundAns = state.answers[qIdx] ?? {};
      const scores = { ...state.scores };
      const streaks = { ...state.streaks };
      for (const pid of state.playerOrder) {
        if (roundAns[pid] === q.correctIndex) {
          const streak = (streaks[pid] ?? 0) + 1;
          streaks[pid] = streak;
          scores[pid] = (scores[pid] ?? 0) + 100 + Math.min(3, streak - 1) * 25;
        } else {
          streaks[pid] = 0;
        }
      }
      return {
        state: { ...state, scores, streaks, phase: 'reveal' },
        winnerPlayerIds: [],
        isDraw: false,
        completed: false,
        currentTurnPlayerId: null,
      };
    }

    // Advance from reveal to next question or finish
    const nextIdx = qIdx + 1;
    if (nextIdx >= state.questions.length) {
      const top = Math.max(...Object.values(state.scores));
      const winners = Object.entries(state.scores)
        .filter(([, s]) => s === top)
        .map(([id]) => id);
      return {
        state: { ...state, phase: 'finished', winnerPlayerIds: winners },
        winnerPlayerIds: winners,
        isDraw: winners.length > 1,
        completed: true,
        currentTurnPlayerId: null,
      };
    }

    return {
      state: { ...state, currentQuestionIndex: nextIdx, phase: 'answering' },
      winnerPlayerIds: [],
      isDraw: false,
      completed: false,
      currentTurnPlayerId: null,
    };
  },
  /** Never expose correctIndex or fact of an unanswered active/future question over multiplayer sockets! */
  sanitizeStateForPlayer(state, playerId) {
    const cur = state.currentQuestionIndex;
    const sanitizedQuestions = state.questions.map((q, idx) => {
      const revealed = idx < cur || (idx === cur && state.phase !== 'answering');
      if (revealed) return q;
      return { ...q, correctIndex: -1, fact: '' };
    });
    const sanitizedAnswers: Record<number, Record<string, number>> = {};
    for (const [k, map] of Object.entries(state.answers)) {
      const idx = Number(k);
      if (idx < cur || (idx === cur && state.phase !== 'answering')) {
        sanitizedAnswers[idx] = map;
      } else {
        sanitizedAnswers[idx] = map[playerId] !== undefined ? { [playerId]: map[playerId]! } : {};
      }
    }
    return {
      ...state,
      questions: sanitizedQuestions,
      answers: sanitizedAnswers,
    };
  },
};
