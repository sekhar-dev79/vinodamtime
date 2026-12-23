import { getNumberAnnouncementText, getSpeechLangTag } from '@vinodam/localization';
import type { Locale } from '@vinodam/shared-types';

export type SfxType = 'draw' | 'mark' | 'claim' | 'winner' | 'start' | 'complete' | 'error' | 'pause';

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
      }
    } catch {
      // Never break gameplay due to audio hardware errors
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
