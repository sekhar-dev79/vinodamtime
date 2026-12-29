import React from 'react';
import { Bot } from 'lucide-react';
import { cn } from '@vinodam/ui';

/** One player at a two-player board: whose turn it is, what they have taken, and a clock or score */
export const PlayerPlate: React.FC<{
  place: 'top' | 'me';
  name: string;
  tone: string;
  live: boolean;
  badge?: React.ReactNode;
  detail?: React.ReactNode;
  side?: React.ReactNode;
  thinking?: boolean;
}> = ({ place, name, tone, live, badge, detail, side, thinking = false }) => (
  <div className={cn('vt-seat vt-plate', live && 'vt-seat-live')} data-place={place} style={{ '--seat': tone } as React.CSSProperties}>
    {badge && <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-black/25">{badge}</span>}
    <div className="vt-seat-info">
      <p className="flex items-center gap-1.5 text-sm font-extrabold text-white">
        {name.startsWith('Bot') && <Bot className="h-4 w-4 shrink-0 opacity-80" aria-hidden="true" />}
        <span className="truncate">{name}</span>
        {thinking && <span className="vt-thinking" role="status" aria-label="Thinking"><i /><i /><i /></span>}
      </p>
      {detail && <div className="flex min-h-[20px] items-center text-xs font-semibold text-white/85">{detail}</div>}
    </div>
    {side !== undefined && <div className="shrink-0 pr-2 text-right text-white">{side}</div>}
  </div>
);

/**
 * The table for every two-player board. Your plate is always nearest you and your rival sits across the board.
 * On a wide screen both plates move beside the board so it can use the full height.
 */
export const DuelTable: React.FC<{
  top: React.ReactNode;
  me: React.ReactNode;
  board: React.ReactNode;
  note?: React.ReactNode;
  tools?: React.ReactNode;
  log?: React.ReactNode;
  skins?: React.ReactNode;
}> = ({ top, me, board, note, tools, log, skins }) => (
  <div className="vt-duel">
    {skins}
    <div style={{ gridArea: 'top' }}>{top}</div>
    <div className="vt-duel-board" style={{ gridArea: 'board' }}>{board}</div>
    <div style={{ gridArea: 'me' }}>{me}</div>
    <p className="vt-duel-note" style={{ gridArea: 'note' }} aria-live="polite">{note}</p>
    {log && <div className="vt-duel-log" style={{ gridArea: 'log' }}>{log}</div>}
    {tools && <div className="flex flex-wrap justify-center gap-2" style={{ gridArea: 'tools' }}>{tools}</div>}
  </div>
);

/** Arrow keys walk a board of buttons that all carry `data-cell`, laid out row by row as they are shown */
export function gridKeyDown(cols: number) {
  return (e: React.KeyboardEvent<HTMLElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key];
    if (!step) return;
    const cells = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-cell]')];
    const at = cells.indexOf(document.activeElement as HTMLElement);
    if (at < 0) return;
    e.preventDefault();
    if (Math.abs(step) === 1 && Math.floor((at + step) / cols) !== Math.floor(at / cols)) return;
    cells[at + step]?.focus();
  };
}
