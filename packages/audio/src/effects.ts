/**
 * Every sound effect on the site, made from scratch with Web Audio. The recordings in samples.ts are used first; these
 * play until a recording has arrived, and for the sounds that have none.
 * Sounds are built from what a thing is made of (wood, card, glass, chalk), not from beeps.
 */

/** The tools a sound is made with. Times are in seconds from now, levels from 0 to 1. */
export class SoundKit {
  private readonly t0: number;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly out: AudioNode,
    private readonly noiseBuffer: AudioBuffer,
    /** Shifts everything pitched, e.g. each hop of a token a little higher than the last */
    private readonly pitch: number,
  ) {
    this.t0 = ctx.currentTime + 0.004;
  }

  private envelope(at: number, attack: number, dur: number, level: number, hold = 0): GainNode {
    const g = this.ctx.createGain();
    const start = this.t0 + at;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), start + attack);
    if (hold > 0) g.gain.setValueAtTime(Math.max(0.0002, level), start + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, start + attack + hold + dur);
    g.connect(this.out);
    return g;
  }

  /** A note, sliding to `to` when given */
  tone(o: { f: number; to?: number; at?: number; dur: number; level: number; wave?: OscillatorType; attack?: number; hold?: number; soften?: number }): void {
    const { f, to, at = 0, dur, level, wave = 'sine', attack = 0.004, hold = 0, soften } = o;
    const start = this.t0 + at;
    const end = start + attack + hold + dur;
    const osc = this.ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(f * this.pitch, start);
    if (to) osc.frequency.exponentialRampToValueAtTime(to * this.pitch, end);
    let last: AudioNode = osc;
    if (soften) {
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = soften;
      last = osc.connect(lp);
    }
    last.connect(this.envelope(at, attack, dur, level, hold));
    osc.start(start);
    osc.stop(end + 0.02);
  }

  /** Air, paper, grit: noise through a filter that can sweep from `f` to `to` */
  noise(o: { f: number; to?: number; q?: number; at?: number; dur: number; level: number; attack?: number; type?: BiquadFilterType; hold?: number }): void {
    const { f, to, q = 1, at = 0, dur, level, attack = 0.002, type = 'bandpass', hold = 0 } = o;
    const start = this.t0 + at;
    const end = start + attack + hold + dur;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(f, start);
    if (to) filter.frequency.exponentialRampToValueAtTime(to, end);
    // A band-pass lets only a sliver of the noise through, so it is made up for here
    src.connect(filter).connect(this.envelope(at, attack, dur, type === 'bandpass' ? level * 2.3 : level, hold));
    // Start anywhere in the noise, so the same sound twice is never quite the same
    src.start(start, Math.random() * (this.noiseBuffer.duration - 0.05));
    src.stop(end + 0.02);
  }

  /** A solid thing struck once. The partials decide what it is made of. */
  private strike(partials: ReadonlyArray<[number, number, number]>, f: number, at: number, level: number, dur: number): void {
    for (const [ratio, gain, length] of partials) this.tone({ f: f * ratio, at, dur: dur * length, level: level * gain, attack: 0.0015 });
  }

  wood(f: number, at = 0, level = 0.5, dur = 0.09): void {
    this.strike([[1, 1, 1], [2.57, 0.45, 0.55], [4.95, 0.2, 0.3]], f, at, level, dur);
    this.noise({ f: f * 4.2, q: 0.9, at, dur: 0.014, level: level * 0.45 });
  }

  plastic(f: number, at = 0, level = 0.4, dur = 0.05): void {
    this.strike([[1, 1, 1], [2.1, 0.6, 0.6], [3.4, 0.3, 0.4]], f, at, level, dur);
    this.noise({ f: 4200, q: 0.8, at, dur: 0.01, level: level * 0.55, type: 'highpass' });
  }

  glass(f: number, at = 0, level = 0.3, dur = 0.16): void {
    this.strike([[1, 1, 1], [2.32, 0.5, 0.6], [4.25, 0.28, 0.35]], f, at, level, dur);
    this.noise({ f: 6500, q: 1, at, dur: 0.006, level: level * 0.3 });
  }

  bell(f: number, at = 0, level = 0.24, dur = 0.9): void {
    this.strike([[1, 1, 1], [2, 0.5, 0.7], [2.76, 0.32, 0.5], [5.4, 0.14, 0.25]], f, at, level, dur);
  }

  /** Struck bars, as on a toy xylophone */
  bar(f: number, at = 0, level = 0.34, dur = 0.3): void {
    this.strike([[1, 1, 1], [3.93, 0.28, 0.3], [9.2, 0.08, 0.12]], f, at, level, dur);
  }

  /** A plucked string */
  pluck(f: number, at = 0, level = 0.26, dur = 0.42): void {
    this.tone({ f, at, dur, level, wave: 'triangle', attack: 0.002 });
    this.tone({ f: f * 2, at, dur: dur * 0.5, level: level * 0.35, attack: 0.002 });
    this.noise({ f: f * 5, q: 1.4, at, dur: 0.008, level: level * 0.3 });
  }

  /** A warm brass-like chord note for the big moments */
  horn(f: number, at = 0, level = 0.14, hold = 0.12, dur = 0.2): void {
    this.tone({ f, at, dur, hold, level, wave: 'sawtooth', attack: 0.018, soften: Math.min(3200, f * 4) });
    this.tone({ f: f * 1.005, at, dur, hold, level: level * 0.7, wave: 'triangle', attack: 0.018 });
  }

  /** A bubble: pitch rushes upward and is gone */
  pop(f: number, at = 0, level = 0.4, dur = 0.07): void {
    this.tone({ f, to: f * 2.1, at, dur, level, attack: 0.003 });
  }

  /** Low weight under an impact */
  thud(f: number, at = 0, level = 0.5, dur = 0.14): void {
    this.tone({ f, to: f * 0.5, at, dur, level, attack: 0.002 });
  }
}

const C5 = 523.25;
const D5 = 587.33;
const E5 = 659.25;
const G5 = 783.99;
const A5 = 880;
const C6 = 1046.5;
const E6 = 1318.5;
const G6 = 1568;

const rnd = (from: number, to: number) => from + Math.random() * (to - from);

export const EFFECTS = {
  /* The app itself */
  tap: (k) => { k.pop(520, 0, 0.16, 0.035); k.noise({ f: 3200, dur: 0.008, level: 0.08 }); },
  toggle: (k) => { k.plastic(900, 0, 0.16, 0.03); k.plastic(1250, 0.05, 0.13, 0.03); },
  /** A finger pulled across the board */
  swipe: (k) => { k.noise({ f: 700, to: 2600, q: 0.9, dur: 0.14, level: 0.12, attack: 0.02 }); },
  /** A finger that stays down */
  hold: (k) => { k.tone({ f: 260, to: 520, dur: 0.4, level: 0.1, attack: 0.08 }); },
  /** A piece picked up */
  pick: (k) => { k.wood(720, 0, 0.16, 0.035); },
  coin: (k) => { k.bell(987.8, 0, 0.2, 0.12); k.bell(1318.5, 0.075, 0.24, 0.5); },
  levelup: (k) => {
    [C5, E5, G5, C6].forEach((f, i) => k.bar(f, i * 0.07, 0.3, 0.25));
    [C6, E6, G6].forEach((f, i) => k.bell(f, 0.32 + i * 0.03, 0.17, 1.1));
    k.noise({ f: 5000, to: 11000, q: 0.7, at: 0.3, dur: 0.5, level: 0.05, attack: 0.08 });
  },
  badge: (k) => {
    k.thud(180, 0, 0.4, 0.12); // stamped
    k.glass(1450, 0.01, 0.2, 0.12);
    [G5, C6, E6].forEach((f, i) => k.bell(f, 0.14 + i * 0.09, 0.2, 0.9));
  },
  pause: (k) => { k.bar(440, 0, 0.26, 0.2); k.bar(330, 0.11, 0.26, 0.3); },
  start: (k) => { [440, 554.4, 659.3].forEach((f, i) => k.bar(f, i * 0.11, 0.3, 0.26)); },
  tick: (k) => { k.wood(1050, 0, 0.32, 0.05); },
  go: (k) => { k.horn(523.25, 0, 0.13, 0.12, 0.25); k.horn(784, 0, 0.12, 0.12, 0.25); k.bell(1568, 0, 0.14, 0.5); },
  error: (k) => { k.thud(170, 0, 0.42, 0.09); k.thud(150, 0.1, 0.36, 0.11); },
  whoosh: (k) => { k.noise({ f: 500, to: 3400, q: 1.1, dur: 0.24, level: 0.34, attack: 0.09 }); },

  /* How a match ends */
  winner: (k) => { [C5, E5, G5, C6].forEach((f, i) => k.bell(f, i * 0.1, 0.24, i === 3 ? 0.9 : 0.4)); },
  complete: (k) => { [C5, G5, E5, C6].forEach((f, i) => k.bar(f, i * 0.12, 0.3, i === 3 ? 0.7 : 0.3)); },
  fanfare: (k) => {
    [[523.25, 0], [523.25, 0.13], [523.25, 0.22], [784, 0.31]].forEach(([f, at], i) => k.horn(f!, at, 0.16, i === 3 ? 0.18 : 0.04, 0.09));
    [523.25, 659.25, 784, 1046.5].forEach((f) => k.horn(f, 0.62, 0.1, 0.45, 0.6));
    k.thud(98, 0.62, 0.5, 0.35);
    [C6, E6, G6].forEach((f, i) => k.bell(f, 0.7 + i * 0.08, 0.1, 1));
    k.noise({ f: 7000, q: 0.5, at: 0.62, dur: 0.9, level: 0.1, type: 'highpass' });
  },
  defeat: (k) => { [392, 370, 349.2].forEach((f, i) => k.horn(f, i * 0.24, 0.12, 0.08, 0.14)); k.horn(311.1, 0.72, 0.13, 0.28, 0.45); k.thud(110, 0.72, 0.3, 0.3); },

  /* Dice, for Ludo and Snake & Ladder */
  /** Cowrie shells on a stone floor: small, bright and hollow */
  shells: (k) => { for (let i = 0; i < 9; i++) k.plastic(rnd(1500, 2600), 0.5 + i * 0.045 + rnd(0, 0.03), 0.26 * (1 - i / 11), 0.03); },
  dice: (k) => {
    for (let i = 0; i < 7; i++) k.wood(rnd(1100, 2100), i * 0.055 + rnd(0, 0.015), rnd(0.1, 0.18), 0.03);
    [[0.42, 520, 0.5], [0.5, 610, 0.34], [0.555, 560, 0.2], [0.59, 640, 0.11]].forEach(([at, f, level]) => k.wood(f!, at, level, 0.07));
  },

  /* Ludo: hard plastic on a board */
  'ludo-hop': (k) => { k.plastic(620, 0, 0.34, 0.045); k.thud(210, 0, 0.16, 0.05); },
  'ludo-out': (k) => { k.tone({ f: 260, to: 1040, dur: 0.16, level: 0.26, wave: 'triangle' }); k.plastic(780, 0.17, 0.36); k.bar(C6, 0.2, 0.18, 0.25); },
  'ludo-six': (k) => { k.bar(G5, 0, 0.28, 0.18); k.bar(C6, 0.08, 0.32, 0.35); },
  'ludo-hit': (k) => {
    k.plastic(420, 0, 0.6, 0.07); k.thud(150, 0, 0.6, 0.16);
    k.tone({ f: 980, to: 190, at: 0.08, dur: 0.42, level: 0.2, wave: 'triangle' }); // and away it slides
  },
  'ludo-home': (k) => { [G5, C6, E6].forEach((f, i) => k.bell(f, i * 0.075, 0.24, 0.6)); k.plastic(700, 0, 0.26); },

  /* Snake & Ladder */
  'counter-hop': (k) => { k.wood(560, 0, 0.32, 0.045); },
  ladder: (k) => { [392, 440, 494, 587.3, 659.3, 784].forEach((f, i) => k.bar(f, i * 0.065, 0.3, i === 5 ? 0.45 : 0.14)); },
  snake: (k) => {
    k.noise({ f: 7200, to: 4200, q: 2.2, dur: 0.6, level: 0.2, attack: 0.05 });
    k.tone({ f: 620, to: 120, at: 0.08, dur: 0.62, level: 0.22, wave: 'triangle' });
    k.thud(130, 0.7, 0.34, 0.12);
  },

  /* Chess: weighted wood with felt under it */
  'chess-move': (k) => { k.wood(290, 0, 0.46, 0.08); k.thud(120, 0, 0.3, 0.06); k.noise({ f: 900, q: 0.6, dur: 0.05, level: 0.08, attack: 0.01 }); },
  'chess-take': (k) => { k.wood(760, 0, 0.36, 0.05); k.wood(280, 0.075, 0.56, 0.1); k.thud(110, 0.075, 0.42, 0.09); },
  'chess-check': (k) => { k.bell(E5, 0, 0.22, 0.25); k.bell(622.3, 0.12, 0.24, 0.5); },
  'chess-castle': (k) => { k.wood(300, 0, 0.42, 0.08); k.wood(250, 0.14, 0.46, 0.1); k.thud(110, 0.14, 0.3, 0.08); },
  promote: (k) => { [A5, 1108.7, E6, 1760].forEach((f, i) => k.bell(f, i * 0.06, 0.18, 0.6)); },

  /* Checkers: flat discs */
  'disc-move': (k) => { k.noise({ f: 1500, to: 900, q: 0.8, dur: 0.07, level: 0.16, attack: 0.02 }); k.plastic(480, 0.075, 0.38, 0.05); },
  'disc-jump': (k) => { k.plastic(560, 0, 0.3, 0.04); k.plastic(430, 0.1, 0.5, 0.06); k.plastic(900, 0.13, 0.16, 0.03); k.thud(170, 0.1, 0.3, 0.07); },
  crown: (k) => { k.plastic(520, 0, 0.42); k.horn(G5, 0.08, 0.1, 0.05, 0.1); k.horn(C6, 0.2, 0.12, 0.14, 0.3); },

  /* Connect Four: a disc falls through the frame. A longer fall comes with a lower pitch. */
  'disc-drop': (k) => {
    [0, 0.06, 0.112, 0.156].forEach((at, i) => k.plastic(1000 + i * 90, at, 0.09 + i * 0.03, 0.02));
    k.plastic(390, 0.2, 0.52, 0.07); k.thud(150, 0.2, 0.34, 0.07); k.plastic(410, 0.275, 0.16, 0.04);
  },
  'disc-pop': (k) => { k.pop(200, 0, 0.5, 0.09); k.plastic(520, 0.09, 0.3); k.noise({ f: 1400, to: 600, dur: 0.2, level: 0.14, at: 0.06, attack: 0.04 }); },

  /* Tic-Tac-Toe: chalk on a slate */
  'chalk-x': (k) => {
    k.noise({ f: 2600, to: 3900, q: 2.6, dur: 0.075, level: 0.42, attack: 0.012 });
    k.noise({ f: 3500, to: 2400, q: 2.6, at: 0.125, dur: 0.085, level: 0.46, attack: 0.012 });
    k.wood(1500, 0, 0.1, 0.02); k.wood(1400, 0.125, 0.12, 0.02);
  },
  'chalk-o': (k) => { k.wood(1300, 0, 0.12, 0.02); k.noise({ f: 2100, to: 3300, q: 2.4, dur: 0.12, hold: 0.09, level: 0.36, attack: 0.03 }); },
  'chalk-line': (k) => { k.noise({ f: 1800, to: 5200, q: 2, dur: 0.24, level: 0.5, attack: 0.03 }); [E5, G5, C6].forEach((f, i) => k.bar(f, 0.2 + i * 0.07, 0.28, 0.35)); },

  /* 2048: soft tiles that click together. Bigger tiles sound higher. */
  'tile-slide': (k) => { k.noise({ f: 700, to: 1300, q: 0.9, dur: 0.07, level: 0.2, attack: 0.02 }); k.wood(420, 0.07, 0.16, 0.035); },
  'tile-merge': (k) => { k.pop(330, 0.03, 0.34, 0.08); k.bar(660, 0.055, 0.28, 0.24); },

  /* Sliding Puzzle: a wooden block runs along its groove */
  'block-slide': (k) => { k.noise({ f: 480, to: 850, q: 1.3, dur: 0.075, level: 0.34, attack: 0.018 }); k.wood(350, 0.085, 0.4, 0.06); },

  /* Brainvita: glass marbles in a wooden board */
  'marble-lift': (k) => { k.glass(1900, 0, 0.16, 0.07); k.pop(420, 0, 0.12, 0.04); },
  'marble-jump': (k) => { k.glass(2100, 0, 0.24, 0.1); k.glass(1650, 0.1, 0.32, 0.14); k.wood(420, 0.1, 0.3, 0.05); k.noise({ f: 900, to: 500, q: 2, at: 0.13, dur: 0.16, level: 0.1, attack: 0.03 }); },

  /* Minesweeper: earth, a spade, a flag */
  dig: (k) => { k.noise({ f: 1300, to: 600, q: 0.7, dur: 0.07, level: 0.36 }); k.thud(190, 0, 0.26, 0.05); },
  'dig-wide': (k) => { for (let i = 0; i < 6; i++) k.noise({ f: 1500 - i * 130, to: 520, q: 0.7, at: i * 0.038, dur: 0.08, level: 0.3 - i * 0.025 }); k.thud(170, 0, 0.3, 0.1); },
  'flag-in': (k) => { k.thud(260, 0, 0.36, 0.05); k.noise({ f: 1100, dur: 0.02, level: 0.24 }); k.noise({ f: 1900, to: 2900, q: 1.6, at: 0.05, dur: 0.11, level: 0.16, attack: 0.03 }); },
  'flag-out': (k) => { k.noise({ f: 2700, to: 1500, q: 1.6, dur: 0.1, level: 0.18, attack: 0.02 }); k.pop(240, 0.07, 0.3, 0.05); },
  boom: (k) => {
    k.noise({ f: 5200, to: 160, q: 0.4, dur: 0.9, level: 0.75, type: 'lowpass' });
    k.thud(120, 0, 0.95, 0.75); k.thud(64, 0.03, 0.7, 0.9);
    for (let i = 0; i < 5; i++) k.noise({ f: rnd(900, 2200), at: 0.35 + i * 0.09, dur: 0.05, level: 0.12 }); // clods coming down
  },

  /* Quiz: a studio */
  'quiz-pick': (k) => { k.thud(240, 0, 0.32, 0.06); k.bell(A5, 0.02, 0.14, 0.25); },
  'quiz-right': (k) => { k.bell(G5, 0, 0.26, 0.3); k.bell(C6, 0.1, 0.3, 0.8); },
  'quiz-wrong': (k) => { [0, 0.02].forEach((at) => k.tone({ f: 118 + at * 300, at, hold: 0.24, dur: 0.1, level: 0.17, wave: 'sawtooth', soften: 900 })); },
  'quiz-help': (k) => { k.noise({ f: 900, to: 5200, q: 1.5, dur: 0.24, level: 0.2, attack: 0.06 }); [E5, A5, 1108.7].forEach((f, i) => k.pluck(f, i * 0.055, 0.2, 0.35)); },

  /* Tambola: numbered balls in a wire cage, a marker on paper, a hand bell */
  draw: (k) => { for (let i = 0; i < 6; i++) k.wood(rnd(800, 1500), i * 0.045 + rnd(0, 0.012), rnd(0.07, 0.15), 0.03); k.wood(620, 0.3, 0.42, 0.06); k.bell(1174.7, 0.32, 0.12, 0.4); },
  daub: (k) => { k.thud(300, 0, 0.3, 0.05); k.noise({ f: 1700, to: 1100, q: 0.8, dur: 0.05, level: 0.26 }); },
  undaub: (k) => { k.noise({ f: 1000, to: 1900, q: 1, dur: 0.09, level: 0.2, attack: 0.02 }); },
  claim: (k) => { for (let i = 0; i < 5; i++) k.bell(i % 2 ? 1480 : 1318.5, i * 0.075, 0.17, 0.35); },

  /* Word Hunt: one string per letter, a run of them for a word */
  letter: (k) => { k.pluck(D5, 0, 0.17, 0.14); },
  word: (k) => { [D5, 740, A5, 1174.7].forEach((f, i) => k.pluck(f, i * 0.055, 0.26, 0.5)); },

  /* Memory Match: playing cards */
  'card-flip': (k) => { k.noise({ f: 2300, to: 4600, q: 0.9, dur: 0.045, level: 0.34, attack: 0.012 }); k.noise({ f: 1500, q: 0.7, at: 0.075, dur: 0.028, level: 0.4 }); k.thud(230, 0.075, 0.14, 0.03); },
  'card-pair': (k) => { k.noise({ f: 1500, q: 0.7, dur: 0.028, level: 0.3 }); k.bar(E5, 0.05, 0.3, 0.2); k.bar(A5, 0.13, 0.34, 0.5); },
  'card-deal': (k) => { for (let i = 0; i < 9; i++) k.noise({ f: 2300 + i * 90, q: 0.9, at: i * 0.036, dur: 0.022, level: 0.24 }); },

  /* Reaction Battle: a starter's lamp and a stopwatch button */
  ready: (k) => { k.tone({ f: 330, dur: 0.12, hold: 0.05, level: 0.18, wave: 'square', soften: 1100 }); },
  signal: (k) => { k.tone({ f: 1046, dur: 0.12, hold: 0.12, level: 0.17, wave: 'square', soften: 3600 }); k.bell(2093, 0, 0.12, 0.3); },
  'stop-watch': (k) => { k.plastic(1500, 0, 0.4, 0.025); k.plastic(1100, 0.045, 0.26, 0.025); k.bar(G5, 0.05, 0.24, 0.3); },
  'too-soon': (k) => { k.tone({ f: 220, to: 130, dur: 0.3, hold: 0.06, level: 0.2, wave: 'square', soften: 800 }); },

  /* Number Rush: bubbles, each a little higher */
  bubble: (k) => { k.pop(430, 0, 0.46, 0.075); k.noise({ f: 5200, at: 0.05, dur: 0.012, level: 0.1 }); },

  /* Color Rush: a dab of paint, brighter as the run grows */
  paint: (k) => { k.noise({ f: 900, to: 2400, q: 1.6, dur: 0.05, level: 0.26, attack: 0.008 }); k.bar(700, 0.03, 0.3, 0.2); },
  smudge: (k) => { k.noise({ f: 1300, to: 260, q: 1.4, dur: 0.2, level: 0.42, attack: 0.02 }); k.thud(150, 0.02, 0.4, 0.13); },

  /* Maze Race: feet on stone */
  footstep: (k) => { k.noise({ f: rnd(620, 820), q: 1, dur: 0.035, level: 0.32 }); k.thud(125, 0, 0.22, 0.045); },
  bump: (k) => { k.thud(135, 0, 0.55, 0.12); k.noise({ f: 420, q: 0.8, dur: 0.06, level: 0.3 }); },
  exit: (k) => { k.noise({ f: 380, to: 900, q: 3, dur: 0.24, level: 0.2, attack: 0.06 }); [C5, G5, C6, E6].forEach((f, i) => k.bell(f, 0.14 + i * 0.08, 0.22, 0.7)); },

  /* Sudoku: pencil, pen and eraser */
  pencil: (k) => { k.noise({ f: 3100, to: 4300, q: 2.2, dur: 0.045, level: 0.26, attack: 0.008 }); k.wood(1700, 0, 0.06, 0.012); },
  pen: (k) => { k.noise({ f: 2300, to: 3200, q: 1.8, dur: 0.05, level: 0.26, attack: 0.008 }); k.noise({ f: 2900, to: 1900, q: 1.8, at: 0.07, dur: 0.06, level: 0.28, attack: 0.008 }); k.wood(880, 0.13, 0.14, 0.03); },
  rub: (k) => { [0, 0.075, 0.15].forEach((at, i) => k.noise({ f: i % 2 ? 1500 : 1100, to: i % 2 ? 1000 : 1600, q: 1.2, at, dur: 0.05, level: 0.24, attack: 0.018 })); },
  'pen-wrong': (k) => { k.noise({ f: 1900, to: 1200, q: 1.4, dur: 0.07, level: 0.3 }); k.bar(233, 0.03, 0.4, 0.16); k.bar(220, 0.12, 0.36, 0.24); },
  'unit-done': (k) => { [G5, A5, C6, E6].forEach((f, i) => k.bar(f, i * 0.05, 0.24, 0.32)); },
  /* Nine Men's Morris, Reversi, Vamana Guntalu */
  peg: (k) => { k.wood(420, 0, 0.44, 0.07); },
  'peg-slide': (k) => { k.noise({ f: 600, to: 900, q: 1.3, dur: 0.12, level: 0.2, attack: 0.02 }); k.wood(400, 0.12, 0.4, 0.07); },
  'peg-take': (k) => { k.wood(620, 0, 0.4, 0.05); k.wood(380, 0.2, 0.26, 0.06); },
  mill: (k) => { [392, 494, 587.3].forEach((f, i) => k.bar(f, 0.06 + i * 0.08, 0.3, 0.4)); },
  'stone-place': (k) => { k.plastic(520, 0, 0.42, 0.05); k.wood(330, 0, 0.26, 0.06); },
  'stone-flip': (k) => { k.plastic(760, 0, 0.24, 0.035); },
  seed: (k) => { k.wood(900, 0, 0.24, 0.03); },
  'seed-lift': (k) => { for (let i = 0; i < 4; i++) k.wood(rnd(800, 1300), i * 0.035, 0.14, 0.025); },
  'seed-take': (k) => { for (let i = 0; i < 6; i++) k.wood(rnd(700, 1300), i * 0.04, 0.2, 0.03); k.bar(G5, 0.14, 0.2, 0.3); },

  /* Last Card */
  'play-card': (k) => { k.noise({ f: 2300, to: 4000, q: 0.9, dur: 0.05, level: 0.3, attack: 0.012 }); k.thud(210, 0.08, 0.2, 0.04); k.noise({ f: 1500, q: 0.7, at: 0.08, dur: 0.03, level: 0.4 }); },
  'draw-card': (k) => { k.noise({ f: 1900, to: 4400, q: 0.9, dur: 0.09, level: 0.3, attack: 0.02 }); },
  shuffle: (k) => { for (let i = 0; i < 18; i++) k.noise({ f: 2200 + (i % 5) * 180, q: 0.9, at: i * 0.045, dur: 0.02, level: 0.24 }); },
  'last-call': (k) => { k.horn(659.3, 0, 0.13, 0.05, 0.1); k.horn(880, 0.13, 0.15, 0.16, 0.25); },
  'wild-card': (k) => { [C5, E5, G5, C6, E6].forEach((f, i) => k.bell(f, i * 0.045, 0.16, 0.5)); },
  'cards-hit': (k) => { k.thud(150, 0, 0.5, 0.16); [494, 440, 370].forEach((f, i) => k.bar(f, 0.05 + i * 0.09, 0.26, 0.25)); },

  /* The cube */
  'cube-turn': (k) => { k.noise({ f: 1300, to: 2100, q: 1.1, dur: 0.09, level: 0.2, attack: 0.02 }); k.plastic(1100, 0.09, 0.26, 0.03); },
  'cube-stage': (k) => { k.bar(E5, 0, 0.24, 0.25); k.bar(A5, 0.09, 0.28, 0.4); },

  'pool-cue': (k) => { k.wood(900, 0, 0.5, 0.05); },
  /* The mind games */
  'path-step': (k) => { k.bar(392, 0, 0.13, 0.16); },
  'path-number': (k) => { k.bar(523.3, 0, 0.26, 0.4); k.bell(1046.5, 0.02, 0.08, 0.4); },
  'sun-set': (k) => { k.bar(659.3, 0, 0.26, 0.35); k.bell(1318.5, 0.01, 0.07, 0.4); },
  'moon-set': (k) => { k.bar(440, 0, 0.28, 0.45); },
  'crown-set': (k) => { k.bell(784, 0, 0.13, 0.4); k.bell(1174.7, 0.07, 0.13, 0.6); },
  'sum-merge': (k) => { k.pop(260, 0, 0.32, 0.07); k.bar(523.3, 0.03, 0.26, 0.32); },
  'cloth-lay': (k) => { k.noise({ f: 900, to: 500, q: 0.7, dur: 0.16, level: 0.3, attack: 0.03 }); },
  'ink-fill': (k) => { k.thud(320, 0, 0.26, 0.05); k.noise({ f: 1700, q: 0.8, dur: 0.025, level: 0.14 }); },
  'bridge-lay': (k) => { k.wood(420, 0, 0.42, 0.07); k.wood(520, 0.07, 0.3, 0.06); },
  'lamp-light': (k) => { k.noise({ f: 2600, to: 900, q: 0.7, dur: 0.2, level: 0.2, attack: 0.03 }); k.bell(880, 0.08, 0.11, 0.6); },
  'tube-lift': (k) => { k.glass(1900, 0, 0.16, 0.07); },
  'tube-down': (k) => { k.glass(1500, 0, 0.12, 0.06); },
  cork: (k) => { k.pop(300, 0, 0.4, 0.05); k.bar(784, 0.06, 0.2, 0.3); },
  'water-pour': (k) => { for (let i = 0; i < 9; i++) k.pop(rnd(420, 760) + i * 45, 0.08 + i * 0.045, 0.16, 0.05); k.noise({ f: 1100, to: 1900, q: 1.2, dur: 0.4, level: 0.1, attack: 0.08 }); },
  popper: (k) => { k.pop(180, 0, 0.7, 0.08); k.noise({ f: 2400, to: 900, q: 0.6, dur: 0.18, level: 0.5 }); for (let i = 0; i < 10; i++) k.noise({ f: rnd(3000, 7000), at: 0.2 + i * 0.05, dur: 0.02, level: 0.08 }); },
  hint: (k) => { k.bell(A5, 0, 0.16, 0.4); k.bell(E6, 0.09, 0.18, 0.7); },
} as const satisfies Record<string, (k: SoundKit) => void>;

export type SfxType = keyof typeof EFFECTS;
