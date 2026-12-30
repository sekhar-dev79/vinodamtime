import React, { useEffect, useRef } from 'react';
import { useAppStore } from '../state/useAppStore';

const COLORS = ['#FFD21F', '#FF5A4F', '#22C98D', '#3BA7FF', '#A66BFF', '#FF6FB5', '#FFFFFF'];
/** When each burst goes off, so the party carries over from the board to the result card */
const CANNONS = [0, 450, 1300, 2350];
const ROCKETS = [250, 850, 1600, 2600, 3200];
const LENGTH_MS = 6500;

interface Bit { x: number; y: number; vx: number; vy: number; size: number; turn: number; spin: number; flip: number; flipSpeed: number; color: string; shape: 0 | 1 | 2 | 3; life: number; fade: number; drag: number }

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;

function star(c: CanvasRenderingContext2D, r: number) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const k = i % 2 ? r * 0.45 : r;
    c.lineTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  c.closePath();
  c.fill();
}

/** Paper from two cannons and rockets above, drawn on one canvas */
export const CelebrationOverlay: React.FC = () => {
  const trigger = useAppStore((s) => s.celebrationTick);
  const enabled = useAppStore((s) => s.preferences.celebrationsEnabled);
  const calm = useAppStore((s) => s.preferences.reducedMotion || s.preferences.animationIntensity === 'off');
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const c = canvas?.getContext('2d');
    if (!trigger || !enabled || calm || !canvas || !c) return undefined;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    c.scale(dpr, dpr);
    const bits: Bit[] = [];
    const paper = Math.min(70, Math.round(26 + w / 18));
    const cannon = (left: boolean) => {
      for (let i = 0; i < paper; i++) {
        const a = rnd(0.95, 1.42);
        const v = rnd(0.75, 1.5) * Math.sqrt(h) * 34;
        bits.push({
          x: left ? -8 : w + 8, y: h * 0.86, vx: Math.cos(a) * v * (left ? 1 : -1) * Math.min(1.5, 0.6 + w / 1100), vy: -Math.sin(a) * v,
          size: rnd(5, 11), turn: rnd(0, 6), spin: rnd(-5, 5), flip: rnd(0, 6), flipSpeed: rnd(5, 13), color: pick(COLORS), shape: pick([0, 0, 1, 2, 3] as const), life: rnd(3.2, 5), fade: 0.8, drag: rnd(1.1, 1.9),
        });
      }
    };
    const rocket = () => {
      const x = rnd(w * 0.15, w * 0.85);
      const y = rnd(h * 0.12, h * 0.38);
      const color = pick(COLORS);
      const n = 34;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const v = rnd(150, 250);
        bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, size: rnd(2, 3.6), turn: 0, spin: 0, flip: 0, flipSpeed: 0, color: i % 4 ? color : '#FFFFFF', shape: 1, life: rnd(0.8, 1.3), fade: 0.7, drag: 2.2 });
      }
    };
    const timers = [...CANNONS.map((t) => setTimeout(() => { cannon(true); cannon(false); }, t)), ...ROCKETS.map((t) => setTimeout(rocket, t))];

    let raf = 0;
    let was = performance.now();
    const began = was;
    const frame = (now: number) => {
      const dt = Math.min(0.04, (now - was) / 1000);
      was = now;
      c.clearRect(0, 0, w, h);
      for (let i = bits.length - 1; i >= 0; i--) {
        const b = bits[i]!;
        b.life -= dt;
        if (b.life <= 0 || b.y > h + 30) { bits.splice(i, 1); continue; }
        const k = Math.exp(-b.drag * dt);
        b.vx *= k;
        b.vy = b.vy * k + (b.flipSpeed ? 520 : 130) * dt;
        // Paper sways as it falls
        b.x += (b.vx + (b.flipSpeed ? Math.sin(b.flip * 0.5) * 34 : 0)) * dt;
        b.y += b.vy * dt;
        b.turn += b.spin * dt;
        b.flip += b.flipSpeed * dt;
        c.save();
        c.globalAlpha = Math.min(1, b.life / b.fade);
        c.translate(b.x, b.y);
        c.rotate(b.turn);
        c.scale(1, b.flipSpeed ? Math.cos(b.flip) : 1);
        c.fillStyle = b.color;
        if (b.shape === 0) c.fillRect(-b.size / 2, -b.size * 0.8, b.size, b.size * 1.6);
        else if (b.shape === 1) { c.beginPath(); c.arc(0, 0, b.size / 2, 0, 7); c.fill(); } else if (b.shape === 2) c.fillRect(-b.size * 0.22, -b.size * 1.5, b.size * 0.44, b.size * 3);
        else star(c, b.size * 0.8);
        c.restore();
      }
      if (now - began < LENGTH_MS) raf = requestAnimationFrame(frame);
      else c.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [trigger, enabled, calm]);

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[70] h-full w-full" />;
};
