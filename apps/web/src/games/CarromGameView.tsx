import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bot, ChevronLeft, ChevronRight, Crown } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import {
  CARROM_BASELINE_MAX, CARROM_BASELINE_MIN, CARROM_BASELINE_Y, CARROM_FRICTION, CARROM_FRAMES_PER_SECOND,
  FREESTYLE_POINTS, nearestLegalBaseline, seatToBoard, simulateCarromShot,
  type CarromAction, type CarromSeat, type CarromShotFrame, type CarromState,
} from '@vinodam/game-carrom';
import { Button, cn } from '@vinodam/ui';
import { useBoardTheme } from '../components/BoardThemePills';
import { StageOptions } from '../stage/GameStage';
import { StageOption } from '../stage/StageOption';
import { DROP_MS, drawTable, PUFF_MS, TRAIL_MS, type Drop, type Puff, type Sprites, type TableScene, type TrailPoint } from './carrom/drawTable';
import { paintBoard, paintCoin, paintStriker } from './carrom/paint';
import { BOARD_SKINS, COIN_SKINS, STRIKER_SKINS } from './carrom/skins';

export interface CarromGameViewProps {
  state: CarromState;
  playerName: (id: string) => string;
  /** Whose side is at the bottom. Leave empty on a shared device: the board turns to whoever shoots. */
  myPlayerId?: string;
  canAct: boolean;
  onAnimatingChange?: (busy: boolean) => void;
  onAction: (action: CarromAction) => void;
}

type Guide = 'full' | 'short' | 'off';
const GUIDES: ReadonlyArray<{ id: Guide; label: string }> = [
  { id: 'full', label: 'Full' },
  { id: 'short', label: 'Short' },
  { id: 'off', label: 'Off' },
];
/** Pull distance in board widths: below the first nothing fires, the second is full power */
const PULL_MIN = 3;
const PULL_FULL = 36;
/** A touch this close to the striker takes hold of it, so finger, striker and aim stay in one line */
const GRAB = 9;
/** A finger that has not moved this far is a tap, not a pull */
const TAP = 2;

interface Aim {
  angle: number;
  power: number;
}

const seatTurn = (seat: CarromSeat) => (-seat * Math.PI) / 2;
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);

export const CarromGameView: React.FC<CarromGameViewProps> = ({ state, playerName, myPlayerId, canAct, onAnimatingChange, onAction }) => {
  const [boardId, setBoardId] = useBoardTheme('vt_carrom_board', BOARD_SKINS.map((b) => b.id), 'classic-teak');
  const [strikerId, setStrikerId] = useBoardTheme('vt_carrom_striker', STRIKER_SKINS.map((b) => b.id), 'ocean-pearl');
  const [coinId, setCoinId] = useBoardTheme('vt_carrom_coins', COIN_SKINS.map((b) => b.id), 'turned-wood');
  const [guide, setGuide] = useBoardTheme<Guide>('vt_carrom_guide', ['full', 'short', 'off'], 'full');
  const boardSkin = BOARD_SKINS.find((b) => b.id === boardId)!;
  const strikerSkin = STRIKER_SKINS.find((s) => s.id === strikerId)!;
  const coinSkin = COIN_SKINS.find((c) => c.id === coinId)!;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [size, setSize] = useState(0);

  // The table on screen trails the real state while shots play out
  const [shown, setShown] = useState(state);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [slide, setSlide] = useState(50);
  const [aim, setAim] = useState<Aim | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: string; tick: number } | null>(null);
  const queue = useRef<CarromState[]>([]);
  const lastSeen = useRef(state);
  const epoch = useRef(0);
  const running = useRef(false);
  const mineRef = useRef(false);
  const onAnimatingRef = useRef(onAnimatingChange);
  onAnimatingRef.current = onAnimatingChange;

  const mySeat = myPlayerId ? state.seats[myPlayerId] : undefined;
  const turnId = shown.currentTurnPlayerId;
  const turnSeat = shown.seats[turnId] ?? 0;
  const viewSeat: CarromSeat = mySeat ?? turnSeat;
  const over = Boolean(shown.winnerPlayerId);
  const ready = canAct && !busy && !sent && !over && shown === state;
  const strikerX = useMemo(() => nearestLegalBaseline(shown.coins, turnSeat, slide), [shown.coins, turnSeat, slide]);

  /** What the animation wants on the table right now, if a shot is playing */
  const live = useRef<{ coins: TableScene['coins']; striker: TableScene['striker']; aim: TableScene['aim'] } | null>(null);
  const puffs = useRef<Puff[]>([]);
  const drops = useRef<Drop[]>([]);
  const trail = useRef<TrailPoint[]>([]);
  const turnAngle = useRef(seatTurn(viewSeat));

  const sprites = useMemo<Sprites | null>(() => {
    if (!size) return null;
    const dark = Boolean(boardSkin.isDark);
    return {
      board: paintBoard(boardSkin, size),
      white: paintCoin('white', coinSkin, dark, size),
      black: paintCoin('black', coinSkin, dark, size),
      queen: paintCoin('queen', coinSkin, dark, size),
      striker: paintStriker(strikerSkin, size),
    };
  }, [size, boardSkin, coinSkin, strikerSkin]);

  /** The slider knob is the striker itself */
  const thumb = useMemo(() => `url(${paintStriker(strikerSkin, 1600).toDataURL()}) center / 130% no-repeat`, [strikerSkin]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const measure = () => {
      const px = Math.min(1500, Math.round(canvas.clientWidth * Math.min(2.5, window.devicePixelRatio || 1)));
      if (px > 0) setSize(px);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  const sceneRef = useRef<() => void>(() => {});
  sceneRef.current = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx || !sprites) return;
    const now = performance.now();
    puffs.current = puffs.current.filter((p) => now - p.born < PUFF_MS);
    drops.current = drops.current.filter((d) => now - d.born < DROP_MS);
    trail.current = trail.current.filter((p) => now - p.born < TRAIL_MS);
    const l = live.current;
    const [sx, sy] = seatToBoard(turnSeat, strikerX, CARROM_BASELINE_Y);
    drawTable(ctx, sprites.board.width, sprites, {
      coins: l?.coins ?? shown.coins.map((c) => ({ kind: c.kind, x: c.x, y: c.y, hidden: c.pocketed })),
      striker: l ? l.striker : over ? null : { x: sx, y: sy },
      aim: l ? l.aim : aim && ready ? { seat: turnSeat, baselineX: strikerX, angleRad: aim.angle, power: aim.power, coins: shown.coins, guide } : null,
      turn: turnAngle.current,
      puffs: puffs.current,
      drops: drops.current,
      trail: trail.current,
      trailColor: strikerSkin.trail,
      ready: ready && !l,
      now,
    });
  };

  // One painter for everything: shots, the ready pulse, and still frames after a change
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      sceneRef.current();
      if (busy || ready || puffs.current.length > 0) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [busy, ready, sprites, shown, aim, strikerX, guide, over]);

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    onAnimatingRef.current?.(true);
    const mine = epoch.current;
    const alive = () => epoch.current === mine;
    const animate = (ms: number, draw: (t: number) => void) =>
      new Promise<void>((done) => {
        const from = performance.now();
        const step = (now: number) => {
          const t = ms <= 0 ? 1 : Math.min(1, Math.max(0, (now - from) / ms));
          if (!alive()) return done();
          draw(t);
          if (t < 1) requestAnimationFrame(step);
          else done();
        };
        requestAnimationFrame(step);
      });

    let before = shownRef.current;
    while (queue.current.length > 0 && alive()) {
      const next = queue.current.shift()!;
      const last = next.lastShot;
      if (last && next.shotsCount === before.shotsCount + 1) {
        const { seat, shot } = last;
        const still = before.coins.map((c) => ({ kind: c.kind, x: c.x, y: c.y, hidden: c.pocketed }));
        const [ox, oy] = seatToBoard(seat, shot.baselineX, CARROM_BASELINE_Y);
        if (!mineRef.current) {
          // Everyone sees rivals set up: slide along the line, take aim, draw back
          const from = 50;
          await animate(420 + Math.abs(shot.baselineX - from) * 7, (t) => {
            const [x, y] = seatToBoard(seat, from + (shot.baselineX - from) * easeInOut(t), CARROM_BASELINE_Y);
            live.current = { coins: still, striker: { x, y }, aim: null };
          });
          const sway = (shot.baselineX > 50 ? -1 : 1) * 0.16;
          await animate(620, (t) => {
            live.current = {
              coins: still,
              striker: { x: ox, y: oy },
              aim: { seat, baselineX: shot.baselineX, angleRad: shot.angleRad + sway * (1 - easeInOut(Math.min(1, t * 1.5))), power: shot.power * easeInOut(t), coins: before.coins, guide: 'short' },
            };
          });
        }
        if (!alive()) return;
        mineRef.current = false;

        const sim = simulateCarromShot(before.coins, seat, shot, { friction: CARROM_FRICTION[next.boardSpeed], recordFrames: true });
        await playShot(sim.frames, before.coins, animate, live, puffs, drops, trail);
        if (!alive()) return;

        const settled = next.coins.map((c) => ({ kind: c.kind, x: c.x, y: c.y, hidden: c.pocketed, id: c.id }));
        if (last.tone === 'foul') audioManager.playCarromFoul();
        else if (last.tone === 'queen') audioManager.playCarromQueen();
        if (last.tone !== 'plain') setToast({ text: next.lastEvent, tone: last.tone, tick: next.shotsCount });
        if (last.returned.length > 0) {
          await animate(420, (t) => {
            live.current = {
              coins: settled.map((c) => (last.returned.includes(c.id) ? { ...c, scale: 1 + (1 - t) * 1.1 } : c)),
              striker: null,
              aim: null,
            };
          });
          audioManager.playCarromHit(0.35);
        } else {
          live.current = { coins: settled, striker: null, aim: null };
          await animate(last.tone === 'plain' ? 120 : 320, () => {});
        }
        if (!alive()) return;
        // On a shared phone the board turns to the next shooter
        const from = turnAngle.current;
        const to = seatTurn(mySeat ?? next.seats[next.currentTurnPlayerId]!);
        const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
        if (Math.abs(delta) > 0.01 && !next.winnerPlayerId) {
          await animate(620, (t) => {
            turnAngle.current = from + delta * easeInOut(t);
          });
        }
      }
      before = next;
      shownRef.current = next;
      live.current = null;
      setShown(next);
      setSlide(50);
    }
    if (!alive()) return;
    running.current = false;
    setBusy(false);
    onAnimatingRef.current?.(false);
  }, [mySeat]);

  const shownRef = useRef(state);
  useEffect(() => {
    const prev = lastSeen.current;
    if (state === prev) return;
    lastSeen.current = state;
    setSent(false);
    setAim(null);
    if (state.shotsCount === prev.shotsCount + 1) {
      queue.current.push(state);
      void run();
      return;
    }
    // New board, or missed shots after a reconnect: show the position as it is
    epoch.current++;
    running.current = false;
    queue.current = [];
    live.current = null;
    mineRef.current = false;
    shownRef.current = state;
    turnAngle.current = seatTurn(mySeat ?? state.seats[state.currentTurnPlayerId]!);
    setShown(state);
    setSlide(50);
    setToast(null);
    setBusy(false);
    onAnimatingRef.current?.(false);
  }, [state, run, mySeat]);
  useEffect(() => () => void epoch.current++, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 1900);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    if (!sent) return undefined;
    const t = setTimeout(() => setSent(false), 2500);
    return () => clearTimeout(t);
  }, [sent]);

  const shoot = (a: Aim) => {
    mineRef.current = true;
    setSent(true);
    setAim(null);
    onAction({ type: 'shoot', baselineX: strikerX, angleRad: a.angle, power: a.power });
  };

  /* --- Pull back from the striker or anywhere on the board, in any direction; the striker goes the other way --- */
  const pull = useRef<{ id: number; x: number; y: number; downX: number; downY: number; moved: boolean } | null>(null);
  const boardPoint = (e: React.PointerEvent) => {
    const box = canvasRef.current!.getBoundingClientRect();
    return { x: ((e.clientX - box.left) / box.width) * 100, y: ((e.clientY - box.top) / box.height) * 100 };
  };
  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!ready || pull.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const p = boardPoint(e);
    const held = Math.hypot(p.x - strikerX, p.y - CARROM_BASELINE_Y) < GRAB;
    pull.current = { id: e.pointerId, x: held ? strikerX : p.x, y: held ? CARROM_BASELINE_Y : p.y, downX: p.x, downY: p.y, moved: false };
  };
  const readPull = (e: React.PointerEvent): Aim | null => {
    const start = pull.current;
    if (!start || start.id !== e.pointerId) return null;
    const p = boardPoint(e);
    if (!start.moved && Math.hypot(p.x - start.downX, p.y - start.downY) < TAP) return null;
    start.moved = true;
    const dx = start.x - p.x;
    const dy = start.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < PULL_MIN) return null;
    // Where the screen ends early in this direction, full power comes sooner
    const box = canvasRef.current!.getBoundingClientRect();
    const unit = box.width / 100;
    const room = (from: number, step: number, end: number) => (step > 0 ? (end - from) / step : step < 0 ? -from / step : Infinity);
    const toEdge = Math.min(room(box.left + start.x * unit, -dx / d, window.innerWidth), room(box.top + start.y * unit, -dy / d, window.innerHeight)) / unit;
    const full = Math.max(14, Math.min(PULL_FULL, toEdge * 0.9));
    return { angle: Math.atan2(dy, dx), power: Math.min(1, (d - PULL_MIN) / (full - PULL_MIN)) };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pull.current?.id === e.pointerId) setAim(readPull(e));
  };
  const onPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pull.current?.id !== e.pointerId) return;
    const a = readPull(e);
    pull.current = null;
    if (a && ready) shoot(a);
    else setAim(null);
  };

  /** One small step along the line, past any coin in the way */
  const strikerXRef = useRef(strikerX);
  strikerXRef.current = strikerX;
  const nudge = (step: number) => {
    const from = strikerXRef.current;
    for (let to = from + step; to > CARROM_BASELINE_MIN - 1 && to < CARROM_BASELINE_MAX + 1; to += step) {
      const spot = nearestLegalBaseline(shown.coins, turnSeat, to);
      if ((spot - from) * step > 0) {
        strikerXRef.current = spot;
        setSlide(spot);
        return;
      }
    }
  };
  const nudgeRef = useRef(nudge);
  nudgeRef.current = nudge;
  const hold = useRef<ReturnType<typeof setTimeout>>();
  const letGo = () => clearTimeout(hold.current);
  useEffect(() => letGo, [ready]);
  const nudgeButton = (step: number, label: string, icon: React.ReactNode) => (
    <button
      type="button"
      className="vt-slider-step"
      aria-label={label}
      disabled={!ready}
      onPointerDown={() => {
        const again = (wait: number) => {
          nudgeRef.current(step);
          hold.current = setTimeout(() => again(55), wait);
        };
        letGo();
        again(320);
      }}
      onPointerUp={letGo}
      onPointerLeave={letGo}
      onPointerCancel={letGo}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => e.detail === 0 && nudge(step)}
    >
      {icon}
    </button>
  );

  /* --- Keyboard: left and right slide, A and D aim, W and S set power, Space shoots --- */
  useEffect(() => {
    if (!ready) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const cur = aim ?? { angle: -Math.PI / 2, power: 0.5 };
      const fine = e.shiftKey ? 0.2 : 1;
      const key = e.key.toLowerCase();
      if (key === 'a' || key === 'd') setAim({ ...cur, angle: cur.angle + (key === 'a' ? -1 : 1) * 0.03 * fine });
      else if (key === 'w' || key === 's') setAim({ ...cur, power: Math.max(0.05, Math.min(1, cur.power + (key === 'w' ? 0.04 : -0.04) * fine)) });
      else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !(e.target instanceof HTMLInputElement)) nudge((e.key === 'ArrowLeft' ? -1 : 1) * fine);
      else if (e.key === 'Escape' && aim) setAim(null);
      else if (e.key === ' ' && aim && !pull.current && !(e.target instanceof HTMLButtonElement)) shoot(aim);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const free = shown.gameStyle === 'freestyle';
  const seatCard = (pid: string, compact: boolean, place = 'rival') => {
    const side = shown.sides[pid]!;
    const score = shown.scores[pid] ?? 0;
    const color = side === 'white' ? coinSkin.white : coinSkin.black;
    const live = turnId === pid && !over;
    return (
      <div
        key={pid}
        className={cn('vt-seat', compact && 'vt-seat-compact', live && 'vt-seat-live')}
        data-place={place}
        style={{ '--seat': '#E8A33D', '--seat-ink': '#5b3706' } as React.CSSProperties}
      >
        {!free && (
          <span
            className={cn('shrink-0 rounded-full border-2 border-white/70', compact ? 'h-7 w-7' : 'h-9 w-9')}
            style={{ background: `radial-gradient(circle at 35% 30%, ${color[0]}, ${color[1]} 65%, ${color[2]})` }}
            role="img"
            aria-label={`${side} coins`}
          />
        )}
        <div className="vt-seat-info">
          <p className="flex items-center gap-1 text-sm font-extrabold text-white">
            {pid.startsWith('Bot') && !compact && <Bot className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />}
            <span className="truncate">{playerName(pid)}</span>
            {shown.queenOwner === pid && <Crown className="h-4 w-4 shrink-0 text-rose-400" aria-label="Has the queen" />}
            {(shown.dues[pid] ?? 0) > 0 && !compact && <span className="shrink-0 text-xs font-bold text-amber-200">owes {shown.dues[pid]}</span>}
          </p>
          {free ? (
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/40" role="img" aria-label={`${score} of ${shown.targetScore} points`}>
              <div className="h-full rounded-full bg-amber-400 transition-[width] duration-500" style={{ width: `${Math.min(100, (score / shown.targetScore) * 100)}%` }} />
            </div>
          ) : (
            !compact && (
              <p className="vt-seat-pips" aria-label={`${score} of 9 coins down`}>
                {Array.from({ length: 9 }, (_, i) => (
                  <span key={i} className={cn('vt-seat-pip', i < score && 'vt-seat-pip-on')} />
                ))}
              </p>
            )
          )}
        </div>
        <span className={cn('vt-heading shrink-0 pr-2 font-extrabold tabular-nums text-white', compact ? 'text-base' : 'text-2xl')}>
          {score}
          {free && !compact && <span className="text-sm text-white/70">/{shown.targetScore}</span>}
        </span>
      </div>
    );
  };

  const meId = myPlayerId ?? turnId;
  const rivals = state.playerOrder
    .filter((p) => p !== meId)
    .sort((a, b) => ((state.seats[a]! - viewSeat + 4) % 4) - ((state.seats[b]! - viewSeat + 4) % 4));

  const note = over
    ? `${playerName(shown.winnerPlayerId!)} ${playerName(shown.winnerPlayerId!) === 'You' ? 'win' : 'wins'}`
    : aim && ready
      ? `Power ${Math.round(aim.power * 100)}%. Let go to shoot.`
      : ready
        ? shown.queenPendingCoverBy === turnId
          ? 'Cover the queen with this shot'
          : shown.shotsCount === 0
            ? 'Slide the striker, then pull back to aim'
            : `${turnId === myPlayerId || playerName(turnId) === 'You' ? 'Your' : `${playerName(turnId)}'s`} shot. Pull back to aim.`
        : busy
          ? ''
          : `${playerName(turnId)} is lining up a shot`;

  const swatches = <T extends { id: string; label: string }>(label: string, options: ReadonlyArray<T>, value: string, pick: (id: never) => void, color: (o: T) => string) => (
    <div>
      <p className="px-1 text-xs font-bold text-[var(--vt-fg-muted)]">
        {label}: <span className="text-white">{options.find((o) => o.id === value)?.label}</span>
      </p>
      <div role="group" aria-label={label} className="mt-1 flex flex-wrap gap-0.5">
        {options.map((o) => (
          <button key={o.id} type="button" aria-pressed={value === o.id} aria-label={o.label} title={o.label} onClick={() => pick(o.id as never)} className="inline-flex h-11 w-11 items-center justify-center">
            <span className={cn('h-8 w-8 rounded-full border-2', value === o.id ? 'scale-110 border-white shadow-[0_0_0_3px_var(--vt-primary)]' : 'border-white/45')} style={{ background: color(o) }} />
          </button>
        ))}
      </div>
    </div>
  );
  const options = (
    <div className="space-y-3">
      <StageOption label="Aim line" options={GUIDES} value={guide} onChange={setGuide} />
      {swatches('Board', BOARD_SKINS, boardId, setBoardId, (b) => `linear-gradient(135deg, ${b.frameInner} 45%, ${b.surface} 46%)`)}
      {swatches('Striker', STRIKER_SKINS, strikerId, setStrikerId, (s) => s.mid)}
      {swatches('Coins', COIN_SKINS, coinId, setCoinId, (c) => `linear-gradient(135deg, ${c.white[1]} 50%, ${c.black[1]} 51%)`)}
    </div>
  );
  const [showStyle, setShowStyle] = useState(false);

  return (
    <div className="vt-table vt-table-ring vt-table-duel">
      <StageOptions
        inline={
          <div className="vt-table-tools">
            <Button size="sm" variant="outline" aria-expanded={showStyle} onClick={() => setShowStyle((v) => !v)}>
              Board and aim options
            </Button>
            {showStyle && <div className="mt-2 rounded-2xl bg-[#14161f] p-3 text-white">{options}</div>}
          </div>
        }
      >
        <details className="rounded-2xl bg-black/25 px-4 py-3">
          <summary className="cursor-pointer text-sm font-bold text-white">Aim line, board and coins</summary>
          <div className="mt-3">{options}</div>
        </details>
      </StageOptions>

      <div className="vt-table-rivals">{rivals.map((p) => seatCard(p, rivals.length > 1))}</div>
      {seatCard(meId, false, 'me')}

      <div className="vt-table-stack">
        <div className="relative">
          <canvas
            ref={canvasRef}
            width={size || 100}
            height={size || 100}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => {
              pull.current = null;
              setAim(null);
            }}
            className={cn('vt-carrom-board', ready && 'cursor-grab active:cursor-grabbing')}
            role="img"
            aria-label="Carrom board. Pull back in any direction to aim, release to shoot. On a keyboard use A and D to aim, W and S for power, Space to shoot."
          />
          {toast && !aim && (
            <p key={toast.tick} className="vt-board-toast" data-tone={toast.tone} role="status">
              {toast.text}
            </p>
          )}
        </div>
        <div className="vt-slider-row">
          {nudgeButton(-0.5, 'Striker a little left', <ChevronLeft aria-hidden="true" />)}
          <div className={cn('vt-slider', !ready && 'vt-slider-off')} style={{ '--thumb': thumb } as React.CSSProperties}>
            <input
              type="range"
              min={CARROM_BASELINE_MIN}
              max={CARROM_BASELINE_MAX}
              step={0.25}
              value={slide}
              disabled={!ready}
              onChange={(e) => setSlide(Number(e.target.value))}
              onPointerUp={() => setSlide(strikerX)}
              aria-label="Striker position"
            />
          </div>
          {nudgeButton(0.5, 'Striker a little right', <ChevronRight aria-hidden="true" />)}
        </div>
      </div>

      <div className="vt-table-note">
        <p role="status">{note}</p>
        {free && !over && (
          <ul className="vt-carrom-worth" aria-label="Coin values">
            {(['queen', 'white', 'black'] as const).map((kind) => (
              <li key={kind}>
                <span style={{ background: `radial-gradient(circle at 35% 30%, ${coinSkin[kind][0]}, ${coinSkin[kind][1]} 65%, ${coinSkin[kind][2]})` }} role="img" aria-label={kind} />
                {FREESTYLE_POINTS[kind]}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

/** Plays recorded frames in real time, drawing in between them so it stays smooth at any refresh rate */
async function playShot(
  frames: ReadonlyArray<CarromShotFrame>,
  coins: CarromState['coins'],
  animate: (ms: number, draw: (t: number) => void) => Promise<void>,
  live: React.MutableRefObject<{ coins: TableScene['coins']; striker: TableScene['striker']; aim: TableScene['aim'] } | null>,
  puffs: React.MutableRefObject<Puff[]>,
  drops: React.MutableRefObject<Drop[]>,
  trail: React.MutableRefObject<TrailPoint[]>,
): Promise<void> {
  let heard = -1;
  // The hiss of powder under everything that glides, louder and brighter the faster it goes
  const slide = audioManager.startSlide('board');
  const mix = (a: [number, number, boolean], b: [number, number, boolean], t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  await animate((frames.length / CARROM_FRAMES_PER_SECOND) * 1000, (t) => {
    const pos = t * (frames.length - 1);
    const i = Math.floor(pos);
    const a = frames[i]!;
    const b = frames[Math.min(frames.length - 1, i + 1)]!;
    live.current = {
      coins: coins.map((c, k) => {
        const [x, y] = b.coins[k]![2] ? a.coins[k]! : mix(a.coins[k]!, b.coins[k]!, pos - i);
        return { kind: c.kind, x, y, hidden: a.coins[k]![2] };
      }),
      striker: a.striker[2] ? null : (([x, y]) => ({ x, y }))(b.striker[2] ? a.striker : mix(a.striker, b.striker, pos - i)),
      aim: null,
    };
    const now = performance.now();
    if (live.current.striker) trail.current.push({ ...live.current.striker, born: now });
    for (; heard < i; heard++) {
      const f = frames[heard + 1]!;
      const prev = frames[Math.max(0, heard)]!;
      let far = Math.hypot(f.striker[0] - prev.striker[0], f.striker[1] - prev.striker[1]);
      f.coins.forEach((c, k) => { if (!c[2]) far = Math.max(far, 0.7 * Math.hypot(c[0] - prev.coins[k]![0], c[1] - prev.coins[k]![1])); });
      slide.move(Math.min(1, (far * CARROM_FRAMES_PER_SECOND) / 260));
      f.coins.forEach((c, k) => {
        if (c[2] && !prev.coins[k]![2]) {
          const hole = f.events.find((e) => e.kind === 'pocket' && Math.hypot(e.x - prev.coins[k]![0], e.y - prev.coins[k]![1]) < 14);
          drops.current.push({ sprite: coins[k]!.kind, from: [prev.coins[k]![0], prev.coins[k]![1]], to: hole ? [hole.x, hole.y] : [c[0], c[1]], born: now });
        }
      });
      const scratch = f.events.find((e) => e.kind === 'foul');
      if (scratch) drops.current.push({ sprite: 'striker', from: [prev.striker[0], prev.striker[1]], to: [scratch.x, scratch.y], born: now });
      // A cluster breaking makes dozens of contacts at once: the two loudest carry the sound
      const loud = [...f.events].sort((x, y) => y.intensity - x.intensity);
      loud.filter((e) => e.kind === 'hit').slice(0, 2).forEach((e) => {
        audioManager.playCarromHit(e.intensity, (e.x - 50) / 80);
        if (e.intensity > 0.22) puffs.current.push({ x: e.x, y: e.y, born: now, strength: Math.min(1, e.intensity * 1.6) });
      });
      const wall = loud.find((e) => e.kind === 'wall');
      if (wall) audioManager.playCarromWall(wall.intensity, (wall.x - 50) / 80);
      if (f.events.some((e) => e.kind === 'pocket' || e.kind === 'foul')) audioManager.playCarromPocket();
    }
  });
  slide.stop();
}
