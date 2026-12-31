import React, { useLayoutEffect, useRef } from 'react';
import { useAppStore } from '../state/useAppStore';

/* A real die: opposite faces add up to seven, and it is lit from the upper left whichever way it lies. */

type M3 = readonly [readonly [number, number, number], readonly [number, number, number], readonly [number, number, number]];
const mul = (a: M3, b: M3): M3 => [0, 1, 2].map((i) => [0, 1, 2].map((j) => a[i]![0] * b[0][j]! + a[i]![1] * b[1][j]! + a[i]![2] * b[2][j]!)) as unknown as M3;
/** A turn round any axis of length one */
const turn = (x: number, y: number, z: number, a: number): M3 => {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const k = 1 - c;
  return [[c + x * x * k, x * y * k - z * s, x * z * k + y * s], [y * x * k + z * s, c + y * y * k, y * z * k - x * s], [z * x * k - y * s, z * y * k + x * s, c + z * z * k]];
};
const Q = Math.PI / 2;
/** Brings a face to the top, which is towards the eye */
const FACE_UP: Record<number, M3> = { 1: turn(0, 0, 1, 0), 6: turn(0, 1, 0, Math.PI), 2: turn(0, 1, 0, -Q), 5: turn(0, 1, 0, Q), 3: turn(1, 0, 0, -Q), 4: turn(1, 0, 0, Q) };
const SIDES: ReadonlyArray<{ pips: number; css: string; normal: readonly [number, number, number] }> = [
  { pips: 1, css: '', normal: [0, 0, 1] }, { pips: 6, css: 'rotateY(180deg)', normal: [0, 0, -1] },
  { pips: 2, css: 'rotateY(90deg)', normal: [1, 0, 0] }, { pips: 5, css: 'rotateY(-90deg)', normal: [-1, 0, 0] },
  { pips: 3, css: 'rotateX(90deg)', normal: [0, -1, 0] }, { pips: 4, css: 'rotateX(-90deg)', normal: [0, 1, 0] },
];
const PIPS: Record<number, ReadonlyArray<readonly [number, number]>> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};
const LIGHT = [-0.33, -0.6, 0.73] as const;
/** We look at the table from a little in front of it, so a side of the die shows too */
const EYE = turn(1, 0, 0, 0.36);
const FLAT_EYE = turn(1, 0, 0, 0.2);

const Face = React.memo<{ pips: number }>(({ pips }) => (
  <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
    {PIPS[pips]!.map(([x, y]) => (
      <g key={`${x}-${y}`}>
        <circle cx={x} cy={y} r={pips === 1 ? 15 : 10.5} fill={pips === 1 || pips === 4 ? '#C81E2B' : '#1B2030'} />
        <path d={`M${x - (pips === 1 ? 10 : 7)} ${y + (pips === 1 ? 8 : 5.5)}a${pips === 1 ? 13 : 9} ${pips === 1 ? 13 : 9} 0 0 0 ${pips === 1 ? 20 : 14} 0`} stroke="rgba(255,255,255,0.5)" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      </g>
    ))}
  </svg>
));
Face.displayName = 'Face';

const cssOf = (m: M3): string => `matrix3d(${[m[0][0], m[1][0], m[2][0], 0, m[0][1], m[1][1], m[2][1], 0, m[0][2], m[1][2], m[2][2], 0, 0, 0, 0, 1].map((v) => v.toFixed(4)).join(',')})`;
/** How dark each side is when the die lies like this */
const shadeOf = (m: M3): number[] => SIDES.map(({ normal: [x, y, z] }) => {
  const lit = LIGHT.reduce((n, l, r) => n + l * (m[r]![0] * x + m[r]![1] * y + m[r]![2] * z), 0);
  return Math.max(0, 0.5 * (1 - Math.max(0, lit)) - 0.08);
});

interface CubeHandle { body: HTMLElement; shades: HTMLElement[] }
const Cube = React.forwardRef<CubeHandle, { size: string; pose: M3 }>(({ size, pose }, handle) => {
  const box = useRef<HTMLSpanElement>(null);
  const shades = useRef<Array<HTMLElement | null>>([]);
  React.useImperativeHandle(handle, () => ({ body: box.current!, shades: shades.current as HTMLElement[] }), []);
  const dark = shadeOf(pose);
  return (
    <span className="vt-die" style={{ '--die': size } as React.CSSProperties}>
      <span ref={box} className="vt-die-body" style={{ transform: cssOf(pose) }}>
        {SIDES.map(({ pips, css }, i) => (
          <span key={pips} className="vt-die-face" style={{ transform: `${css} translateZ(calc(var(--die) / 2))` }}>
            <Face pips={pips} />
            <i ref={(el) => { shades.current[i] = el; }} style={{ opacity: dark[i] }} />
          </span>
        ))}
      </span>
    </span>
  );
});
Cube.displayName = 'Cube';

/** A die at rest, showing its number */
export const Dice3D: React.FC<{ value: number | null; size?: number }> = ({ value, size = 44 }) => (
  <Cube size={`${size}px`} pose={mul(FLAT_EYE, FACE_UP[value && value >= 1 && value <= 6 ? value : 1]!)} />
);

export interface Throw {
  value: number;
  /** A new number throws it again */
  tick: number;
  ms: number;
  /** Where the hand is, in hundredths of the board */
  from: { x: number; y: number };
}

/** Heights over the table in lengths of the die: out of the hand, and three bounces that each reach less high */
const HOPS: ReadonlyArray<readonly [number, number, number]> = [[0, 0.32, 1.9], [0.32, 0.55, 0.85], [0.55, 0.69, 0.28], [0.69, 0.77, 0.07]];
const heightAt = (t: number): number => {
  const hop = HOPS.find(([a, b]) => t >= a && t < b);
  if (!hop) return 0;
  const [a, b, h] = hop;
  // The first one starts in the hand, half way up
  const u = a === 0 ? 0.36 + (0.64 * (t - a)) / (b - a) : (t - a) / (b - a);
  return h * 4 * u * (1 - u);
};
const smooth = (a: number, b: number, t: number) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
/** Pictures worked out beforehand; the browser fills in everything between them */
const SHOTS = 90;

/**
 * Throws a die across the board. It flies, bounces, rolls the way it is going, tips over its last edges
 * and lies still on the number that was rolled. The whole throw is worked out first and then handed to the
 * browser in one piece, so it never waits for anything else the page is doing.
 */
export const BoardDice: React.FC<{ roll: Throw | null }> = ({ roll }) => {
  const cube = useRef<CubeHandle>(null);
  const body = useRef<HTMLSpanElement>(null);
  const shadow = useRef<HTMLSpanElement>(null);
  const all = useRef<HTMLDivElement>(null);
  const calm = useAppStore((s) => s.preferences.reducedMotion || s.preferences.animationIntensity === 'off');
  const tick = roll?.tick;
  useLayoutEffect(() => {
    if (!roll || calm || !all.current || !cube.current || !body.current || !shadow.current) return undefined;
    // Each throw is a little different, but the same for one roll on every phone
    const luck = (k: number) => { const v = Math.sin(roll.tick * 12.9898 + k * 78.233 + roll.value * 3.7) * 43758.5453; return v - Math.floor(v); };
    const end = { x: 50 + (luck(1) - 0.5) * 16, y: 50 + (luck(2) - 0.5) * 14 };
    const [dx, dy] = [end.x - roll.from.x, end.y - roll.from.y];
    const long = Math.hypot(dx, dy);
    const [ux, uy] = [dx / long, dy / long];
    const bend = (luck(3) - 0.5) * 14;
    const size = 13;
    const quarters = Math.max(4, Math.round(long / size) + 1);
    const rest = mul(turn(0, 0, 1, (luck(4) - 0.5) * 0.9), FACE_UP[roll.value]!);
    const bodyAt: Keyframe[] = [];
    const cubeAt: Keyframe[] = [];
    const shadowAt: Keyframe[] = [];
    const shadeAt: Keyframe[][] = SIDES.map(() => []);
    for (let shot = 0; shot <= SHOTS; shot++) {
      const t = shot / SHOTS;
      // Friction takes the speed away evenly
      const left = (1 - Math.min(1, t / 0.95)) ** 1.6;
      const s = 1 - left;
      const turnsLeft = quarters * left;
      const whole = Math.floor(turnsLeft);
      const part = turnsLeft - whole;
      // In the air it spins freely. On the table it leans over each edge and then falls the rest of the way.
      const ground = smooth(0.5, 0.86, t);
      const p = 1 + 0.9 * ground;
      const tip = part < 0.5 ? 2 ** (p - 1) * part ** p : 1 - 2 ** (p - 1) * (1 - part) ** p;
      const angle = (whole + tip) * Q;
      const edge = Math.abs(Math.sin(angle)) + Math.abs(Math.cos(angle)) - 1;
      const h = heightAt(t) + (edge / 2) * smooth(0.3, 0.7, t);
      const side = bend * Math.sin(Math.PI * s) * (1 - s * 0.4);
      const [x, y] = [roll.from.x + dx * s - uy * side, roll.from.y + dy * s + ux * side];
      const spin = (luck(5) - 0.5) * 5 * left ** 1.3;
      const m = mul(EYE, mul(turn(-uy, ux, 0, -angle), mul(turn(0, 0, 1, spin), rest)));
      cubeAt.push({ transform: cssOf(m) });
      shadeOf(m).forEach((v, i) => shadeAt[i]!.push({ opacity: v }));
      bodyAt.push({ transform: `translate3d(${x.toFixed(3)}cqw, ${(y - h * size * 0.62).toFixed(3)}cqw, 0) scale(${(1 + h * 0.17).toFixed(4)})` });
      shadowAt.push({ transform: `translate3d(${(x + 1 + h * 3.2).toFixed(3)}cqw, ${(y + size * 0.4 + h * 2.4).toFixed(3)}cqw, 0) scale(${(1 + h * 0.34).toFixed(4)})`, opacity: 0.62 / (1 + h * 1.5) });
    }
    const how: KeyframeAnimationOptions = { duration: roll.ms, fill: 'both', easing: 'linear' };
    const running = [
      cube.current.body.animate(cubeAt, how),
      body.current.animate(bodyAt, how),
      shadow.current.animate(shadowAt, how),
      ...cube.current.shades.map((el, i) => el.animate(shadeAt[i]!, how)),
      // It is picked up again shortly after everybody has seen it
      all.current.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, delay: roll.ms + 380, fill: 'both', easing: 'ease' }),
    ];
    return () => running.forEach((a) => a.cancel());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, calm]);
  if (!roll || calm) return null;
  return (
    <div ref={all} className="vt-throw" aria-hidden="true" style={{ opacity: 0 }}>
      <span ref={shadow} className="vt-throw-shadow" />
      <span ref={body} className="vt-throw-die"><Cube ref={cube} size="13cqw" pose={FACE_UP[1]!} /></span>
    </div>
  );
};
/** How long a throw lasts, and when the pawn may set off */
export const THROW_MS = 1200;
