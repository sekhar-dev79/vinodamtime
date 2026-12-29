import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Award, Flame, Handshake, RotateCcw, Share2, SlidersHorizontal, Swords, Trophy } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { Button, Card, cn } from '@vinodam/ui';
import { useAppStore } from '../state/useAppStore';
import { XpGain } from './progress';

export interface ResultStatItem {
  label: string;
  value: string | number;
}

export interface ResultStanding {
  id: string;
  name: string;
  metric: string;
  isWinner?: boolean;
}

export interface GameResultsCardProps {
  gameName: string;
  headline: string;
  subtitle?: string;
  /** How the match ended for the person looking at this screen */
  kind?: 'win' | 'loss' | 'draw' | 'done';
  newBest?: boolean;
  /** Current winning streak, shown from the second win */
  streak?: number;
  /** XP before and after this game */
  xp?: { before: number; after: number };
  /** Play confetti and fanfare on mount (the solo stage choreographs its own) */
  celebrate?: boolean;
  stats?: ReadonlyArray<ResultStatItem>;
  standings?: ReadonlyArray<ResultStanding>;
  onPlayAgain?: () => void;
  playAgainLabel?: string;
  onChangeSetup?: () => void;
  secondaryLinkTo?: string;
  secondaryLinkLabel?: string;
}

/** Game-over card: trophy for a win, handshake for a draw, and an honest rematch prompt for a loss. */
export const GameResultsCard: React.FC<GameResultsCardProps> = ({
  gameName,
  headline,
  subtitle,
  kind = 'win',
  newBest = false,
  streak = 0,
  xp,
  celebrate = true,
  stats = [],
  standings = [],
  onPlayAgain,
  playAgainLabel = 'Play Again',
  onChangeSetup,
  secondaryLinkTo = '/games',
  secondaryLinkLabel = 'All Games',
}) => {
  const triggerCelebration = useAppStore((s) => s.triggerCelebration);
  const pushToast = useAppStore((s) => s.pushToast);
  const celebratedRef = useRef(false);

  useEffect(() => {
    if (!celebrate || celebratedRef.current) return;
    celebratedRef.current = true;
    // Confetti in the face of whoever just lost is not a celebration
    if (kind === 'win' || kind === 'done') triggerCelebration();
    audioManager.unlock();
    audioManager.playSfx(kind === 'draw' ? 'complete' : kind === 'loss' ? 'defeat' : 'winner');
  }, [celebrate, triggerCelebration, kind]);

  const isDraw = kind === 'draw';
  const isLoss = kind === 'loss';
  const Emblem = isDraw ? Handshake : isLoss ? Swords : Trophy;

  const handleShare = async () => {
    const text = `🎉 ${gameName} on VinodamTime — ${headline}${subtitle ? ` (${subtitle})` : ''}! Play together at ${window.location.origin}`;
    if (navigator.share) {
      await navigator.share({ title: `${gameName} Results`, text }).catch(() => {});
    } else {
      await navigator.clipboard?.writeText(text).catch(() => {});
      pushToast('Results copied to share!', 'success');
    }
  };

  return (
    <Card className="relative w-full max-w-md mx-auto p-6 sm:p-8 text-center space-y-5 vt-ball-pop">
      <div className="space-y-3">
        <div
          className={cn(
            'mx-auto flex h-20 w-20 items-center justify-center rounded-full ring-4',
            isLoss
              ? 'bg-[var(--vt-surface-muted)] text-[var(--vt-fg-muted)] ring-[var(--vt-border)]'
              : 'bg-gradient-to-b from-yellow-200 via-amber-400 to-orange-500 text-amber-950 ring-white/80 shadow-[0_10px_28px_rgba(245,158,11,0.45)]',
          )}
        >
          <Emblem className="h-10 w-10" />
        </div>
        <h1 className="vt-heading text-3xl sm:text-4xl font-extrabold leading-tight text-balance">{headline}</h1>
        {subtitle && <p className="text-sm font-medium text-[var(--vt-fg-muted)]">{subtitle}</p>}
        {(newBest || streak > 1) && (
          <p className="flex flex-wrap justify-center gap-2 text-sm font-extrabold">
            {newBest && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--vt-primary)] px-3 py-1 text-[var(--vt-primary-fg)]">
                <Trophy className="h-4 w-4" /> New personal best
              </span>
            )}
            {streak > 1 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--vt-accent)] px-3 py-1 text-[var(--vt-accent-fg)]">
                <Flame className="h-4 w-4" /> {streak} wins in a row
              </span>
            )}
          </p>
        )}
      </div>

      {xp && xp.after > xp.before && <XpGain {...xp} />}

      {/* Stats Grid */}
      {stats.length > 0 && (
        <div className={cn('grid gap-2.5', stats.length === 1 ? 'grid-cols-1' : stats.length === 2 ? 'grid-cols-2' : 'grid-cols-3')}>
          {stats.map((st) => (
            <div key={st.label} className="rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-bg)] p-3">
              <span className="block text-xs font-bold text-[var(--vt-fg-muted)]">
                {st.label}
              </span>
              <span className="font-display text-lg sm:text-xl font-extrabold text-[var(--vt-primary)] tabular-nums">
                {st.value}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Ranked Leaderboard / Standings */}
      {standings.length > 0 && (
        <div className="space-y-2 text-left">
          <p className="text-xs font-bold text-[var(--vt-fg-muted)] text-center">
            Final standings
          </p>
          {standings.map((row, idx) => (
            <div
              key={row.id}
              className={cn(
                'flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-sm',
                idx === 0 || row.isWinner
                  ? 'border-amber-400 bg-amber-500/15 font-extrabold'
                  : 'border-[var(--vt-border)] bg-[var(--vt-bg)] font-bold',
              )}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black',
                    idx === 0
                      ? 'bg-amber-400 text-amber-950'
                      : idx === 1
                        ? 'bg-slate-300 text-slate-900'
                        : idx === 2
                          ? 'bg-orange-300 text-orange-950'
                          : 'bg-[var(--vt-surface-muted)] text-[var(--vt-fg-muted)]',
                  )}
                >
                  {idx + 1}
                </span>
                <span className="truncate">{row.name}</span>
                {idx === 0 && !isDraw && <Award className="h-4 w-4 text-amber-500 shrink-0" />}
              </span>
              <span className="tabular-nums text-[var(--vt-primary)] shrink-0">{row.metric}</span>
            </div>
          ))}
        </div>
      )}

      {/* Actions */}
      <div className="space-y-2.5 pt-1">
        {onPlayAgain && (
          <Button size="lg" variant="primary" autoFocus onClick={onPlayAgain} className="w-full">
            <RotateCcw className="h-5 w-5" /> {playAgainLabel}
          </Button>
        )}
        <div className="flex flex-wrap justify-center gap-2">
          {onChangeSetup && (
            <Button variant="secondary" onClick={onChangeSetup} className="flex-1">
              <SlidersHorizontal className="h-4 w-4" /> New setup
            </Button>
          )}
          <Button variant="secondary" onClick={handleShare} className="flex-1">
            <Share2 className="h-4 w-4" /> Share
          </Button>
          <Link to={secondaryLinkTo} className="flex-1">
            <Button variant="secondary" className="w-full">{secondaryLinkLabel}</Button>
          </Link>
        </div>
      </div>
    </Card>
  );
};
