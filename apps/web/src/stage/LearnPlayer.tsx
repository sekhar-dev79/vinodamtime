import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { cn } from '@vinodam/ui';

export interface LearnStep<S> {
  state: S;
  /** What is happening and why, in a sentence or two */
  text: string;
  /** The part of the game this belongs to */
  title?: string;
  /** Heard as the step begins */
  sound?: () => void;
  /** How long the movement on the board needs */
  ms?: number;
}

const SPEEDS = [0.5, 1, 2] as const;
/** Long enough to read, at an easy pace */
const readingMs = (text: string) => 700 + text.split(/\s+/).length * 230;

/** Plays a whole game one step at a time, with the reason for every move */
export function LearnPlayer<S>({ steps, render, onTry, tryLabel = 'Now you play' }: {
  steps: ReadonlyArray<LearnStep<S>>;
  render: (step: LearnStep<S>, index: number) => React.ReactNode;
  onTry: () => void;
  tryLabel?: string;
}): React.ReactElement {
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const step = steps[at]!;
  const last = at === steps.length - 1;
  const atRef = useRef(at);
  atRef.current = at;

  const go = useCallback((to: number, sound = true) => {
    const next = Math.max(0, Math.min(steps.length - 1, to));
    if (sound && next === atRef.current + 1) steps[next]!.sound?.();
    setAt(next);
  }, [steps]);

  useEffect(() => {
    if (!playing) return undefined;
    if (last) {
      setPlaying(false);
      return undefined;
    }
    // A sentence that has not changed was read already
    const read = at === 0 || steps[at - 1]!.text !== step.text ? readingMs(step.text) : 0;
    const t = setTimeout(() => go(at + 1), Math.max(step.ms ?? 900, read) / speed);
    return () => clearTimeout(t);
  }, [playing, at, last, speed, step, steps, go]);

  const toggle = () => {
    audioManager.unlock();
    if (last && !playing) go(0, false);
    setPlaying(!playing);
  };
  const toggleRef = useRef(toggle);
  toggleRef.current = toggle;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as Element).closest?.('input, button') && e.key === ' ') return;
      if (e.key === ' ') { e.preventDefault(); toggleRef.current(); }
      if ((e.target as Element).closest?.('input')) return;
      if (e.key === 'ArrowRight') { setPlaying(false); go(atRef.current + 1); }
      if (e.key === 'ArrowLeft') { setPlaying(false); go(atRef.current - 1); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  const small = 'inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-white hover:bg-white/20 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white';
  return (
    <div className="vt-learn">
      {/* Watching only: taps belong to the player underneath */}
      <div className="vt-learn-board" ref={(el) => el?.toggleAttribute('inert', true)}>{render(step, at)}</div>
      <div className="vt-learn-panel">
        <div className="vt-learn-text" aria-live="polite">
          {step.title && <p className="vt-heading text-lg font-extrabold leading-tight text-[var(--vt-primary)]">{step.title}</p>}
          <p className="text-[0.95rem] font-semibold leading-snug text-white">{step.text}</p>
        </div>
        <input
          type="range"
          min={0}
          max={steps.length - 1}
          value={at}
          onChange={(e) => { setPlaying(false); go(Number(e.target.value), false); }}
          aria-label="Step"
          aria-valuetext={`Step ${at + 1} of ${steps.length}`}
          className="h-7 w-full accent-[var(--vt-primary)]"
        />
        <div className="flex items-center justify-center gap-2">
          <button type="button" className={small} onClick={() => { go(0, false); setPlaying(true); }} aria-label="Start again"><RotateCcw className="h-5 w-5" /></button>
          <button type="button" className={small} disabled={at === 0} onClick={() => { setPlaying(false); go(at - 1); }} aria-label="One step back"><ChevronLeft className="h-6 w-6" /></button>
          <button type="button" onClick={toggle} className="vt-btn flex h-14 w-16 items-center justify-center" aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? <Pause className="h-7 w-7 fill-current" /> : <Play className="h-7 w-7 fill-current" />}
          </button>
          <button type="button" className={small} disabled={last} onClick={() => { setPlaying(false); go(at + 1); }} aria-label="One step on"><ChevronRight className="h-6 w-6" /></button>
          <button type="button" className={cn(small, 'w-12 text-sm font-extrabold tabular-nums')} onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]!)} aria-label={`Speed ${speed} times`}>{speed}×</button>
        </div>
        <p className="mt-1 flex items-center justify-center gap-3 text-xs font-bold tabular-nums text-[var(--vt-fg-muted)]">
          {at + 1} of {steps.length}
          <button type="button" onClick={onTry} className="min-h-[36px] font-extrabold text-white underline decoration-2 underline-offset-4">{tryLabel}</button>
        </p>
      </div>
    </div>
  );
}
