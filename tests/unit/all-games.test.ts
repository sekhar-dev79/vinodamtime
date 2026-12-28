import { describe, expect, it } from 'vitest';
import { battle2048Module, hasAny2048Move, slide2048Grid } from '../../packages/games/battle-2048/src/index.js';
import { carromModule, createInitialCarromRack, predictCarromAim, simulateCarromShot } from '../../packages/games/carrom/src/index.js';
import { GAME_CATALOG } from '../../packages/config/src/index.js';
import { createNodeCsprng } from '../../packages/fairness/src/node.js';
import { createDefaultJaldiFiveConfig, shouldGameComplete } from '../../packages/games/jaldi-five/src/index.js';
import {
  computeMovableTokens,
  LUDO_FINISHED_POS,
  LUDO_SAFE_SQUARES,
  ludoModule,
  toAbsoluteTrackSquare,
} from '../../packages/games/ludo/src/index.js';
import { canStepMaze, mazeRaceModule } from '../../packages/games/maze-race/src/index.js';
import { QUIZ_QUESTION_BANK, quizBattleModule } from '../../packages/games/quiz-battle/src/index.js';
import {
  CLASSIC_LADDERS,
  CLASSIC_SNAKES,
  snakeLadderModule,
  squareToGridCoord,
} from '../../packages/games/snake-and-ladder/src/index.js';
import { resolveStraightLineCells, wordHuntModule } from '../../packages/games/word-hunt/src/index.js';

describe('All 14 Games Available & Engine Invariants', () => {
  const rng = createNodeCsprng();

  it('marks all 14 catalog games as available and offlineCapable', () => {
    expect(GAME_CATALOG.length).toBe(14);
    expect(GAME_CATALOG.filter((g) => g.status === 'coming_soon')).toHaveLength(0);
    expect(GAME_CATALOG.every((g) => g.status === 'available')).toBe(true);
    expect(GAME_CATALOG.every((g) => g.offlineCapable)).toBe(true);
  });

  it('Ludo enforces safe squares, yard exit on 6, exact home finish, and captures', () => {
    const init = ludoModule.createInitialState(ludoModule.defaultConfig, {
      playerIds: ['p1', 'p2'],
      rng,
      nowIso: new Date().toISOString(),
    });
    expect(computeMovableTokens([-1, -1, -1, -1], 5, true)).toEqual([]);
    expect(computeMovableTokens([-1, -1, -1, -1], 6, true)).toEqual([0, 1, 2, 3]);
    expect(computeMovableTokens([54, 56, -1, -1], 3, true)).toEqual([]); // cannot overshoot 56
    expect(computeMovableTokens([54, 56, -1, -1], 2, true)).toEqual([0]); // exact finish to 56
    expect(LUDO_SAFE_SQUARES.includes(toAbsoluteTrackSquare('red', 0)!)).toBe(true);
    expect(toAbsoluteTrackSquare('red', LUDO_FINISHED_POS)).toBeNull();

    // Verify forced capture sends opponent back to yard (-1)
    const fixedRng = { int: () => 2 };
    const preCapture = {
      ...init.state,
      phase: 'move' as const,
      lastDice: 2,
      movableTokenIndices: [0],
      tokens: {
        p1: [1, -1, -1, -1], // red pos 1 -> moves to 3 (abs 3, NOT safe)
        p2: [29, -1, -1, -1], // yellow offset 26 + 29 = 55 % 52 = abs 3!
      },
    };
    const afterCap = ludoModule.applyAction(preCapture, 'p1', { type: 'move', tokenIndex: 0 }, ludoModule.defaultConfig, fixedRng);
    expect(afterCap.state.tokens.p2![0]).toBe(-1);
    expect(afterCap.currentTurnPlayerId).toBe('p1'); // extra roll on capture!
    expect(afterCap.state.phase).toBe('roll');

    // Out-of-turn action rejected strictly
    expect(ludoModule.validateAction(afterCap.state, 'p2', { type: 'roll' }, ludoModule.defaultConfig).valid).toBe(false);

    // Bonus roll on rolling 6 and moving out of yard
    const roll6 = ludoModule.applyAction(init.state, 'p1', { type: 'roll' }, ludoModule.defaultConfig, { int: () => 6 });
    expect(roll6.state.phase).toBe('move');
    const outOfYard = ludoModule.applyAction(roll6.state, 'p1', { type: 'move', tokenIndex: 0 }, ludoModule.defaultConfig, { int: () => 6 });
    expect(outOfYard.state.tokens.p1![0]).toBe(0);
    expect(outOfYard.currentTurnPlayerId).toBe('p1');
    expect(outOfYard.state.phase).toBe('roll');

    // Bonus roll on landing a token HOME (position 56) when other tokens remain
    const preHome = {
      ...init.state,
      phase: 'move' as const,
      lastDice: 2,
      movableTokenIndices: [0],
      tokens: { p1: [54, -1, -1, -1], p2: [-1, -1, -1, -1] },
    };
    const afterHome = ludoModule.applyAction(preHome, 'p1', { type: 'move', tokenIndex: 0 }, ludoModule.defaultConfig, { int: () => 2 });
    expect(afterHome.state.tokens.p1![0]).toBe(56);
    expect(afterHome.completed).toBe(false);
    expect(afterHome.currentTurnPlayerId).toBe('p1');
    expect(afterHome.state.phase).toBe('roll');

    // Verify all 4 bot difficulties return valid actions for Ludo
    for (const diff of ['easy', 'medium', 'hard', 'difficult'] as const) {
      const rollAct = ludoModule.getBotAction!(init.state, 'p1', diff, ludoModule.defaultConfig, rng);
      expect(rollAct).toEqual({ type: 'roll' });
      const moveAct = ludoModule.getBotAction!(preCapture, 'p1', diff, ludoModule.defaultConfig, rng);
      expect(moveAct?.type).toBe('move');
    }
  });

  it('Snake & Ladder board has no loops, valid bounds, and accurate boustrophedon coords', () => {
    for (const [fromS, to] of Object.entries(CLASSIC_LADDERS)) {
      const from = Number(fromS);
      expect(to).toBeGreaterThan(from);
      expect(CLASSIC_SNAKES[to]).toBeUndefined();
      expect(CLASSIC_SNAKES[from]).toBeUndefined();
    }
    for (const [headS, tail] of Object.entries(CLASSIC_SNAKES)) {
      const head = Number(headS);
      expect(tail).toBeLessThan(head);
      expect(head).toBeLessThan(100);
      expect(CLASSIC_LADDERS[tail]).toBeUndefined();
    }
    expect(squareToGridCoord(1)).toEqual([9, 0]);
    expect(squareToGridCoord(10)).toEqual([9, 9]);
    expect(squareToGridCoord(11)).toEqual([8, 9]);
    expect(squareToGridCoord(100)).toEqual([0, 0]);

    const init = snakeLadderModule.createInitialState(snakeLadderModule.defaultConfig, {
      playerIds: ['p1', 'p2'],
      rng,
      nowIso: new Date().toISOString(),
    });
    const res = snakeLadderModule.applyAction(init.state, 'p1', { type: 'roll' }, snakeLadderModule.defaultConfig, { int: () => 4 });
    // 0 + 4 = 4 -> ladder to 14!
    expect(res.state.positions.p1).toBe(14);
    expect(res.state.lastEventKind).toBe('ladder');
    // Strict turn ownership: p1 cannot roll again during p2's turn!
    expect(res.currentTurnPlayerId).toBe('p2');
    expect(snakeLadderModule.validateAction(res.state, 'p1', { type: 'roll' }, snakeLadderModule.defaultConfig).valid).toBe(false);
    expect(snakeLadderModule.validateAction(res.state, 'p2', { type: 'roll' }, snakeLadderModule.defaultConfig).valid).toBe(true);
  });

  it('Jaldi Five finishes immediately when Full House is claimed under default finishCondition', () => {
    const cfg = createDefaultJaldiFiveConfig();
    expect(cfg.finishCondition).toBe('full_house_or_90');
    expect(shouldGameComplete(cfg, 45, new Set(['full_house']))).toBe(true);
    expect(shouldGameComplete(cfg, 25, new Set(['early_five', 'top_line']))).toBe(false);
  });

  it('Carrom initializes exact 19-disc rack and simulates deterministic elastic collisions', () => {
    const rack = createInitialCarromRack();
    expect(rack).toHaveLength(19);
    expect(rack.filter((c) => c.kind === 'white')).toHaveLength(9);
    expect(rack.filter((c) => c.kind === 'black')).toHaveLength(9);
    expect(rack.filter((c) => c.kind === 'queen')).toHaveLength(1);

    const sim = simulateCarromShot(rack, 'white', {
      type: 'shoot',
      baselineX: 50,
      angleRad: -Math.PI / 2,
      power: 0.9,
      speedMode: 'fast',
    }, true);
    // Breaking shot straight up must scatter coins off center (50,50) and record collision events
    const moved = sim.coins.some((c, i) => Math.hypot(c.x - rack[i]!.x, c.y - rack[i]!.y) > 1);
    expect(moved).toBe(true);
    expect(sim.frames.some((f) => f.events.some((e) => e.kind === 'hit'))).toBe(true);

    // Pro ray-cast aim preview must detect a coin straight above baseline center
    const preview = predictCarromAim(rack, 'white', 50, -Math.PI / 2);
    expect(preview.hitKind).toBe('coin');
    expect(preview.deflectDir).toBeDefined();

    // Speed multiplier verification: turbo frame reaches further distance than slow in first 10 frames
    const slow = simulateCarromShot(rack, 'white', { type: 'shoot', baselineX: 50, angleRad: -Math.PI / 2, power: 0.8, speedMode: 'slow' }, true);
    const turbo = simulateCarromShot(rack, 'white', { type: 'shoot', baselineX: 50, angleRad: -Math.PI / 2, power: 0.8, speedMode: 'turbo' }, true);
    expect(turbo.frames[4]!.striker[1]).toBeLessThan(slow.frames[4]!.striker[1]);

    const init = carromModule.createInitialState(carromModule.defaultConfig, {
      playerIds: ['p1', 'p2'],
      rng,
      nowIso: new Date().toISOString(),
    });
    expect(carromModule.validateAction(init.state, 'p1', { type: 'shoot', baselineX: 50, angleRad: -1.5, power: 0.8 }).valid).toBe(true);
    expect(carromModule.validateAction(init.state, 'p2', { type: 'shoot', baselineX: 50, angleRad: -1.5, power: 0.8 }).valid).toBe(false);

    // Verify all 4 Carrom bot difficulties return valid shots
    for (const diff of ['easy', 'medium', 'hard', 'difficult'] as const) {
      const shot = carromModule.getBotAction!(init.state, 'p1', diff, carromModule.defaultConfig, rng);
      expect(shot?.type).toBe('shoot');
      expect(Number.isFinite(shot!.angleRad)).toBe(true);
    }
  });

  it('Word Hunt places words accurately in EN, TE, and HI and scores valid straight lines', () => {
    for (const language of ['en', 'te', 'hi'] as const) {
      const init = wordHuntModule.createInitialState(
        { gridSize: 8, language, category: 'mixed', wordCount: 5 },
        { playerIds: ['p1'], rng, nowIso: new Date().toISOString() },
      );
      expect(init.state.words.length).toBeGreaterThanOrEqual(4);
      const target = init.state.words[0]!;
      const start = target.cells[0]!;
      const end = target.cells[target.cells.length - 1]!;
      expect(resolveStraightLineCells(8, start, end)).toEqual(target.cells);

      const res = wordHuntModule.applyAction(init.state, 'p1', { type: 'claim_word', startIdx: start, endIdx: end }, { gridSize: 8, language, category: 'mixed', wordCount: 5 });
      expect(res.state.foundCount).toBe(1);
      expect(res.state.scores.p1).toBeGreaterThanOrEqual(10);
    }
  });

  it('Quiz Battle has accurate bank, scores streaks, and hides answers via sanitizeStateForPlayer', () => {
    expect(QUIZ_QUESTION_BANK.length).toBeGreaterThanOrEqual(30);
    const init = quizBattleModule.createInitialState(
      { category: 'all', questionCount: 5 },
      { playerIds: ['p1', 'p2'], rng, nowIso: new Date().toISOString() },
    );
    const sanitized = quizBattleModule.sanitizeStateForPlayer!(init.state, 'p1') as typeof init.state;
    expect(sanitized.questions[0]!.correctIndex).toBe(-1);
    expect(sanitized.questions[0]!.fact).toBe('');

    const rightOpt = init.state.questions[0]!.correctIndex;
    const step1 = quizBattleModule.applyAction(init.state, 'p1', { type: 'answer', optionIndex: rightOpt }, { category: 'all', questionCount: 5 });
    const step2 = quizBattleModule.applyAction(step1.state, 'p2', { type: 'answer', optionIndex: (rightOpt + 1) % 4 }, { category: 'all', questionCount: 5 });
    expect(step2.state.phase).toBe('reveal');
    expect(step2.state.scores.p1).toBe(100);
    expect(step2.state.scores.p2).toBe(0);
    const revealedSanitized = quizBattleModule.sanitizeStateForPlayer!(step2.state, 'p1') as typeof init.state;
    expect(revealedSanitized.questions[0]!.correctIndex).toBe(rightOpt);
  });

  it('Maze Race generates guaranteed solvable perfect mazes via BFS', () => {
    const init = mazeRaceModule.createInitialState({ size: 11 }, { playerIds: ['p1', 'p2'], rng, nowIso: new Date().toISOString() });
    const { walls, size, goalIdx } = init.state;
    const seen = new Set<number>([0]);
    const queue = [0];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const dir of ['U', 'R', 'D', 'L'] as const) {
        const nxt = canStepMaze(walls, size, cur, dir);
        if (nxt !== null && !seen.has(nxt)) {
          seen.add(nxt);
          queue.push(nxt);
        }
      }
    }
    expect(seen.size).toBe(size * size);
    expect(seen.has(goalIdx)).toBe(true);
  });

  it('2048 Battle slides & merges single-pass accurately and uses equivalent starts', () => {
    const merged = slide2048Grid([2, 2, 2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 'L');
    expect(merged.grid.slice(0, 4)).toEqual([4, 4, 0, 0]);
    expect(merged.gained).toBe(8);

    const noMerge = slide2048Grid([2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2], 'L');
    expect(noMerge.changed).toBe(false);
    expect(hasAny2048Move(noMerge.grid)).toBe(false);

    const init = battle2048Module.createInitialState({ targetTile: 2048 }, { playerIds: ['p1', 'p2'], rng, nowIso: new Date().toISOString() });
    expect(init.state.boards.p1!.grid).toEqual(init.state.boards.p2!.grid);
  });
});
