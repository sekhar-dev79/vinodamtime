import { describe, expect, it } from 'vitest';
import type { GameModule } from '../../packages/game-engine/src/index.js';
import { battle2048Module } from '../../packages/games/battle-2048/src/index.js';
import { canStepMaze, mazePath, mazeRaceModule, mazeRun } from '../../packages/games/maze-race/src/index.js';
import { makeMaths, QUIZ_CATEGORIES, QUIZ_QUESTION_BANK, quizBattleModule, type QuizBattleState } from '../../packages/games/quiz-battle/src/index.js';
import { splitGraphemes, WORD_BANKS, wordHuntModule, wordOnLine } from '../../packages/games/word-hunt/src/index.js';
import { nowIso, seededRng } from './helpers/rng.js';

const T0 = Date.parse(nowIso);
const start = <C, S, A>(mod: GameModule<C, S, A>, config: Partial<C>, playerIds: string[], seed = 1) => {
  const cfg = mod.configSchema.parse({ ...mod.defaultConfig, ...config });
  return { cfg, rng: seededRng(seed), state: mod.createInitialState(cfg, { playerIds, rng: seededRng(seed), nowIso }).state };
};

describe('word hunt', () => {
  it('hides the promised number of words at every size, level, topic and language', () => {
    for (const language of ['en', 'te', 'hi'] as const) for (const [gridSize, count] of [[8, 6], [10, 9], [12, 12]] as const) for (const level of ['easy', 'normal', 'hard'] as const) {
      for (const category of ['mixed', ...Object.keys(WORD_BANKS.en)] as const) {
        const { state } = start(wordHuntModule, { language, gridSize, level, category: category as 'mixed' }, ['a'], gridSize);
        const most = category === 'mixed' ? count : Math.min(count, 7);
        expect(state.words.length, `${language} ${gridSize} ${level} ${category}`).toBeGreaterThanOrEqual(most - 1);
        for (const w of state.words) {
          expect(w.cells.map((c) => state.grid[c]).join('')).toBe(w.word);
          const step = w.cells[1]! - w.cells[0]!;
          if (level === 'easy') expect([1, gridSize]).toContain(step);
        }
      }
    }
  });
  it('keeps joined consonants together', () => {
    expect(splitGraphemes('అమ్మ')).toEqual(['అ', 'మ్మ']);
    expect(splitGraphemes('कुत्ता')).toEqual(['कु', 'त्ता']);
  });
  it('plays to the end, credits the finder and never sends out where a word is hidden', () => {
    let { state, cfg, rng } = start(wordHuntModule, {}, ['a', 'b']);
    const seen = wordHuntModule.sanitizeStateForPlayer!(state, 'a') as typeof state;
    expect(seen.words.every((w) => w.cells.length === 0)).toBe(true);
    for (let i = 0; !state.completed; i++) {
      const who = i % 3 ? 'a' : 'b';
      const action = wordHuntModule.getBotAction!(state, who, 'medium', cfg, rng)!;
      // Claimed from the far end, the word still counts
      const swapped = { ...action, startIdx: action.endIdx, endIdx: action.startIdx };
      expect(wordOnLine(state, [0, 1])).toBeNull();
      state = wordHuntModule.applyAction(state, who, i % 2 ? swapped : action, cfg).state;
    }
    expect(state.foundCount).toBe(state.words.length);
    expect(state.winnerPlayerIds.length).toBeGreaterThan(0);
  });
  it('ends on time', () => {
    const { state, cfg } = start(wordHuntModule, { timeLimit: 180 }, ['a', 'b']);
    expect(wordHuntModule.deadline!(state)).toBe(T0 + 180_000);
    expect(wordHuntModule.onDeadline!(state, cfg, T0 + 180_000)).toMatchObject({ completed: true, isDraw: true });
  });
});

describe('quiz battle', () => {
  it('has a clean question bank', () => {
    expect(new Set(QUIZ_QUESTION_BANK.map((q) => q.id)).size).toBe(QUIZ_QUESTION_BANK.length);
    expect(new Set(QUIZ_QUESTION_BANK.map((q) => q.prompt)).size).toBe(QUIZ_QUESTION_BANK.length);
    for (const q of QUIZ_QUESTION_BANK) {
      expect(new Set(q.options).size, q.prompt).toBe(4);
      expect(q.fact.length).toBeGreaterThan(5);
    }
  });
  const answer = (state: QuizBattleState, who: string, right: boolean, at: number) => {
    const c = state.questions[state.currentQuestionIndex]!.correctIndex;
    return quizBattleModule.applyAction(state, who, { type: 'answer', optionIndex: right ? c : (c + 1) % 4 }, quizBattleModule.defaultConfig, undefined, at).state;
  };
  it('pays for speed, streaks and doubles, and moves on by itself', () => {
    let { state, cfg, rng } = start(quizBattleModule, { questionCount: 3 }, ['a', 'b']);
    state = answer(state, 'a', true, T0);
    const spy = quizBattleModule.sanitizeStateForPlayer!(state, 'b') as QuizBattleState;
    expect(spy.answers[0]).toEqual({ a: -1 });
    expect(spy.questions[1]!.prompt).toBe('');
    state = quizBattleModule.onDeadline!(state, cfg, T0 + 20_000).state;
    expect(state).toMatchObject({ phase: 'reveal', scores: { a: 150, b: 0 }, endsAt: T0 + 28_000 });
    state = quizBattleModule.onDeadline!(state, cfg, T0 + 28_000).state;
    expect(state).toMatchObject({ phase: 'answering', currentQuestionIndex: 1, endsAt: T0 + 48_000 });
    state = quizBattleModule.applyAction(state, 'a', { type: 'double' }, cfg).state;
    expect(quizBattleModule.validateAction(state, 'a', { type: 'double' }, cfg).valid).toBe(false);
    state = quizBattleModule.applyAction(state, 'b', { type: 'halve' }, cfg, rng).state;
    const hide = state.halved.b!.hide;
    expect(hide).toHaveLength(2);
    expect(hide).not.toContain(state.questions[1]!.correctIndex);
    expect(quizBattleModule.validateAction(state, 'b', { type: 'answer', optionIndex: hide[0]! }, cfg).valid).toBe(false);
    state = answer(answer(state, 'a', false, T0 + 30_000), 'b', true, T0 + 38_000);
    expect(state.scores).toEqual({ a: 50, b: 125 });
    for (const who of ['a', 'b']) state = quizBattleModule.applyAction(state, who, { type: 'next' }, cfg, undefined, T0).state;
    expect(state.currentQuestionIndex).toBe(2);
  });
  it('three wrong answers end a survival run', () => {
    let { state, cfg } = start(quizBattleModule, { questionCount: 40, lives: 3, answerSeconds: 0, revealSeconds: 0 }, ['a']);
    for (const right of [true, false, true, false, false]) {
      expect(state.phase).toBe('answering');
      state = quizBattleModule.applyAction(answer(state, 'a', right, 0), 'a', { type: 'next' }, cfg, undefined, 0).state;
    }
    expect(state).toMatchObject({ phase: 'finished', correct: { a: 2 } });
  });
  it('asks fresh questions first', () => {
    const seen = QUIZ_QUESTION_BANK.slice(10).map((q) => q.id);
    const { state } = start(quizBattleModule, { questionCount: 10, seen }, ['a']);
    expect(state.questions.every((q) => !seen.includes(q.id))).toBe(true);
  });
});

describe('maze race', () => {
  it('every maze can be finished, and a run stops where there is a choice', () => {
    for (const size of [9, 11, 13, 17, 21] as const) for (const loops of [false, true]) {
      const { state } = start(mazeRaceModule, { size, loops }, ['a'], size);
      expect(state.shortest).toBeGreaterThanOrEqual(2 * (size - 1));
      expect(mazePath(state.walls, size, 0, state.goalIdx).at(-1)).toBe(state.goalIdx);
      for (const dir of ['R', 'D'] as const) {
        if (canStepMaze(state.walls, size, 0, dir) === null) continue;
        const cells = mazeRun(state.walls, size, 0, dir, state.goalIdx);
        const end = cells.at(-1)!;
        const ways = (['U', 'R', 'D', 'L'] as const).filter((d) => canStepMaze(state.walls, size, end, d) !== null).length;
        expect(end === state.goalIdx || end === 0 || ways !== 2).toBe(true);
      }
    }
  });
  it.each(['easy', 'medium', 'hard', 'difficult'] as const)('a %s rival always gets there', (level) => {
    let total = 0;
    for (let seed = 1; seed <= 12; seed++) {
      let { state, cfg, rng } = start(mazeRaceModule, { size: 13, loops: seed % 2 === 0 }, ['bot', 'x'], seed);
      while (!state.winnerPlayerId && state.moves.bot! < 3000) {
        const a = mazeRaceModule.getBotAction!(state, 'bot', level, cfg, rng)!;
        expect(mazeRaceModule.validateAction(state, 'bot', a, cfg).valid).toBe(true);
        state = mazeRaceModule.applyAction(state, 'bot', a, cfg).state;
      }
      expect(state.winnerPlayerId).toBe('bot');
      total += state.steps.bot! / state.shortest;
    }
    if (level === 'difficult') expect(total / 12).toBeCloseTo(1);
    else expect(total / 12).toBeLessThan(12);
  });
});

describe('2048', () => {
  const play = (level: 'easy' | 'hard' | 'difficult', seed: number, size: 4 | 5 = 4, most = 5000) => {
    let { state, cfg, rng } = start(battle2048Module, { targetTile: 0, size }, ['a'], seed);
    while (!state.completed && state.boards.a!.moves < most) state = battle2048Module.applyAction(state, 'a', battle2048Module.getBotAction!(state, 'a', level, cfg, rng)!, cfg).state;
    return state.boards.a!;
  };
  it('stronger rivals score more', () => {
    const mean = (level: 'easy' | 'hard') => [1, 2, 3, 4].reduce((n, s) => n + play(level, s, 4, 1500).score, 0) / 4;
    expect(mean('hard')).toBeGreaterThan(mean('easy') * 4);
  });
  it('plays five by five', () => expect(play('easy', 3, 5, 300).grid).toHaveLength(25));
  it('gives everyone the same tiles, and a player enough of them to move ahead of the server', () => {
    const { state, cfg, rng } = start(battle2048Module, {}, ['a', 'b']);
    let full = state;
    let mine = battle2048Module.sanitizeStateForPlayer!(state, 'a') as typeof state;
    expect(mine.seed).toBeNull();
    for (let i = 0; i < 8; i++) {
      const action = battle2048Module.getBotAction!(full, 'a', 'medium', cfg, rng)!;
      expect(battle2048Module.validateAction(mine, 'a', action, cfg).valid).toBe(true);
      full = battle2048Module.applyAction(full, 'a', action, cfg).state;
      mine = battle2048Module.applyAction(mine, 'a', action, cfg).state;
    }
    expect(mine.boards.a).toEqual(full.boards.a);
    for (const dir of ['U', 'D', 'L', 'R'] as const) expect(battle2048Module.validateAction(mine, 'a', { type: 'move', dir }, cfg).valid).toBe(false);
  });
  it('the last board moving wins once it is ahead, and time settles the rest', () => {
    const { state, cfg } = start(battle2048Module, { timeLimit: 180 }, ['a', 'b']);
    const stuck = { ...state.boards.a!, done: true, score: 3 };
    const ahead = { ...state, boards: { a: stuck, b: { ...state.boards.b!, grid: [2, 2, ...Array<number>(14).fill(0)] } } };
    expect(battle2048Module.applyAction(ahead, 'b', { type: 'move', dir: 'L' }, cfg)).toMatchObject({ completed: true, winnerPlayerIds: ['b'] });
    expect(battle2048Module.onDeadline!(ahead, cfg, T0)).toMatchObject({ completed: true, winnerPlayerIds: ['a'] });
  });
});

describe('quiz questions', () => {
  const rng = (seed: number) => { let a = seed; return { int: (lo: number, hi: number) => { a = (a * 1103515245 + 12345) % 2147483648; return lo + Math.floor((a / 2147483648) * (hi - lo)); } }; };
  const quiz = (over: object, seed = 3) => quizBattleModule.createInitialState({ ...quizBattleModule.defaultConfig, ...over }, { playerIds: ['a'], rng: rng(seed), nowIso: new Date(0).toISOString() } as never).state.questions;

  it('are all complete, with four different answers and no doubles', () => {
    expect(QUIZ_QUESTION_BANK.length).toBeGreaterThan(500);
    expect(new Set(QUIZ_QUESTION_BANK.map((q) => q.id)).size).toBe(QUIZ_QUESTION_BANK.length);
    expect(new Set(QUIZ_QUESTION_BANK.map((q) => q.prompt + q.options.join())).size).toBe(QUIZ_QUESTION_BANK.length);
    for (const q of QUIZ_QUESTION_BANK) {
      expect(new Set(q.options).size, q.prompt).toBe(4);
      expect(q.options.every(Boolean) && q.fact.length > 5, q.prompt).toBe(true);
    }
  });
  it('are as hard as asked for, in every subject', () => {
    for (const category of QUIZ_CATEGORIES) {
      const master = quiz({ category, level: 'master', questionCount: 8 });
      expect(master).toHaveLength(8);
      expect(master.every((q) => q.level === 4), category).toBe(true);
      if (category !== 'all') expect(new Set(master.map((q) => q.category))).toEqual(new Set([category]));
      expect(quiz({ category, level: 'easy', questionCount: 4 }).every((q) => (q.level ?? 1) === 1), category).toBe(true);
    }
    const climb = quiz({ level: 'mixed', questionCount: 12 }).map((q) => q.level ?? 1);
    expect(climb).toEqual([...climb].sort());
    expect(new Set(climb).size).toBe(4);
  });
  it('leave the ones already had for later', () => {
    const first = quiz({ category: 'physics', level: 'master', questionCount: 5 });
    const then = quiz({ category: 'physics', level: 'master', questionCount: 5, seen: first.map((q) => q.id) }, 8);
    expect(then.some((q) => first.some((f) => f.id === q.id))).toBe(false);
  });
  it('about numbers are worked out right', () => {
    const r = rng(21);
    for (let i = 0; i < 1500; i++) {
      const q = makeMaths(((i % 4) + 1) as 1, r, `m${i}`);
      expect(new Set(q.options).size, q.prompt).toBe(4);
      expect(JSON.stringify(q)).not.toMatch(/NaN|undefined|Infinity/);
      const sum = /^What is (\d+) ([+−×]) (\d+)\?$/.exec(q.prompt);
      if (sum) expect(Number(q.options[q.correctIndex]!.replace(/,/g, ''))).toBe({ '+': (a: number, b: number) => a + b, '−': (a: number, b: number) => a - b, '×': (a: number, b: number) => a * b }[sum[2]!]!(Number(sum[1]), Number(sum[3])));
      const row = /1 \+ 2 \+ 3 \+ \.\.\. \+ (\d+)/.exec(q.prompt);
      if (row) expect(q.options[0]!.replace(/,/g, '')).toBe(String((Number(row[1]) * (Number(row[1]) + 1)) / 2));
    }
  });
});
