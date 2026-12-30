import React, { useEffect, useRef } from 'react';
import { LogOut } from 'lucide-react';
import { GameArtwork } from '../components/GameArtwork';
import type { GameId } from '@vinodam/shared-types';

/** Steps back that a guard takes itself when it goes. They are nobody's wish to leave. */
const own = new WeakSet<Event>();

/**
 * While it is on, the phone's back button asks before a game is lost. An extra step in the browser's
 * history is what goes back, and it is put down again if the player stays.
 */
export function useBackGuard(on: boolean, onBack: () => void): void {
  const act = useRef(onBack);
  act.current = onBack;
  useEffect(() => {
    if (!on) return undefined;
    const put = () => window.history.pushState({ ...(window.history.state as object | null), vtGuard: true }, '');
    put();
    const back = (e: Event) => {
      if ((window.history.state as { vtGuard?: boolean } | null)?.vtGuard) return;
      put();
      if (!own.has(e)) act.current();
    };
    window.addEventListener('popstate', back);
    return () => {
      window.removeEventListener('popstate', back);
      if ((window.history.state as { vtGuard?: boolean } | null)?.vtGuard) {
        window.addEventListener('popstate', (e) => own.add(e), { once: true, capture: true });
        window.history.back();
      }
    };
  }, [on]);
}

/** Asks once, says what becomes of the game, and puts staying first */
export const LeaveCard: React.FC<{
  gameId: GameId;
  title?: string;
  note: string;
  onStay: () => void;
  choices: ReadonlyArray<{ label: string; onClick: () => void; strong?: boolean }>;
}> = ({ gameId, title = 'Leave the game?', note, onStay, choices }) => {
  const stay = useRef(onStay);
  stay.current = onStay;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      stay.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  return (
    <div className="vt-stage-overlay vt-leave" role="alertdialog" aria-modal="true" aria-label={title} onClick={(e) => e.target === e.currentTarget && onStay()}>
      <div className="vt-leave-card">
        <span className="vt-leave-art" aria-hidden="true"><GameArtwork gameId={gameId} className="h-full w-full" /></span>
        <h2 className="vt-heading text-3xl font-extrabold leading-tight text-white">{title}</h2>
        <p className="text-pretty text-[0.95rem] font-semibold leading-snug text-[var(--vt-fg-muted)]">{note}</p>
        <button type="button" autoFocus onClick={onStay} className="vt-btn vt-stage-cta">Keep playing</button>
        <div className="flex gap-2">
          {choices.map((c) => (
            <button key={c.label} type="button" onClick={c.onClick} className="vt-leave-go" data-strong={c.strong || undefined}><LogOut className="h-5 w-5" /> {c.label}</button>
          ))}
        </div>
      </div>
    </div>
  );
};
