import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bomb, Brain, CalendarCheck, CalendarDays, Circle, CircleDot, Clock, Compass, Crown, Dices, Flame, Gamepad2, Grid3x3, Home, Hourglass, Layers,
  LayoutGrid, Medal, Moon, Move, Package, PartyPopper, Swords, Target, Ticket, Trophy, Users, Zap, type LucideIcon,
} from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { ACHIEVEMENT_XP, ACHIEVEMENTS, levelInfo, type AchievementDef, type AchievementTier } from '@vinodam/config';
import { cn } from '@vinodam/ui';
import { useProgress } from '../state/useProgress';

const ICONS: Record<string, LucideIcon> = {
  Bomb, Brain, CalendarCheck, CalendarDays, Circle, CircleDot, Clock, Compass, Crown, Dices, Flame, Gamepad2, Grid3x3, Home, Hourglass, Layers,
  LayoutGrid, Medal, Moon, Move, Package, PartyPopper, Swords, Target, Ticket, Trophy, Users, Zap,
};

/** Two inks a tier: the face of the medal and its darker rim */
const TIER: Record<AchievementTier, { face: string; rim: string; label: string }> = {
  bronze: { face: '#F2A268', rim: '#B8602B', label: 'Bronze' },
  silver: { face: '#DCE4F2', rim: '#8E9CB8', label: 'Silver' },
  gold: { face: '#FFD84A', rim: '#DB9300', label: 'Gold' },
};
export const TIER_LABEL = (tier: AchievementTier) => TIER[tier].label;

/** Struck like a game token: scalloped edge, ink outline, one shine */
const SCALLOP = (() => {
  const points = 12;
  let d = '';
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * Math.PI * 2;
    const x = 32 + 26 * Math.cos(a);
    const y = 32 + 26 * Math.sin(a);
    d += i === 0 ? `M${x.toFixed(2)} ${y.toFixed(2)}` : `A7.4 7.4 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  return `${d}Z`;
})();

export const BadgeMedal: React.FC<{ badge: AchievementDef; locked?: boolean; className?: string }> = ({ badge, locked = false, className }) => {
  const Icon = ICONS[badge.icon] ?? Medal;
  const { face, rim } = TIER[badge.tier];
  return (
    <span className={cn('relative inline-flex h-16 w-16 shrink-0 items-center justify-center', className)}>
      <svg viewBox="0 0 64 64" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <path d={SCALLOP} fill={locked ? 'var(--vt-surface-muted)' : rim} stroke={locked ? 'var(--vt-border-strong)' : '#0B1030'} strokeWidth="2.4" />
        <circle cx="32" cy="32" r="20.5" fill={locked ? 'var(--vt-surface)' : face} stroke={locked ? 'var(--vt-border-strong)' : '#0B1030'} strokeWidth="1.8" />
        {!locked && <path d="M18 27 A15 15 0 0 1 28 17.5" stroke="#fff" strokeOpacity="0.85" strokeWidth="3" strokeLinecap="round" fill="none" />}
      </svg>
      <Icon className={cn('relative h-[36%] w-[36%]', locked ? 'text-[var(--vt-fg-muted)]' : 'text-[#0B1030]')} strokeWidth={2.6} aria-hidden="true" />
    </span>
  );
};

/** The level as a shield. Its colour follows the rank. */
export const LevelShield: React.FC<{ level: number; className?: string }> = ({ level, className }) => {
  const fill = level >= 30 ? '#B388FF' : level >= 22 ? '#FF7AB8' : level >= 15 ? '#FFD84A' : level >= 10 ? '#FF8A6B' : level >= 6 ? '#5FD98C' : level >= 3 ? '#5CC8FF' : '#E3E8F5';
  return (
    <span className={cn('relative inline-flex h-11 w-10 shrink-0 items-center justify-center', className)} role="img" aria-label={`Level ${level}`}>
      <svg viewBox="0 0 40 44" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <path d="M20 2 L37 8 V22 C37 32 29 39 20 42 C11 39 3 32 3 22 V8 Z" fill={fill} stroke="#0B1030" strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M8 12 L18 8.4" stroke="#fff" strokeOpacity="0.85" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <span className="vt-numeral relative -mt-0.5 text-[1.05em] font-extrabold leading-none text-[#0B1030]" aria-hidden="true">{level}</span>
    </span>
  );
};

export const XpBar: React.FC<{ xp: number; className?: string }> = ({ xp, className }) => {
  const { into, span, level } = levelInfo(xp);
  return (
    <div
      className={cn('vt-meter', className)}
      role="progressbar"
      aria-label={`Progress to level ${level + 1}`}
      aria-valuemin={0}
      aria-valuemax={span}
      aria-valuenow={into}
    >
      <span style={{ width: into ? `${Math.max(4, (into / span) * 100)}%` : 0 }} />
    </div>
  );
};

/** What this game was worth, filling the bar from where it stood */
export const XpGain: React.FC<{ before: number; after: number }> = ({ before, after }) => {
  const [shown, setShown] = useState(before);
  const from = levelInfo(before);
  const to = levelInfo(after);
  const now = levelInfo(shown);
  const levelUp = to.level > from.level;
  useEffect(() => {
    const t = setTimeout(() => {
      setShown(after);
      if (levelUp) audioManager.playSfx('levelup');
    }, 500);
    return () => clearTimeout(t);
  }, [after, levelUp]);
  return (
    <div className="flex items-center gap-3 text-left">
      <LevelShield level={now.level} />
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline justify-between gap-2 text-sm font-bold">
          <span className="truncate">{levelUp && now.level === to.level ? `Level ${to.level}! ${to.rank}` : `Level ${now.level}`}</span>
          <span className="shrink-0 tabular-nums text-[var(--vt-primary)]">+{after - before} XP</span>
        </p>
        <XpBar xp={shown} className="mt-1" />
      </div>
    </div>
  );
};

/** One new badge at a time, wherever the player happens to be */
export const BadgeToaster: React.FC = () => {
  const id = useProgress((s) => s.newBadges[0]);
  const more = useProgress((s) => s.newBadges.length - 1);
  const shown = useProgress((s) => s.badgeShown);
  const badge = ACHIEVEMENTS.find((a) => a.id === id);
  useEffect(() => {
    if (!id) return undefined;
    const sound = setTimeout(() => audioManager.playSfx('badge'), 150);
    const t = setTimeout(shown, 4200);
    return () => {
      clearTimeout(t);
      clearTimeout(sound);
    };
  }, [id, shown]);
  if (!badge) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[70] flex justify-center px-3" aria-live="polite">
      <Link to="/badges" onClick={shown} key={badge.id} className="vt-badge-drop vt-card pointer-events-auto flex max-w-sm items-center gap-3 py-2 pl-2 pr-5">
        <BadgeMedal badge={badge} className="h-14 w-14" />
        <span className="min-w-0">
          <span className="block text-xs font-bold text-[var(--vt-fg-muted)]">New badge{more > 0 ? `, and ${more} more` : ''}</span>
          <span className="block truncate text-base font-extrabold leading-tight">{badge.name}</span>
          <span className="block text-xs font-bold text-[var(--vt-primary)]">+{ACHIEVEMENT_XP[badge.tier]} XP</span>
        </span>
      </Link>
    </div>
  );
};

/** 43 min, 5 h 12 min, 31 h */
export const formatPlayTime = (ms: number): string => {
  const min = Math.floor(ms / 60_000);
  if (min < 1) return ms > 0 ? '1 min' : '0 min';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return h < 10 && min % 60 ? `${h} h ${min % 60} min` : `${h.toLocaleString()} h`;
};

export const formatWinRate = (s: { wins: number; losses: number; draws: number }): string => {
  const decided = s.wins + s.losses + s.draws;
  return decided === 0 ? '–' : `${Math.round((s.wins / decided) * 100)}%`;
};
