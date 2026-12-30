import React from 'react';
import { ArrowUpRight, Code2, Github } from 'lucide-react';
import { DEVELOPER } from '@vinodam/config';
import { cn } from '@vinodam/ui';

const Out: React.FC<{ to: string; className?: string; children: React.ReactNode }> = ({ to, className, children }) => (
  <a href={to} target="_blank" rel="noopener" className={className}>{children}</a>
);
const FOOT_LINK = 'inline-flex min-h-[36px] items-center gap-1 font-extrabold text-[var(--vt-primary)] underline decoration-2 underline-offset-4';

/** One line at the foot of every page */
export const DeveloperLine: React.FC<{ className?: string }> = ({ className }) => (
  <p className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-semibold text-[var(--vt-fg-muted)]', className)}>
    <span>Designed and built by <b className="font-extrabold text-[var(--vt-fg)]">{DEVELOPER.name}</b></span>
    <Out to={DEVELOPER.portfolio} className={FOOT_LINK}>See more of my work <ArrowUpRight className="h-4 w-4" /></Out>
    <Out to={DEVELOPER.github} className={FOOT_LINK}><Github className="h-4 w-4" /> GitHub</Out>
  </p>
);

/** The longer introduction, on the About page */
export const DeveloperCard: React.FC = () => (
  <div className="flex flex-col gap-4 rounded-2xl border-[length:var(--vt-border-w)] border-[var(--vt-border)] bg-[var(--vt-bg)] p-4 sm:flex-row sm:items-center sm:p-5">
    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]"><Code2 className="h-8 w-8" /></span>
    <div className="min-w-0 flex-1">
      <p className="text-sm font-bold text-[var(--vt-fg-muted)]">The developer</p>
      <p className="vt-heading text-2xl font-extrabold leading-tight">{DEVELOPER.name}</p>
      <p className="mt-0.5 text-sm font-semibold text-[var(--vt-fg-muted)]">{DEVELOPER.about}</p>
    </div>
    <div className="flex shrink-0 flex-wrap items-center gap-2">
      <Out to={DEVELOPER.portfolio} className="vt-btn inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 px-5 font-extrabold">Portfolio <ArrowUpRight className="h-5 w-5" /></Out>
      <Out to={DEVELOPER.github} className="vt-btn-paper inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-[var(--vt-radius-btn)] px-5 font-extrabold"><Github className="h-5 w-5" /> GitHub</Out>
    </div>
  </div>
);
