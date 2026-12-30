import React, { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import { useStage } from './GameStage';

/** m:ss.t, for games where every tenth counts */
export const formatTenths = (ms: number): string => {
  const t = Math.floor(ms / 100);
  return `${Math.floor(t / 600)}:${String(Math.floor(t / 10) % 60).padStart(2, '0')}.${t % 10}`;
};

/** The running clock, large, beside the board */
export const StageTimer: React.FC = () => {
  const { clockMs, phase } = useStage();
  const [ms, setMs] = useState(0);
  useEffect(() => {
    setMs(clockMs());
    if (phase !== 'playing') return undefined;
    const t = setInterval(() => setMs(clockMs()), 100);
    return () => clearInterval(t);
  }, [clockMs, phase]);
  return (
    <p className="vt-timer" role="timer" aria-label="Time"><Timer className="h-5 w-5" /> {formatTenths(ms)}</p>
  );
};
