import { EFFECTS, SoundKit, type SfxType } from './effects.js';
import { IMPACTS, RECIPES, SampleBank, type ImpactKind, type SampleId } from './samples.js';
import { getNumberAnnouncementText, getSpeechLangTag } from '@vinodam/localization';
import type { Locale } from '@vinodam/shared-types';
import { AmbienceEngine, type AmbienceMood } from './ambience.js';
import { loadTrack, TrackPlayer, type MusicTrack } from './track.js';

export type { AmbienceMood } from './ambience.js';
export type { MusicTrack } from './track.js';

export type { SfxType } from './effects.js';
export type { ImpactKind } from './samples.js';

/** Gameplay moments broadcast to visual effects & haptics (fires even when sound is muted) */
export type GameFeelEvent = SfxType | 'carrom-hit' | 'carrom-pocket' | 'carrom-queen' | 'carrom-foul';

/** Vibration patterns (ms) — only for moments that should be *felt*, never for routine taps */
const HAPTICS: Partial<Record<GameFeelEvent, number | number[]>> = {
  dice: 18,
  'ludo-hit': [24, 30, 36],
  'ludo-home': [14, 26, 14],
  'chess-take': 20,
  'chess-check': [16, 30, 16],
  'disc-jump': 22,
  'disc-drop': 14,
  snake: [40, 30, 60],
  ladder: [12, 24, 12, 24, 12],
  'quiz-right': 14,
  'card-pair': [10, 24, 14],
  word: [12, 28, 18],
  'quiz-wrong': 46,
  smudge: 40,
  'too-soon': 46,
  'pen-wrong': 34,
  bump: 26,
  error: 28,
  winner: [30, 40, 30, 40, 80],
  boom: [90, 40, 130],
  go: 22,
  signal: 24,
  badge: [20, 40, 30],
  'carrom-hit': 10,
  'carrom-pocket': [16, 24, 30],
  'carrom-queen': [20, 24, 20, 24, 44],
  'carrom-foul': 60,
  mill: [16, 30, 24],
  'peg-take': 22,
  'seed-take': 18,
  'cards-hit': [30, 30, 40],
  'last-call': [14, 30, 14],
  'pool-cue': 14,
  popper: [30, 40, 60],
};

/** The tune that is made as it plays, and the recorded pieces, which are quieter by themselves */
const MUSIC_LEVEL = 0.34;
const TRACK_LEVEL = 0.52;
/** Recorded touch, with the notes on top */
const BOTH: ReadonlySet<SfxType> = new Set(['crown', 'chalk-line', 'draw', 'card-pair', 'mill', 'boom', 'stop-watch', 'last-call', 'crown-set', 'cards-hit']);

/**
 * Serialized browser audio & TTS manager.
 * Recordings from /sfx and /music, Web Audio synthesis where there is none, and browser speechSynthesis with queue capping.
 */
class VinodamAudioManager {
  private ctx: AudioContext | null = null;
  private unlocked = false;
  private sfxEnabled = true;
  private voiceEnabled = true;
  private voiceRate = 0.95;
  private volume = 0.85;
  private locale: Locale = 'en';
  private queue: Array<{ text: string; locale: Locale }> = [];
  private speaking = false;
  private bank: SampleBank | null = null;
  private room: AudioBuffer | null = null;
  private musicVolume = 0.6;
  private bus: { input: GainNode; noise: AudioBuffer } | null = null;
  private hapticsEnabled = true;
  private listeners = new Set<(event: GameFeelEvent) => void>();
  private ambience: AmbienceEngine | TrackPlayer | null = null;
  /** Counts every start and stop, so music that arrives late knows whether it is still wanted */
  private musicCall = 0;

  /** Subscribe to gameplay moments, e.g. for screen shake. Returns an unsubscribe function. */
  onGameFeel(listener: (event: GameFeelEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  setHapticsEnabled(enabled: boolean): void {
    this.hapticsEnabled = enabled;
  }

  private feel(event: GameFeelEvent): void {
    this.listeners.forEach((fn) => fn(event));
    const pattern = HAPTICS[event];
    if (!pattern || !this.hapticsEnabled || typeof navigator === 'undefined' || !navigator.vibrate) return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Vibration is optional polish
    }
  }

  /**
   * Start (or replace) the music of a game. The recorded piece plays when there is one; without it, or without a
   * connection, the browser makes up a tune of its own.
   */
  startAmbience(mood: AmbienceMood, track?: MusicTrack): void {
    this.stopAmbience();
    if (this.musicVolume <= 0) return;
    this.unlock();
    if (!this.getBus() || !this.ctx) return;
    const { ctx } = this;
    const call = this.musicCall;
    const makeUp = () => {
      if (call !== this.musicCall) return;
      try {
        this.ambience = new AmbienceEngine(ctx, mood, this.musicVolume * MUSIC_LEVEL, this.room!);
      } catch {
        this.ambience = null;
      }
    };
    if (!track) { makeUp(); return; }
    loadTrack(ctx, track).then((buf) => {
      if (call === this.musicCall) this.ambience = new TrackPlayer(ctx, track, buf, this.musicVolume * TRACK_LEVEL);
    }).catch(makeUp);
  }

  /** Music has its own volume, apart from the effects */
  setMusicVolume(volume: number): void {
    this.musicVolume = Math.max(0, Math.min(1, volume));
    this.ambience?.setLevel(this.musicVolume * (this.ambience instanceof TrackPlayer ? TRACK_LEVEL : MUSIC_LEVEL));
  }

  /** Fetches the recordings some effects need, so the first one already sounds right */
  prepare(sounds: ReadonlyArray<SfxType | ImpactKind>): void {
    if (typeof window === 'undefined' || !this.sfxEnabled) return;
    if (!this.ctx) this.unlock();
    if (!this.getBus()) return;
    const ids = new Set<SampleId>();
    for (const x of sounds) for (const l of x in IMPACTS ? IMPACTS[x as ImpactKind](1) : RECIPES[x as SfxType] ?? []) ids.add(l.s);
    void this.bank!.load(ids);
  }

  stopAmbience(): void {
    this.musicCall++;
    try {
      this.ambience?.stop();
    } catch {
      // ignore
    }
    this.ambience = null;
  }

  configure(opts: {
    sfxEnabled?: boolean;
    voiceEnabled?: boolean;
    voiceRate?: number;
    volume?: number;
    locale?: Locale;
  }): void {
    if (opts.sfxEnabled !== undefined) this.sfxEnabled = opts.sfxEnabled;
    if (opts.voiceEnabled !== undefined) this.voiceEnabled = opts.voiceEnabled;
    if (opts.voiceRate !== undefined) this.voiceRate = Math.max(0.6, Math.min(1.4, opts.voiceRate));
    if (opts.volume !== undefined) this.volume = Math.max(0, Math.min(1, opts.volume));
    if (opts.locale !== undefined) this.locale = opts.locale;
  }

  testVoice(localeOverride?: Locale): void {
    this.unlock();
    const loc = localeOverride ?? this.locale;
    this.playSfx('draw');
    this.enqueueSpeech(getNumberAnnouncementText(42, loc), loc, true);
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    try {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!this.ctx && AudioCtor) {
        this.ctx = new AudioCtor();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.unlocked = true;
    } catch {
      // Ignore autoplay errors gracefully
    }
  }

  /** Everything goes through one limiter, with a little of the room added, so loud moments never crackle */
  private getBus(): { input: GainNode; noise: AudioBuffer } | null {
    if (!this.ctx) return null;
    if (this.bus) return this.bus;
    const { ctx } = this;
    const input = ctx.createGain();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    input.connect(limiter).connect(ctx.destination);

    const seconds = 0.5;
    const room = ctx.createBuffer(2, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = room.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3.2);
    }
    this.room = room;
    this.bank = new SampleBank(ctx, '/sfx');
    const reverb = ctx.createConvolver();
    reverb.buffer = room;
    const wet = ctx.createGain();
    wet.gain.value = 0.16;
    input.connect(reverb).connect(wet).connect(limiter);

    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const n = noise.getChannelData(0);
    for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    this.bus = { input, noise };
    return this.bus;
  }

  /** `pitch` shifts the whole effect, e.g. each hop of a token a little higher than the last */
  playSfx(type: SfxType, pitch = 1): void {
    this.feel(type);
    if (!this.sfxEnabled || this.volume <= 0 || typeof window === 'undefined') return;
    try {
      if (!this.unlocked) this.unlock();
      const bus = this.getBus();
      if (!this.ctx || !bus) return;
      bus.input.gain.value = this.volume;
      const recipe = RECIPES[type];
      const real = recipe ? this.bank!.play(recipe, bus.input, pitch) : false;
      // Some effects are a recording and a tune together
      if (!real || BOTH.has(type)) EFFECTS[type](new SoundKit(this.ctx, bus.input, bus.noise, pitch));
    } catch {
      // Never break gameplay due to audio hardware errors
    }
  }

  /** Two things meeting. `power` from 0 to 1 sets how loud it is and how sharp its edge is, `pan` where it happens. */
  playImpact(kind: ImpactKind, power = 0.6, pan = 0): void {
    if (kind === 'carrom-hit' || kind === 'carrom-pocket') this.feel(kind);
    if (!this.sfxEnabled || this.volume <= 0 || typeof window === 'undefined') return;
    try {
      if (!this.unlocked) this.unlock();
      const bus = this.getBus();
      const p = Math.max(0.05, Math.min(1, power));
      if (!this.ctx || !bus) return;
      bus.input.gain.value = this.volume;
      if (this.bank!.play(IMPACTS[kind](p), bus.input, 1, pan)) return;
      const k = new SoundKit(this.ctx, bus.input, bus.noise, 1);
      if (kind.endsWith('hit') || kind === 'pool-cue') k.plastic(kind === 'pool-hit' ? 1900 : 1250, 0, 0.5 * p, 0.03);
      else if (kind.endsWith('pocket')) { k.thud(200, 0, 0.5, 0.12); k.wood(420, 0.1, 0.24, 0.05); } else k.thud(230, 0, 0.5 * p, 0.09);
    } catch {
      // Never break gameplay due to audio hardware errors
    }
  }

  /**
   * The sound of something gliding over the board for as long as it moves. Call `move` with a speed from 0 to 1 as
   * often as it changes, and `stop` when it is done.
   */
  startSlide(kind: 'board' | 'cloth'): { move: (speed: number, pan?: number) => void; stop: () => void } {
    const nothing = { move: () => {}, stop: () => {} };
    if (!this.sfxEnabled || this.volume <= 0) return nothing;
    if (!this.unlocked) this.unlock();
    const bus = this.getBus();
    if (!this.ctx || !bus) return nothing;
    const { ctx } = this;
    const src = ctx.createBufferSource();
    src.buffer = bus.noise;
    src.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = kind === 'board' ? 0.8 : 0.6;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(band).connect(g).connect(bus.input);
    src.start();
    const [low, high, loud] = kind === 'board' ? [900, 2600, 0.2] : [180, 520, 0.16];
    let done = false;
    return {
      move: (speed) => {
        if (done) return;
        const v = Math.max(0, Math.min(1, speed));
        band.frequency.setTargetAtTime(low + (high - low) * v, ctx.currentTime, 0.03);
        g.gain.setTargetAtTime(loud * Math.pow(v, 0.8), ctx.currentTime, 0.03);
      },
      stop: () => {
        if (done) return;
        done = true;
        g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
        src.stop(ctx.currentTime + 0.4);
      },
    };
  }

  playCarromHit(intensity = 0.6, pan = 0): void {
    this.playImpact('carrom-hit', intensity, pan);
  }
  playCarromWall(intensity = 0.5, pan = 0): void {
    this.playImpact('carrom-wall', intensity, pan);
  }
  playCarromPocket(pan = 0): void {
    this.playImpact('carrom-pocket', 1, pan);
  }

  /** Warm harmonic chime when pocketing or covering the Queen */
  playCarromQueen(): void {
    this.feel('carrom-queen');
    if (!this.sfxEnabled || this.volume <= 0 || typeof window === 'undefined') return;
    try {
      if (!this.unlocked) this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [587.33, 739.99, 880, 1174.66].forEach((freq, i) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.065);
        g.gain.setValueAtTime(0.001, now + i * 0.065);
        g.gain.exponentialRampToValueAtTime(Math.max(0.001, this.volume * 0.18), now + i * 0.065 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.065 + 0.28);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now + i * 0.065);
        osc.stop(now + i * 0.065 + 0.3);
      });
    } catch {
      // ignore
    }
  }

  /** Low muted foul thud when striker drops into pocket */
  playCarromFoul(): void {
    this.feel('carrom-foul');
    if (!this.sfxEnabled || this.volume <= 0 || typeof window === 'undefined') return;
    try {
      if (!this.unlocked) this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      [190, 130].forEach((freq, i) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + i * 0.11);
        osc.frequency.exponentialRampToValueAtTime(75, now + i * 0.11 + 0.14);
        g.gain.setValueAtTime(Math.max(0.001, this.volume * 0.12), now + i * 0.11);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.11 + 0.16);
        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now + i * 0.11);
        osc.stop(now + i * 0.11 + 0.17);
      });
    } catch {
      // ignore
    }
  }

  announceNumber(num: number, localeOverride?: Locale, priority = false): void {
    const loc = localeOverride ?? this.locale;
    this.playSfx('draw');
    if (!this.voiceEnabled || this.volume <= 0) return;
    this.enqueueSpeech(getNumberAnnouncementText(num, loc), loc, priority);
  }

  announceText(text: string, localeOverride?: Locale, priority = false): void {
    const loc = localeOverride ?? this.locale;
    if (!this.voiceEnabled || this.volume <= 0) return;
    this.enqueueSpeech(text, loc, priority);
  }

  clearSpeechQueue(): void {
    this.queue = [];
    this.speaking = false;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  private enqueueSpeech(text: string, locale: Locale, priority: boolean): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (priority) {
      this.clearSpeechQueue();
      this.queue.push({ text, locale });
    } else {
      // Cap backlog at 2 so fast auto-calling never builds an uncontrollable delay
      if (this.queue.length >= 2) this.queue.shift();
      this.queue.push({ text, locale });
    }
    if (!this.speaking) this.pumpQueue();
  }

  private pumpQueue(): void {
    const item = this.queue.shift();
    if (!item) {
      this.speaking = false;
      return;
    }
    this.speaking = true;
    try {
      const utter = new SpeechSynthesisUtterance(item.text);
      const langTag = getSpeechLangTag(item.locale);
      utter.lang = langTag;
      utter.volume = this.volume;
      utter.rate = this.voiceRate;

      const voices = window.speechSynthesis.getVoices();
      const match =
        voices.find((v) => v.lang.toLowerCase() === langTag.toLowerCase()) ??
        voices.find((v) => v.lang.toLowerCase().startsWith(item.locale)) ??
        voices.find((v) => v.lang.toLowerCase().startsWith('en-in')) ??
        voices.find((v) => v.lang.toLowerCase().startsWith('en'));
      if (match) utter.voice = match;

      const finish = () => {
        this.speaking = false;
        setTimeout(() => this.pumpQueue(), 60);
      };
      utter.onend = finish;
      utter.onerror = finish;
      window.speechSynthesis.speak(utter);
    } catch {
      this.speaking = false;
    }
  }
}

export const audioManager = new VinodamAudioManager();
