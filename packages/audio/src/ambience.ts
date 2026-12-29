/**
 * Generative background ambience — every game gets its own quiet, endlessly varying soundscape.
 * 100% Web Audio synthesis (no samples, no copyrighted assets, works offline).
 */
export interface AmbienceMood {
  /** MIDI note of the tonic, e.g. 50 = D3 */
  root: number;
  /** Semitone offsets of the scale / raga */
  scale: ReadonlyArray<number>;
  /** Beats per minute of the sparse melody grid */
  tempo: number;
  /** Melody timbre */
  voice: 'pluck' | 'bell' | 'marimba' | 'soft';
  /** 0..1 — how often a grid step actually sounds a note */
  density: number;
  /** Soft heartbeat-like low pulse for tense / fast games */
  pulse?: boolean;
}

const LOOKAHEAD_SEC = 0.6;
const TICK_MS = 220;
const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

const VOICES: Record<AmbienceMood['voice'], { wave: OscillatorType; attack: number; decay: number; gain: number; overtone: number }> = {
  pluck: { wave: 'triangle', attack: 0.006, decay: 1.1, gain: 0.5, overtone: 2 },
  bell: { wave: 'sine', attack: 0.004, decay: 2.4, gain: 0.42, overtone: 2.76 },
  marimba: { wave: 'sine', attack: 0.003, decay: 0.55, gain: 0.62, overtone: 4 },
  soft: { wave: 'sine', attack: 0.18, decay: 2.8, gain: 0.4, overtone: 2 },
};

export class AmbienceEngine {
  private out: GainNode;
  private drones: OscillatorNode[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextStepAt = 0;
  private step = 0;
  private degree = 0;

  constructor(
    private readonly ctx: AudioContext,
    private readonly mood: AmbienceMood,
    level: number,
  ) {
    const now = ctx.currentTime;
    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(0.0001, now);
    this.out.gain.linearRampToValueAtTime(level, now + 2.2);
    this.out.connect(ctx.destination);

    // Tanpura-like drone: tonic + fifth + octave, slowly breathing through a low-pass filter
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.connect(this.out);
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(0.07, now);
    lfoGain.gain.setValueAtTime(170, now);
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);
    this.drones.push(lfo);

    const fifth = mood.scale.includes(7) ? 7 : 12;
    [
      { note: mood.root - 12, gain: 0.3, detune: -4 },
      { note: mood.root - 12 + fifth, gain: 0.13, detune: 5 },
      { note: mood.root, gain: 0.1, detune: 3 },
    ].forEach(({ note, gain, detune }) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(midiToHz(note), now);
      osc.detune.setValueAtTime(detune, now);
      g.gain.setValueAtTime(gain, now);
      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      this.drones.push(osc);
    });

    this.nextStepAt = now + 0.9;
    this.timer = setInterval(() => this.schedule(), TICK_MS);
  }

  private schedule(): void {
    const stepLen = 60 / this.mood.tempo / 2;
    // After a throttled background tab, skip ahead rather than burst-playing missed notes
    if (this.nextStepAt < this.ctx.currentTime) this.nextStepAt = this.ctx.currentTime + 0.05;
    while (this.nextStepAt < this.ctx.currentTime + LOOKAHEAD_SEC) {
      this.playStep(this.nextStepAt);
      this.nextStepAt += stepLen;
      this.step++;
    }
  }

  private playStep(at: number): void {
    const { mood } = this;
    const beat = this.step % 8;
    if (mood.pulse && (beat === 0 || beat === 3)) this.tone(midiToHz(mood.root - 24), at, 0.005, 0.24, 'sine', beat === 0 ? 0.6 : 0.36);

    // Strong beats are likelier, so the melody wanders but still feels in time
    const chance = mood.density * (beat === 0 ? 1.5 : beat % 2 === 0 ? 1 : 0.55);
    if (Math.random() > chance) return;

    // Random walk over the scale keeps phrases singable instead of random
    const span = mood.scale.length * 2;
    this.degree += [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]!;
    if (this.degree < 0) this.degree = 1;
    if (this.degree > span) this.degree = span - 2;
    const octave = Math.floor(this.degree / mood.scale.length);
    const note = mood.root + 12 + mood.scale[this.degree % mood.scale.length]! + octave * 12;

    const v = VOICES[mood.voice];
    const accent = 0.65 + Math.random() * 0.35;
    this.tone(midiToHz(note), at, v.attack, v.decay, v.wave, v.gain * accent);
    this.tone(midiToHz(note) * v.overtone, at, v.attack, v.decay * 0.4, 'sine', v.gain * accent * 0.16);
  }

  private tone(freq: number, at: number, attack: number, decay: number, wave: OscillatorType, gain: number): void {
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, at);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(gain, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    osc.connect(g);
    g.connect(this.out);
    osc.start(at);
    osc.stop(at + attack + decay + 0.05);
  }

  setLevel(level: number, seconds = 0.5): void {
    const now = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setValueAtTime(this.out.gain.value, now);
    this.out.gain.linearRampToValueAtTime(Math.max(0.0001, level), now + seconds);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.setLevel(0, 0.6);
    const endAt = this.ctx.currentTime + 0.7;
    this.drones.forEach((o) => o.stop(endAt));
    setTimeout(() => this.out.disconnect(), 900);
  }
}
