import type { SfxType } from './effects.js';

/** Recorded sounds in /sfx, and how many takes there are of each. Several takes keep repeats from sounding like a machine. */
export const TAKES = {
  'card-slide': 4, 'card-place': 3, 'card-shuffle': 1, 'card-fan': 1, 'chip-lay': 3, 'chip-hit': 4, 'chip-stack': 3, 'chip-pour': 2,
  'dice-shake': 2, 'dice-throw': 2, 'die-throw': 2, 'wood-light': 5, 'wood-mid': 4, 'wood-heavy': 3, plank: 3, 'glass-light': 5, 'glass-mid': 3,
  plate: 3, soft: 3, 'soft-heavy': 2, thump: 2, light: 4, tin: 2, bell: 2, metal: 3, 'stone-step': 4, earth: 4, grass: 2, rock: 2, coins: 1,
  cloth: 2, leather: 2, latch: 1, book: 2, click: 1, switch: 2, tick: 1, drop: 2, steel: 1, 'steel-long': 1, pizzi: 2, 'pizzi-long': 1, 'sax-down': 1,
  'chalk-tick': 1, 'chalk-draw': 1, pencil: 1, pen: 1, marker: 1, eraser: 1, 'wood-slide': 1, 'plastic-slide': 1, 'plastic-touch': 1, 'glass-slide': 1,
  swish: 2, ratchet: 1, applause: 1, clap: 1, popper: 1, fireworks: 1,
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
  tap: [L('click', 0.14, 1.1)],
  toggle: [L('switch', 0.2, 1.2)],
  coin: [L('coins', 0.55)],
  error: [L('wood-mid', 0.34, 0.8), L('wood-mid', 0.28, 0.72, 0.11)],
  tick: [L('wood-light', 0.42, 2.1, 0, { vary: 0 })],
  whoosh: [L('swish', 0.55)],

  dice: [L('dice-shake', 0.5, 1.15, 0, { dur: 0.42 }), L('dice-throw', 0.8, 1, 0.4)],

  'ludo-hop': [L('plastic-touch', 0.6, 1.25), L('wood-light', 0.22, 1.5)],
  'ludo-out': [L('swish', 0.35, 1.5), L('plastic-touch', 0.7, 1.05, 0.16), L('wood-light', 0.35, 1.2, 0.16)],
  'ludo-hit': [L('chip-hit', 0.8, 0.7), L('wood-mid', 0.7, 0.95), L('plastic-slide', 0.5, 1.3, 0.09)],
  'counter-hop': [L('wood-light', 0.5, 1.45), L('chip-lay', 0.2, 0.8)],

  'chess-move': [L('wood-mid', 0.5, 1.12, 0.05), L('soft', 0.35, 1.2, 0.05), L('wood-slide', 0.12, 1.3, 0, { dur: 0.09 })],
  'chess-take': [L('wood-light', 0.6, 1.2), L('wood-mid', 0.72, 1, 0.09), L('soft', 0.4, 1, 0.09)],
  'chess-castle': [L('wood-mid', 0.5, 1.12), L('wood-mid', 0.55, 0.98, 0.15), L('soft', 0.35, 1, 0.15)],

  'disc-move': [L('plastic-slide', 0.34, 1.6, 0, { dur: 0.1 }), L('chip-lay', 0.55, 0.72, 0.07)],
  'disc-jump': [L('chip-stack', 0.7, 0.8), L('wood-light', 0.5, 1, 0.09), L('chip-lay', 0.6, 0.65, 0.09)],
  crown: [L('chip-stack', 0.8, 0.7)],
  'disc-drop': [L('chip-hit', 0.22, 1.1), L('chip-hit', 0.28, 1.05, 0.07), L('chip-hit', 0.34, 1, 0.125), L('chip-stack', 0.75, 0.72, 0.19), L('wood-light', 0.35, 0.9, 0.19)],
  'disc-pop': [L('plastic-slide', 0.55, 1.2, 0, { dur: 0.24 }), L('chip-lay', 0.6, 0.75, 0.2)],

  'chalk-x': [L('chalk-tick', 1, 1.12), L('chalk-tick', 1, 0.96, 0.15)],
  'chalk-o': [L('chalk-draw', 1, 1.5, 0, { dur: 0.34 })],
  'chalk-line': [L('chalk-draw', 1, 1.15, 0, { dur: 0.42 })],

  'tile-slide': [L('plastic-slide', 0.36, 1.7, 0, { dur: 0.12 }), L('light', 0.22, 1.5, 0.07)],
  'tile-merge': [L('light', 0.36, 1.35, 0.03)],
  'block-slide': [L('wood-slide', 0.62, 1.5, 0, { dur: 0.13 }), L('wood-light', 0.5, 1.1, 0.09)],

  'marble-lift': [L('glass-light', 0.3, 1.35), L('wood-light', 0.14, 1.9)],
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
  bubble: [L('drop', 0.26, 1.2)],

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
  'stone-place': [L('chip-lay', 0.8, 0.62), L('wood-mid', 0.42, 1.2)],
  'stone-flip': [L('chip-lay', 0.4, 0.85)],
  seed: [L('wood-light', 0.34, 1.7), L('glass-light', 0.1, 1.5)],
  'seed-lift': [L('chip-pour', 0.4, 0.85, 0, { dur: 0.3 })],
  'seed-take': [L('chip-pour', 0.75, 0.8), L('wood-light', 0.35, 0.9, 0.18)],
  'play-card': [L('card-slide', 0.6, 1), L('card-place', 0.85, 0.95, 0.09)],
  'draw-card': [L('card-slide', 0.6, 1.1)],
  shuffle: [L('card-shuffle', 0.75, 1, 0, { dur: 1.9 })],
  'last-call': [L('pizzi', 0.6, 1.1)],
  'cube-turn': [L('plastic-slide', 0.5, 1.5, 0, { dur: 0.13 }), L('plastic-touch', 0.6, 1.4, 0.09), L('switch', 0.12, 1.5, 0.09)],
  'pool-cue': [L('wood-light', 0.8, 1.5), L('light', 0.35, 1.5)],

  'cloth-lay': [L('cloth', 0.6, 1.2)],
  'ink-fill': [L('soft', 0.45, 1.7), L('wood-light', 0.16, 1.8)],
  'bridge-lay': [L('plank', 0.5, 1.25), L('wood-light', 0.4, 1.1, 0.07)],
  'crown-set': [L('chip-lay', 0.5, 0.8)],
  'sum-merge': [L('light', 0.36, 1.3, 0.02)],

  /* How a match ends */
  winner: [L('steel', 0.42)],
  complete: [L('pizzi-long', 0.5)],
  fanfare: [L('steel-long', 0.5), L('popper', 0.6, 1, 0.05), L('applause', 0.42, 1, 0.25)],
  defeat: [L('sax-down', 0.34)],
  popper: [L('popper', 0.7), L('fireworks', 0.3, 1, 0.3)],
};

/** Impacts whose loudness and edge follow how hard things meet */
export const IMPACTS = {
  'carrom-hit': (p: number): Layer[] => [L('chip-hit', 0.95 * p, 0.74, 0, { lp: 1600 + 11_000 * p }), L('wood-light', 0.42 * p, 1.7, 0, { lp: 1200 + 6000 * p })],
  'carrom-wall': (p: number): Layer[] => [L('wood-mid', 0.85 * p, 1.05, 0, { lp: 700 + 3600 * p }), L('soft', 0.4 * p, 1)],
  'carrom-pocket': (): Layer[] => [L('chip-hit', 0.5, 0.7), L('leather', 0.6, 1.1, 0.03), L('chip-lay', 0.45, 0.7, 0.14), L('chip-lay', 0.2, 0.78, 0.23)],
  // Two hard resin balls: a bright click with nearly nothing under it
  'pool-hit': (p: number): Layer[] => [L('chip-hit', 1 * p, 0.6, 0, { lp: 1500 + 12_000 * p }), L('light', 0.5 * p, 1.9, 0, { lp: 1500 + 7000 * p })],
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
