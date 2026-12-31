import React, { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Bot, Trophy } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import type { SnakeLadderAction, SnakeLadderState } from '@vinodam/game-snake-and-ladder';
import { Button, cn, Switch } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { BoardDice, Dice3D, THROW_MS, type Throw } from '../components/Dice3D';
import { StageOptions } from '../stage/GameStage';
import { Pawn } from './Pawn';
import { eachStep, travel, type Stop, type Travel } from './travel';
import { ladderSteps, snakeSpine, squareCentre } from './snake/geometry';
import { SnakeBoardArt } from './snake/SnakeBoardArt';
import { BOARD_THEMES, SNAKE_THEME_IDS, SNAKE_THEME_OPTIONS, type SnakeBoardThemeId } from './snake/themes';

const STEP_MS = 190;
const RUNG_MS = 100;
const SLIDE_MS = 27;
/** The size every pawn is laid out at, in hundredths of the board. Crowded ones are only drawn smaller. */
const FULL = 11;
/** How long a pawn you move yourself waits for your tap */
const TAP_WAIT_MS = 6000;

const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const shade = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * 0.42)).join(' ')})`;
};

/** A pawn standing on a point, drawn at this size */
const stopOn = ({ x, y }: { x: number; y: number }, size = FULL): Stop => ({ x: x - size / 2, y: y - size * 0.95, scale: size / FULL });

export interface SnakeLadderGameViewProps {
  state: SnakeLadderState;
  playerName: (id: string) => string;
  /** Leave out when everyone shares one device */
  myPlayerId?: string;
  canAct: boolean;
  onAction: (action: SnakeLadderAction) => void;
  onAnimatingChange?: (busy: boolean) => void;
}

export const SnakeLadderGameView: React.FC<SnakeLadderGameViewProps> = ({ state, playerName, myPlayerId, canAct, onAction, onAnimatingChange }) => {
  const [themeId, setThemeId] = useBoardTheme<SnakeBoardThemeId>('vt_snake_theme_v1', SNAKE_THEME_IDS, 'classic-vibrant');
  const [walkId, setWalkId] = useBoardTheme<'auto' | 'tap'>('vt_snake_walk_v1', ['auto', 'tap'], 'auto');
  const theme = BOARD_THEMES[themeId];

  // `shown` trails the real state: every roll, step, climb and slide is played out before the next one starts
  const [trailing, setShown] = useState(state);
  const [moving, setMoving] = useState<string | null>(null);
  const pawnEls = useRef(new Map<string, HTMLSpanElement>());
  const trip = useRef<Travel | null>(null);
  /** The die that is in the air, and whose it is */
  const [thrown, setThrown] = useState<(Throw & { by: string; down: boolean }) | null>(null);
  const [dice, setDice] = useState<Record<string, { value: number; tick: number }>>({});
  const [toast, setToast] = useState<{ text: string; tone: string; tick: number } | null>(null);
  const [goTo, setGoTo] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [asked, setAsked] = useState<number | null>(null);
  const tapped = useRef<(() => void) | null>(null);
  const queue = useRef<SnakeLadderState[]>([]);
  const lastQueued = useRef(state);
  const running = useRef(false);
  const epoch = useRef(0);
  const live = useRef({ onAnimatingChange, playerName, myPlayerId, walkId });
  live.current = { onAnimatingChange, playerName, myPlayerId, walkId };

  const sameTable = trailing.playerOrder.join() === state.playerOrder.join();
  const shown = sameTable ? trailing : state;

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    live.current.onAnimatingChange?.(true);
    const mine = epoch.current;
    const current = () => epoch.current === mine;
    // Let the page finish drawing before the first piece sets off
    await Promise.resolve();
    while (queue.current.length > 0 && current()) {
      const next = queue.current.shift()!;
      const e = next.event;
      // Far behind (slow phone, reconnect)? Catch up without replaying everything
      if (!e || queue.current.length > 3) {
        setShown(next);
        continue;
      }
      const you = live.current.myPlayerId ? e.playerId === live.current.myPlayerId : !e.playerId.startsWith('Bot');
      // Your own moves take their time; a table full of rivals keeps the game moving
      const pace = you ? 1 : next.playerOrder.length > 3 ? 0.5 : 0.75;
      audioManager.playSfx('dice');
      setDice((d) => ({ ...d, [e.playerId]: { value: e.dice, tick: (d[e.playerId]?.tick ?? 0) + 1 } }));
      const flight = THROW_MS * Math.max(0.7, pace);
      const own = e.playerId === (live.current.myPlayerId ?? next.playerOrder[0]);
      setThrown((was) => ({ by: e.playerId, value: e.dice, tick: (was?.tick ?? next.movesCount) + 1, ms: flight, down: false, from: own ? { x: 88, y: 108 } : { x: 14 + ((next.playerOrder.indexOf(e.playerId) * 23) % 74), y: -8 } }));
      await wait(flight);
      setThrown((was) => was && { ...was, down: true });
      if (!current()) break;
      if (e.path.length === 0) {
        audioManager.playSfx('error');
        setShown({ ...next, currentTurnPlayerId: e.playerId });
        await wait(900 * pace);
        if (!current()) break;
        setShown(next);
        continue;
      }
      if (you && live.current.walkId === 'tap') {
        setGoTo(e.path.at(-1)!);
        await Promise.race([new Promise<void>((done) => (tapped.current = done)), wait(TAP_WAIT_MS)]);
        tapped.current = null;
        if (!current()) break;
        setGoTo(null);
      }
      const pawn = pawnEls.current.get(e.playerId);
      const go = async (stops: Stop[], ms: number, hop: boolean, step?: (leg: number) => void) => {
        const quiet = step ? eachStep(stops.length - 1, ms, step) : () => {};
        const was = trip.current;
        trip.current = pawn ? travel(pawn, stops, { ms, hop }) : null;
        was?.release();
        await (trip.current?.done ?? wait(ms * (stops.length - 1)));
        if (!current()) quiet();
      };
      flushSync(() => setMoving(e.playerId));
      const from = placeRef.current().find((p) => p.pid === e.playerId)!.stop;
      const to = placeRef.current(next.positions).find((p) => p.pid === e.playerId)!.stop;
      const walk = e.path.map((sq) => stopOn(squareCentre(sq)));
      await go([from, ...(e.jump ? walk : [...walk.slice(0, -1), to])], STEP_MS * pace, true, (i) => audioManager.playSfx(e.path[i] === 100 ? 'winner' : 'counter-hop', 1 + i * 0.05));
      if (current() && e.jump) {
        const landed = e.path.at(-1)!;
        await wait(140 * pace);
        if (current()) {
          const up = e.jump.kind === 'ladder';
          setToast({ text: up ? `Up to ${e.jump.to}!` : `Snake! Down to ${e.jump.to}`, tone: up ? 'good' : 'foul', tick: next.movesCount });
          audioManager.playSfx(up ? 'ladder' : 'snake');
          const way = (up ? ladderSteps(landed, e.jump.to) : snakeSpine(landed, e.jump.to, 30).slice(1)).map((at) => stopOn(at));
          await go([walk.at(-1)!, ...way.slice(0, -1), to], (up ? RUNG_MS : SLIDE_MS) * pace, false);
          await wait(140 * pace);
        }
      }
      if (current()) flushSync(() => setShown(next));
      trip.current?.release();
      trip.current = null;
      if (!current()) break;
      setMoving(null);
      setShown(next);
      if (queue.current.length > 0) await wait(180);
    }
    if (!current()) return;
    running.current = false;
    setBusy(false);
    live.current.onAnimatingChange?.(false);
  }, []);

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
    tapped.current?.();
    trip.current?.release();
    trip.current = null;
    setAsked(null);
    setMoving(null);
    setToast(null);
    setGoTo(null);
    setShown(state);
    if (state.movesCount === 0) setDice({});
    setBusy(false);
    live.current.onAnimatingChange?.(false);
  }, [state, run]);

  useEffect(
    () => () => {
      epoch.current++;
      running.current = false;
    },
    [],
  );

  const over = Boolean(shown.winnerPlayerId);
  const turnId = shown.currentTurnPlayerId;
  // A tap already on its way to the server must not be sent twice
  const canRoll = canAct && !busy && !over && shown.movesCount === state.movesCount && asked !== state.movesCount;
  const roll = () => {
    audioManager.unlock();
    setAsked(state.movesCount);
    onAction({ type: 'roll' });
  };
  const rollRef = useRef(roll);
  rollRef.current = roll;
  // The server said no (or never answered): let the player try again
  useEffect(() => {
    if (asked === null) return undefined;
    const t = setTimeout(() => setAsked(null), 2500);
    return () => clearTimeout(t);
  }, [asked]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || (e.key !== ' ' && e.key !== 'Enter') || e.target instanceof HTMLButtonElement) return;
      if (goTo !== null) tapped.current?.();
      else if (canRoll) rollRef.current();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canRoll, goTo]);

  const lookOf = (pid: string) => {
    const bg = theme.pawnColors[state.playerOrder.indexOf(pid) % theme.pawnColors.length]!;
    return { bg, dark: shade(bg) };
  };

  /** Where every pawn stands. Pawns on one square move apart. */
  const placeAll = (positions = shown.positions) => {
    const spots = new Map<number, string[]>();
    for (const pid of shown.playerOrder) {
      const sq = positions[pid] ?? 0;
      spots.set(sq, [...(spots.get(sq) ?? []), pid]);
    }
    return shown.playerOrder.map((pid) => {
      const sq = positions[pid] ?? 0;
      const here = spots.get(sq)!;
      const i = here.indexOf(pid);
      // Pawns that have not started wait on the frame, just outside square 1
      if (sq === 0) return { pid, y: 102.5, stop: stopOn({ x: 1.5 + i * 5.4, y: 102.5 }, 8.6) };
      const at = squareCentre(sq);
      const spread = here.length === 1 ? 0 : (i - (here.length - 1) / 2) * (6.6 / Math.max(2, here.length - 1));
      return { pid, y: at.y, stop: stopOn({ x: at.x + spread, y: at.y + (here.length > 2 && i % 2 ? 1.8 : 0) }, here.length === 1 ? FULL : here.length < 4 ? 8.8 : 7.6) };
    });
  };
  const placeRef = useRef(placeAll);
  placeRef.current = placeAll;
  const pawns = placeAll();

  const dock = (pid: string, place: 'rival' | 'me', compact: boolean) => {
    const look = lookOf(pid);
    const active = turnId === pid && !over;
    const rollable = active && canRoll;
    const die = dice[pid];
    const size = compact ? 24 : 54;
    const sq = moving === pid ? null : (shown.positions[pid] ?? 0);
    return (
      <div key={pid} className={cn('vt-seat vt-seat-right', compact && 'vt-seat-compact', active && 'vt-seat-live')} data-place={place} style={{ '--seat': look.bg, '--seat-ink': look.dark } as React.CSSProperties}>
        <button
          type="button"
          className={cn('vt-dice', rollable && 'vt-dice-ready', asked !== null && active && 'vt-dice-shake')}
          style={{ width: size + (compact ? 6 : 16), height: size + (compact ? 6 : 16) }}
          disabled={!rollable}
          onClick={roll}
          aria-label={rollable ? 'Roll the dice' : `${playerName(pid)}'s dice${die ? `, last roll ${die.value}` : ''}`}
        >
          <span key={die?.tick ?? 0} className={cn('block transition-opacity duration-200', thrown?.by === pid && !thrown.down && 'vt-dice-away')}>
            <Dice3D value={die?.value ?? null} size={size} />
          </span>
        </button>
        <div className="vt-seat-info">
          <p className="flex items-center gap-1 truncate text-sm font-extrabold text-white">
            {shown.winnerPlayerId === pid ? <Trophy className="h-3.5 w-3.5 shrink-0 text-amber-300" aria-label="Winner" /> : pid.startsWith('Bot') && !compact && <Bot className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />}
            <span className="truncate">{pid === myPlayerId && playerName(pid) !== 'You' ? `${playerName(pid)} (you)` : playerName(pid)}</span>
          </p>
          <p className="flex items-center gap-1 truncate text-xs font-bold tabular-nums text-white/85">
            {compact && <span className="h-3 w-3 shrink-0 rounded-full border border-white/70" style={{ background: look.bg }} />}
            {compact ? sq || (sq === 0 ? 'Start' : '...') : sq === null ? 'Moving' : sq === 0 ? 'At the start' : `Square ${sq}`}
          </p>
        </div>
        {!compact && <span className="relative block h-10 w-8 shrink-0"><Pawn look={look} /></span>}
      </div>
    );
  };

  const e = shown.event;
  const who = (id: string) => (playerName(id) === 'You' ? 'You' : playerName(id));
  const message = over
    ? `${who(shown.winnerPlayerId!)} reached square 100!`
    : goTo !== null
      ? `Tap square ${goTo} to walk there`
      : canRoll
        ? e?.again && e.playerId === turnId ? 'A six! Roll again' : myPlayerId ? 'Tap your dice to roll' : `${who(turnId)}, tap your dice`
        : e && e.path.length === 0
          ? e.outcome === 'three-sixes' ? `Three sixes in a row. ${who(e.playerId)} lost the turn.` : e.outcome === 'needs-six' ? `${who(e.playerId)} rolled ${e.dice} and needs a 6 to start` : `${who(e.playerId)} rolled ${e.dice} and needs ${100 - e.from} or less`
          : busy ? '' : `${who(turnId)} to roll`;

  const viewerId = myPlayerId && state.playerOrder.includes(myPlayerId) ? myPlayerId : state.playerOrder[0]!;
  const start = state.playerOrder.indexOf(viewerId);
  const rivals = [...state.playerOrder.slice(start + 1), ...state.playerOrder.slice(0, start)];
  const target = goTo === null ? null : squareCentre(goTo);

  return (
    <div className="vt-table vt-table-ring">
      <BoardThemePills options={SNAKE_THEME_OPTIONS} value={themeId} onChange={setThemeId} label="Snakes and ladders board theme" className="vt-table-tools" />
      <StageOptions
        inline={
          <div className="vt-table-tools flex justify-center">
            <Button size="sm" variant="outline" aria-pressed={walkId === 'tap'} onClick={() => setWalkId(walkId === 'tap' ? 'auto' : 'tap')}>
              Pawn moves: {walkId === 'tap' ? 'when I tap' : 'by itself'}
            </Button>
          </div>
        }
      >
        <Switch label="Tap the square to move my own pawn" checked={walkId === 'tap'} onChange={(on) => setWalkId(on ? 'tap' : 'auto')} />
      </StageOptions>

      <div className="vt-table-rivals">{rivals.map((pid) => dock(pid, 'rival', rivals.length > 1))}</div>
      {dock(viewerId, 'me', false)}

      <div className="vt-table-board" style={{ background: theme.frame }}>
        <div className="vt-cq relative h-full w-full">
          <SnakeBoardArt ladders={state.ladders} snakes={state.snakes} theme={theme} />
          {target && (
            <button
              type="button"
              autoFocus
              aria-label={`Move to square ${goTo}`}
              className="vt-snake-target vt-target-pulse"
              style={{ left: `${target.x - 5}%`, top: `${target.y - 5}%` }}
              onClick={() => tapped.current?.()}
            />
          )}
          {pawns.map(({ pid, y, stop }) => (
            <span
              key={pid}
              ref={(el) => { if (el) pawnEls.current.set(pid, el); else pawnEls.current.delete(pid); }}
              className={cn('vt-pawn pointer-events-none', moving === null && canRoll && pid === turnId && 'vt-pawn-bob')}
              data-moving={moving === pid || undefined}
              role="img"
              aria-label={`${playerName(pid)}, ${(shown.positions[pid] ?? 0) === 0 ? 'at the start' : `square ${shown.positions[pid]}`}`}
              style={{
                width: `${FULL}cqw`,
                height: `${FULL * 1.3}cqw`,
                transform: `translate(${stop.x}cqw, ${stop.y}cqw) scale(${stop.scale})`,
                zIndex: moving === pid ? 60 : 10 + Math.round(y / 4),
              }}
            >
              <Pawn look={lookOf(pid)} lit={pid === turnId && !over} />
            </span>
          ))}
          <BoardDice roll={thrown} />
          {toast && <p key={toast.tick} className="vt-board-toast z-[70]" data-tone={toast.tone}>{toast.text}</p>}
        </div>
      </div>

      <p className="vt-table-note" role="status">{message}</p>
    </div>
  );
};
