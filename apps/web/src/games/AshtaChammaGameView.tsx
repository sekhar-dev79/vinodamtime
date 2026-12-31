import React, { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Bot, Trophy } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import {
  cellOf, goalOf, isGrace, shellsOf, throwName, turnCell, walk, WAITING,
  type AshtaChammaAction, type AshtaChammaState, type SeatId,
} from '@vinodam/game-ashta-chamma';
import { Button, cn, Switch } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { BoardShells, SHELL_MS, Shells, type ShellThrow } from '../components/Cowries';
import { StageOptions } from '../stage/GameStage';
import { AshtaBoardArt } from './ashta/AshtaBoardArt';
import { ASHTA_THEME_IDS, ASHTA_THEME_OPTIONS, ASHTA_THEMES, type AshtaThemeId } from './ashta/themes';
import { Pawn } from './Pawn';
import { eachStep, travel, type Stop, type Travel } from './travel';

const STEP_MS = 215;
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const shade = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * 0.42)).join(' ')})`;
};

export interface AshtaChammaGameViewProps {
  state: AshtaChammaState;
  playerName: (id: string) => string;
  /** Whose home is at the bottom. Leave empty when everyone shares one device. */
  myPlayerId?: string;
  canAct: boolean;
  onAction: (action: AshtaChammaAction) => void;
  onAnimatingChange?: (busy: boolean) => void;
  /** Only the board, for the lesson */
  bare?: boolean;
}

/** Pawns on one square stand in rows, smaller the more there are */
function fan(i: number, n: number): { dx: number; dy: number; scale: number } {
  if (n <= 1) return { dx: 0, dy: 0, scale: 1 };
  const cols = n <= 2 ? 2 : n <= 4 ? 2 : n <= 9 ? 3 : 4;
  const rows = Math.ceil(n / cols);
  const step = n <= 4 ? 0.4 : n <= 9 ? 0.29 : 0.22;
  const inRow = Math.min(cols, n - Math.floor(i / cols) * cols);
  return { dx: ((i % cols) - (inRow - 1) / 2) * step, dy: (Math.floor(i / cols) - (rows - 1) / 2) * step, scale: n <= 2 ? 0.86 : n <= 4 ? 0.74 : n <= 9 ? 0.56 : 0.44 };
}

export const AshtaChammaGameView: React.FC<AshtaChammaGameViewProps> = ({ state, playerName, myPlayerId, canAct, onAction, onAnimatingChange, bare = false }) => {
  const [themeId, setThemeId] = useBoardTheme<AshtaThemeId>('vt_ashta_board_v1', ASHTA_THEME_IDS, 'floor');
  const [autoId, setAutoId] = useBoardTheme<'on' | 'off'>('vt_ashta_auto_v1', ['on', 'off'], 'on');
  const [wayId, setWayId] = useBoardTheme<'on' | 'off'>('vt_ashta_way_v1', ['on', 'off'], 'on');
  const theme = ASHTA_THEMES[themeId];
  const { size } = state;

  // `shown` trails the real state: every throw, step and hit is played out before the next one starts
  const [trailing, setShown] = useState(state);
  const [moving, setMoving] = useState<string | null>(null);
  const [thrown, setThrown] = useState<(ShellThrow & { by: string; down: boolean }) | null>(null);
  const [plates, setPlates] = useState<Record<string, { mouths: boolean[]; value: number }>>({});
  const [toast, setToast] = useState<{ text: string; tone: string; tick: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState<number | null>(null);
  const els = useRef(new Map<string, HTMLButtonElement>());
  const trip = useRef<Travel | null>(null);
  const queue = useRef<AshtaChammaState[]>([]);
  const lastQueued = useRef(state);
  const running = useRef(false);
  const epoch = useRef(0);
  const onBusy = useRef(onAnimatingChange);
  onBusy.current = onAnimatingChange;

  const sameTable = trailing.playerOrder.join() === state.playerOrder.join() && trailing.size === size;
  const shown = sameTable ? trailing : state;
  const viewer = myPlayerId && state.playerOrder.includes(myPlayerId) ? myPlayerId : state.playerOrder[0]!;
  const viewSeat = state.seats[viewer]!;

  /* Where things stand, in hundredths of the board */
  const unit = 100 / (size + 0.24);
  const full = unit * 0.66;
  const pointOf = (pid: string, at: number, slot = 0): { x: number; y: number } => {
    const spot = (r: number, c: number) => ({ x: (c + 0.62) * unit, y: (r + 0.62) * unit });
    if (at === WAITING) {
      // In a row outside their own home square
      const [r, c] = turnCell(cellOf(size, state.seats[pid]!, 0), (4 - viewSeat) % 4, size);
      const mid = (size - 1) / 2;
      const [dr, dc] = [Math.sign(r - mid), Math.sign(c - mid)];
      const p = spot(r + dr * 0.62, c + dc * 0.62);
      const along = (slot - 1) * unit * 0.34;
      return { x: p.x + (dr ? along : 0), y: p.y + (dc ? along : 0) };
    }
    return spot(...turnCell(cellOf(size, state.seats[pid]!, at), (4 - viewSeat) % 4, size));
  };
  const stopAt = (x: number, y: number, scale = 1): Stop => ({ x: x - (full * scale) / 2, y: y - full * scale * 1.02, scale });
  const layOut = (pawns: AshtaChammaState['pawns']) => {
    const spots = new Map<string, number>();
    const all = state.playerOrder.flatMap((pid) => pawns[pid]!.map((at, index) => {
      const p = pointOf(pid, at, at === WAITING ? index : 0);
      const spot = `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      const slot = spots.get(spot) ?? 0;
      spots.set(spot, slot + 1);
      return { pid, index, at, p, spot, slot, key: `${pid}-${index}` };
    }));
    return all.map((t) => {
      const f = t.at === WAITING ? { dx: 0, dy: 0, scale: 0.5 } : fan(t.slot, spots.get(t.spot)!);
      return { ...t, stop: stopAt(t.p.x + f.dx * unit, t.p.y + f.dy * unit + full * 0.36 * f.scale, f.scale) };
    });
  };
  const live = useRef({ layOut, pointOf, stopAt, shown, playerName, viewer });
  live.current = { layOut, pointOf, stopAt, shown, playerName, viewer };

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    onBusy.current?.(true);
    const mine = epoch.current;
    const now = () => epoch.current === mine;
    await Promise.resolve();
    while (queue.current.length > 0 && now()) {
      const next = queue.current.shift()!;
      const e = next.event;
      if (!e || queue.current.length > 3) { setShown(next); continue; }
      const v = live.current;
      // A table full of rivals keeps the game moving; your own turns take their time
      const pace = e.playerId === v.viewer || next.playerOrder.length < 3 ? 1 : 0.72;
      if (e.kind === 'throw') {
        audioManager.playSfx('shells');
        const own = e.playerId === v.viewer;
        const seat = (next.seats[e.playerId]! - next.seats[v.viewer]! + 4) % 4;
        const from = own ? { x: 74, y: 108 } : [{ x: 74, y: 108 }, { x: 106, y: 40 }, { x: 30, y: -8 }, { x: -6, y: 60 }][seat]!;
        setThrown((was) => ({ by: e.playerId, mouths: e.mouths, tick: (was?.tick ?? next.movesCount) + 1, ms: SHELL_MS * pace, down: false, from }));
        await wait(SHELL_MS * pace);
        if (!now()) break;
        setPlates((p) => ({ ...p, [e.playerId]: { mouths: e.mouths, value: e.value } }));
        setThrown((was) => was && { ...was, down: true });
        const grace = isGrace(next.size, e.value);
        if (e.outcome === 'three-graces') { audioManager.playSfx('error'); setToast({ text: 'Three in a row. The turn is lost!', tone: 'foul', tick: next.movesCount }); }
        else if (grace) { audioManager.playSfx('ludo-six'); setToast({ text: `${throwName(next.size, e.value)}! ${e.value}`, tone: 'good', tick: next.movesCount }); }
        if (e.outcome !== 'move') {
          // Leave the shells in view long enough to count them
          setShown((prev) => ({ ...prev, event: e, movesCount: next.movesCount, value: e.value, phase: 'throw', movable: [] }));
          await wait((e.outcome === 'three-graces' ? 1100 : 760) * pace);
        } else await wait(grace ? 380 : 220);
        if (!now()) break;
        setShown(next);
        continue;
      }
      setShown((prev) => ({ ...prev, movable: [] }));
      let pawns = v.shown.pawns;
      const settle = (to: AshtaChammaState['pawns']) => { pawns = to; flushSync(() => setShown((prev) => ({ ...prev, pawns: to }))); };
      const send = async (pid: string, index: number, stops: Stop[], ms: number, step?: (leg: number) => void, to?: AshtaChammaState['pawns']) => {
        const key = `${pid}-${index}`;
        const el = els.current.get(key);
        flushSync(() => setMoving(key));
        const quiet = step ? eachStep(stops.length - 1, ms, step) : () => {};
        if (el) { trip.current = travel(el, stops, { ms, hop: true }); await trip.current.done; }
        if (now()) settle(to!); else quiet();
        trip.current?.release();
        trip.current = null;
      };
      for (const [k, pawn] of e.pawns.entries()) {
        const land = e.path.at(-1)!;
        const after = { ...pawns, [e.playerId]: pawns[e.playerId]!.map((at, i) => (i === pawn ? land : at)) };
        const start = v.layOut(pawns).find((t) => t.key === `${e.playerId}-${pawn}`)!.stop;
        // Everybody hit leaves first in this picture, so the pawn lands in the middle of the square
        const cleared = Object.fromEntries(Object.entries(after).map(([p, list]) => [p, list.map((at, i) => (e.captured.some((c) => c.playerId === p && c.pawn === i) ? WAITING : at))]));
        const end = v.layOut(cleared).find((t) => t.key === `${e.playerId}-${pawn}`)!.stop;
        const mid = e.path.slice(0, -1).map((at) => { const p = v.pointOf(e.playerId, at); return v.stopAt(p.x, p.y + full * 0.36); });
        const called = e.from === WAITING;
        if (called) audioManager.playSfx('ludo-out');
        await send(e.playerId, pawn, [start, ...mid, end], called ? 380 : STEP_MS * pace, called ? undefined : (i) => audioManager.playSfx('counter-hop', 1 + i * 0.05), after);
        if (!now()) break;
        if (k < e.pawns.length - 1) await wait(90);
      }
      if (!now()) break;
      if (e.captured.length > 0) {
        audioManager.playSfx('ludo-hit');
        const who = v.playerName(e.captured[0]!.playerId);
        setToast({ text: `${who === 'You' ? 'You are' : `${who} is`} hit!`, tone: e.captured[0]!.playerId === v.viewer ? 'foul' : 'good', tick: next.movesCount });
        for (const c of e.captured) {
          const from = v.layOut(pawns).find((t) => t.key === `${c.playerId}-${c.pawn}`)!.stop;
          const to = { ...pawns, [c.playerId]: pawns[c.playerId]!.map((at, i) => (i === c.pawn ? c.to : at)) };
          await send(c.playerId, c.pawn, [from, v.layOut(to).find((t) => t.key === `${c.playerId}-${c.pawn}`)!.stop], 520, undefined, to);
          if (!now()) break;
        }
        await wait(160);
      } else if (e.home) { audioManager.playSfx('ludo-home'); await wait(420); }
      if (!now()) break;
      setMoving(null);
      setShown(next);
      if (queue.current.length > 0) await wait(150);
    }
    if (!now()) return;
    running.current = false;
    setBusy(false);
    onBusy.current?.(false);
  }, [full]);

  useEffect(() => {
    const prev = lastQueued.current;
    if (state === prev) return;
    lastQueued.current = state;
    if (state.movesCount === prev.movesCount + 1) {
      queue.current.push(state);
      setAsked(null);
      void run();
      return;
    }
    if (state.movesCount === prev.movesCount && state.movesCount > 0) return;
    // New match, or we missed some moves: show the position as it is
    epoch.current++;
    queue.current = [];
    running.current = false;
    trip.current?.release();
    trip.current = null;
    setAsked(null);
    setMoving(null);
    setToast(null);
    setShown(state);
    if (state.movesCount === 0) setPlates({});
    setBusy(false);
    onBusy.current?.(false);
  }, [state, run]);
  useEffect(() => () => { epoch.current++; running.current = false; }, []);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 1500);
    return () => clearTimeout(t);
  }, [toast]);

  const over = Boolean(shown.winnerPlayerId);
  const turnId = shown.currentTurnPlayerId;
  const ready = canAct && !busy && !over && shown.movesCount === state.movesCount && asked !== state.movesCount;
  const canThrow = ready && shown.phase === 'throw';
  const canMove = ready && shown.phase === 'move';
  const act = (a: AshtaChammaAction) => { audioManager.unlock(); setAsked(state.movesCount); onAction(a); };
  const actRef = useRef(act);
  actRef.current = act;
  useEffect(() => {
    if (asked === null) return undefined;
    const t = setTimeout(() => setAsked(null), 2500);
    return () => clearTimeout(t);
  }, [asked]);

  const choices = canMove ? shown.movable.map((index) => {
    const from = shown.pawns[turnId]![index]!;
    const path = walk(shown, turnId, index, shown.value!)!;
    return { index, from, at: pointOf(turnId, from, from === WAITING ? index : 0), dest: pointOf(turnId, path.at(-1)!) };
  }) : [];
  const only = choices.length > 0 && choices.every((c) => c.from === choices[0]!.from) ? choices[0]!.index : null;
  useEffect(() => {
    if (only === null || autoId === 'off') return undefined;
    const t = setTimeout(() => actRef.current({ type: 'move', pawn: only }), 420);
    return () => clearTimeout(t);
  }, [only, autoId, shown.movesCount]);
  useEffect(() => {
    if (bare) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.key === ' ' || e.key === 'Enter') && canThrow && !(e.target instanceof HTMLButtonElement)) { e.preventDefault(); actRef.current({ type: 'throw' }); }
      const pick = choices.find((c) => String(c.index + 1) === e.key);
      if (pick) actRef.current({ type: 'move', pawn: pick.index });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  /** A tap goes to the nearest pawn that can move, or to the square it would reach */
  const tapBoard = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!choices.length) return;
    const box = e.currentTarget.getBoundingClientRect();
    const [x, y] = [((e.clientX - box.left) / box.width) * 100, ((e.clientY - box.top) / box.height) * 100];
    const best = choices.map((c) => ({ index: c.index, d: Math.min(Math.hypot(c.at.x - x, c.at.y - y), Math.hypot(c.dest.x - x, c.dest.y - y) + unit * 0.1) })).sort((a, b) => a.d - b.d)[0]!;
    if (best.d < unit * 0.85) act({ type: 'move', pawn: best.index });
  };

  const colorOf = (pid: string) => theme.pawns[state.seats[pid]!];
  const lookOf = (pid: string) => ({ bg: colorOf(pid), dark: shade(colorOf(pid)) });
  const goal = goalOf(size);
  const shells = shellsOf(size);

  const dock = (pid: string, place: 'rival' | 'me', compact: boolean) => {
    const look = lookOf(pid);
    const active = turnId === pid && !over;
    const rollable = active && canThrow;
    const plate = plates[pid];
    const away = thrown?.by === pid && !thrown.down;
    const home = shown.pawns[pid]!.filter((x) => x === goal).length;
    const s = compact ? 9 : shells > 4 ? 15 : 19;
    return (
      <div key={pid} className={cn('vt-seat vt-seat-right', compact && 'vt-seat-compact', active && 'vt-seat-live')} data-place={place} style={{ '--seat': look.bg, '--seat-ink': look.dark } as React.CSSProperties}>
        <button
          type="button"
          className={cn('vt-dice vt-shells-btn', rollable && 'vt-dice-ready', asked !== null && active && shown.phase === 'throw' && 'vt-dice-shake')}
          style={{ width: compact ? 38 : 78, height: compact ? 40 : 70, padding: compact ? 3 : undefined }}
          disabled={!rollable}
          onClick={() => act({ type: 'throw' })}
          aria-label={rollable ? 'Throw the shells' : `${playerName(pid)}'s shells${plate ? `, last throw ${plate.value}` : ''}`}
        >
          <span className={cn('block transition-opacity duration-200', away && 'vt-dice-away')}><Shells mouths={plate?.mouths ?? null} count={shells} size={s} /></span>
        </button>
        <div className="vt-seat-info">
          <p className="flex items-center gap-1 truncate text-sm font-extrabold text-white">
            {shown.winnerPlayerId === pid ? <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-label="Winner" /> : pid.startsWith('Bot') && !compact && <Bot className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />}
            <span className="truncate">{pid === myPlayerId && playerName(pid) !== 'You' ? `${playerName(pid)} (you)` : playerName(pid)}</span>
            {plate && !away && !compact && <span className="ml-1 shrink-0 rounded-md bg-black/35 px-1.5 tabular-nums">{plate.value}</span>}
          </p>
          <p className="vt-seat-pips" aria-label={`${home} of ${shown.pawns[pid]!.length} home`}>
            {shown.pawns[pid]!.map((_, i) => <span key={i} className={cn('vt-seat-pip', i < home && 'vt-seat-pip-on')} />)}
            {!compact && shown.inner === 'after-hit' && !over && <span className="ml-1 text-xs font-bold text-white/85">{shown.hits[pid] ? 'may go in' : 'needs a hit'}</span>}
          </p>
        </div>
        {!compact && <span className="relative block h-10 w-8 shrink-0"><Pawn look={look} /></span>}
      </div>
    );
  };

  const e = shown.event;
  const name = (id: string) => playerName(id);
  const message = over
    ? `${name(shown.winnerPlayerId!)} ${name(shown.winnerPlayerId!) === 'You' ? 'have' : 'has'} everyone in the middle!`
    : canThrow
      ? e?.kind === 'move' && e.playerId === turnId && e.again ? (e.captured.length ? 'A hit! Throw again' : 'Throw again') : myPlayerId ? 'Tap your shells to throw' : `${name(turnId)}, tap your shells`
      : canMove
        ? `${throwName(size, shown.value!)}${isGrace(size, shown.value!) ? `, ${shown.value}` : ''}: tap a pawn`
        : e?.kind === 'throw' && e.outcome === 'no-move' ? `${name(e.playerId)} threw ${e.value}. No pawn can use it.`
          : e?.kind === 'move' && e.round && !busy ? `${name(e.playerId)} went past the way in. Hit somebody first.`
            : busy ? '' : `${name(turnId)} to throw`;
  const at = state.playerOrder.indexOf(viewer);
  const rivals = [...state.playerOrder.slice(at + 1), ...state.playerOrder.slice(0, at)];
  const seated = state.playerOrder.map((pid) => ({ seat: state.seats[pid]!, color: colorOf(pid) }));

  const board = (
    <div className={bare ? 'relative mx-auto aspect-square w-full rounded-2xl p-[2.2%]' : 'vt-table-board'} style={{ background: theme.frame }}>
      <div className="vt-cq relative h-full w-full" onClick={tapBoard}>
        <AshtaBoardArt size={size} theme={theme} viewer={viewSeat} seated={seated} live={over ? null : (state.seats[turnId] as SeatId)} way={wayId === 'on'} />
        {choices.map((c) => <span key={c.index} className="vt-ludo-dest" style={{ left: `${c.dest.x}%`, top: `${c.dest.y}%`, width: `${unit * 0.8}%`, borderColor: lookOf(turnId).dark }} />)}
        {layOut(shown.pawns).map(({ pid, index, at: pos, key, p, stop }) => {
          const lit = canMove && pid === turnId && shown.movable.includes(index);
          return (
            <button
              key={key}
              ref={(el) => { if (el) els.current.set(key, el); else els.current.delete(key); }}
              type="button"
              disabled={!lit}
              onClick={(ev) => { if (ev.detail !== 0) return; ev.stopPropagation(); act({ type: 'move', pawn: index }); }}
              aria-label={`${playerName(pid)}, pawn ${index + 1}${pos === WAITING ? ', waiting' : pos === goal ? ', in the middle' : ''}${lit ? ', can move' : ''}`}
              className={cn('vt-pawn', lit && 'vt-pawn-lit vt-pawn-bob')}
              data-moving={moving === key || undefined}
              style={{ width: `${full}cqw`, height: `${full * 1.3}cqw`, transform: `translate(${stop.x}cqw, ${stop.y}cqw) scale(${stop.scale})`, zIndex: moving === key ? 60 : lit ? 50 : 10 + Math.round(p.y / 4) }}
            >
              <Pawn look={lookOf(pid)} lit={lit} />
            </button>
          );
        })}
        <BoardShells roll={thrown} />
        {toast && <p key={toast.tick} className="vt-board-toast z-[90]" data-tone={toast.tone}>{toast.text}</p>}
      </div>
    </div>
  );
  if (bare) return board;
  return (
    <div className="vt-table vt-table-ring">
      <BoardThemePills options={ASHTA_THEME_OPTIONS} value={themeId} onChange={setThemeId} label="Ashta Chamma board" className="vt-table-tools" />
      <StageOptions
        inline={<div className="vt-table-tools flex justify-center"><Button size="sm" variant="outline" aria-pressed={autoId === 'on'} onClick={() => setAutoId(autoId === 'on' ? 'off' : 'on')}>Auto-move: {autoId}</Button></div>}
      >
        <Switch label="Move by itself when there is only one choice" checked={autoId === 'on'} onChange={(on) => setAutoId(on ? 'on' : 'off')} />
        <Switch label="Show the way on the board" checked={wayId === 'on'} onChange={(on) => setWayId(on ? 'on' : 'off')} />
      </StageOptions>
      <div className="vt-table-rivals">{rivals.map((pid) => dock(pid, 'rival', rivals.length > 1))}</div>
      {dock(viewer, 'me', false)}
      {board}
      <p className="vt-table-note" role="status">{message}</p>
    </div>
  );
};
