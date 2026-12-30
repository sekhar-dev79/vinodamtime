import { z } from 'zod';
import type { RandomSource } from '@vinodam/fairness';
import type { GameModule } from '@vinodam/game-engine';

export const vamanaConfigSchema = z.object({
  /** Vamana Guntalu runs on through the pits. Kalah has a store at each end. */
  rules: z.enum(['vamana', 'kalah']).default('vamana'),
  seeds: z.number().int().min(3).max(7).default(5),
  /** Only for Vamana Guntalu: seeds won are planted again for the next round */
  rounds: z.number().int().min(1).max(5).default(1),
  /** A pit that reaches four seeds goes to its owner at once */
  fours: z.boolean().default(true),
});
export type VamanaConfig = z.infer<typeof vamanaConfigSchema>;

export type VamanaAction = { type: 'sow'; pit: number } | { type: 'next' } | { type: 'resign' };

/** One thing a hand did: lift a pit, drop a seed, or take a pit. `pit` is -1 or -2 for the first or second store. */
export type VamanaTrace = [kind: 'lift' | 'drop' | 'take' | 'four', pit: number, to?: 0 | 1];

export interface VamanaState {
  playerOrder: [string, string];
  rules: VamanaConfig['rules'];
  /** Pits on each side */
  side: number;
  seeds: number;
  rounds: number;
  round: number;
  fours: boolean;
  /** The first half belongs to the first player. Sowing runs upwards and round again. */
  pits: number[];
  /** Pits left out because their owner could not fill them */
  closed: number[];
  store: [number, number];
  currentTurnPlayerId: string;
  starter: string;
  last: { by: string; pit: number; trace: VamanaTrace[]; won: number; again: boolean; before: number[]; storeBefore: [number, number] } | null;
  roundResult: { winnerId: string | null } | null;
  moves: number;
  winnerPlayerId: string | null;
  isDraw: boolean;
  resigned: boolean;
}

export const vamanaSide = (s: Pick<VamanaState, 'playerOrder'>, id: string): 0 | 1 => (s.playerOrder[0] === id ? 0 : 1);
export const ownerOf = (pit: number, side: number): 0 | 1 => (pit < side ? 0 : 1);
export const ownPits = (s: Pick<VamanaState, 'pits' | 'side'>, who: 0 | 1): number[] => Array.from({ length: s.side }, (_, i) => i + who * s.side).filter((p) => s.pits[p]! > 0);

type Table = Pick<VamanaState, 'pits' | 'store' | 'side' | 'rules' | 'closed' | 'fours'>;

/** Plays one pit out. Returns the new table, and a trace of every seed when asked for one. */
export function sow(t: Table, pit: number, who: 0 | 1, trace?: VamanaTrace[]): { pits: number[]; store: [number, number]; again: boolean } {
  const pits = t.pits.slice();
  const store: [number, number] = [...t.store];
  const n = pits.length;
  const step = (p: number) => {
    do p = (p + 1) % n; while (t.closed.includes(p));
    return p;
  };
  const lift = (p: number) => {
    const k = pits[p]!;
    pits[p] = 0;
    trace?.push(['lift', p]);
    return k;
  };
  let hand = lift(pit);

  if (t.rules === 'kalah') {
    // Positions run round the pits with your own store after your last pit
    let at = pit;
    let inStore = false;
    while (hand > 0) {
      const mineEnds = who === 0 ? t.side - 1 : n - 1;
      if (!inStore && at === mineEnds) {
        inStore = true;
        store[who]++;
        trace?.push(['drop', who === 0 ? -1 : -2]);
      } else {
        at = (at + 1) % n;
        inStore = false;
        pits[at]!++;
        trace?.push(['drop', at]);
      }
      hand--;
    }
    if (!inStore && ownerOf(at, t.side) === who && pits[at] === 1) {
      const across = n - 1 - at;
      if (pits[across]! > 0) {
        store[who] += pits[across]! + 1;
        pits[across] = 0;
        pits[at] = 0;
        trace?.push(['take', across, who], ['take', at, who]);
      }
    }
    return { pits, store, again: inStore };
  }

  let at = pit;
  for (let laps = 0; laps < 400; laps++) {
    while (hand > 0) {
      at = step(at);
      pits[at]!++;
      hand--;
      trace?.push(['drop', at]);
      if (t.fours && pits[at] === 4) {
        const owner = ownerOf(at, t.side);
        store[owner] += 4;
        pits[at] = 0;
        trace?.push(['four', at, owner]);
      }
    }
    const next = step(at);
    if (pits[next]! > 0) {
      hand = lift(next);
      at = next;
      continue;
    }
    // An empty pit ends the run, and whatever lies just past it is won
    const prize = step(next);
    if (pits[prize]! > 0) {
      store[who] += pits[prize]!;
      pits[prize] = 0;
      trace?.push(['take', prize, who]);
    }
    break;
  }
  return { pits, store, again: false };
}

const over = (s: VamanaState) => s.winnerPlayerId !== null || s.isDraw;

/** Seeds left when a side runs dry go to whoever they lie in front of */
const sweep = (pits: number[], store: [number, number], side: number): [number, number] => {
  const sum = (who: 0 | 1) => pits.slice(who * side, (who + 1) * side).reduce((a, b) => a + b, 0);
  return [store[0] + sum(0), store[1] + sum(1)];
};

export const vamanaModule: GameModule<VamanaConfig, VamanaState, VamanaAction> = {
  id: 'vamana-guntalu',
  name: 'Vamana Guntalu',
  description: 'Lift a pit of seeds, sow them round the board, and win what lies past an empty pit.',
  version: '1.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 2,
  maxPlayers: 2,
  offlineCapable: true,
  instructions: [
    'Lift all the seeds from one of your pits and sow them one by one to the right, round the board.',
    'When your hand is empty, lift the next pit and go on.',
    'If the next pit is empty, you win the seeds in the pit after it, and your turn ends.',
  ],
  defaultConfig: { rules: 'vamana', seeds: 5, rounds: 1, fours: true },
  configSchema: vamanaConfigSchema,
  createInitialState(config, ctx) {
    const p0 = ctx.playerIds[0] ?? 'player-1';
    const p1 = ctx.playerIds[1] ?? 'Bot';
    const kalah = config.rules === 'kalah';
    const side = kalah ? 6 : 7;
    return {
      state: {
        playerOrder: [p0, p1], rules: config.rules ?? 'vamana', side, seeds: config.seeds ?? 5, rounds: kalah ? 1 : (config.rounds ?? 1), round: 1, fours: config.fours ?? true,
        pits: Array<number>(side * 2).fill(config.seeds ?? 5), closed: [], store: [0, 0], currentTurnPlayerId: p0, starter: p0,
        last: null, roundResult: null, moves: 0, winnerPlayerId: null, isDraw: false, resigned: false,
      },
      currentTurnPlayerId: p0,
    };
  },
  validateAction(state, playerId, action) {
    if (over(state)) return { valid: false, reason: 'The game is over.' };
    if (!state.playerOrder.includes(playerId)) return { valid: false, reason: 'You are watching this one.' };
    if (action.type === 'resign') return { valid: true };
    if (state.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Wait for your turn.' };
    if (action.type === 'next') return state.roundResult ? { valid: true } : { valid: false, reason: 'This round is still going.' };
    if (state.roundResult) return { valid: false, reason: 'The next round is about to start.' };
    return ownPits(state, vamanaSide(state, playerId)).includes(action.pit) ? { valid: true } : { valid: false, reason: 'Pick one of your own pits with seeds in it.' };
  },
  applyAction(state, playerId, action) {
    const who = vamanaSide(state, playerId);
    const foe = (1 - who) as 0 | 1;
    const rival = state.playerOrder[foe]!;
    const go = (s: VamanaState) => ({ state: s, winnerPlayerIds: [], isDraw: false, completed: false, currentTurnPlayerId: s.currentTurnPlayerId });
    if (action.type === 'resign') {
      return { state: { ...state, winnerPlayerId: rival, resigned: true }, winnerPlayerIds: [rival], isDraw: false, completed: true, currentTurnPlayerId: null };
    }
    if (action.type === 'next') {
      // Each player plants what they won. Pits they cannot fill are closed for the round.
      const store: [number, number] = [...state.store];
      const pits = Array<number>(state.side * 2).fill(0);
      const closed: number[] = [];
      for (const p of [0, 1] as const) {
        for (let i = 0; i < state.side; i++) {
          const pit = p * state.side + i;
          if (store[p] >= state.seeds) { pits[pit] = state.seeds; store[p] -= state.seeds; } else closed.push(pit);
        }
      }
      return go({ ...state, pits, closed, store, round: state.round + 1, roundResult: null, starter: playerId, currentTurnPlayerId: playerId, last: null });
    }

    const trace: VamanaTrace[] = [];
    const res = sow(state, action.pit, who, trace);
    const next: VamanaState = {
      ...state, pits: res.pits, store: res.store, moves: state.moves + 1,
      last: { by: playerId, pit: action.pit, trace, won: res.store[who] - state.store[who], again: res.again, before: state.pits, storeBefore: state.store },
    };
    const turn: 0 | 1 = res.again ? who : foe;
    if (state.rules === 'kalah') {
      if (ownPits(next, 0).length > 0 && ownPits(next, 1).length > 0) return go({ ...next, currentTurnPlayerId: state.playerOrder[turn]! });
    } else if (ownPits(next, turn).length > 0 && next.moves < 600) return go({ ...next, currentTurnPlayerId: state.playerOrder[turn]! });

    // Round over
    const store = sweep(next.pits, next.store, state.side);
    const done: VamanaState = { ...next, store, pits: next.pits.map(() => 0) };
    const lead = store[0] - store[1];
    const winner = lead > 0 ? state.playerOrder[0] : lead < 0 ? state.playerOrder[1] : null;
    const broke = Math.min(...store) < state.seeds;
    if (state.round < state.rounds && !broke) {
      const opener = state.playerOrder.find((p) => p !== state.starter)!;
      return go({ ...done, roundResult: { winnerId: winner }, currentTurnPlayerId: opener });
    }
    return { state: { ...done, winnerPlayerId: winner, isDraw: winner === null }, winnerPlayerIds: winner ? [winner] : [], isDraw: winner === null, completed: true, currentTurnPlayerId: null };
  },
  getBotAction(state, botId, difficulty, _config, rng) {
    if (over(state) || state.currentTurnPlayerId !== botId) return null;
    if (state.roundResult) return { type: 'next' };
    const pit = searchVamana(state, vamanaSide(state, botId), difficulty, rng);
    return pit === null ? null : { type: 'sow', pit };
  },
};

const LEVELS = { easy: { depth: 1, slip: 45, nodes: 500 }, medium: { depth: 2, slip: 10, nodes: 5_000 }, hard: { depth: 5, slip: 0, nodes: 40_000 }, difficult: { depth: 10, slip: 0, nodes: 160_000 } } as const;

function searchVamana(state: VamanaState, side: 0 | 1, level: keyof typeof LEVELS, rng: RandomSource): number | null {
  const L = LEVELS[level];
  const first = ownPits(state, side);
  if (first.length === 0) return null;
  if (rng.int(0, 100) < L.slip) return first[rng.int(0, first.length)]!;
  let nodes = 0;
  const walk = (t: Table, who: 0 | 1, depth: number, alpha: number, beta: number): number => {
    nodes++;
    const mine = ownPits(t, who);
    const ended = t.rules === 'kalah' ? mine.length === 0 || ownPits(t, (1 - who) as 0 | 1).length === 0 : mine.length === 0;
    if (ended) {
      const s = sweep(t.pits, t.store, t.side);
      return (s[who] - s[1 - who]!) * 100;
    }
    if (depth <= 0 || nodes > L.nodes) return (t.store[who] - t.store[1 - who]!) * 100 + mine.length * 3;
    let best = -Infinity;
    for (const pit of mine) {
      const res = sow(t, pit, who);
      const nt = { ...t, pits: res.pits, store: res.store };
      const s = res.again ? walk(nt, who, depth - 1, alpha, beta) : -walk(nt, (1 - who) as 0 | 1, depth - 1, -beta, -alpha);
      best = Math.max(best, s);
      alpha = Math.max(alpha, s);
      if (alpha >= beta) break;
    }
    return best;
  };
  let order = first.map((pit) => ({ pit, s: rng.int(0, 5) }));
  for (let depth = 1; depth <= L.depth && nodes < L.nodes; depth++) {
    const round = order.map(({ pit }) => {
      const res = sow(state, pit, side);
      const nt = { ...state, pits: res.pits, store: res.store };
      return { pit, s: (res.again ? walk(nt, side, depth - 1, -Infinity, Infinity) : -walk(nt, (1 - side) as 0 | 1, depth - 1, -Infinity, Infinity)) + rng.int(0, 3) };
    });
    if (nodes > L.nodes && depth > 1) break;
    order = round.sort((a, b) => b.s - a.s);
  }
  return order[0]!.pit;
}
