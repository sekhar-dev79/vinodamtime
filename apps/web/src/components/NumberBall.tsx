import React from 'react';
import { resolveThemeDefinition } from '@vinodam/config';
import { cn } from '@vinodam/ui';
import { useAppStore } from '../state/useAppStore';

export const NumberBall: React.FC<{
  value: number | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  pulse?: boolean;
  className?: string;
}> = ({ value, size = 'lg', pulse = false, className }) => {
  const themeId = useAppStore((s) => s.preferences.theme);
  const def = resolveThemeDefinition(themeId);
  const ballStyle = def.ballStyle;

  const sizes = {
    sm: 'h-10 w-10 text-lg',
    md: 'h-16 w-16 text-3xl',
    lg: 'h-20 w-20 sm:h-24 sm:w-24 text-4xl sm:text-5xl',
    xl: 'h-24 w-24 sm:h-28 sm:w-28 text-5xl sm:text-6xl',
  };

  return (
    <div
      aria-live="assertive"
      className={cn(
        'vt-ball relative inline-flex shrink-0 items-center justify-center font-extrabold tabular-nums select-none transition-all',
        `vt-ball-${ballStyle}`,
        sizes[size],
        pulse && 'vt-ball-pop',
        className,
      )}
      style={{ fontFamily: 'var(--vt-font-number)' }}
    >
      {/* Glossy highlight dot on rounded balls */}
      {(ballStyle === 'orb-3d' || ballStyle === 'glass' || ballStyle === 'clay' || ballStyle === 'gold') && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-[18%] top-[14%] h-[22%] w-[34%] rounded-full bg-white/45 blur-[1px] -rotate-12"
        />
      )}
      <span className="relative z-10">{value ?? '—'}</span>
    </div>
  );
};
