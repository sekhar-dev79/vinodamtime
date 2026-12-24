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

  /** Realistic turned-wood Carrom coin clack scaled by collision impact intensity (0.1..1) */
  playCarromHit(intensity = 0.6): void {
    if (!this.sfxEnabled || this.volume <= 0 || typeof window === 'undefined') return;
    try {
      if (!this.unlocked) this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const power = Math.max(0.15, Math.min(1, intensity));
      // Short filtered wooden click + resonant body pop
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1100 + power * 700, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.038);
      gain.gain.setValueAtTime(Math.max(0.001, this.volume * 0.24 * power), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } catch {
      // ignore
    }
  }

  /** Deep wooden rail bounce thunk */
  playCarromWall(intensity = 0.5): void {
    if (!this.sfxEnabled || this.volume <= 0 || typeof window === 'undefined') return;
    try {
      if (!this.unlocked) this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const power = Math.max(0.15, Math.min(1, intensity));
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240 + power * 110, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.06);
      gain.gain.setValueAtTime(Math.max(0.001, this.volume * 0.2 * power), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    } catch {
      // ignore
    }
  }

  /** Crisp hollow pocket drop sound */
  playCarromPocket(): void {
    if (!this.sfxEnabled || this.volume <= 0 || typeof window === 'undefined') return;
    try {
      if (!this.unlocked) this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);
      gain.gain.setValueAtTime(Math.max(0.001, this.volume * 0.26), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.17);
      // subtle chime confirmation
      const chime = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      chime.type = 'triangle';
      chime.frequency.setValueAtTime(920, now + 0.05);
      cg.gain.setValueAtTime(Math.max(0.001, this.volume * 0.12), now + 0.05);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      chime.connect(cg);
      cg.connect(this.ctx.destination);
      chime.start(now + 0.05);
      chime.stop(now + 0.23);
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
