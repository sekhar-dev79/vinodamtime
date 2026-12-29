import { describe, expect, it } from 'vitest';
import {
  carromModule, CARROM_FRICTION, carromLaunchSpeed, createInitialCarromRack, isLegalBaseline, nearestLegalBaseline,
  predictCarromAim, seatToBoard, simulateCarromShot, type CarromAction, type CarromDisc, type CarromState,
} from '../../packages/games/carrom/src/index.js';
import { nowIso, seededRng } from './helpers/rng.js';

const start = (n: number, over: object = {}) => {
  const config = { ...carromModule.defaultConfig, ...over };
  const state = carromModule.createInitialState(config, { playerIds: Array.from({ length: n }, (_, i) => `p${i + 1}`), rng: seededRng(1), nowIso } as never).state;
  return { config, state };
};
const coin = (id: string, kind: CarromDisc['kind'], x: number, y: number, pocketed = false): CarromDisc => ({ id, kind, x, y, pocketed });
/** Everything down except the listed coins */
const layout = (state: CarromState, live: CarromDisc[], extra: Partial<CarromState> = {}): CarromState => ({
  ...state,
  coins: state.coins.map((c) => live.find((l) => l.id === c.id) ?? { ...c, pocketed: true }),
  shotsCount: 5,
  ...extra,
});
const straight = (x: number, power = 0.5): CarromAction => ({ type: 'shoot', baselineX: x, angleRad: -Math.PI / 2, power });
/** Sends a coin sitting between the striker and the top-right pocket straight in */
const potLine = (() => {
  const angle = Math.atan2(8.5 - 81.6, 91.5 - 50);
  return { angle, at: (d: number): [number, number] => [50 + Math.cos(angle) * d, 81.6 + Math.sin(angle) * d] };
})();
const pot: CarromAction = { type: 'shoot', baselineX: 50, angleRad: potLine.angle, power: 0.34 };
const inLine = (id: string, kind: CarromDisc['kind']) => coin(id, kind, ...potLine.at(60));
const play = (state: CarromState, action: CarromAction) => carromModule.applyAction(state, 'p1', action, carromModule.defaultConfig, seededRng(1)).state;

describe('Carrom physics', () => {
  it('slides to a stop exactly where constant friction says it should', () => {
    const far = simulateCarromShot([], 0, { baselineX: 50, angleRad: -Math.PI / 2, power: 0.2 }, { recordFrames: true, friction: 250 });
    const distance = 81.6 - far.frames.at(-1)!.striker[1];
    const v = carromLaunchSpeed(0.2);
    expect(distance).toBeCloseTo((v * v) / (2 * 250), 0);
  });

  it('matches the aim line at any power and angle', () => {
    for (let i = 0; i < 40; i++) {
      const target = coin('w0', 'white', 30 + (i % 8) * 5.5, 25 + (i % 5) * 8);
      const baselineX = 30 + i;
      const cut = ((i % 7) - 3) * 0.55;
      const angleRad = Math.atan2(target.y - 81.6, target.x + cut - baselineX);
      const aim = predictCarromAim([target], 0, baselineX, angleRad);
      expect(aim.hitKind).toBe('coin');
      const { frames } = simulateCarromShot([target], 0, { baselineX, angleRad, power: 0.5 + (i % 5) / 10 }, { recordFrames: true });
      const hit = frames.findIndex((f) => f.events.some((e) => e.kind === 'hit'));
      const [x, y] = frames[hit + 1]!.coins[0]!;
      const len = Math.hypot(x - target.x, y - target.y);
      const alignment = ((x - target.x) * aim.deflectDir![0] + (y - target.y) * aim.deflectDir![1]) / len;
      expect(alignment).toBeGreaterThan(0.9995);
    }
  });

  it('plays the same from every seat', () => {
    const shot = { baselineX: 42, angleRad: -1.4, power: 0.8 };
    const base = simulateCarromShot([coin('w0', 'white', 45, 40)], 0, shot);
    for (const seat of [1, 2, 3] as const) {
      const [x, y] = seatToBoard(seat, 45, 40);
      const turned = simulateCarromShot([coin('w0', 'white', x, y)], seat, shot);
      const [ex, ey] = seatToBoard(seat, base.coins[0]!.x, base.coins[0]!.y);
      expect(turned.coins[0]!.x).toBeCloseTo(ex, 1);
      expect(turned.coins[0]!.y).toBeCloseTo(ey, 1);
    }
  });

  it('never creates energy or lets discs overlap', () => {
    for (let i = 0; i < 12; i++) {
      const { coins } = simulateCarromShot(createInitialCarromRack(), 0, { baselineX: 35 + i * 2.5, angleRad: Math.atan2(-31.6, 15 - i * 2.5), power: 1 }, { friction: CARROM_FRICTION.fast });
      const live = coins.filter((c) => !c.pocketed);
      for (const a of live) {
        expect(a.x).toBeGreaterThan(6.7);
        expect(a.x).toBeLessThan(93.3);
        for (const b of live) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(4.6);
      }
    }
  });
});

describe('Carrom rules', () => {
  it('keeps the striker off coins and off half-covered base circles', () => {
    expect(isLegalBaseline([], 0, 50)).toBe(true);
    expect(isLegalBaseline([], 0, 22.5)).toBe(true);
    expect(isLegalBaseline([], 0, 25)).toBe(false);
    const blocked = [coin('w0', 'white', 50, 81.6)];
    expect(isLegalBaseline(blocked, 0, 52)).toBe(false);
    expect(isLegalBaseline(blocked, 0, nearestLegalBaseline(blocked, 0, 50))).toBe(true);
  });

  it('gives another shot for your own coin, and passes for a rival coin', () => {
    const { state } = start(2);
    const rest = [coin('w1', 'white', 20, 50), coin('b1', 'black', 20, 30), coin('q0', 'queen', 30, 40)];
    const mine = play(layout(state, [inLine('w0', 'white'), ...rest]), pot);
    expect(mine.lastShot!.pocketed).toEqual(['white']);
    expect(mine.currentTurnPlayerId).toBe('p1');
    const theirs = play(layout(state, [inLine('b0', 'black'), ...rest]), pot);
    expect(theirs.currentTurnPlayerId).toBe('p2');
  });

  it('makes you cover the queen with the next shot', () => {
    const { state } = start(2);
    const rest = [coin('w1', 'white', 20, 50), coin('w2', 'white', 24, 60), coin('b1', 'black', 20, 30)];
    const taken = play(layout(state, [inLine('q0', 'queen'), ...rest]), pot);
    expect(taken.queenPendingCoverBy).toBe('p1');
    expect(taken.currentTurnPlayerId).toBe('p1');
    const missed = play(taken, straight(70, 0.1));
    expect(missed.queenOwner).toBeNull();
    expect(missed.coins.find((c) => c.kind === 'queen')).toMatchObject({ pocketed: false, x: 50, y: 50 });
    const covered = play({ ...taken, coins: layout(state, [inLine('w0', 'white'), ...rest]).coins }, pot);
    expect(covered.queenOwner).toBe('p1');
  });

  it('sends the queen back if you have no coin yet', () => {
    const { state } = start(2);
    const all = state.coins.map((c, i) => (c.kind === 'queen' ? inLine('q0', 'queen') : { ...c, x: 12 + (i % 5) * 5, y: 20 + Math.floor(i / 5) * 6 }));
    const next = play({ ...state, coins: all, shotsCount: 3 }, pot);
    expect(next.lastShot!.pocketed).toEqual(['queen']);
    expect(next.queenPendingCoverBy).toBeNull();
    expect(next.currentTurnPlayerId).toBe('p2');
  });

  it('charges a coin for a pocketed striker, or a due when there is none to give', () => {
    const { state } = start(2);
    const scratch: CarromAction = { ...pot, power: 0.6 };
    const some = play(layout(state, [coin('w0', 'white', 20, 50), coin('b1', 'black', 20, 30), coin('q0', 'queen', 30, 40)]), scratch);
    expect(some.lastShot!.strikerPocketed).toBe(true);
    expect(some.scores.p1).toBe(7);
    expect(some.currentTurnPlayerId).toBe('p2');
    const none = play({ ...state, coins: state.coins.map((c, i) => ({ ...c, x: 12 + (i % 5) * 5, y: 20 + Math.floor(i / 5) * 6 })), shotsCount: 3 }, scratch);
    expect(none.dues.p1).toBe(1);
  });

  it('refuses the last coin while the queen is out, and wins when she is covered', () => {
    const { state } = start(2);
    const last = [inLine('w0', 'white'), coin('b1', 'black', 20, 30), coin('b2', 'black', 26, 30)];
    const early = play(layout(state, [...last, coin('q0', 'queen', 30, 40)]), pot);
    expect(early.winnerPlayerId).toBeNull();
    expect(early.coins.filter((c) => c.kind === 'white' && !c.pocketed)).toHaveLength(2);
    const won = play(layout(state, last, { queenOwner: 'p1' }), pot);
    expect(won.winnerPlayerId).toBe('p1');
    expect(won.boardPoints).toBe(5);
  });

  it('allows back shots only outside classic rules', () => {
    const back: CarromAction = { type: 'shoot', baselineX: 50, angleRad: 1.2, power: 0.5 };
    const classic = start(2);
    expect(carromModule.validateAction(classic.state, 'p1', back, classic.config).valid).toBe(false);
    const free = start(2, { gameStyle: 'freestyle' });
    expect(carromModule.validateAction(free.state, 'p1', back, free.config).valid).toBe(true);
  });

  it.each([
    ['classic', 2], ['classic', 4], ['disc-pool', 2], ['freestyle', 2], ['freestyle', 3],
  ] as const)('bots finish a %s board with %i players', (gameStyle, n) => {
    let { config, state } = start(n, { gameStyle });
    const rng = seededRng(n + gameStyle.length);
    let shots = 0;
    while (!state.winnerPlayerId && shots++ < 400) {
      const pid = state.currentTurnPlayerId;
      const action = carromModule.getBotAction!(state, pid, 'hard', config, rng)!;
      expect(carromModule.validateAction(state, pid, action, config)).toEqual({ valid: true });
      state = carromModule.applyAction(state, pid, action, config, rng).state;
    }
    expect(state.winnerPlayerId).toBeTruthy();
    if (n === 4) expect(state.winnerPlayerIds).toHaveLength(2);
  });

  it('has bots that get stronger with each level', () => {
    const potRate = (level: string) => {
      let shots = 0;
      let pots = 0;
      for (let game = 0; game < 8; game++) {
        let { config, state } = start(2);
        const rng = seededRng(game * 31 + 7);
        while (!state.winnerPlayerId && state.shotsCount < 200) {
          const pid = state.currentTurnPlayerId;
          state = carromModule.applyAction(state, pid, carromModule.getBotAction!(state, pid, level as never, config, rng)!, config, rng).state;
          shots++;
          if (state.lastShot!.pocketed.includes(state.sides[pid]!)) pots++;
        }
      }
      return pots / shots;
    };
    const rates = ['easy', 'medium', 'hard', 'difficult'].map(potRate);
    expect([...rates].sort((a, b) => a - b)).toEqual(rates);
    expect(rates[0]!).toBeLessThan(0.4);
    expect(rates[3]!).toBeGreaterThan(0.65);
  });
});
