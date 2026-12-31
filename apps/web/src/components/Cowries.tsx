import React, { useLayoutEffect, useRef } from 'react';
import { cn } from '@vinodam/ui';
import { useAppStore } from '../state/useAppStore';

/* Cowrie shells: a long toothed mouth on one side, a glossy spotted back on the other. */

const TEETH = [-13, -9, -5, -1, 3, 7, 11];
const Mouth = React.memo(() => (
  <svg viewBox="0 0 40 56" className="h-full w-full" aria-hidden="true">
    <path d="M20 2 C31 2 38 14 38 28 C38 43 31 54 20 54 C9 54 2 43 2 28 C2 14 9 2 20 2 Z" fill="#F6E9CF" stroke="#A98553" strokeWidth="1.6" />
    <path d="M20 5 C28 5 34 15 34 28 C34 41 28 51 20 51 C12 51 6 41 6 28 C6 15 12 5 20 5 Z" fill="#FFF8E8" />
    <path d="M18.4 6 C13.5 14 13.6 24 17 30 C19.6 35 19.8 43 18.6 50 C20.6 50 22 49 22.6 47 C24 40 23.6 34 21.4 29 C18.8 23 19 14 21.6 7 C20.8 6 19.6 5.6 18.4 6 Z" fill="#6B3F1D" />
    {TEETH.map((y) => <path key={y} d={`M${16 + Math.sin(y / 7) * 1.4} ${29 + y}l-5.4 ${-0.6}M${22 + Math.sin(y / 7) * 1.4} ${29 + y}l5.4 0.6`} stroke="#C49A62" strokeWidth="1.7" strokeLinecap="round" />)}
    <ellipse cx="11" cy="18" rx="2.6" ry="7" fill="#fff" opacity="0.75" transform="rotate(14 11 18)" />
  </svg>
));
Mouth.displayName = 'Mouth';
const Back = React.memo(() => (
  <svg viewBox="0 0 40 56" className="h-full w-full" aria-hidden="true">
    <path d="M20 2 C31 2 38 14 38 28 C38 43 31 54 20 54 C9 54 2 43 2 28 C2 14 9 2 20 2 Z" fill="#8A5A2E" stroke="#4E2F14" strokeWidth="1.6" />
    <path d="M20 7 C28 7 33 17 33 28 C33 40 28 49 20 49 C12 49 7 40 7 28 C7 17 12 7 20 7 Z" fill="#C48A4C" />
    <path d="M20 11 C26 11 29 19 29 28 C29 37 26 45 20 45 C14 45 11 37 11 28 C11 19 14 11 20 11 Z" fill="#E2B377" />
    {[[14, 20], [25, 16], [18, 31], [26, 27], [15, 39], [24, 39], [20, 24], [21, 45]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.7" fill="#7A4A20" opacity="0.7" />)}
    <ellipse cx="13.5" cy="17" rx="3.6" ry="8" fill="#fff" opacity="0.62" transform="rotate(16 13.5 17)" />
  </svg>
));
Back.displayName = 'Back';

/** Shells lying still, for the plate beside a player's name */
export const Shells: React.FC<{ mouths: ReadonlyArray<boolean> | null; count: number; size?: number }> = ({ mouths, count, size = 20 }) => (
  <span className="flex flex-wrap items-center justify-center" style={{ gap: size * 0.1, maxWidth: count > 4 ? size * 3.6 : size * 2.5 }}>
    {Array.from({ length: count }, (_, i) => (
      <span key={i} style={{ width: size, height: size * 1.32, transform: `rotate(${[-9, 7, 5, -8, 10, -4][i]}deg)` }}>{mouths?.[i] ?? i % 2 === 0 ? <Mouth /> : <Back />}</span>
    ))}
  </span>
);

export interface ShellThrow {
  mouths: ReadonlyArray<boolean>;
  tick: number;
  ms: number;
  from: { x: number; y: number };
}
export const SHELL_MS = 1080;
const SHOTS = 48;
/** How high a shell is at each moment, in its own lengths: out of the hand, then two small bounces */
const heightAt = (t: number) => {
  const hop = ([[0, 0.5, 2.3], [0.5, 0.74, 0.55], [0.74, 0.87, 0.14]] as const).find(([a, b]) => t >= a && t < b);
  if (!hop) return 0;
  const [a, b, h] = hop;
  const u = a === 0 ? 0.3 + (0.7 * t) / b : (t - a) / (b - a);
  return h * 4 * u * (1 - u);
};

/**
 * Throws the shells across the board. Each one tumbles on its own, bounces, rocks and lies still, mouth up or down as
 * the game decided. Worked out first and handed to the browser in one piece, like the dice.
 */
export const BoardShells: React.FC<{ roll: ShellThrow | null }> = ({ roll }) => {
  const box = useRef<HTMLDivElement>(null);
  const calm = useAppStore((s) => s.preferences.reducedMotion || s.preferences.animationIntensity === 'off');
  const tick = roll?.tick;
  useLayoutEffect(() => {
    const el = box.current;
    if (!roll || calm || !el) return undefined;
    // The same throw looks the same on every phone
    const luck = (k: number) => { const v = Math.sin(roll.tick * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
    const n = roll.mouths.length;
    const spin0 = luck(0) * 6.28;
    const running: Animation[] = [];
    roll.mouths.forEach((up, i) => {
      const shell = el.children[i * 2 + 1] as HTMLElement;
      const shade = el.children[i * 2] as HTMLElement;
      const flip = shell.firstElementChild as HTMLElement;
      const a = spin0 + (i / n) * 6.28 + (luck(i + 1) - 0.5) * 0.7;
      const r = 9 + luck(i + 9) * 5;
      const end = { x: 50 + Math.cos(a) * r, y: 50 + Math.sin(a) * r * 0.9 };
      const lie = (luck(i + 17) - 0.5) * 300;
      const late = luck(i + 25) * 0.1;
      const turns = 2 + Math.floor(luck(i + 33) * 2);
      const spots: Keyframe[] = [];
      const shades: Keyframe[] = [];
      const flips: Keyframe[] = [];
      for (let k = 0; k <= SHOTS; k++) {
        const t = Math.max(0, (k / SHOTS - late) / (1 - late));
        const s = 1 - (1 - Math.min(1, t / 0.9)) ** 1.9;
        const h = heightAt(t);
        const x = roll.from.x + (end.x - roll.from.x) * s;
        const y = roll.from.y + (end.y - roll.from.y) * s;
        // It tumbles while it is in the air, then rocks to and fro on its back
        const air = Math.min(1, t / 0.74);
        const rock = t > 0.74 ? Math.sin((t - 0.74) * 58) * 16 * (1 - (t - 0.74) / 0.26) ** 2 : 0;
        const turn = (up ? 0 : 180) - 360 * turns * (1 - air) ** 1.5 + rock;
        spots.push({ transform: `translate3d(${x.toFixed(2)}cqw, ${(y - h * 7).toFixed(2)}cqw, 0) rotate(${(lie - 260 * (1 - s)).toFixed(1)}deg) scale(${(1 + h * 0.13).toFixed(3)})` });
        shades.push({ transform: `translate3d(${(x + 0.8 + h * 2.6).toFixed(2)}cqw, ${(y + 1.4 + h * 2).toFixed(2)}cqw, 0) rotate(${(lie - 260 * (1 - s)).toFixed(1)}deg) scale(${(1 + h * 0.2).toFixed(3)})`, opacity: 0.55 / (1 + h * 1.2) });
        flips.push({ transform: `rotateY(${turn.toFixed(1)}deg)` });
      }
      const how: KeyframeAnimationOptions = { duration: roll.ms, fill: 'both', easing: 'linear' };
      running.push(shell.animate(spots, how), shade.animate(shades, how), flip.animate(flips, how));
    });
    running.push(el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: roll.ms + 460, fill: 'both', easing: 'ease' }));
    return () => running.forEach((x) => x.cancel());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, calm]);
  if (!roll || calm) return null;
  return (
    <div key={roll.mouths.length} ref={box} className="vt-throw" style={{ opacity: 0 }} aria-hidden="true">
      {roll.mouths.flatMap((_, i) => [
        <span key={`s${i}`} className="vt-shell-shade" />,
        <span key={`c${i}`} className="vt-shell">
          <span className="vt-shell-flip"><span className="vt-shell-side"><Mouth /></span><span className={cn('vt-shell-side', 'vt-shell-back')}><Back /></span></span>
        </span>,
      ])}
    </div>
  );
};
