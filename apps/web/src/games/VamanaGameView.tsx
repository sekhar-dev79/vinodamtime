import React, { useEffect, useMemo, useRef, useState } from 'react';
import { audioManager } from '@vinodam/audio';
import { ownPits, vamanaSide, type VamanaAction, type VamanaState } from '@vinodam/game-vamana';
import { cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { still } from './fly';
import { ResignButton } from './ResignButton';

const SKINS = {
  teak: { label: 'Teak', swatch: '#8E4A1F', isDark: true, bg: 'linear-gradient(175deg, #B5682F, #7E3E17 60%, #5F2C0E)', pit: 'radial-gradient(circle at 45% 72%, #8A4319 0%, #4B1F08 70%, #351404 100%)', edge: '#3E1A07' },
  brass: { label: 'Brass', swatch: '#C79A3A', isDark: false, bg: 'linear-gradient(175deg, #E6C065, #B68527 55%, #8A6115)', pit: 'radial-gradient(circle at 45% 72%, #B2822B 0%, #6E4A0E 70%, #4C3208 100%)', edge: '#573A09' },
  rose: { label: 'Rosewood', swatch: '#5E1F24', isDark: true, bg: 'linear-gradient(175deg, #8A3338, #5A1B22 60%, #3B0E14)', pit: 'radial-gradient(circle at 45% 72%, #61202A 0%, #2F0A10 70%, #1E0509 100%)', edge: '#24070B' },
  stone: { label: 'Stone', swatch: '#6B7078', isDark: true, bg: 'linear-gradient(175deg, #8F959E, #646A74 60%, #4A4F58)', pit: 'radial-gradient(circle at 45% 72%, #666C76 0%, #343940 70%, #25292F 100%)', edge: '#23272D' },
} as const;
type SkinId = keyof typeof SKINS;
const SKIN_IDS = Object.keys(SKINS) as SkinId[];
const SKIN_OPTIONS = SKIN_IDS.map((id) => ({ id, label: SKINS[id].label, swatch: SKINS[id].swatch, isDark: SKINS[id].isDark }));
const SEED = ['#F7E2B4', '#E9B95C', '#C9763A', '#F3EEE2', '#A9502C'];

/** Seeds lie where they fell: the same spot for the same seed every time */
const lie = (pit: number, k: number): React.CSSProperties => {
  const h = Math.sin((pit + 1) * 91.7 + (k + 1) * 47.3) * 10000;
  const f = h - Math.floor(h);
  const angle = k * 2.4 + pit;
  const far = k === 0 ? 5 : Math.min(27, 9 + Math.sqrt(k) * 7.2);
  return { left: `${50 + Math.cos(angle) * far}%`, top: `${50 + Math.sin(angle) * far * 0.92}%`, background: SEED[Math.floor(f * SEED.length)], rotate: `${f * 180}deg` };
};
const Seeds: React.FC<{ pit: number; n: number }> = React.memo(({ pit, n }) => <>{Array.from({ length: Math.min(n, 22) }, (_, k) => <i key={k} className="vt-seed" style={lie(pit, k)} />)}</>);
Seeds.displayName = 'Seeds';

export interface VamanaGameViewProps {
  state: VamanaState;
  playerName: (id: string) => string;
  myPlayerId?: string;
  canAct: boolean;
  botThinking?: boolean;
  hint?: VamanaAction | null;
  tools?: React.ReactNode;
  bare?: boolean;
  /** Told when the seeds are moving, so nobody plays into them */
  onBusy?: (busy: boolean) => void;
  onAction: (action: VamanaAction) => void;
}

/** How long a move takes to sow on screen */
export const sowMs = (state: VamanaState): number => {
  const n = state.last?.trace.length ?? 0;
  return n === 0 ? 0 : n * stepMs(n) + 420;
};
const stepMs = (n: number) => (n > 90 ? 45 : n > 45 ? 75 : n > 22 ? 105 : 150);

export const VamanaGameView: React.FC<VamanaGameViewProps> = ({ state, playerName, myPlayerId, canAct, botThinking = false, hint, tools, bare = false, onBusy, onAction }) => {
  const [skinId, setSkinId] = useBoardTheme<SkinId>('vt_vamana_board_v1', SKIN_IDS, 'teak');
  const skin = SKINS[skinId];
  const over = state.winnerPlayerId !== null || state.isDraw;
  const [show, setShow] = useState({ pits: state.pits, store: state.store, hand: 0, at: null as number | null, won: null as number | null });
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(onBusy);
  busyRef.current = onBusy;
  const seen = useRef(state);
  const table = useRef<HTMLDivElement>(null);
  const handEl = useRef<HTMLDivElement>(null);
  const flying = useRef<Animation[]>([]);
  /** The middle of a pit, or of a store when the number is negative */
  const placeOf = (p: number): { x: number; y: number } => {
    const box = table.current!;
    const el = box.querySelector<HTMLElement>(p < 0 ? `[data-heap="${p === -1 ? 0 : 1}"]` : `[data-pit="${p}"]`)!;
    const [a, b] = [el.getBoundingClientRect(), box.getBoundingClientRect()];
    return { x: a.left - b.left + a.width / 2, y: a.top - b.top + a.height / 2 };
  };
  /** Seeds that were won go over to their store */
  const carry = (pit: number, to: number, n: number, ms: number) => {
    const box = table.current;
    if (!box || still()) return;
    const [a, b] = [placeOf(pit), placeOf(to === 0 ? -1 : -2)];
    for (let i = 0; i < Math.min(9, n); i++) {
      const el = document.createElement('i');
      el.className = 'vt-seed vt-vm-fly';
      el.style.background = SEED[i % SEED.length]!;
      box.appendChild(el);
      const off = { x: Math.cos(i * 2.4) * 12, y: Math.sin(i * 2.4) * 10 };
      const at = (s: number, up: number) => `translate(${(a.x + (b.x - a.x) * s + off.x * (1 - s)).toFixed(1)}px, ${(a.y + (b.y - a.y) * s + off.y * (1 - s) - up).toFixed(1)}px) scale(${1 + up / 60})`;
      const way = el.animate([0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => ({ transform: at(t * t * (3 - 2 * t), Math.sin(Math.PI * t) * 30), offset: t })), { duration: ms, delay: i * 26, fill: 'both' });
      const done = () => el.remove();
      way.finished.then(done, done);
      setTimeout(done, ms + 800);
    }
  };

  // Every seed is dropped one at a time, for whoever played it
  useEffect(() => {
    const was = seen.current;
    seen.current = state;
    const last = state.last;
    const settled = { pits: state.pits, store: state.store, hand: 0, at: null, won: null };
    if (!last || state.moves !== was.moves + 1 || last.trace.length === 0) {
      setShow(settled);
      setBusy(false);
      busyRef.current?.(false);
      return undefined;
    }
    setBusy(true);
    busyRef.current?.(true);
    const pits = last.before.slice();
    const store: [number, number] = [...last.storeBefore];
    let hand = 0;
    let k = 0;
    const ms = stepMs(last.trace.length);
    let drops = 0;
    if (handEl.current && !still()) {
      // One movement over every pit it stops at, given to the browser in one piece
      const stops = last.trace.map(([, pit]) => placeOf(pit));
      const end = last.trace.length;
      const frames: Keyframe[] = [{ transform: `translate(${stops[0]!.x}px, ${stops[0]!.y}px)`, offset: 0 }];
      stops.forEach((s, i) => {
        const [kind] = last.trace[i]!;
        const prev = stops[Math.max(0, i - 1)]!;
        if (kind === 'take' || kind === 'four') { frames.push({ transform: `translate(${prev.x}px, ${prev.y}px)`, offset: (i + 1) / end }); stops[i] = prev; return; }
        frames.push({ transform: `translate(${(prev.x + s.x) / 2}px, ${(prev.y + s.y) / 2 - 12}px) scale(1.1)`, offset: (i + 0.42) / end, easing: 'ease-in' }, { transform: `translate(${s.x}px, ${s.y - 6}px)`, offset: (i + 0.88) / end }, { transform: `translate(${s.x}px, ${s.y}px)`, offset: (i + 1) / end });
      });
      flying.current = [handEl.current.animate(frames, { duration: ms * end, fill: 'both' })];
    }
    const timer = setInterval(() => {
      const t = last.trace[k++];
      if (!t) {
        clearInterval(timer);
        setTimeout(() => {
          setShow(settled);
          setBusy(false);
          busyRef.current?.(false);
        }, 320);
        return;
      }
      const [kind, pit, to] = t;
      let won: number | null = null;
      if (kind === 'lift') { hand = pits[pit]!; pits[pit] = 0; audioManager.playSfx('seed-lift'); }
      if (kind === 'drop') {
        hand--;
        if (pit < 0) store[pit === -1 ? 0 : 1]++;
        else pits[pit]!++;
        audioManager.playSfx('seed', 0.9 + (drops++ % 8) * 0.035);
      }
      if (kind === 'take' || kind === 'four') { carry(pit, to!, pits[pit]!, 420); store[to!] += pits[pit]!; pits[pit] = 0; won = pit; audioManager.playSfx('seed-take', kind === 'four' ? 1.12 : 1); }
      setShow({ pits: pits.slice(), store: [...store], hand, at: pit, won });
    }, ms);
    return () => { clearInterval(timer); flying.current.forEach((a) => a.cancel()); flying.current = []; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const mine: 0 | 1 = myPlayerId && state.playerOrder[1] === myPlayerId ? 1 : 0;
  const turnSide = vamanaSide(state, state.currentTurnPlayerId);
  const playable = useMemo(() => new Set(canAct && !busy && !over && !state.roundResult ? ownPits(state, turnSide) : []), [canAct, busy, over, state, turnSide]);

  // The next round starts by itself, dealt by whoever opens it
  const actRef = useRef(onAction);
  actRef.current = onAction;
  const deal = Boolean(state.roundResult) && canAct && !busy;
  useEffect(() => {
    if (!deal) return undefined;
    const t = setTimeout(() => actRef.current({ type: 'next' }), 2400);
    return () => clearTimeout(t);
  }, [deal]);

  const n = state.side;
  // Your row is nearest you and runs left to right. The far row runs back the other way.
  const near = Array.from({ length: n }, (_, i) => mine * n + i);
  const far = Array.from({ length: n }, (_, i) => (1 - mine) * n + (n - 1 - i));
  const pit = (p: number) => {
    const count = show.pits[p]!;
    const shut = state.closed.includes(p);
    const can = playable.has(p);
    return (
      <button
        key={p}
        type="button"
        data-pit={p}
        disabled={!can}
        onClick={() => onAction({ type: 'sow', pit: p })}
        aria-label={`${p < n === (mine === 0) ? 'Your' : 'Far'} pit ${(p % n) + 1}: ${shut ? 'closed' : `${count} seeds`}`}
        className={cn('vt-pit', can && 'vt-pit-can', show.at === p && 'vt-pit-at', show.won === p && 'vt-pit-won', shut && 'vt-pit-shut', hint?.type === 'sow' && hint.pit === p && 'vt-pit-hint')}
        style={{ background: skin.pit }}
      >
        {!shut && <Seeds pit={p} n={count} />}
        {!shut && <b className="vt-pit-count">{count}</b>}
      </button>
    );
  };
  const store = (who: 0 | 1, place: 'top' | 'me') => {
    const id = state.playerOrder[who];
    const live = !over && !busy && state.currentTurnPlayerId === id;
    return (
      <div className={cn('vt-vm-store', live && 'vt-vm-live')} data-place={place}>
        <span className="min-w-0 flex-1 truncate text-sm font-extrabold text-white">
          {playerName(id)}
          {botThinking && live && <span className="vt-thinking ml-2"><i /><i /><i /></span>}
        </span>
        <span className="vt-vm-heap" aria-hidden="true">{Array.from({ length: Math.min(12, Math.ceil(show.store[who] / 3)) }, (_, k) => <i key={k} className="vt-seed" style={{ position: 'static', background: SEED[(k * 3) % SEED.length] }} />)}</span>
        <span data-heap={who} className="ml-auto"><span key={show.store[who]} className="vt-heading vt-vm-num text-3xl font-extrabold tabular-nums text-white" aria-label={`${show.store[who]} seeds won`}>{show.store[who]}</span></span>
      </div>
    );
  };
  const last = state.last;
  const note = busy ? (show.hand > 0 ? `${show.hand} in hand` : '')
    : state.roundResult ? `${state.roundResult.winnerId ? `${playerName(state.roundResult.winnerId)} ${playerName(state.roundResult.winnerId) === 'You' ? 'win' : 'wins'} round ${state.round}` : `Round ${state.round} is level`}. Planting again`
    : over || bare ? ''
    : last?.again && canAct ? 'Your last seed fell in your store. Go again'
    : canAct ? 'Tap one of your pits' : '';

  return (
    <div ref={table} className="vt-vm">
      <div ref={handEl} className="vt-vm-hand" style={{ opacity: busy && show.hand > 0 ? 1 : 0 }} aria-hidden="true">{busy && <Seeds pit={3} n={Math.min(12, show.hand)} />}</div>
      {!bare && <BoardThemePills options={SKIN_OPTIONS} value={skinId} onChange={setSkinId} compact label="Board style" />}
      {store((1 - mine) as 0 | 1, 'top')}
      <div className="vt-vm-board" style={{ background: skin.bg, borderColor: skin.edge }} role="group" aria-label={state.rules === 'kalah' ? 'Kalah board' : 'Vamana Guntalu board'}>
        <div className="vt-vm-row">{far.map(pit)}</div>
        <div className="vt-vm-row">{near.map(pit)}</div>
      </div>
      {store(mine, 'me')}
      <p className="vt-duel-note" aria-live="polite">{note}</p>
      {!over && !bare && <div className="flex flex-wrap justify-center gap-2">{tools}<ResignButton show={myPlayerId === undefined || state.playerOrder.includes(myPlayerId)} onResign={() => onAction({ type: 'resign' })} /></div>}
    </div>
  );
};
