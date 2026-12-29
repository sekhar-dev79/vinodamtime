import { EFFECTS, SoundKit, type SfxType } from './effects.js';
import { getNumberAnnouncementText, getSpeechLangTag } from '@vinodam/localization';
import type { Locale } from '@vinodam/shared-types';
import { AmbienceEngine, type AmbienceMood } from './ambience.js';

export type { AmbienceMood } from './ambience.js';

export type { SfxType } from './effects.js';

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
};

/**
 * Serialized browser audio & TTS manager.
 * Uses Web Audio API synthesis (zero copyrighted assets) and browser speechSynthesis with queue capping.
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
  private noiseBuf: AudioBuffer | null = null;
  private bus: { input: GainNode; noise: AudioBuffer } | null = null;
  private hapticsEnabled = true;
  private listeners = new Set<(event: GameFeelEvent) => void>();
  private ambience: AmbienceEngine | null = null;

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

  /** Start (or replace) the generative background music for a game mood */
  startAmbience(mood: AmbienceMood): void {
    this.stopAmbience();
    if (this.volume <= 0) return;
    this.unlock();
    if (!this.ctx) return;
    try {
      this.ambience = new AmbienceEngine(this.ctx, mood, this.volume * 0.11);
    } catch {
      this.ambience = null;
    }
  }

  stopAmbience(): void {
    try {
      this.ambience?.stop();
    } catch {
      // ignore
    }
    this.ambience = null;
  }

  private getNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (this.noiseBuf) return this.noiseBuf;
    const len = Math.floor(this.ctx.sampleRate * 0.08);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
    }
    this.noiseBuf = buf;
    return buf;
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
      EFFECTS[type](new SoundKit(this.ctx, bus.input, bus.noise, pitch));
    } catch {
      // Never break gameplay due to audio hardware errors
    }
  }

  /** Realistic turned-wood Carrom coin/striker clack (filtered transient + woody knock resonance!) */
  playCarromHit(intensity = 0.6): void {
    this.feel('carrom-hit');
    if (!this.sfxEnabled || this.volume <= 0 || typeof window === 'undefined') return;
    try {
      if (!this.unlocked) this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const power = Math.max(0.14, Math.min(1, intensity));

      // Crisp acrylic-on-wood impact click using short filtered noise burst
      const noise = this.getNoiseBuffer();
      if (noise) {
        const src = this.ctx.createBufferSource();
        src.buffer = noise;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1900 + power * 1400, now);
        filter.Q.setValueAtTime(2.6, now);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(Math.max(0.001, this.volume * 0.34 * power), now);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
        src.connect(filter);
        filter.connect(ng);
        ng.connect(this.ctx.destination);
        src.start(now);
        src.stop(now + 0.04);
      }

      // Warm hardwood body resonance (upper clack + lower knock)
      const oscHi = this.ctx.createOscillator();
      const gainHi = this.ctx.createGain();
      oscHi.type = 'triangle';
      oscHi.frequency.setValueAtTime(980 + power * 580, now);
      oscHi.frequency.exponentialRampToValueAtTime(360, now + 0.042);
      gainHi.gain.setValueAtTime(Math.max(0.001, this.volume * 0.24 * power), now);
      gainHi.gain.exponentialRampToValueAtTime(0.0001, now + 0.048);
      oscHi.connect(gainHi);
      gainHi.connect(this.ctx.destination);
      oscHi.start(now);
      oscHi.stop(now + 0.055);

      const oscLo = this.ctx.createOscillator();
      const gainLo = this.ctx.createGain();
      oscLo.type = 'sine';
      oscLo.frequency.setValueAtTime(390 + power * 120, now);
      oscLo.frequency.exponentialRampToValueAtTime(185, now + 0.05);
      gainLo.gain.setValueAtTime(Math.max(0.001, this.volume * 0.16 * power), now);
      gainLo.gain.exponentialRampToValueAtTime(0.0001, now + 0.058);
      oscLo.connect(gainLo);
      gainLo.connect(this.ctx.destination);
      oscLo.start(now);
      oscLo.stop(now + 0.062);
    } catch {
      // ignore
    }
  }

  /** Deep wooden cushion rail bounce thunk */
  playCarromWall(intensity = 0.5): void {
    if (!this.sfxEnabled || this.volume <= 0 || typeof window === 'undefined') return;
    try {
      if (!this.unlocked) this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const power = Math.max(0.14, Math.min(1, intensity));

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(215 + power * 115, now);
      osc.frequency.exponentialRampToValueAtTime(84, now + 0.072);
      gain.gain.setValueAtTime(Math.max(0.001, this.volume * 0.25 * power), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.085);

      const noise = this.getNoiseBuffer();
      if (noise) {
        const src = this.ctx.createBufferSource();
        src.buffer = noise;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(850, now);
        const ng = this.ctx.createGain();
        ng.gain.setValueAtTime(Math.max(0.001, this.volume * 0.14 * power), now);
        ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);
        src.connect(filter);
        filter.connect(ng);
        ng.connect(this.ctx.destination);
        src.start(now);
        src.stop(now + 0.04);
      }
    } catch {
      // ignore
    }
  }

  /** Realistic 3-stage Carrom pocket drop: rim clack -> hollow well drop -> soft wooden tray rattle! */
  playCarromPocket(): void {
    this.feel('carrom-pocket');
    if (!this.sfxEnabled || this.volume <= 0 || typeof window === 'undefined') return;
    try {
      if (!this.unlocked) this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      // 1) Crisp rim tick
      const rim = this.ctx.createOscillator();
      const rg = this.ctx.createGain();
      rim.type = 'triangle';
      rim.frequency.setValueAtTime(1180, now);
      rim.frequency.exponentialRampToValueAtTime(420, now + 0.035);
      rg.gain.setValueAtTime(Math.max(0.001, this.volume * 0.22), now);
      rg.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
      rim.connect(rg);
      rg.connect(this.ctx.destination);
      rim.start(now);
      rim.stop(now + 0.05);

      // 2) Hollow net/pocket drop
      const drop = this.ctx.createOscillator();
      const dg = this.ctx.createGain();
      drop.type = 'sine';
      drop.frequency.setValueAtTime(360, now + 0.035);
      drop.frequency.exponentialRampToValueAtTime(112, now + 0.175);
      dg.gain.setValueAtTime(Math.max(0.001, this.volume * 0.28), now + 0.035);
      dg.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      drop.connect(dg);
      dg.connect(this.ctx.destination);
      drop.start(now + 0.035);
      drop.stop(now + 0.21);

      // 3) Wooden pocket tray clatter (two quick soft taps!)
      [0.18, 0.24].forEach((offset, idx) => {
        if (!this.ctx) return;
        const rattle = this.ctx.createOscillator();
        const tg = this.ctx.createGain();
        rattle.type = 'triangle';
        rattle.frequency.setValueAtTime(idx === 0 ? 520 : 410, now + offset);
        rattle.frequency.exponentialRampToValueAtTime(170, now + offset + 0.04);
        tg.gain.setValueAtTime(Math.max(0.001, this.volume * (idx === 0 ? 0.14 : 0.09)), now + offset);
        tg.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.05);
        rattle.connect(tg);
        tg.connect(this.ctx.destination);
        rattle.start(now + offset);
        rattle.stop(now + offset + 0.055);
      });
    } catch {
      // ignore
    }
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
