import type { SfxType } from './effects.js';

/** Recorded sounds in /sfx, and how many takes there are of each. Several takes keep repeats from sounding like a machine. */
export const TAKES = {
  applause: 1, 'card-place': 3, 'card-shuffle': 1, 'card-slide': 4, 'carrom-drop': 2, 'carrom-hit': 3, 'chalk-draw': 1, 'chalk-tick': 1,
  'chess-place': 4, 'chess-take': 2, 'chip-hit': 4, 'chip-lay': 3, 'chip-pour': 2, 'chip-stack': 3, cloth: 2, coins: 1, cork: 2, 'cube-click': 4,
  'dice-shake': 2, 'die-knock': 4, 'die-roll': 2, 'disc-place': 4, done: 2, earth: 4, eraser: 1, fireworks: 1, 'glass-light': 5, 'glass-up': 2,
  grass: 2, ladder: 2, latch: 1, leather: 2, light: 4, lose: 1, lucky: 2, marker: 1, merge: 1, moon: 1, pen: 1, pencil: 1, pizzi: 2, plank: 3,
  'plastic-slide': 1, 'pool-hit': 3, popper: 1, pour: 3, ratchet: 1, right: 2, rock: 2, 'shell-knock': 5, 'shells-hand': 2, snake: 2, soft: 3,
  'soft-heavy': 2, stone: 3, 'stone-step': 4, sun: 1, switch: 2, thump: 2, 'token-hit': 2, 'token-tap': 4, 'ui-hold': 1, 'ui-pop': 2, 'ui-swipe': 3,
  'ui-tap': 3, win: 2, 'wood-heavy': 3, 'wood-light': 5, 'wood-mid': 4, 'wood-slide': 1, wrong: 1,
} as const;
export type SampleId = keyof typeof TAKES;

export interface Layer {
  s: SampleId;
  /** Loudness, 0 to 1 */
  g: number;
  /** Speed, which also sets the pitch. A big heavy thing is a small one played slower. */
  r?: number;
  /** Seconds after the start */
  at?: number;
  /** Duller above this many Hz: a soft touch has no edge to it */
  lp?: number;
  /** How far the speed wanders from take to take */
  vary?: number;
  /** Start inside the recording, and stop after this many seconds */
  from?: number;
  dur?: number;
}
const L = (s: SampleId, g: number, r = 1, at = 0, more: Partial<Layer> = {}): Layer => ({ s, g, r, at, ...more });

/** Recordings laid over each other. An effect that is not here is played by its synthesised version alone. */
export const RECIPES: Partial<Record<SfxType, readonly Layer[]>> = {
  tap: [L('ui-tap', 0.42, 1, 0, { vary: 0.03 })],
  toggle: [L('ui-pop', 0.4, 1.1)],
  coin: [L('coins', 0.4), L('lucky', 0.5, 1.1, 0.04, { vary: 0 })],
  error: [L('wood-mid', 0.34, 0.8), L('wood-mid', 0.28, 0.72, 0.11)],
  tick: [L('wood-light', 0.42, 2.1, 0, { vary: 0 })],
  whoosh: [L('ui-swipe', 0.8, 0.85)],

  // The bounces are where the picture has them: 0.38, 0.66, 0.83 and 0.92 seconds after the throw
  dice: [L('dice-shake', 0.3, 1.2, 0, { dur: 0.24 }), L('die-knock', 1, 0.95, 0.38), L('die-knock', 0.62, 1.08, 0.66), L('die-knock', 0.36, 1.2, 0.83), L('die-roll', 0.2, 1.3, 0.92, { dur: 0.3 })],

  shells: [L('shells-hand', 0.8, 1, 0, { dur: 0.42 }), L('shell-knock', 0.8, 1, 0.55), L('shell-knock', 0.7, 1.08, 0.58), L('shell-knock', 0.62, 0.94, 0.62), L('shell-knock', 0.5, 1.12, 0.66), L('shell-knock', 0.36, 1.05, 0.81), L('shell-knock', 0.28, 1.16, 0.85), L('shell-knock', 0.16, 1.1, 0.95)],

  'ludo-hop': [L('token-tap', 0.62, 1.12)],
  'ludo-out': [L('ui-swipe', 0.4, 1.2), L('token-tap', 0.95, 0.94, 0.17)],
  'ludo-hit': [L('token-hit', 1, 0.95), L('ui-swipe', 0.4, 0.8, 0.1)],
  'counter-hop': [L('token-tap', 0.6, 1.2)],

  'chess-move': [L('wood-slide', 0.12, 1.3, 0, { dur: 0.09 }), L('chess-place', 0.8, 1, 0.05)],
  'chess-take': [L('chess-take', 0.95)],
  'chess-castle': [L('chess-place', 0.7, 1.05), L('chess-place', 0.8, 0.95, 0.16)],

  'disc-move': [L('plastic-slide', 0.26, 1.6, 0, { dur: 0.1 }), L('disc-place', 0.72, 1, 0.07)],
  'disc-jump': [L('token-hit', 0.6, 1.2), L('disc-place', 0.8, 0.95, 0.1)],
  crown: [L('chip-stack', 0.8, 0.7)],
  'disc-drop': [L('chip-hit', 0.22, 1.1), L('chip-hit', 0.28, 1.05, 0.07), L('chip-hit', 0.34, 1, 0.125), L('chip-stack', 0.75, 0.72, 0.19), L('wood-light', 0.35, 0.9, 0.19)],
  'disc-pop': [L('plastic-slide', 0.55, 1.2, 0, { dur: 0.24 }), L('chip-lay', 0.6, 0.75, 0.2)],

  'chalk-x': [L('chalk-tick', 1, 1.12), L('chalk-tick', 1, 0.96, 0.15)],
  'chalk-o': [L('chalk-draw', 1, 1.5, 0, { dur: 0.34 })],
  'chalk-line': [L('chalk-draw', 1, 1.15, 0, { dur: 0.42 })],

  'tile-slide': [L('ui-swipe', 0.26, 1.5, 0, { dur: 0.16 }), L('ui-pop', 0.16, 0.9, 0.06)],
  'tile-merge': [L('merge', 0.8)],
  'block-slide': [L('wood-slide', 0.62, 1.5, 0, { dur: 0.13 }), L('wood-light', 0.5, 1.1, 0.09)],

  'marble-lift': [L('glass-up', 0.45, 1.1)],
  'marble-jump': [L('glass-light', 0.34, 1.25), L('glass-light', 0.6, 1.05, 0.12), L('wood-light', 0.5, 1.3, 0.12), L('glass-light', 0.16, 1.3, 0.2)],

  dig: [L('earth', 0.62, 1.2)],
  'dig-wide': [L('earth', 0.6, 1.1), L('grass', 0.45, 0.95, 0.06), L('earth', 0.45, 0.95, 0.13), L('earth', 0.3, 1.05, 0.21)],
  'flag-in': [L('wood-light', 0.55, 0.9), L('earth', 0.3, 1.4), L('cloth', 0.35, 1.6, 0.05)],
  'flag-out': [L('cloth', 0.45, 1.7), L('earth', 0.22, 1.5, 0.05)],
  boom: [L('rock', 1, 0.6), L('soft-heavy', 1, 0.55), L('earth', 0.6, 0.6, 0.32), L('earth', 0.4, 0.75, 0.5)],

  draw: [L('dice-shake', 0.3, 1.5, 0, { dur: 0.24 }), L('wood-light', 0.6, 1.25, 0.26), L('wood-light', 0.25, 1.4, 0.35)],
  daub: [L('marker', 0.6, 0.95), L('soft', 0.25, 1.6)],
  undaub: [L('eraser', 0.9, 1.6, 0, { dur: 0.2 })],

  'card-flip': [L('card-slide', 0.6, 1.1), L('card-place', 0.7, 1.05, 0.1)],
  'card-pair': [L('card-place', 0.7)],
  'card-deal': [L('card-shuffle', 0.6, 1.25, 0, { dur: 1 })],
  'stop-watch': [L('switch', 0.4, 1.4), L('latch', 0.4, 1.3)],
  bubble: [L('ui-pop', 0.85)],

  footstep: [L('stone-step', 0.6, 0.95)],
  bump: [L('thump', 0.55, 0.95), L('soft', 0.5, 0.8)],

  pencil: [L('pencil', 0.75, 1.1)],
  pen: [L('pen', 0.55, 1), L('pen', 0.45, 1.15, 0.09)],
  rub: [L('eraser', 0.65, 1.25, 0, { dur: 0.34 })],
  'pen-wrong': [L('pen', 0.5, 0.85), L('wood-mid', 0.3, 0.75, 0.04)],

  /* The newer games */
  peg: [L('wood-mid', 0.55, 1.25), L('wood-light', 0.3, 1.1)],
  'peg-slide': [L('wood-slide', 0.5, 1.35, 0, { dur: 0.16 }), L('wood-mid', 0.5, 1.2, 0.12)],
  'peg-take': [L('wood-light', 0.6, 1.3), L('wood-slide', 0.35, 1.7, 0.05, { dur: 0.2 }), L('wood-light', 0.35, 0.95, 0.24)],
  mill: [L('ratchet', 0.4, 1), L('wood-heavy', 0.6, 1.3)],
  'stone-place': [L('stone', 0.85)],
  'stone-flip': [L('stone', 0.36, 1.25)],
  seed: [L('wood-light', 0.34, 1.7), L('glass-light', 0.1, 1.5)],
  'seed-lift': [L('chip-pour', 0.4, 0.85, 0, { dur: 0.3 })],
  'seed-take': [L('chip-pour', 0.75, 0.8), L('wood-light', 0.35, 0.9, 0.18)],
  'play-card': [L('card-slide', 0.6, 1), L('card-place', 0.85, 0.95, 0.09)],
  'draw-card': [L('card-slide', 0.6, 1.1)],
  shuffle: [L('card-shuffle', 0.75, 1, 0, { dur: 1.9 })],
  'last-call': [L('pizzi', 0.6, 1.1)],
  'cube-turn': [L('cube-click', 0.7)],
  'pool-cue': [L('wood-light', 0.8, 1.5), L('light', 0.35, 1.5)],

  'cloth-lay': [L('cloth', 0.6, 1.2)],
  'ink-fill': [L('soft', 0.45, 1.7), L('wood-light', 0.16, 1.8)],
  'bridge-lay': [L('plank', 0.5, 1.25), L('wood-light', 0.4, 1.1, 0.07)],
  'crown-set': [L('chip-lay', 0.5, 0.8)],
  'sum-merge': [L('merge', 0.8, 1.05)],

  swipe: [L('ui-swipe', 0.42)],
  hold: [L('ui-hold', 0.5)],
  pick: [L('token-tap', 0.34, 1.35)],
  ladder: [L('ladder', 0.62, 1, 0, { vary: 0 })],
  snake: [L('snake', 0.6, 1, 0, { vary: 0 })],
  'ludo-six': [L('lucky', 0.75, 1, 0, { vary: 0 })],
  'ludo-home': [L('done', 0.75, 1.12, 0, { vary: 0 })],
  'tube-lift': [L('glass-up', 0.6)],
  'tube-down': [L('glass-up', 0.4, 0.85)],
  cork: [L('cork', 0.95), L('done', 0.4, 1.25, 0.06, { vary: 0 })],
  'water-pour': [L('pour', 0.85)],
  'sun-set': [L('sun', 0.85, 1, 0, { vary: 0 })],
  'moon-set': [L('moon', 0.9, 1, 0, { vary: 0 })],
  'quiz-pick': [L('ui-pop', 0.55, 0.9)],
  'quiz-right': [L('right', 0.85, 1, 0, { vary: 0 })],
  'quiz-wrong': [L('wrong', 0.8, 1, 0, { vary: 0 })],
  /* How a match ends */
  winner: [L('win', 0.8, 1, 0, { vary: 0 })],
  complete: [L('done', 0.85, 1, 0, { vary: 0 })],
  fanfare: [L('win', 0.95, 1, 0, { vary: 0 }), L('popper', 0.5, 1, 0.05), L('applause', 0.34, 1, 0.35)],
  defeat: [L('lose', 0.85, 1, 0, { vary: 0 })],
  popper: [L('popper', 0.7), L('fireworks', 0.3, 1, 0.3)],
};

/** Impacts whose loudness and edge follow how hard things meet */
export const IMPACTS = {
  'carrom-hit': (p: number): Layer[] => [L('carrom-hit', 0.95 * p, 1, 0, { lp: 1600 + 12_000 * p }), L('chip-hit', 0.3 * p, 0.74, 0, { lp: 1600 + 11_000 * p })],
  'carrom-wall': (p: number): Layer[] => [L('wood-mid', 0.85 * p, 1.05, 0, { lp: 700 + 3600 * p }), L('soft', 0.4 * p, 1)],
  'carrom-pocket': (): Layer[] => [L('carrom-drop', 0.95), L('leather', 0.3, 1.1, 0.03)],
  // Two hard resin balls: a bright click with nearly nothing under it
  'pool-hit': (p: number): Layer[] => [L('pool-hit', 1 * p, 1, 0, { lp: 1500 + 13_000 * p })],
  'pool-rail': (p: number): Layer[] => [L('soft', 0.95 * p, 1.35, 0, { lp: 500 + 1500 * p }), L('thump', 0.35 * p, 1.2, 0, { lp: 900 })],
  'pool-pocket': (p: number): Layer[] => [L('leather', 0.6 + 0.3 * p, 0.95), L('wood-heavy', 0.4 + 0.35 * p, 1.05, 0.07, { lp: 2400 }), L('chip-hit', 0.35, 0.55, 0.17, { lp: 3000 }), L('wood-light', 0.18, 0.8, 0.3, { lp: 1500 })],
  'pool-cue': (p: number): Layer[] => [L('wood-light', 0.3 + 0.7 * p, 1.5, 0, { lp: 2500 + 8000 * p }), L('light', 0.4 * p, 1.4)],
} as const;
export type ImpactKind = keyof typeof IMPACTS;

/** Loads recordings when they are first wanted and keeps them for the visit */
export class SampleBank {
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly asked = new Map<string, Promise<void>>();
  private readonly turn = new Map<SampleId, number>();

  constructor(private readonly ctx: BaseAudioContext, private readonly base: string) {}

  load(ids: Iterable<SampleId>): Promise<void> {
    const jobs: Array<Promise<void>> = [];
    for (const id of new Set(ids)) {
      for (let i = 1; i <= TAKES[id]; i++) {
        const key = `${id}-${i}`;
        if (!this.asked.has(key)) {
          this.asked.set(key, fetch(`${this.base}/${key}.mp3`)
            .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
            .then((data) => this.ctx.decodeAudioData(data))
            .then((buf) => void this.buffers.set(key, buf))
            // Try again next time it is wanted
            .catch(() => void this.asked.delete(key)));
        }
        jobs.push(this.asked.get(key)!);
      }
    }
    return Promise.all(jobs).then(() => undefined);
  }
  has(id: SampleId): boolean {
    return this.buffers.has(`${id}-1`);
  }

  /** False when a recording has not arrived yet, so the caller can fall back */
  play(layers: ReadonlyArray<Layer>, out: AudioNode, pitch = 1, pan = 0): boolean {
    if (!layers.every((l) => this.has(l.s))) {
      void this.load(layers.map((l) => l.s));
      return false;
    }
    const now = this.ctx.currentTime + 0.002;
    let to: AudioNode = out;
    if (pan !== 0 && typeof this.ctx.createStereoPanner === 'function') {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-0.7, Math.min(0.7, pan));
      p.connect(out);
      to = p;
    }
    for (const l of layers) {
      if (l.g < 0.004) continue;
      // Never the same take twice in a row
      const n = TAKES[l.s];
      const last = this.turn.get(l.s) ?? 0;
      const take = n === 1 ? 1 : ((last + 1 + Math.floor(Math.random() * (n - 1))) % n) + 1;
      this.turn.set(l.s, take - 1);
      const buf = this.buffers.get(`${l.s}-${take}`) ?? this.buffers.get(`${l.s}-1`)!;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const vary = l.vary ?? 0.05;
      src.playbackRate.value = (l.r ?? 1) * pitch * (1 + (Math.random() * 2 - 1) * vary);
      const g = this.ctx.createGain();
      const at = now + (l.at ?? 0);
      g.gain.setValueAtTime(l.g * (1 - Math.random() * 0.12), at);
      let node: AudioNode = src;
      if (l.lp) {
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = Math.min(20_000, l.lp);
        node = node.connect(f);
      }
      node.connect(g).connect(to);
      src.start(at, l.from ?? 0);
      if (l.dur) {
        g.gain.setValueAtTime(l.g, at + l.dur * 0.7);
        g.gain.linearRampToValueAtTime(0, at + l.dur);
        src.stop(at + l.dur + 0.02);
      }
    }
    return true;
  }
}
