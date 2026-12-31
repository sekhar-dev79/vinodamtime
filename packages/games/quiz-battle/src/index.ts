import { z } from 'zod';
import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';
import type { GameActionResult, GameModule } from '@vinodam/game-engine';
import { BANK, makeMaths } from './bank/index.js';
import { MORE_QUESTIONS } from './more.js';
import { QUIZ_CATEGORIES, QUIZ_LEVELS, type QuizCategory, type QuizLevel } from './subjects.js';

export { makeMaths } from './bank/index.js';

export * from './subjects.js';

export interface QuizQuestion {
  id: string;
  category: Exclude<QuizCategory, 'all'>;
  /** 1 easy to 4 master. The oldest questions are all easy ones. */
  level?: 1 | 2 | 3 | 4;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  fact: string;
}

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
  ...MORE_QUESTIONS.map((q): QuizQuestion => ({ ...q, level: 2 })),
  ...BANK,
];

export const quizBattleConfigSchema = z.object({
  category: z.enum(QUIZ_CATEGORIES).default('all'),
  /** How hard the questions are. Mixed starts easy and ends hard. */
  level: z.enum(QUIZ_LEVELS).default('mixed'),
  questionCount: z.number().int().min(3).max(60).default(6),
  /** Seconds to answer, or 0 for as long as it takes */
  answerSeconds: z.number().int().min(0).max(60).default(20),
  /** Seconds the answer stays up before the next question, or 0 to wait for everyone */
  revealSeconds: z.number().int().min(0).max(30).default(8),
  /** The quiz ends once everyone has got this many wrong. 0 plays every question. */
  lives: z.number().int().min(0).max(5).default(0),
  /** Questions to leave until the rest have been used */
  seen: z.array(z.string()).max(2000).default([]),
});

export type QuizBattleConfig = z.infer<typeof quizBattleConfigSchema>;

export interface QuizBattleState {
  playerOrder: string[];
  questions: QuizQuestion[];
  currentQuestionIndex: number;
  phase: 'answering' | 'reveal' | 'finished';
  answerSeconds: number;
  revealSeconds: number;
  lives: number;
  /** When this question, or the look at its answer, is over */
  endsAt: number | null;
  /** Map: questionIndex -> playerId -> chosen option index */
  answers: Record<number, Record<string, number>>;
  /** Seconds left when each player answered the current question */
  spare: Record<string, number>;
  scores: Record<string, number>;
  /** Points from the question just answered */
  gains: Record<string, number>;
  streaks: Record<string, number>;
  correct: Record<string, number>;
  /** Each player has both of these once: the question it was used on */
  halved: Record<string, { q: number; hide: number[] }>;
  doubled: Record<string, number>;
  ready: string[];
  winnerPlayerIds: string[];
}

export type QuizBattleAction = { type: 'answer'; optionIndex: number } | { type: 'halve' } | { type: 'double' } | { type: 'next' };

const going = (state: QuizBattleState): GameActionResult<QuizBattleState> => ({ state, winnerPlayerIds: [], isDraw: false, completed: false, currentTurnPlayerId: null });

function reveal(state: QuizBattleState, now: number): QuizBattleState {
  const at = state.currentQuestionIndex;
  const given = state.answers[at] ?? {};
  const next: QuizBattleState = {
    ...state, phase: 'reveal', ready: [], gains: {}, scores: { ...state.scores }, streaks: { ...state.streaks }, correct: { ...state.correct },
    endsAt: state.revealSeconds ? now + state.revealSeconds * 1000 : null,
  };
  for (const id of state.playerOrder) {
    const right = given[id] === state.questions[at]!.correctIndex;
    const doubled = state.doubled[id] === at;
    const streak = right ? state.streaks[id]! + 1 : 0;
    // Half as much again for a quick answer, and a little more for each one in a row
    const speed = state.answerSeconds ? Math.round((50 * (state.spare[id] ?? 0)) / state.answerSeconds) : 0;
    const gain = right ? (100 + speed + Math.min(3, streak - 1) * 25) * (doubled ? 2 : 1) : doubled ? -Math.min(100, state.scores[id]!) : 0;
    next.streaks[id] = streak;
    next.gains[id] = gain;
    next.scores[id]! += gain;
    if (right) next.correct[id]! += 1;
  }
  return next;
}

function advance(state: QuizBattleState, now: number): GameActionResult<QuizBattleState> {
  const next = state.currentQuestionIndex + 1;
  const out = state.lives > 0 && state.playerOrder.every((id) => next - state.correct[id]! >= state.lives);
  if (next < state.questions.length && !out) {
    return going({ ...state, currentQuestionIndex: next, phase: 'answering', ready: [], spare: {}, gains: {}, endsAt: state.answerSeconds ? now + state.answerSeconds * 1000 : null });
  }
  const top = Math.max(...Object.values(state.scores));
  const winnerPlayerIds = state.playerOrder.filter((id) => state.scores[id] === top);
  return { state: { ...state, phase: 'finished', endsAt: null, winnerPlayerIds }, winnerPlayerIds, isDraw: winnerPlayerIds.length > 1, completed: true, currentTurnPlayerId: null };
}

const mixed = (q: QuizQuestion, rng: RandomSource): QuizQuestion => {
  const order = fisherYatesShuffle([0, 1, 2, 3], rng);
  return { ...q, options: order.map((i) => q.options[i]!) as QuizQuestion['options'], correctIndex: order.indexOf(q.correctIndex) };
};

const LEVEL_NUMBER: Record<Exclude<QuizLevel, 'mixed'>, 1 | 2 | 3 | 4> = { easy: 1, medium: 2, hard: 3, master: 4 };

/** Questions of the wanted subject and level, the ones not met before first. A mixed quiz gets harder as it goes on. */
function pickQuestions(config: QuizBattleConfig, rng: RandomSource): QuizQuestion[] {
  const { questionCount: count, category } = config;
  const level = config.level ?? 'mixed';
  const levelAt = (i: number): 1 | 2 | 3 | 4 => (level === 'mixed' ? ((1 + Math.floor((i * 4) / count)) as 1 | 2 | 3 | 4) : LEVEL_NUMBER[level]);
  const seen = new Set(config.seen);
  const pool = fisherYatesShuffle(QUIZ_QUESTION_BANK.filter((q) => category === 'all' || q.category === category), rng);
  const maths = (i: number) => makeMaths(levelAt(i), rng, `ma-${rng.int(0, 1e9)}`);
  const used = new Set<string>();
  const out: QuizQuestion[] = [];
  for (let i = 0; i < count; i++) {
    if (category === 'maths' || (category === 'all' && rng.int(0, 16) === 0)) {
      let q = maths(i);
      for (let k = 0; k < 20 && used.has(q.prompt); k++) q = maths(i);
      used.add(q.prompt);
      out.push(q);
      continue;
    }
    const want = levelAt(i);
    // The right level counts most, then a question the player has not had, then one subject not twice in a row
    let best: QuizQuestion | null = null;
    let least = Infinity;
    for (const q of pool) {
      if (used.has(q.id)) continue;
      const cost = Math.abs((q.level ?? 1) - want) * 100 + (seen.has(q.id) ? (level === 'mixed' ? 1000 : 10) : 0) + (category === 'all' && out[out.length - 1]?.category === q.category ? 1 : 0);
      if (cost < least) { best = q; least = cost; }
      if (cost === 0) break;
    }
    if (!best) break;
    used.add(best.id);
    out.push(best);
  }
  return out;
}

export const quizBattleModule: GameModule<QuizBattleConfig, QuizBattleState, QuizBattleAction> = {
  id: 'quiz-battle',
  name: 'Quiz Battle',
  description: 'Pick a subject and a level: general knowledge, India, physics, chemistry, maths, films, epics and more.',
  version: '3.0.0',
  supportedModes: ['online_private', 'solo', 'offline'],
  minPlayers: 1,
  maxPlayers: 30,
  offlineCapable: true,
  instructions: [
    'Pick one of four answers before the time runs out.',
    'A right answer is worth 100 points, up to 50 more for speed, and a bonus for each one in a row.',
    'Once each: fifty-fifty takes away two wrong answers, and double counts the next answer twice but costs 100 if you miss.',
  ],
  defaultConfig: { category: 'all', level: 'mixed', questionCount: 6, answerSeconds: 20, revealSeconds: 8, lives: 0, seen: [] },
  configSchema: quizBattleConfigSchema,
  createInitialState(config, ctx) {
    const chosen = pickQuestions(config, ctx.rng);
    const zero = () => Object.fromEntries(ctx.playerIds.map((p) => [p, 0]));
    const answerSeconds = config.answerSeconds ?? 0;
    return {
      state: {
        playerOrder: [...ctx.playerIds],
        questions: chosen.map((q) => mixed(q, ctx.rng)),
        currentQuestionIndex: 0,
        phase: 'answering',
        answerSeconds,
        revealSeconds: config.revealSeconds ?? 0,
        lives: config.lives ?? 0,
        endsAt: answerSeconds ? Date.parse(ctx.nowIso) + answerSeconds * 1000 : null,
        answers: {},
        spare: {},
        scores: zero(),
        gains: {},
        streaks: zero(),
        correct: zero(),
        halved: {},
        doubled: {},
        ready: [],
        winnerPlayerIds: [],
      },
      currentTurnPlayerId: null,
    };
  },
  validateAction(state, playerId, action) {
    const no = (reason: string) => ({ valid: false, reason });
    if (state.phase === 'finished') return no('The quiz is over.');
    if (!state.playerOrder.includes(playerId)) return no('You are watching this one.');
    if (action.type === 'next') return state.phase === 'reveal' && !state.ready.includes(playerId) ? { valid: true } : no('Waiting for the others.');
    if (state.phase !== 'answering') return no('Time is up for this question.');
    if (state.answers[state.currentQuestionIndex]?.[playerId] !== undefined) return no('You already answered this question.');
    if (action.type === 'halve') return state.halved[playerId] ? no('You have used your fifty-fifty.') : { valid: true };
    if (action.type === 'double') return state.doubled[playerId] !== undefined ? no('You have used your double.') : { valid: true };
    if (action.type !== 'answer') return no('Unknown quiz action.');
    if (![0, 1, 2, 3].includes(action.optionIndex)) return no('Invalid option.');
    const half = state.halved[playerId];
    return half?.q === state.currentQuestionIndex && half.hide.includes(action.optionIndex) ? no('That answer is out.') : { valid: true };
  },
  applyAction(state, playerId, action, _config, rng, now = Date.now()) {
    const at = state.currentQuestionIndex;
    if (action.type === 'next') {
      const ready = [...state.ready, playerId];
      return ready.length >= state.playerOrder.length ? advance(state, now) : going({ ...state, ready });
    }
    if (action.type === 'double') return going({ ...state, doubled: { ...state.doubled, [playerId]: at } });
    if (action.type === 'halve') {
      const wrong = [0, 1, 2, 3].filter((i) => i !== state.questions[at]!.correctIndex);
      wrong.splice(rng ? rng.int(0, 3) : 0, 1);
      return going({ ...state, halved: { ...state.halved, [playerId]: { q: at, hide: wrong } } });
    }
    const given = { ...state.answers[at], [playerId]: action.optionIndex };
    const next: QuizBattleState = {
      ...state,
      answers: { ...state.answers, [at]: given },
      spare: { ...state.spare, [playerId]: state.endsAt === null ? 0 : Math.max(0, Math.min(state.answerSeconds, (state.endsAt - now) / 1000)) },
    };
    return going(state.playerOrder.every((id) => given[id] !== undefined) ? reveal(next, now) : next);
  },
  deadline: (state) => (state.phase === 'finished' ? null : state.endsAt),
  onDeadline: (state, _config, now) => (state.phase === 'answering' ? going(reveal(state, now)) : advance(state, now)),
  /** Nobody is sent an answer, a coming question or what the others chose before the reveal */
  sanitizeStateForPlayer(state, playerId) {
    const at = state.currentQuestionIndex;
    const open = state.phase === 'answering';
    const mine = state.answers[at]?.[playerId];
    return {
      ...state,
      questions: state.questions.map((q, i) =>
        i < at || (i === at && !open) ? q
          : i === at ? { ...q, correctIndex: -1, fact: '' }
            : { id: `q${i}`, category: q.category, prompt: '', options: ['', '', '', ''], correctIndex: -1, fact: '' }),
      // The others only learn that somebody has answered
      answers: open ? { ...state.answers, [at]: { ...Object.fromEntries(Object.keys(state.answers[at] ?? {}).map((id) => [id, -1])), ...(mine === undefined ? {} : { [playerId]: mine }) } } : state.answers,
      halved: Object.fromEntries(Object.entries(state.halved).map(([id, h]) => [id, id === playerId || h.q < at || !open ? h : { ...h, hide: [] }])),
    };
  },
  getBotAction(state, botId, difficulty, _config, rng) {
    const at = state.currentQuestionIndex;
    if (state.phase === 'reveal') return state.ready.includes(botId) ? null : { type: 'next' };
    if (state.phase !== 'answering' || state.answers[at]?.[botId] !== undefined) return null;
    const right = state.questions[at]!.correctIndex;
    if (rng.int(0, 100) < { easy: 40, medium: 60, hard: 78, difficult: 92 }[difficulty]) return { type: 'answer', optionIndex: right };
    return { type: 'answer', optionIndex: (right + rng.int(1, 4)) % 4 };
  },
};
