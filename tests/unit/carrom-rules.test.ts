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

  it('matches the aim line behind the base line and off a cushion', () => {
    for (let i = 0; i < 24; i++) {
      const target = coin('w0', 'white', 24 + i * 2.2, 88 + (i % 5));
      const baselineX = nearestLegalBaseline([target], 0, 34 + i * 1.3);
      const angleRad = Math.atan2(target.y - 81.6, target.x - baselineX);
      const aim = predictCarromAim([target], 0, baselineX, angleRad);
      expect(aim.coinId).toBe('w0');
      const sim = simulateCarromShot([target], 0, { baselineX, angleRad, power: 0.6 }, { recordFrames: true });
      expect(sim.frames.some((f) => f.events.some((e) => e.kind === 'hit'))).toBe(true);
    }
    for (let deg = 0; deg < 360; deg += 15) {
      const angleRad = ((deg + 4) * Math.PI) / 180;
      const aim = predictCarromAim([], 0, 50, angleRad);
      const { frames } = simulateCarromShot([], 0, { baselineX: 50, angleRad, power: 0.7 }, { recordFrames: true });
      if (aim.hitKind === 'pocket') {
        const end = frames.find((f) => f.events.some((e) => e.kind === 'foul' || e.kind === 'wall'))!;
        expect(end.events[0]!.kind, `at ${deg}`).toBe('foul');
        continue;
      }
      const wall = frames.findIndex((f) => f.events.some((e) => e.kind === 'wall'));
      const [ax, ay] = frames[wall]!.striker;
      const [bx, by] = frames[wall + 2]!.striker;
      const rx = aim.rebound!.x - aim.hitX;
      const ry = aim.rebound!.y - aim.hitY;
      const len = Math.hypot(rx, ry) * Math.hypot(bx - ax, by - ay);
      if (len > 20) expect((rx * (bx - ax) + ry * (by - ay)) / len, `at ${deg}`).toBeGreaterThan(0.999);
    }
  });

  it('still hits a coin the striker rests against', () => {
    const touching = coin('w0', 'white', 50, 87.1);
    expect(predictCarromAim([touching], 0, 50, Math.PI / 2).coinId).toBe('w0');
    expect(predictCarromAim([touching], 0, 50, -Math.PI / 2).hitKind).toBe('wall');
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

  it('gives a head-on hit exactly what a 15 g striker gives a 5.5 g coin', () => {
    const { frames } = simulateCarromShot([coin('w0', 'white', 50, 45)], 0, { baselineX: 50, angleRad: -Math.PI / 2, power: 0.6 }, { recordFrames: true, friction: 0.001 });
    const hit = frames.findIndex((f) => f.events.some((e) => e.kind === 'hit'));
    const speed = (i: number, k: 'striker' | 0) => { const at = (n: number) => (k === 'striker' ? frames[n]!.striker : frames[n]!.coins[0]!)[1]; return (at(i) - at(i + 2)) * 90; };
    const before = speed(hit - 4, 'striker');
    const own = speed(hit + 1, 'striker');
    const struck = speed(hit + 1, 0);
    expect(2.7 * own + struck).toBeCloseTo(2.7 * before, -1);
    expect((struck - own) / before).toBeCloseTo(0.95, 1);
    expect(frames.at(-1)!.coins[0]![3]).toBe(0);
  });

  it('turns coins on a thin hit, one way on one side and the other way on the other', () => {
    const turn = (x: number) => simulateCarromShot([coin('w0', 'white', x, 40)], 0, { baselineX: 50, angleRad: -Math.PI / 2, power: 0.6 }, { recordFrames: true }).frames.at(-1)!.coins[0]![3];
    expect(Math.abs(turn(46.5))).toBeGreaterThan(1);
    expect(turn(46.5)).toBeCloseTo(-turn(53.5), 1);
  });

  it('sends a blow through touching coins to the last one', () => {
    const row = [0, 1, 2, 3].map((i) => coin(`w${i}`, 'white', 50, 60 - i * 4.8));
    const { coins } = simulateCarromShot(row, 0, { baselineX: 50, angleRad: -Math.PI / 2, power: 0.25 }, {});
    const moved = coins.map((c, i) => row[i]!.y - c.y);
    expect(Math.max(...moved)).toBe(moved[3]);
    expect(moved[3]).toBeGreaterThan(10);
  });

  it('keeps discs apart and on the board, and only ever slows down, in every picture of a hard break', () => {
    for (let i = 0; i < 10; i++) {
      const { frames } = simulateCarromShot(createInitialCarromRack(), 0, { baselineX: 36 + i * 3, angleRad: Math.atan2(-31.6, 14 - i * 3), power: 1 }, { recordFrames: true, friction: CARROM_FRICTION.fast });
      const energy: number[] = [];
      frames.forEach((f, n) => {
        const live = [{ p: f.striker, r: 3.1 }, ...f.coins.map((p) => ({ p, r: 2.4 }))].filter((d) => !d.p[2]);
        live.forEach((a, j) => {
          expect(Math.min(a.p[0], a.p[1], 100 - a.p[0], 100 - a.p[1])).toBeGreaterThan(4.4 + a.r - 0.01);
          for (const b of live.slice(j + 1)) expect(Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]), `shot ${i}, picture ${n}`).toBeGreaterThan(a.r + b.r - 0.05);
        });
        if (n === 0) return;
        const was = frames[n - 1]!;
        energy.push([f.striker, ...f.coins].reduce((sum, p, k) => { const q = k ? was.coins[k - 1]! : was.striker; return sum + (k ? 1 : 2.7) * ((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2); }, 0));
        // A bounce in the middle of a picture hides some of the pace, so look back over a few of them
        if (n > 6) expect(energy[n - 1], `shot ${i}, picture ${n}`).toBeLessThan(Math.max(...energy.slice(n - 7, n - 1)) * 1.01 + 0.02);
      });
    }
  });

  it('never creates energy or lets discs overlap', () => {
    for (let i = 0; i < 12; i++) {
      const { coins } = simulateCarromShot(createInitialCarromRack(), 0, { baselineX: 35 + i * 2.5, angleRad: Math.atan2(-31.6, 15 - i * 2.5) + (i % 3 === 2 ? Math.PI : 0), power: 1 }, { friction: CARROM_FRICTION.fast });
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

  it('lets the striker go any way round in every style', () => {
    for (const gameStyle of ['classic', 'freestyle', 'disc-pool'] as const) {
      const { state, config } = start(2, { gameStyle });
      for (let deg = 0; deg < 360; deg += 5) {
        const shot: CarromAction = { type: 'shoot', baselineX: 50, angleRad: (deg * Math.PI) / 180, power: 0.6 };
        expect(carromModule.validateAction(state, 'p1', shot, config).valid, `${gameStyle} at ${deg}`).toBe(true);
      }
    }
  });

  it('pockets a coin lying behind the base line', () => {
    const { state } = start(2);
    // Between the line and the near cushion, on the way to the bottom right pocket
    const target = coin('w0', 'white', 82, 90.2);
    const x = 60;
    const hits = [];
    for (let deg = 5; deg < 60; deg += 0.25) {
      const after = play(layout(state, [target, coin('w1', 'white', 50, 30), coin('b0', 'black', 40, 30)]), { type: 'shoot', baselineX: x, angleRad: (deg * Math.PI) / 180, power: 0.35 });
      if (after.lastShot!.pocketed.includes('white') && !after.lastShot!.strikerPocketed) hits.push(deg);
    }
    expect(hits.length).toBeGreaterThan(0);
  });

  it('has bots that go for a coin behind their own line', () => {
    const { state, config } = start(2);
    const board = layout(state, [coin('w0', 'white', 82, 90.2), coin('w1', 'white', 18, 90.2), coin('b0', 'black', 50, 12)], { currentTurnPlayerId: 'p1', queenOwner: 'p2' });
    const angles = Array.from({ length: 12 }, (_, i) => carromModule.getBotAction!(board, 'p1', 'difficult', config, seededRng(i + 1))!);
    for (const a of angles) expect(carromModule.validateAction(board, 'p1', a, config).valid).toBe(true);
    expect(angles.some((a) => Math.sin(a.angleRad) > 0)).toBe(true);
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
