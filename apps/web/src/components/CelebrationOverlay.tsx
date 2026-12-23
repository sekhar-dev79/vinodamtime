import React, { useEffect, useState } from 'react';
import { useAppStore } from '../state/useAppStore';

const PIECES = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: (i * 4.3 + 2) % 98,
  delay: (i % 6) * 0.08,
  duration: 1.6 + (i % 5) * 0.22,
  rotate: (i * 37) % 360,
  colorIndex: i % 3,
}));

export const CelebrationOverlay: React.FC = () => {
  const trigger = useAppStore((s) => s.celebrationTick);
  const enabled = useAppStore((s) => s.preferences.celebrationsEnabled);
  const reducedMotion = useAppStore((s) => s.preferences.reducedMotion);
  const intensity = useAppStore((s) => s.preferences.animationIntensity);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!trigger || !enabled || reducedMotion || intensity === 'off') return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 2400);
    return () => clearTimeout(t);
  }, [trigger, enabled, reducedMotion, intensity]);

  if (!visible) return null;

  const colors = ['var(--vt-primary)', 'var(--vt-secondary)', 'var(--vt-accent)'];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[70] overflow-hidden"
    >
      {PIECES.map((p) => (
        <span
          key={`${trigger}-${p.id}`}
          className="vt-confetti-piece"
          style={{
            left: `${p.left}%`,
            backgroundColor: colors[p.colorIndex],
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            transform: `rotate(${p.rotate}deg)`,
          }}
        />
      ))}
    </div>
  );
};
