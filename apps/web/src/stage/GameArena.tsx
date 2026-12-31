import React, { useEffect, useMemo, useRef } from 'react';
import { audioManager, type GameFeelEvent } from '@vinodam/audio';
import type { GameId } from '@vinodam/shared-types';
import { cn } from '@vinodam/ui';
import { useAppStore } from '../state/useAppStore';
import { useLooks, withBackdrop } from './looks';
import { GAME_MOODS, moodCssVars, STAGE_TYPE_VARS, type GameMood, type ParticleKind } from './moods';

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  color: string;
}

const MOTE_COUNT: Record<ParticleKind, number> = {
  embers: 24, fireflies: 20, dust: 30, stars: 46, petals: 16, bubbles: 14, sparks: 22,
};

function spawnMote(kind: ParticleKind, colors: ReadonlyArray<string>, w: number, h: number): Mote {
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  const base = { x: rnd(0, w), y: rnd(0, h), phase: rnd(0, Math.PI * 2), color: colors[Math.floor(Math.random() * colors.length)]! };
  switch (kind) {
    case 'embers': return { ...base, vx: rnd(-5, 5), vy: rnd(-26, -9), size: rnd(0.8, 2.3) };
    case 'fireflies': return { ...base, vx: rnd(-11, 11), vy: rnd(-8, 8), size: rnd(1.4, 2.6) };
    case 'dust': return { ...base, vx: rnd(-6, 6), vy: rnd(-5, 2), size: rnd(0.6, 1.8) };
    case 'stars': return { ...base, vx: -1.2, vy: 0, size: rnd(0.5, 1.7) };
    case 'petals': return { ...base, vx: rnd(-10, 14), vy: rnd(12, 28), size: rnd(3.5, 6.5) };
    case 'bubbles': return { ...base, vx: rnd(-4, 4), vy: rnd(-20, -8), size: rnd(4, 14) };
    case 'sparks': return { ...base, vx: rnd(60, 150), vy: 0, size: rnd(0.7, 1.4) };
  }
}

function drawMote(g: CanvasRenderingContext2D, kind: ParticleKind, m: Mote, t: number): void {
  const pulse = 0.5 + 0.5 * Math.sin(t * (kind === 'fireflies' ? 1.7 : 1.1) + m.phase);
  g.fillStyle = m.color;
  g.strokeStyle = m.color;
  if (kind === 'petals') {
    g.globalAlpha = 0.5;
    g.save();
    g.translate(m.x, m.y);
    g.rotate(t * 0.7 + m.phase);
    g.scale(1, 0.3 + 0.6 * pulse);
    g.beginPath();
    g.ellipse(0, 0, m.size, m.size * 0.62, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    return;
  }
  if (kind === 'bubbles') {
    g.globalAlpha = 0.09 + 0.08 * pulse;
    g.beginPath();
    g.arc(m.x, m.y, m.size, 0, Math.PI * 2);
    g.fill();
    return;
  }
  if (kind === 'sparks') {
    g.globalAlpha = 0.16 + 0.2 * pulse;
    g.lineWidth = m.size;
    g.beginPath();
    g.moveTo(m.x, m.y);
    g.lineTo(m.x - m.vx * 0.22, m.y);
    g.stroke();
    return;
  }
  if (kind === 'fireflies' || kind === 'embers') {
    g.globalAlpha = 0.13 * pulse;
    g.beginPath();
    g.arc(m.x, m.y, m.size * 4.5, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = kind === 'dust' ? 0.14 + 0.24 * pulse : 0.2 + 0.68 * pulse;
  g.beginPath();
  g.arc(m.x, m.y, m.size, 0, Math.PI * 2);
  g.fill();
}

/** Set once a device has shown that it cannot draw everything in time. It holds until the page is closed. */
const markSlow = () => { document.documentElement.dataset.light = '1'; };
const isSlow = () => document.documentElement.dataset.light === '1';

/** Drifting motes on one low-res canvas, capped near 30fps so physics-heavy boards keep the frame budget */
const ArenaParticles: React.FC<{ mood: GameMood }> = ({ mood }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    const g = canvas?.getContext('2d');
    if (!canvas || !g) return undefined;
    const kind = mood.particles;
    let motes: Mote[] = [];
    let raf = 0;
    let last = 0;
    let before = 0;
    let late = 0;
    let seen = 0;
    // While a finger is on the board, every bit of drawing time belongs to the game
    let held = false;
    const hold = () => { held = true; };
    const free = () => { held = false; };
    window.addEventListener('pointerdown', hold, { passive: true });
    window.addEventListener('pointerup', free, { passive: true });
    window.addEventListener('pointercancel', free, { passive: true });

    const resize = () => {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
      const density = Math.min(1, Math.max(0.55, canvas.width / 1100));
      motes = Array.from({ length: Math.round(MOTE_COUNT[kind] * density) }, () =>
        spawnMote(kind, mood.particleColors, canvas.width, canvas.height),
      );
    };
    const frame = (now: number) => {
      // Frames that come late again and again mean the device has too much to draw
      const gap = now - before;
      before = now;
      if (gap < 500) {
        seen++;
        if (gap > 26) late++;
        if (seen === 150) {
          if (late > 55) { markSlow(); g.clearRect(0, 0, canvas.width, canvas.height); return; }
          seen = 0;
          late = 0;
        }
      }
      raf = requestAnimationFrame(frame);
      if (held || now - last < 31) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      const { width: w, height: h } = canvas;
      g.clearRect(0, 0, w, h);
      for (const m of motes) {
        const sway = kind === 'fireflies' ? Math.sin(t + m.phase) * 9 : kind === 'petals' || kind === 'embers' ? Math.sin(t * 0.9 + m.phase) * 7 : 0;
        m.x += (m.vx + sway) * dt;
        m.y += m.vy * dt;
        const pad = 40;
        if (m.x < -pad) m.x = w + pad;
        if (m.x > w + pad) m.x = -pad;
        if (m.y < -pad) m.y = h + pad;
        if (m.y > h + pad) m.y = -pad;
        drawMote(g, kind, m, t);
      }
      g.globalAlpha = 1;
    };

    resize();
    window.addEventListener('resize', resize);
    if (!isSlow()) raf = requestAnimationFrame(frame);
    return () => {
      window.removeEventListener('pointerdown', hold);
      window.removeEventListener('pointerup', free);
      window.removeEventListener('pointercancel', free);
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [mood]);

  return <canvas ref={ref} className="absolute inset-0 h-full w-full" />;
};

/** Which on-screen reaction each gameplay moment triggers */
const FX_CLASS: Partial<Record<GameFeelEvent, string>> = {
  'ludo-hit': 'vt-fx-shake',
  'chess-take': 'vt-fx-shake',
  'disc-jump': 'vt-fx-shake',
  'carrom-pocket': 'vt-fx-glow',
  'carrom-queen': 'vt-fx-glow',
  'carrom-foul': 'vt-fx-shake',
  snake: 'vt-fx-shake',
  boom: 'vt-fx-quake',
  'quiz-wrong': 'vt-fx-shake',
  smudge: 'vt-fx-shake',
  'too-soon': 'vt-fx-shake',
  'pen-wrong': 'vt-fx-shake',
  ladder: 'vt-fx-glow',
  'quiz-right': 'vt-fx-glow',
  'ludo-six': 'vt-fx-glow',
  'ludo-home': 'vt-fx-glow',
  paint: 'vt-fx-glow',
  'stop-watch': 'vt-fx-glow',
  'card-pair': 'vt-fx-glow',
  'unit-done': 'vt-fx-glow',
  exit: 'vt-fx-glow',
  word: 'vt-fx-glow',
  winner: 'vt-fx-glow',
};
const FX_NAMES = ['vt-fx-shake', 'vt-fx-quake', 'vt-fx-glow'];

export interface GameArenaProps {
  gameId: GameId;
  className?: string;
  children: React.ReactNode;
}

/**
 * The world a game takes place in: mood palette, lighting, drifting particles, and
 * screen reactions (shake / glow) driven by the same events that play sounds.
 */
export const GameArena: React.FC<GameArenaProps> = ({ gameId, className, children }) => {
  const backdrop = useLooks((s) => s.chosen[gameId]);
  const mood = useMemo(() => withBackdrop(GAME_MOODS[gameId], backdrop), [gameId, backdrop]);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const calm = useAppStore((s) => s.preferences.reducedMotion || s.preferences.animationIntensity === 'off');

  useEffect(() => {
    if (calm) return undefined;
    return audioManager.onGameFeel((event) => {
      const cls = FX_CLASS[event];
      const el = rootRef.current;
      if (!cls || !el) return;
      el.classList.remove(...FX_NAMES);
      void el.offsetWidth; // restart the CSS animation when moments land back to back
      el.classList.add(cls);
    });
  }, [calm]);

  return (
    // data-appearance="dark" switches Tailwind `dark:` variants on for everything inside the arena
    <div ref={rootRef} data-appearance="dark" className={cn('vt-arena', className)} style={{ ...moodCssVars(mood), ...STAGE_TYPE_VARS }}>
      <div aria-hidden="true" className="vt-arena-sky">
        <div className={cn('vt-arena-pattern', `vt-arena-${mood.pattern}`)} />
        {!calm && <ArenaParticles mood={mood} />}
        <div className="vt-arena-flash" />
      </div>
      {children}
    </div>
  );
};
