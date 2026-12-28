import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Award, Handshake, PartyPopper, RotateCcw, Share2, Sparkles, Trophy } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { Badge, Button, Card, cn } from '@vinodam/ui';
import { useAppStore } from '../state/useAppStore';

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
  isDraw?: boolean;
  stats?: ReadonlyArray<ResultStatItem>;
  standings?: ReadonlyArray<ResultStanding>;
  onPlayAgain?: () => void;
  playAgainLabel?: string;
  secondaryLinkTo?: string;
  secondaryLinkLabel?: string;
}

/**
 * Celebratory immediate game-over screen that replaces the game board the moment a match finishes.
 * Automatically triggers full-screen confetti celebration and fanfare SFX once per completion!
 */
export const GameResultsCard: React.FC<GameResultsCardProps> = ({
  gameName,
  headline,
  subtitle,
  isDraw = false,
  stats = [],
  standings = [],
  onPlayAgain,
  playAgainLabel = 'Play Again',
  secondaryLinkTo = '/games',
  secondaryLinkLabel = 'All Games',
}) => {
  const triggerCelebration = useAppStore((s) => s.triggerCelebration);
  const pushToast = useAppStore((s) => s.pushToast);
  const celebratedRef = useRef(false);

  useEffect(() => {
    if (celebratedRef.current) return;
    celebratedRef.current = true;
    triggerCelebration();
    audioManager.unlock();
    audioManager.playSfx(isDraw ? 'complete' : 'winner');
  }, [triggerCelebration, isDraw]);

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
    <Card className="relative overflow-hidden w-full max-w-lg mx-auto p-6 sm:p-8 text-center space-y-5 border-2 border-[var(--vt-gold)]/70 shadow-2xl vt-ball-pop">
      {/* Soft radial celebratory glow behind trophy */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 h-56 w-56 rounded-full opacity-30 blur-2xl"
        style={{ background: 'radial-gradient(circle, #FACC15 0%, var(--vt-primary) 55%, transparent 75%)' }}
      />

      <div className="relative space-y-2.5">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 via-yellow-400 to-orange-500 shadow-[0_10px_28px_rgba(245,158,11,0.45)] ring-4 ring-white/80">
          {isDraw ? (
            <Handshake className="h-10 w-10 text-amber-950" />
          ) : (
            <Trophy className="h-10 w-10 text-amber-950" />
          )}
        </div>

        <div className="inline-flex items-center gap-1.5">
          <Badge tone={isDraw ? 'warning' : 'success'}>
            <Sparkles className="h-3 w-3" /> {gameName} Complete
          </Badge>
        </div>

        <h1 className="vt-heading text-2xl sm:text-3xl font-extrabold leading-tight flex items-center justify-center gap-2">
          <PartyPopper className="h-6 w-6 text-amber-500 shrink-0" />
          <span>{headline}</span>
        </h1>
        {subtitle && <p className="text-sm font-medium text-[var(--vt-fg-muted)]">{subtitle}</p>}
      </div>

      {/* Stats Grid */}
      {stats.length > 0 && (
        <div className={cn('grid gap-2.5', stats.length === 1 ? 'grid-cols-1' : stats.length === 2 ? 'grid-cols-2' : 'grid-cols-3')}>
          {stats.map((st) => (
            <div key={st.label} className="rounded-2xl border border-[var(--vt-border)] bg-[var(--vt-bg)] p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wide text-[var(--vt-fg-muted)]">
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
          <p className="text-xs font-extrabold uppercase tracking-wider text-[var(--vt-fg-muted)] text-center">
            Final Standings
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
      <div className="flex flex-wrap justify-center gap-2.5 pt-2">
        {onPlayAgain && (
          <Button size="lg" variant="primary" onClick={onPlayAgain} className="flex-1 min-w-[140px]">
            <RotateCcw className="h-4 w-4" /> {playAgainLabel}
          </Button>
        )}
        <Button size="lg" variant="outline" onClick={handleShare}>
          <Share2 className="h-4 w-4" /> Share
        </Button>
        <Link to={secondaryLinkTo}>
          <Button size="lg" variant="secondary">{secondaryLinkLabel}</Button>
        </Link>
      </div>
    </Card>
  );
};
