import React from 'react';
import { cn } from '@vinodam/ui';

/**
 * Real CSS 3D 6-faced dice cube that smoothly tumbles and lands on the exact face (1..6).
 * Zero external assets; works smoothly on mobile and desktop.
 */
const FACE_ROTATIONS: Record<number, string> = {
  1: 'rotateX(0deg) rotateY(0deg)',
  2: 'rotateX(0deg) rotateY(180deg)',
  3: 'rotateX(0deg) rotateY(-90deg)',
  4: 'rotateX(0deg) rotateY(90deg)',
  5: 'rotateX(-90deg) rotateY(0deg)',
  6: 'rotateX(90deg) rotateY(0deg)',
};

const PIP_LAYOUTS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[26, 26], [74, 74]],
  3: [[26, 26], [50, 50], [74, 74]],
  4: [[26, 26], [74, 26], [26, 74], [74, 74]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]],
  6: [[26, 22], [74, 22], [26, 50], [74, 50], [26, 78], [74, 78]],
};

export interface Dice3DProps {
  value: number | null;
  rollTick: number;
  size?: number;
  accentColor?: string;
  rolling?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  ariaLabel?: string;
}

const DiceFace: React.FC<{ pips: number; accentColor: string; half: number; transform: string }> = ({
  pips,
  accentColor,
  half,
  transform,
}) => (
  <div
    className="absolute inset-0 flex items-center justify-center rounded-[22%] border border-slate-300/90 bg-gradient-to-br from-[#FFFFFF] via-[#F8FAFC] to-[#E2E8F0]"
    style={{
      transform: `${transform} translateZ(${half}px)`,
      backfaceVisibility: 'hidden',
      boxShadow: 'inset 0 2px 4px rgba(255,255,255,0.95), inset 0 -2px 5px rgba(100,116,139,0.22)',
    }}
  >
    <svg viewBox="0 0 100 100" className="h-[80%] w-[80%]">
      {(PIP_LAYOUTS[pips] ?? PIP_LAYOUTS[1]!).map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={pips === 1 ? 13 : 10.5}
          fill={pips === 1 ? '#DC2626' : accentColor}
        />
      ))}
    </svg>
  </div>
);

export const Dice3D: React.FC<Dice3DProps> = ({
  value,
  rollTick,
  size = 44,
  accentColor = '#1E293B',
  rolling = false,
  onClick,
  disabled = false,
  ariaLabel = 'Roll 3D dice',
}) => {
  const half = size / 2;
  const shown = value && value >= 1 && value <= 6 ? value : 1;
  // Add alternating full 360deg spins per rollTick so EVERY roll tumbles dramatically, even same number twice!
  const spinX = rollTick * 360;
  const spinY = rollTick * 360;
  const target = FACE_ROTATIONS[shown]!;
  const transform = `${rolling ? 'rotateX(220deg) rotateY(180deg)' : ''} rotateX(${spinX}deg) rotateY(${spinY}deg) ${target}`;

  const body = (
    <div
      className="relative select-none"
      style={{
        width: size,
        height: size,
        perspective: `${size * 5}px`,
      }}
    >
      <div
        className="relative h-full w-full"
        style={{
          transformStyle: 'preserve-3d',
          transform,
          willChange: 'transform',
          transition: rolling
            ? 'transform 160ms linear'
            : 'transform 560ms cubic-bezier(0.2, 0.9, 0.25, 1.15)',
        }}
      >
        <DiceFace pips={1} accentColor={accentColor} half={half} transform="rotateY(0deg)" />
        <DiceFace pips={2} accentColor={accentColor} half={half} transform="rotateY(180deg)" />
        <DiceFace pips={3} accentColor={accentColor} half={half} transform="rotateY(90deg)" />
        <DiceFace pips={4} accentColor={accentColor} half={half} transform="rotateY(-90deg)" />
        <DiceFace pips={5} accentColor={accentColor} half={half} transform="rotateX(90deg)" />
        <DiceFace pips={6} accentColor={accentColor} half={half} transform="rotateX(-90deg)" />
      </div>
    </div>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={ariaLabel}
        // NOTE: Never apply CSS `opacity < 1` around a `preserve-3d` cube — it flattens 3D faces to 2D and shows face 1!
        className={cn(
          'inline-flex items-center justify-center rounded-2xl p-1 transition-transform active:scale-90',
          !disabled ? 'cursor-pointer hover:scale-105' : 'cursor-default',
        )}
      >
        {body}
      </button>
    );
  }

  return body;
};
