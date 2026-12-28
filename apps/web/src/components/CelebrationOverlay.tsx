import React, { useEffect, useState } from 'react';
import { useAppStore } from '../state/useAppStore';

const COLORS = [
  '#F59E0B',
  '#EF4444',
  '#10B981',
  '#3B82F6',
  '#A855F7',
  '#EC4899',
  'var(--vt-primary)',
  'var(--vt-accent)',
];

const PIECES = Array.from({ length: 48 }, (_, i) => ({
  id: i,
  left: (i * 2.08 + (i % 3) * 1.1) % 99,
  delay: (i % 10) * 0.06,
  duration: 2.0 + (i % 7) * 0.24,
  rotate: (i * 47) % 360,
  colorIndex: i % COLORS.length,
  shape: i % 3 === 0 ? 'circle' : i % 3 === 1 ? 'rect' : 'ribbon',
  size: 8 + (i % 4) * 3,
}));

export const CelebrationOverlay: React.FC = () => {
  const trigger = useAppStore((s) => s.celebrationTick);
  const enabled = useAppStore((s) => s.preferences.celebrationsEnabled);
  const reducedMotion = useAppStore((s) => s.preferences.reducedMotion);
  const intensity = useAppStore((s) => s.preferences.animationIntensity);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!trigger || !enabled || reducedMotion || intensity === 'off') return undefined;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 3600);
    return () => clearTimeout(t);
  }, [trigger, enabled, reducedMotion, intensity]);

  if (!visible) return null;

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
            width: p.shape === 'ribbon' ? `${p.size * 0.55}px` : `${p.size}px`,
            height: p.shape === 'circle' ? `${p.size}px` : `${p.size * 1.45}px`,
            borderRadius: p.shape === 'circle' ? '9999px' : '2px',
            backgroundColor: COLORS[p.colorIndex],
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            transform: `rotate(${p.rotate}deg)`,
          }}
        />
      ))}
    </div>
  );
};
