import React, { useEffect, useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import { evaluatePattern, numberSaying } from '@vinodam/game-jaldi-five';
import type { JaldiPatternConfig, JaldiTicketDto, TambolaGrid } from '@vinodam/shared-types';
import { cn } from '@vinodam/ui';
import { TambolaBoard } from '../../components/TambolaBoard';
import { TambolaTicketView } from '../../components/TambolaTicketView';
import { useAppStore } from '../../state/useAppStore';

const DECADES = ['#E11D48', '#EA580C', '#CA8A04', '#65A30D', '#059669', '#0891B2', '#2563EB', '#7C3AED', '#C026D3'];
export const ballColor = (n: number) => DECADES[Math.min(8, Math.floor(n / 10))]!;

export const TambolaBall: React.FC<{ value: number; className?: string }> = ({ value, className }) => (
  <span className={cn('vt-tball', className)} style={{ '--ball': ballColor(value) } as React.CSSProperties}>
    <span>{value}</span>
  </span>
);

export interface CallerProps {
  drawn: ReadonlyArray<number>;
  /** 0 to 1, how close the next automatic call is; null when someone calls by hand */
  progress: number | null;
  waiting: string;
  big?: boolean;
  children?: React.ReactNode;
}

/** The number that is out now, what the caller says, and the last few before it */
export const TambolaCaller: React.FC<CallerProps> = ({ drawn, progress, waiting, big, children }) => {
  const now = drawn.at(-1);
  return (
    <div className={cn('vt-caller', big && 'vt-caller-big')}>
      <div className="vt-caller-ball" style={{ '--p': progress ?? 0 } as React.CSSProperties}>
        {now === undefined ? <span className="vt-tball vt-tball-idle" /> : <TambolaBall key={drawn.length} value={now} className="vt-tball-in" />}
      </div>
      <div className="min-w-0 flex-1">
        <p aria-live="assertive" className="text-lg font-extrabold leading-tight text-white">
          {now === undefined ? waiting : numberSaying(now)}
          {now !== undefined && <span className="sr-only">, {now}</span>}
        </p>
        <div className="mt-1.5 flex h-8 items-center gap-1.5 overflow-hidden" aria-label="Earlier numbers">
          {drawn.slice(-6, -1).reverse().map((n) => <TambolaBall key={n} value={n} className="vt-tball-small" />)}
        </div>
      </div>
      {children}
    </div>
  );
};

/** Which squares of a ticket a prize needs, drawn as a tiny ticket */
const PrizeIcon: React.FC<{ grid: TambolaGrid; needs: ReadonlySet<number>; got: ReadonlySet<number> }> = ({ grid, needs, got }) => (
  <span aria-hidden="true" className="vt-prize-icon">
    {grid.flat().map((n, i) => (
      <i key={i} data-on={n !== null && needs.has(n) ? (got.has(n) ? 'got' : 'need') : n === null ? 'blank' : 'no'} />
    ))}
  </span>
);

export interface TablePrizeWin {
  patternId: string;
  name: string;
  mine: boolean;
  ticketId: string;
  drawIndex: number;
}
export interface TableCheck {
  key: string;
  name: string;
  prize: JaldiPatternConfig;
  grid: TambolaGrid | null;
  valid: boolean;
  text: string;
}

export interface TambolaTableProps {
  tickets: ReadonlyArray<JaldiTicketDto>;
  outTickets?: ReadonlySet<string>;
  drawn: ReadonlyArray<number>;
  prizes: ReadonlyArray<JaldiPatternConfig>;
  prizeValue: (p: JaldiPatternConfig) => string;
  wins: ReadonlyArray<TablePrizeWin>;
  /** Can a prize won on the current number still be shared? */
  sharing: boolean;
  check: TableCheck | null;
  autoMark: boolean;
  /** Point out numbers that were called earlier but are still unmarked */
  help: boolean;
  frozen: boolean;
  onMark: (ticketId: string, num: number, marked: boolean) => void;
  onClaim: (ticketId: string, patternId: string) => void;
  caller: React.ReactNode;
  side?: React.ReactNode;
}

export const TambolaTable: React.FC<TambolaTableProps> = ({
  tickets, outTickets, drawn, prizes, prizeValue, wins, sharing, check, autoMark, help, frozen, onMark, onClaim, caller, side,
}) => {
  const prefs = useAppStore((s) => s.preferences);
  const [showBoard, setShowBoard] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  // The number just called is never pointed out, so there is still something to listen for
  const missed = useMemo(() => new Set(help && !autoMark ? drawn.slice(0, -1) : []), [help, autoMark, drawn]);
  const live = tickets.filter((t) => !outTickets?.has(t.ticketId));

  const rows = prizes.map((prize) => {
    const won = wins.filter((w) => w.patternId === prize.id);
    const gone = won.length > 0 && !(sharing && won.every((w) => w.drawIndex === drawn.length)) && won.length >= (prize.maxWinners > 1 && !sharing ? prize.maxWinners : 1);
    // Progress counts your marks, not the caller's numbers: forget to mark and you will not see it
    const best = live
      .filter((t) => !won.some((w) => w.ticketId === t.ticketId))
      .map((t) => ({ t, ev: evaluatePattern(t.grid, prize, new Set(t.marks)) }))
      .filter((x) => x.ev.eligible)
      .sort((a, b) => b.ev.matchedCount / b.ev.targetCount - a.ev.matchedCount / a.ev.targetCount)[0];
    return { prize, won, gone, best, ready: !gone && Boolean(best?.ev.satisfied) };
  });
  const focusRow = rows.find((r) => r.prize.id === chosen && r.best && !r.gone);
  const focus = new Set(focusRow?.best!.ev.requiredNumbers ?? []);

  useEffect(() => {
    if (!chosen) return undefined;
    const t = setTimeout(() => setChosen(null), 6000);
    return () => clearTimeout(t);
  }, [chosen]);

  return (
    <div
      className={cn('vt-tambola', tickets.length === 0 && 'vt-tambola-caller-only')}
      style={{ '--tickets': Math.max(1, tickets.length), '--prize-rows': Math.ceil(prizes.length / 3) } as React.CSSProperties}
    >
      <div className="vt-tambola-top">
        {caller}
        {side}
        <button type="button" className="vt-tambola-toggle" aria-expanded={showBoard} onClick={() => setShowBoard((v) => !v)}>
          {showBoard ? 'Hide the board' : 'All 90 numbers'}
        </button>
        <div className={cn('vt-tambola-board', showBoard && 'vt-tambola-board-open')}>
          <TambolaBoard drawnNumbers={drawn} currentNumber={drawn.at(-1) ?? null} compact />
        </div>
      </div>

      {tickets.length > 0 && (
        <div className="vt-tambola-tickets">
          {tickets.map((t, i) => (
            <TambolaTicketView
              key={t.ticketId}
              ticket={t}
              label={tickets.length > 1 ? `Ticket ${i + 1}` : 'Your ticket'}
              theme={prefs.ticketTheme}
              missed={missed}
              focus={focusRow?.best!.t.ticketId === t.ticketId ? focus : undefined}
              autoMark={autoMark}
              largeText={prefs.largeText}
              out={outTickets?.has(t.ticketId)}
              onToggleMark={onMark}
            />
          ))}
        </div>
      )}

      <ul className="vt-prizes" aria-label="Prizes">
          {rows.map(({ prize, won, gone, best, ready }) => (
            <li key={prize.id}>
              <button
                type="button"
                title={prize.description}
                disabled={gone || frozen || !best}
                aria-label={`${prize.label}, ${prizeValue(prize)}. ${gone ? `Won by ${won.map((w) => w.name).join(' and ')}` : `${prize.description} Tap ${chosen === prize.id || ready ? 'to claim' : 'to see it'}.`}`}
                onClick={() => {
                  if (!best) return;
                  // First tap shows what the prize needs, so nobody loses a ticket by accident
                  if (ready || chosen === prize.id) {
                    setChosen(null);
                    onClaim(best.t.ticketId, prize.id);
                  } else setChosen(prize.id);
                }}
                className={cn('vt-prize', gone && 'vt-prize-gone', won.some((w) => w.mine) && 'vt-prize-mine', ready && help && 'vt-prize-ready', chosen === prize.id && 'vt-prize-chosen')}
              >
                {best && !gone ? <PrizeIcon grid={best.t.grid} needs={new Set(best.ev.requiredNumbers)} got={new Set(best.t.marks)} /> : null}
                <span className="min-w-0 flex-1 text-left leading-tight">
                  <span className="block truncate text-sm font-extrabold">{prize.label}</span>
                  <span className="block truncate text-xs font-semibold opacity-80">
                    {gone ? won.map((w) => w.name).join(', ') : chosen === prize.id ? 'Tap again to claim' : ready && help ? 'Claim it!' : won.length ? 'Share it?' : prizeValue(prize)}
                  </span>
                </span>
              </button>
            </li>
          ))}
      </ul>

      {check && <ClaimCheck key={check.key} check={check} drawn={drawn} />}
    </div>
  );
};

/** The caller reads the ticket out loud: each needed number is ticked or crossed in turn */
const ClaimCheck: React.FC<{ check: TableCheck; drawn: ReadonlyArray<number> }> = ({ check, drawn }) => {
  const called = new Set(drawn);
  const { prize, grid, valid } = check;
  const ev = grid ? evaluatePattern(grid, prize, called) : null;
  // "Any five" prizes only read out numbers that count towards them
  const anyOf = ev !== null && ev.targetCount < ev.requiredNumbers.length;
  const needs = new Set((ev?.requiredNumbers ?? []).filter((n) => !anyOf || called.has(n)));
  let k = 0;
  return (
    <div className="vt-check" role="alert">
      <p className="text-sm font-bold opacity-80">{check.name} {check.name === 'You' ? 'claim' : 'claims'}</p>
      <p className="vt-heading text-3xl font-extrabold leading-none">{prize.label}</p>
      {grid && (
        <div className="vt-check-ticket" aria-hidden="true">
          {grid.flat().map((n, i) => {
            const need = n !== null && needs.has(n);
            const step = need ? k++ : 0;
            return (
              <span key={i} data-need={need || undefined} data-ok={need ? called.has(n!) : undefined} style={need ? { animationDelay: `${300 + step * 70}ms` } : undefined}>
                {n}
              </span>
            );
          })}
        </div>
      )}
      <p className={cn('vt-check-stamp', valid ? 'vt-check-yes' : 'vt-check-no')} style={{ animationDelay: `${grid ? 420 + k * 70 : 0}ms` }}>
        {valid ? <Check className="h-6 w-6 stroke-[3]" /> : <X className="h-6 w-6 stroke-[3]" />}
        {check.text}
      </p>
    </div>
  );
};
