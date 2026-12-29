import { getNumberAnnouncementText, getSpeechLangTag } from '@vinodam/localization';
import type { Locale } from '@vinodam/shared-types';

export type SfxType =
  | 'draw'
  | 'mark'
  | 'claim'
  | 'winner'
  | 'start'
  | 'complete'
  | 'error'
  | 'pause'
  | 'dice'
  | 'hop'
  | 'capture'
  | 'ladder'
  | 'snake'
  | 'correct'
  | 'wrong'
  | 'merge'
  | 'word'
  | 'step';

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

  playSfx(type: SfxType): void {
    if (!this.sfxEnabled || this.volume <= 0 || typeof window === 'undefined') return;
    try {
      if (!this.unlocked) this.unlock();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const playTone = (freq: number, startOffset: number, duration: number, wave: OscillatorType = 'sine', gainScale = 0.16) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now + startOffset);
        gain.gain.setValueAtTime(0.0001, now + startOffset);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.001, this.volume * gainScale), now + startOffset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now + startOffset);
        osc.stop(now + startOffset + duration + 0.02);
      };

      switch (type) {
        case 'draw':
          playTone(587.33, 0, 0.12, 'triangle', 0.18);
          playTone(880, 0.06, 0.16, 'sine', 0.12);
          break;
        case 'mark':
          playTone(660, 0, 0.08, 'sine', 0.12);
          break;
        case 'claim':
          playTone(523.25, 0, 0.1, 'triangle', 0.15);
          playTone(659.25, 0.09, 0.12, 'triangle', 0.15);
          break;
        case 'winner':
          playTone(523.25, 0, 0.18, 'triangle', 0.2);
          playTone(659.25, 0.12, 0.18, 'triangle', 0.2);
          playTone(783.99, 0.24, 0.22, 'triangle', 0.22);
          playTone(1046.5, 0.36, 0.4, 'sine', 0.22);
          break;
        case 'start':
          playTone(440, 0, 0.14, 'triangle', 0.16);
          playTone(554.37, 0.12, 0.14, 'triangle', 0.16);
          playTone(659.25, 0.24, 0.24, 'triangle', 0.18);
          break;
        case 'complete':
          playTone(523.25, 0, 0.2, 'sine', 0.18);
          playTone(659.25, 0.15, 0.2, 'sine', 0.18);
          playTone(783.99, 0.3, 0.2, 'sine', 0.18);
          playTone(1046.5, 0.45, 0.45, 'triangle', 0.22);
          break;
        case 'pause':
          playTone(440, 0, 0.16, 'sine', 0.12);
          playTone(349.23, 0.12, 0.2, 'sine', 0.12);
          break;
        case 'error':
          playTone(220, 0, 0.14, 'sawtooth', 0.08);
          playTone(185, 0.12, 0.18, 'sawtooth', 0.08);
          break;
        case 'dice':
          for (let i = 0; i < 5; i++) {
            playTone(300 + (i % 3) * 140 + Math.random() * 80, i * 0.045, 0.035, 'square', 0.06);
          }
          playTone(180, 0.24, 0.06, 'triangle', 0.12);
          break;
        case 'hop':
          playTone(480, 0, 0.055, 'sine', 0.1);
          playTone(620, 0.025, 0.045, 'triangle', 0.08);
          break;
        case 'capture':
          playTone(340, 0, 0.07, 'sawtooth', 0.11);
          playTone(180, 0.05, 0.12, 'triangle', 0.14);
          playTone(740, 0.11, 0.16, 'sine', 0.12);
          break;
        case 'ladder':
          playTone(392, 0, 0.09, 'triangle', 0.14);
          playTone(493.88, 0.08, 0.09, 'triangle', 0.14);
          playTone(587.33, 0.16, 0.09, 'triangle', 0.15);
          playTone(783.99, 0.24, 0.22, 'sine', 0.18);
          break;
        case 'snake':
          playTone(560, 0, 0.12, 'sawtooth', 0.08);
          playTone(420, 0.09, 0.12, 'sawtooth', 0.08);
          playTone(280, 0.18, 0.14, 'sawtooth', 0.08);
          playTone(190, 0.28, 0.22, 'sine', 0.11);
          break;
        case 'correct':
          playTone(587.33, 0, 0.09, 'triangle', 0.15);
          playTone(880, 0.08, 0.2, 'sine', 0.18);
          break;
        case 'wrong':
          playTone(240, 0, 0.12, 'sawtooth', 0.09);
          playTone(170, 0.1, 0.2, 'sawtooth', 0.09);
          break;
        case 'merge':
          playTone(520, 0, 0.07, 'sine', 0.13);
          playTone(780, 0.04, 0.11, 'triangle', 0.14);
          break;
        case 'word':
          playTone(523.25, 0, 0.08, 'sine', 0.13);
          playTone(659.25, 0.06, 0.09, 'sine', 0.14);
          playTone(1046.5, 0.12, 0.22, 'triangle', 0.16);
          break;
        case 'step':
          playTone(420, 0, 0.032, 'sine', 0.065);
          break;
      }
    } catch {
      // Never break gameplay due to audio hardware errors
    }
  }

  /** Realistic turned-wood Carrom coin/striker clack (filtered transient + woody knock resonance!) */
  playCarromHit(intensity = 0.6): void {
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
