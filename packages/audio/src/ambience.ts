/**
 * Background music that is composed as it plays: a tune of its own for every game, made of plucked strings,
 * wooden bars and bells whose tones are worked out from how those things vibrate. No recordings, no downloads.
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
  /** 0..1, how often a grid step actually sounds a note */
  density: number;
  /** A soft hand drum for tense or fast games */
  pulse?: boolean;
}

const LOOKAHEAD_SEC = 0.7;
const TICK_MS = 220;
const midiToHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

type Voice = AmbienceMood['voice'] | 'tanpura' | 'drum-low' | 'drum-high';

/** One struck or plucked note, computed sample by sample */
function render(ctx: BaseAudioContext, voice: Voice, midi: number): AudioBuffer {
  const sr = ctx.sampleRate;
  const f = midiToHz(midi);
  const seconds = { pluck: 2, bell: 3.2, marimba: 1.1, soft: 2.6, tanpura: 4.5, 'drum-low': 0.7, 'drum-high': 0.35 }[voice];
  const n = Math.floor(sr * seconds);
  const buf = ctx.createBuffer(1, n, sr);
  const d = buf.getChannelData(0);
  if (voice === 'pluck' || voice === 'tanpura') {
    // A string: a burst of noise going round a loop as long as the string, losing its top a little every time
    const period = sr / f;
    const len = Math.floor(period);
    const frac = period - len;
    const line = new Float32Array(len + 1);
    let smooth = 0;
    const soft = voice === 'tanpura' ? 0.55 : 0.4;
    for (let i = 0; i <= len; i++) { smooth += (Math.random() * 2 - 1 - smooth) * soft; line[i] = smooth; }
    // Plucked a fifth of the way along, which takes the fifth overtone out
    const at = Math.floor(len / 5);
    const plucked = line.map((v, i) => v - line[(i + len + 1 - at) % (len + 1)]!);
    const keep = voice === 'tanpura' ? 0.9985 : 0.9955 - Math.min(0.006, f / 200_000);
    let prev = 0;
    for (let i = 0, k = 0; i < n; i++) {
      const a = plucked[k]!;
      const b = plucked[(k + 1) % (len + 1)]!;
      const out = a + (b - a) * frac;
      const next = (out * 0.5 + prev * 0.5) * keep;
      prev = out;
      plucked[k] = next;
      k = (k + 1) % (len + 1);
      // The tanpura's bridge lets the string buzz, so its overtones bloom after the pluck
      d[i] = voice === 'tanpura' ? Math.tanh(out * 2.2) * Math.min(1, i / (sr * 0.02)) : out;
    }
  } else {
    const sets: Record<string, ReadonlyArray<[ratio: number, gain: number, decay: number]>> = {
      bell: [[1, 1, 1.1], [2.0, 0.5, 0.8], [2.76, 0.38, 0.55], [5.4, 0.2, 0.25], [8.9, 0.07, 0.12]],
      marimba: [[1, 1, 0.3], [3.93, 0.3, 0.08], [9.2, 0.1, 0.03]],
      soft: [[1, 1, 0.9], [2, 0.32, 0.6], [3, 0.1, 0.35], [4, 0.05, 0.25]],
      'drum-low': [[1, 1, 0.2], [1.5, 0.35, 0.09], [2.14, 0.2, 0.05]],
      'drum-high': [[1, 1, 0.08], [1.59, 0.6, 0.05], [2.4, 0.4, 0.03]],
    };
    const parts = sets[voice]!;
    const attack = voice === 'soft' ? 0.05 : 0.002;
    for (const [ratio, gain, decay] of parts) {
      if (f * ratio > sr * 0.45) continue;
      let phase = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        // A drum skin slackens as it settles, which is the little drop in its note
        const bend = voice === 'drum-low' ? 1 + 0.5 * Math.exp(-t / 0.03) : 1;
        phase += (2 * Math.PI * f * ratio * bend) / sr;
        d[i]! += Math.sin(phase) * gain * Math.exp(-t / decay) * Math.min(1, t / attack);
      }
    }
    if (voice !== 'soft') for (let i = 0; i < sr * 0.006; i++) d[i]! += (Math.random() * 2 - 1) * 0.16 * (1 - i / (sr * 0.006));
  }
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(d[i]!));
  const fade = Math.floor(sr * 0.05);
  for (let i = 0; i < n; i++) d[i] = (d[i]! / (peak || 1)) * (i > n - fade ? (n - i) / fade : 1);
  return buf;
}

const kept = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();

/** Notes are worked out every third semitone and stretched in between */
function note(ctx: BaseAudioContext, voice: Voice, midi: number): { buf: AudioBuffer; rate: number } {
  const near = Math.round(midi / 3) * 3;
  let store = kept.get(ctx);
  if (!store) kept.set(ctx, (store = new Map()));
  const key = `${voice}${near}`;
  let buf = store.get(key);
  if (!buf) store.set(key, (buf = render(ctx, voice, near)));
  return { buf, rate: Math.pow(2, (midi - near) / 12) };
}

interface Step { degree: number; on: boolean; loud: number }
const BAR = 16;

export class AmbienceEngine {
  private readonly out: GainNode;
  private readonly wet: GainNode;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextStepAt: number;
  private step = 0;
  private readonly themes: Step[][];

  constructor(
    private readonly ctx: AudioContext,
    private readonly mood: AmbienceMood,
    level: number,
    room: AudioBuffer,
    to: AudioNode = ctx.destination,
  ) {
    const now = ctx.currentTime;
    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(0.0001, now);
    this.out.gain.linearRampToValueAtTime(level, now + 1.8);
    this.out.connect(to);
    const reverb = ctx.createConvolver();
    reverb.buffer = room;
    this.wet = ctx.createGain();
    this.wet.gain.value = 0.55;
    this.wet.connect(reverb).connect(this.out);

    // Two tunes that answer each other. Hearing a phrase come back is what makes it music.
    const a = this.phrase(2);
    this.themes = [a, a, this.phrase(4), this.vary(a)];
    this.nextStepAt = now + 0.35;
    this.schedule();
    this.timer = setInterval(() => this.schedule(), TICK_MS);
  }

  private phrase(from: number): Step[] {
    const { scale, density } = this.mood;
    let degree = from;
    return Array.from({ length: BAR }, (_, i) => {
      const strong = i % 8 === 0 ? 1.9 : i % 4 === 0 ? 1.35 : i % 2 === 0 ? 0.9 : 0.4;
      const on = Math.random() < density * strong;
      if (on) degree += [-2, -1, -1, 1, 1, 2, 3][Math.floor(Math.random() * 7)]!;
      if (degree < 0) degree = 1;
      if (degree > scale.length + 3) degree -= 3;
      // Phrases come home
      if (i >= BAR - 3 && on) degree = degree > scale.length / 2 ? scale.length : 0;
      return { degree, on, loud: 0.55 + Math.random() * 0.25 + (i % 8 === 0 ? 0.2 : 0) };
    });
  }
  private vary(p: Step[]): Step[] {
    return p.map((s, i) => (i > 9 && Math.random() < 0.5 ? { ...s, degree: Math.max(0, s.degree + (Math.random() < 0.5 ? 1 : -1)), on: s.on || i % 2 === 0 } : s));
  }

  private schedule(): void {
    const len = 60 / this.mood.tempo / 2;
    // After a throttled background tab, skip ahead rather than burst-playing missed notes
    if (this.nextStepAt < this.ctx.currentTime) this.nextStepAt = this.ctx.currentTime + 0.05;
    while (this.nextStepAt < this.ctx.currentTime + LOOKAHEAD_SEC) {
      this.playStep(this.nextStepAt, len);
      this.nextStepAt += len;
      this.step++;
    }
  }

  private playStep(at: number, len: number): void {
    const { root, scale, voice, pulse } = this.mood;
    const i = this.step % BAR;
    const bar = Math.floor(this.step / BAR);
    if (i === 0 && bar > 0 && bar % 8 === 0) this.themes[2] = this.phrase(3);

    // The drone: fifth, octave, octave, root, over and over
    if (this.step % 4 === 0) {
      const fifth = scale.includes(7) ? 7 : 5;
      const course = [fifth - 12, 0, 0, -12][(this.step / 4) % 4]!;
      this.play('tanpura', root + course, at + Math.random() * 0.02, 0.17, 0.5);
    }
    if (pulse) {
      const beat = i % 8;
      if (beat === 0 || beat === 5) this.play('drum-low', 41, at, beat === 0 ? 0.42 : 0.28, 0.25);
      if (beat === 3 || beat === 6 || (beat === 7 && bar % 2 === 1)) this.play('drum-high', 60, at, 0.13, 0.3);
    } else if (i === 0 && bar % 2 === 0) this.play('drum-low', 38, at, 0.2, 0.5);

    // Every fourth round the tune rests and leaves the room to the game
    if (Math.floor(bar / 4) % 4 === 3) return;
    const s = this.themes[bar % 4]![i]!;
    if (!s.on || Math.random() < 0.08) return;
    const pitch = (degree: number) => root + 12 + scale[degree % scale.length]! + Math.floor(degree / scale.length) * 12;
    const swing = i % 2 === 1 ? len * 0.08 : 0;
    this.play(voice, pitch(s.degree), at + swing + Math.random() * 0.012, 0.42 * s.loud, 0.7);
    if (i % 8 === 0 && Math.random() < 0.45) this.play(voice, pitch(s.degree + 2), at + 0.03, 0.2 * s.loud, 0.8);
  }

  private play(voice: Voice, midi: number, at: number, gain: number, room: number): void {
    const { buf, rate } = note(this.ctx, voice, midi);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    g.connect(this.out);
    const send = this.ctx.createGain();
    send.gain.value = room;
    g.connect(send).connect(this.wet);
    src.start(at);
  }

  setLevel(level: number, seconds = 0.4): void {
    const now = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(now);
    this.out.gain.setValueAtTime(this.out.gain.value, now);
    this.out.gain.linearRampToValueAtTime(Math.max(0.0001, level), now + seconds);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.setLevel(0, 0.6);
    setTimeout(() => this.out.disconnect(), 900);
  }
}
