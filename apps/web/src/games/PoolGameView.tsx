import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import {
  BALL_R, freeSpot, groupOf, HEAD_Y, legalTargets, lookAlong, POCKETS, POOL_FPS, simulatePool, TABLE_L, TABLE_W, TOP_SPEED,
  type PoolAction, type PoolBall, type PoolShot, type PoolState,
} from '@vinodam/game-pool';
import { cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { StageOptions } from '../stage/GameStage';
import { StageOption } from '../stage/StageOption';
import { PlayerPlate } from './DuelTable';
import { ballColor, ballSprite, paintTable, POOL_CLOTHS, RIM, rotate, upright, type PoolClothId, type Turn3 } from './pool/draw';
import { ResignButton } from './ResignButton';
import { useWide } from './solo/useWide';

const CLOTH_IDS = Object.keys(POOL_CLOTHS) as PoolClothId[];
const CLOTH_OPTIONS = CLOTH_IDS.map((id) => ({ id, label: POOL_CLOTHS[id].label, swatch: POOL_CLOTHS[id].swatch, isDark: POOL_CLOTHS[id].isDark }));
type Guide = 'full' | 'short' | 'off';

const lengths = new WeakMap<object, number>();
/** How long a shot rolls, plus the stroke before it */
export function shotMs(state: PoolState): number {
  const { last } = state;
  if (!last) return 0;
  if (!lengths.has(last)) lengths.set(last, (simulatePool(last.from, last.shot, { record: true }).frames.length / POOL_FPS) * 1000);
  return lengths.get(last)! + 500;
}

export interface PoolGameViewProps {
  state: PoolState;
  playerName: (id: string) => string;
  myPlayerId?: string;
  canAct: boolean;
  botThinking?: boolean;
  tools?: React.ReactNode;
  bare?: boolean;
  /** Shows how to line up the shot that comes next */
  preview?: PoolShot & { place?: { x: number; y: number } };
  onBusy?: (busy: boolean) => void;
  onAction: (action: PoolAction) => void;
}

/** What is on the canvas right now. Kept outside React, because it changes sixty times a second. */
interface Scene {
  balls: PoolBall[];
  aim: number;
  pull: number;
  show: 'aim' | 'stroke' | 'roll' | 'still';
  drops: Array<{ n: number; x: number; y: number; hole: number; t: number }>;
}

export const PoolGameView: React.FC<PoolGameViewProps> = ({ state, playerName, myPlayerId, canAct, botThinking = false, tools, bare = false, preview, onBusy, onAction }) => {
  const [clothId, setClothId] = useBoardTheme<PoolClothId>('vt_pool_cloth_v1', CLOTH_IDS, 'blue');
  const [guide, setGuide] = useBoardTheme<Guide>('vt_pool_guide_v1', ['full', 'short', 'off'], 'full');
  const land = useWide();
  const canvas = useRef<HTMLCanvasElement>(null);
  const table = useRef<HTMLCanvasElement | null>(null);
  const over = state.winnerPlayerId !== null;
  const [busy, setBusy] = useState(false);
  const [power, setPower] = useState(0);
  const [spin, setSpin] = useState<{ side: number; lift: number }>({ side: 0, lift: 0 });
  const [spinOpen, setSpinOpen] = useState(false);
  const [call, setCall] = useState<number | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: string; tick: number } | null>(null);
  const turnsRef = useRef(new Map<number, Turn3>());
  const scene = useRef<Scene>({ balls: state.balls, aim: -Math.PI / 2, pull: 0, show: 'still', drops: [] });
  const busyRef = useRef(onBusy);
  busyRef.current = onBusy;

  const me = canAct && !over && !busy;
  const targets = useMemo(() => legalTargets(state, state.currentTurnPlayerId), [state]);
  const mustCall = state.callEight && state.rules === 'eight' && targets.join() === '8';
  const live = useRef({ me, guide, targets, inHand: state.inHand, call, mustCall, preview, spin });
  live.current = { me, guide, targets, inHand: state.inHand, call, mustCall, preview, spin };

  const orient = (n: number) => {
    if (!turnsRef.current.has(n)) turnsRef.current.set(n, upright(n));
    return turnsRef.current.get(n)!;
  };

  const draw = useCallback(() => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (!c || !g) return;
    const W = TABLE_W + 2 * RIM;
    const H = TABLE_L + 2 * RIM;
    const k = c.width / (land ? H : W);
    const s = scene.current;
    const L = live.current;
    const world = () => {
      if (land) g.setTransform(0, k, -k, 0, (TABLE_L + RIM) * k, RIM * k);
      else g.setTransform(k, 0, 0, k, RIM * k, RIM * k);
    };
    if (!table.current || table.current.width !== c.width || table.current.dataset.skin !== clothId || table.current.dataset.land !== String(land)) {
      const t = document.createElement('canvas');
      t.width = c.width;
      t.height = c.height;
      t.dataset.skin = clothId;
      t.dataset.land = String(land);
      const tg = t.getContext('2d')!;
      if (land) tg.setTransform(0, k, -k, 0, (TABLE_L + RIM) * k, RIM * k);
      else tg.setTransform(k, 0, 0, k, RIM * k, RIM * k);
      paintTable(tg, clothId);
      table.current = t;
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(table.current, 0, 0);

    const cue = s.balls.find((b) => b.n === 0);
    const aiming = s.show === 'aim' && cue && !cue.potted;
    world();
    if (L.mustCall && L.me) {
      POCKETS.forEach((p, i) => {
        g.strokeStyle = L.call === i ? '#FFD23F' : 'rgba(255,210,63,0.45)';
        g.lineWidth = L.call === i ? 1.1 : 0.6;
        g.beginPath(); g.arc(p.x, p.y, 4, 0, 7); g.stroke();
      });
    }
    if (aiming && L.inHand && L.me) {
      g.fillStyle = 'rgba(255,255,255,0.13)';
      g.beginPath(); g.arc(cue.x, cue.y, 4.4, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.75)';
      g.lineWidth = 0.25;
      g.setLineDash([1.1, 0.9]);
      g.beginPath(); g.arc(cue.x, cue.y, 4.4, 0, 7); g.stroke();
      g.setLineDash([]);
    }
    if (aiming && (L.guide !== 'off' || !L.me)) {
      const look = lookAlong(s.balls, s.aim);
      const good = !look.ball || L.targets.includes(look.ball.n);
      g.strokeStyle = 'rgba(255,255,255,0.85)';
      g.lineWidth = 0.3;
      g.beginPath(); g.moveTo(cue.x, cue.y); g.lineTo(look.x, look.y); g.stroke();
      g.strokeStyle = good ? 'rgba(255,255,255,0.95)' : '#FF6B5E';
      g.beginPath(); g.arc(look.x, look.y, BALL_R, 0, 7); g.stroke();
      if (!good) { g.beginPath(); g.moveTo(look.x - 0.7, look.y - 0.7); g.lineTo(look.x + 0.7, look.y + 0.7); g.moveTo(look.x + 0.7, look.y - 0.7); g.lineTo(look.x - 0.7, look.y + 0.7); g.stroke(); }
      if (look.ball && good) {
        const thin = Math.abs(Math.cos(look.ballDir - s.aim));
        const reach = (L.guide === 'full' ? 15 : 6) * (0.35 + 0.65 * thin);
        g.strokeStyle = 'rgba(255,255,255,0.9)';
        g.beginPath(); g.moveTo(look.ball.x, look.ball.y); g.lineTo(look.ball.x + Math.cos(look.ballDir) * reach, look.ball.y + Math.sin(look.ballDir) * reach); g.stroke();
        if (L.guide === 'full') {
          const off = 9 * (1.1 - thin);
          g.strokeStyle = 'rgba(255,255,255,0.5)';
          g.beginPath(); g.moveTo(look.x, look.y); g.lineTo(look.x + Math.cos(look.cueDir) * off, look.y + Math.sin(look.cueDir) * off); g.stroke();
        }
      }
    }

    const now = performance.now();
    const toScreen = (x: number, y: number): [number, number] => (land ? [(TABLE_L + RIM - y) * k, (x + RIM) * k] : [(x + RIM) * k, (y + RIM) * k]);
    const put = (n: number, x: number, y: number, size: number, alpha = 1) => {
      const [sx, sy] = toScreen(x, y);
      const px = 2 * BALL_R * k * size;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = alpha * 0.42;
      g.fillStyle = '#000';
      g.beginPath(); g.ellipse(sx + px * 0.13, sy + px * 0.17, px * 0.52, px * 0.5, 0, 0, 7); g.fill();
      g.globalAlpha = alpha;
      const sprite = ballSprite(n, orient(n), px, land);
      g.drawImage(sprite, sx - sprite.width / 2, sy - sprite.height / 2);
      g.globalAlpha = 1;
    };
    s.drops = s.drops.filter((d) => now - d.t < 260);
    for (const d of s.drops) {
      const t = (now - d.t) / 260;
      const p = POCKETS[d.hole]!;
      put(d.n, d.x + (p.x - d.x) * t, d.y + (p.y - d.y) * t, 1 - t * 0.45, 1 - t * t);
    }
    for (const b of s.balls) {
      if (b.potted || Number.isNaN(b.x)) continue;
      if (aiming && L.me && b.n !== 0 && L.targets.length < 8 && L.targets.includes(b.n)) {
        world();
        g.strokeStyle = 'rgba(255,255,255,0.32)';
        g.lineWidth = 0.22;
        g.beginPath(); g.arc(b.x, b.y, BALL_R + 0.45, 0, 7); g.stroke();
      }
      put(b.n, b.x, b.y, 1);
    }

    if ((s.show === 'aim' || s.show === 'stroke') && cue && !cue.potted) {
      world();
      const back = BALL_R + 0.75 + s.pull * 11;
      const dx = Math.cos(s.aim);
      const dy = Math.sin(s.aim);
      const [ox, oy] = [-dy * L.spin.side * 0.5, dx * L.spin.side * 0.5];
      const tip: [number, number] = [cue.x - dx * back + ox, cue.y - dy * back + oy];
      const end: [number, number] = [tip[0] - dx * 56, tip[1] - dy * 56];
      const quad = (from: number, to: number, w1: number, w2: number, fill: string | CanvasGradient) => {
        const at = (t: number, w: number, sgn: number): [number, number] => [tip[0] + (end[0] - tip[0]) * t - dy * w * sgn, tip[1] + (end[1] - tip[1]) * t + dx * w * sgn];
        g.fillStyle = fill;
        g.beginPath();
        g.moveTo(...at(from, w1, 1)); g.lineTo(...at(to, w2, 1)); g.lineTo(...at(to, w2, -1)); g.lineTo(...at(from, w1, -1));
        g.fill();
      };
      g.save();
      g.translate(0.7, 0.9);
      quad(0, 1, 0.26, 0.62, 'rgba(0,0,0,0.28)');
      g.restore();
      quad(0, 0.012, 0.25, 0.25, '#2F6FB0');
      quad(0.012, 0.03, 0.25, 0.27, '#F5F1E4');
      quad(0.03, 0.6, 0.27, 0.45, '#E3BE82');
      quad(0.6, 0.62, 0.45, 0.46, '#C9A24A');
      quad(0.62, 1, 0.46, 0.62, '#3A1810');
    }
  }, [clothId, land]);
  const drawRef = useRef(draw);
  drawRef.current = draw;

  // Match the canvas to its box and the screen's pixels
  useEffect(() => {
    const c = canvas.current!;
    const fit = () => {
      const r = c.getBoundingClientRect();
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
      const w = Math.round(r.width * dpr);
      if (w > 0 && c.width !== w) {
        c.width = w;
        c.height = Math.round(r.height * dpr);
      }
      drawRef.current();
    };
    const ro = new ResizeObserver(fit);
    ro.observe(c);
    fit();
    return () => ro.disconnect();
  }, [land]);
  useEffect(() => draw(), [draw, guide, call, spin, state]);

  // Plays out each shot as it was struck, then settles on the position everyone agrees on
  const seen = useRef(state);
  const mine = useRef(false);
  useEffect(() => {
    const was = seen.current;
    seen.current = state;
    const s = scene.current;
    let raf = 0;
    let slide: ReturnType<typeof audioManager.startSlide> | null = null;
    let stop = false;
    const settle = () => {
      s.balls = state.balls.map((b) => ({ ...b }));
      s.pull = 0;
      s.show = over ? 'still' : 'aim';
      setPower(0);
      setSpin({ side: 0, lift: 0 });
      setSpinOpen(false);
      setCall(null);
      setBusy(false);
      busyRef.current?.(false);
      // Start by looking at the nearest ball that may be hit
      const cue = s.balls.find((b) => b.n === 0)!;
      const near = legalTargets(state, state.currentTurnPlayerId).map((n) => s.balls.find((b) => b.n === n)!).sort((a, b) => (a.x - cue.x) ** 2 + (a.y - cue.y) ** 2 - (b.x - cue.x) ** 2 - (b.y - cue.y) ** 2)[0];
      if (near) s.aim = Math.atan2(near.y - cue.y, near.x - cue.x);
      const p = live.current.preview;
      if (p) {
        s.aim = p.angle;
        if (p.place) Object.assign(cue, p.place);
      }
      drawRef.current();
    };
    const last = state.last;
    if (!last || last === was.last || state.shots !== was.shots + 1) {
      if (state.shots < was.shots) turnsRef.current.clear();
      settle();
      return undefined;
    }
    setBusy(true);
    busyRef.current?.(true);
    const byMe = mine.current;
    mine.current = false;
    const cue0 = last.from.find((b) => b.n === 0)!;
    s.balls = last.from.map((b) => ({ ...b }));
    s.aim = last.shot.angle;
    s.show = 'aim';
    const wind = byMe ? 0 : 620;
    const strike = 90;
    const t0 = performance.now();
    const from = byMe ? s.pull : 0;
    let sim: ReturnType<typeof simulatePool> | null = null;
    let struck = false;
    let frameAt = 0;
    let rolling = 0;
    const step = (now: number) => {
      if (stop) return;
      const t = now - t0;
      if (t < wind) {
        // Everyone sees a rival line up and draw back
        const p = t / wind;
        s.aim = last.shot.angle + (1 - Math.min(1, p * 1.6)) * 0.14;
        s.pull = Math.max(0, p - 0.45) * 1.8 * last.shot.power;
      } else if (t < wind + strike) {
        s.show = 'stroke';
        s.aim = last.shot.angle;
        const peak = byMe ? Math.max(from, last.shot.power * 0.5) : last.shot.power;
        s.pull = peak * (1 - (t - wind) / strike) - 0.12 * ((t - wind) / strike);
      } else {
        if (!struck) {
          struck = true;
          audioManager.playImpact('pool-cue', last.shot.power, (cue0.x - 25) / 40);
          audioManager.playSfx('tap', 1);
          sim = simulatePool(last.from, last.shot, { record: true });
          slide = audioManager.startSlide('cloth');
          s.show = 'roll';
        }
        const { frames } = sim!;
        const want = Math.min(frames.length - 1, ((t - wind - strike) / 1000) * POOL_FPS);
        while (frameAt < Math.floor(want)) {
          frameAt++;
          const f = frames[frameAt]!;
          const prev = frames[frameAt - 1]!;
          rolling = 0;
          last.from.forEach((b, i) => {
            const o = i * 5;
            if (Number.isNaN(f.data[o]!)) {
              if (!Number.isNaN(prev.data[o]!)) {
                const pot = f.events.find((e) => e.kind === 'pot' && e.ball === b.n);
                s.drops.push({ n: b.n, x: prev.data[o]!, y: prev.data[o + 1]!, hole: pot?.kind === 'pot' ? pot.pocket : 0, t: now });
              }
              return;
            }
            turnsRef.current.set(b.n, rotate(orient(b.n), f.data[o + 2]!, f.data[o + 3]!, f.data[o + 4]!, 1 / POOL_FPS));
            rolling = Math.max(rolling, Math.hypot(f.data[o]! - prev.data[o]!, f.data[o + 1]! - prev.data[o + 1]!) * POOL_FPS);
          });
          // A break makes dozens of contacts at once: the loudest three carry it
          const loud = f.events.filter((e) => e.kind === 'hit').sort((a, b) => b.speed - a.speed).slice(0, 3);
          loud.forEach((e) => audioManager.playImpact('pool-hit', Math.pow(e.speed / (TOP_SPEED * 0.55), 0.62), e.kind === 'hit' ? (e.x - 25) / 40 : 0));
          const rail = f.events.filter((e) => e.kind === 'rail').sort((a, b) => b.speed - a.speed)[0];
          if (rail) audioManager.playImpact('pool-rail', Math.pow(rail.speed / 170, 0.7));
          f.events.forEach((e) => e.kind === 'pot' && audioManager.playImpact('pool-pocket', Math.min(1, e.speed / 120), (POCKETS[e.pocket]!.x - 25) / 40));
        }
        slide!.move(rolling / 170);
        const a = frames[frameAt]!;
        const b = frames[Math.min(frames.length - 1, frameAt + 1)]!;
        const mix = want - frameAt;
        s.balls = last.from.map((o, i) => {
          const [x, y] = [a.data[i * 5]!, a.data[i * 5 + 1]!];
          const [x2, y2] = [b.data[i * 5]!, b.data[i * 5 + 1]!];
          return { n: o.n, potted: Number.isNaN(x), x: Number.isNaN(x2) ? x : x + (x2 - x) * mix, y: Number.isNaN(y2) ? y : y + (y2 - y) * mix };
        });
        if (want >= frames.length - 1) {
          drawRef.current();
          slide!.stop();
          if (last.text) setToast({ text: last.text, tone: last.tone, tick: state.shots });
          setTimeout(() => !stop && settle(), 260);
          return;
        }
      }
      drawRef.current();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      stop = true;
      cancelAnimationFrame(raf);
      slide?.stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  /* Aiming */
  const point = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    const k = r.width / ((land ? TABLE_L : TABLE_W) + 2 * RIM);
    const sx = (e.clientX - r.left) / k;
    const sy = (e.clientY - r.top) / k;
    return land ? { x: sy - RIM, y: TABLE_L + RIM - sx } : { x: sx - RIM, y: sy - RIM };
  };
  const grab = useRef<{ kind: 'aim' | 'ball'; angle: number; moved: boolean; x: number; y: number } | null>(null);
  const cueBall = () => scene.current.balls.find((b) => b.n === 0)!;
  const down = (e: React.PointerEvent) => {
    if (!me) return;
    audioManager.unlock();
    setSpinOpen(false);
    const p = point(e);
    if (mustCall) {
      const hole = POCKETS.findIndex((q) => Math.hypot(q.x - p.x, q.y - p.y) < 5.5);
      if (hole >= 0) { setCall(hole); audioManager.playSfx('tap'); return; }
    }
    canvas.current!.setPointerCapture(e.pointerId);
    const c = cueBall();
    grab.current = { kind: state.inHand && Math.hypot(c.x - p.x, c.y - p.y) < 6 ? 'ball' : 'aim', angle: Math.atan2(p.y - c.y, p.x - c.x), moved: false, x: e.clientX, y: e.clientY };
  };
  const move = (e: React.PointerEvent) => {
    const g = grab.current;
    if (!g || !me) return;
    if (!g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 5) return;
    g.moved = true;
    const p = point(e);
    const c = cueBall();
    if (g.kind === 'ball') {
      const x = Math.max(BALL_R, Math.min(TABLE_W - BALL_R, p.x));
      const y = Math.max(state.inHand === 'line' ? HEAD_Y : BALL_R, Math.min(TABLE_L - BALL_R, p.y));
      if (freeSpot(scene.current.balls, x, y)) { c.x = x; c.y = y; }
    } else {
      // The cue follows the finger round the ball, so the further out you drag, the finer it turns
      const a = Math.atan2(p.y - c.y, p.x - c.x);
      let d = a - g.angle;
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      scene.current.aim += d;
      g.angle = a;
    }
    draw();
  };
  const up = (e: React.PointerEvent) => {
    const g = grab.current;
    grab.current = null;
    if (!g || g.moved || !me || g.kind === 'ball') return;
    // A tap looks straight at that spot, or at the middle of the ball under it
    const p = point(e);
    const c = cueBall();
    const near = scene.current.balls.find((b) => !b.potted && b.n !== 0 && Math.hypot(b.x - p.x, b.y - p.y) < 2.6);
    const t = near ?? p;
    if (Math.hypot(t.x - c.x, t.y - c.y) > 2) scene.current.aim = Math.atan2(t.y - c.y, t.x - c.x);
    draw();
  };
  const nudge = (deg: number) => {
    scene.current.aim += (deg * Math.PI) / 180;
    draw();
  };

  /* Shooting */
  const shoot = (p: number) => {
    if (!me) return;
    if (mustCall && call === null) {
      setToast({ text: 'Tap the pocket you mean first', tone: 'foul', tick: Date.now() });
      scene.current.pull = 0;
      setPower(0);
      draw();
      return;
    }
    const c = cueBall();
    mine.current = true;
    onAction({ type: 'shoot', angle: scene.current.aim, power: p, side: spin.side, lift: spin.lift, ...(state.inHand ? { place: { x: Math.round(c.x * 1000) / 1000, y: Math.round(c.y * 1000) / 1000 } } : {}), ...(mustCall ? { call: call! } : {}) });
  };
  const bar = useRef<HTMLDivElement>(null);
  const pulling = useRef<{ x: number; y: number } | null>(null);
  const setPull = (p: number) => {
    scene.current.pull = p;
    setPower(p);
    draw();
  };
  const barDown = (e: React.PointerEvent) => {
    if (!me) return;
    audioManager.unlock();
    setSpinOpen(false);
    bar.current!.setPointerCapture(e.pointerId);
    pulling.current = { x: e.clientX, y: e.clientY };
  };
  const barMove = (e: React.PointerEvent) => {
    if (!pulling.current) return;
    const r = bar.current!.getBoundingClientRect();
    const tall = r.height > r.width;
    const d = tall ? (e.clientY - pulling.current.y) / (r.height * 0.82) : (e.clientX - pulling.current.x) / (r.width * 0.82);
    setPull(Math.max(0, Math.min(1, d)));
  };
  const barUp = () => {
    if (!pulling.current) return;
    pulling.current = null;
    const p = scene.current.pull;
    if (p > 0.04) shoot(p);
    else setPull(0);
  };
  const keys = (e: React.KeyboardEvent) => {
    if (!me) return;
    const fine = e.shiftKey ? 0.1 : 1.2;
    if (e.key === 'ArrowLeft') nudge(-fine);
    else if (e.key === 'ArrowRight') nudge(fine);
    else if (e.key === 'ArrowUp') setPull(Math.min(1, scene.current.pull + 0.05));
    else if (e.key === 'ArrowDown') setPull(Math.max(0, scene.current.pull - 0.05));
    else if (e.key === 'Enter' || e.key === ' ') shoot(Math.max(0.1, scene.current.pull || 0.45));
    else return;
    e.preventDefault();
  };
  const spinAt = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    let x = ((e.clientX - r.left) / r.width) * 2 - 1;
    let y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    const d = Math.hypot(x, y) / 0.8;
    if (d > 1) { x /= d; y /= d; }
    setSpin(Math.hypot(x, y) < 0.12 ? { side: 0, lift: 0 } : { side: Math.round((x / 0.8) * 100) / 100, lift: Math.round((y / 0.8) * 100) / 100 });
  };

  const solo = state.playerOrder.length === 1;
  const myIndex = myPlayerId && state.playerOrder[1] === myPlayerId ? 1 : 0;
  const plate = (i: number, place: 'top' | 'me') => {
    const id = state.playerOrder[i]!;
    const g = state.groups[id];
    const turn = !over && state.currentTurnPlayerId === id;
    const left = state.balls.filter((b) => b.n > 0 && !b.potted && (state.rules === 'nine' || solo || (g ? groupOf(b.n) === g : false))).map((b) => b.n);
    const list = state.rules === 'eight' && g && left.length === 0 ? [8] : left;
    return (
      <PlayerPlate
        place={place}
        name={playerName(id)}
        tone={place === 'me' ? '#2F7CE8' : '#E0683B'}
        live={turn}
        thinking={botThinking && turn && !busy}
        detail={
          list.length > 0 ? (
            <span className={'vt-pool-many flex items-center'} aria-label={`Still to pot: ${list.join(', ')}`}>
              {list.map((n) => <span key={n} className="vt-pool-dot" data-stripe={n > 8 || undefined} style={{ '--b': ballColor(n) } as React.CSSProperties}>{n}</span>)}
            </span>
          ) : state.rules === 'eight' ? 'Any ball but the eight' : ''
        }
      />
    );
  };

  return (
    <div className={cn('vt-pool', land && 'vt-pool-land')} onKeyDown={keys}>
      {!bare && (
        <>
          <BoardThemePills options={CLOTH_OPTIONS} value={clothId} onChange={setClothId} compact label="Cloth" noun="Table" />
          <StageOptions><StageOption label="Aiming line" options={[{ id: 'full', label: 'Full' }, { id: 'short', label: 'Short' }, { id: 'off', label: 'Off' }]} value={guide} onChange={setGuide} /></StageOptions>
        </>
      )}
      <div className="vt-pool-plates">
        {!solo && plate(1 - myIndex, 'top')}
        {plate(solo ? 0 : myIndex, 'me')}
      </div>
      <div className="vt-pool-room">
      <div className="vt-pool-table">
        <canvas
          ref={canvas}
          tabIndex={me ? 0 : -1}
          role="application"
          aria-label="Pool table. Arrow keys left and right aim, up and down set the power, Enter shoots."
          className="vt-pool-canvas focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          style={{ aspectRatio: land ? `${TABLE_L + 2 * RIM} / ${TABLE_W + 2 * RIM}` : `${TABLE_W + 2 * RIM} / ${TABLE_L + 2 * RIM}` }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={() => { grab.current = null; }}
        />
        {toast && <span key={toast.tick} className={cn('vt-pool-toast', toast.tone === 'foul' && 'vt-pool-toast-bad')}>{toast.text}</span>}
        {me && state.inHand && state.broken && !toast && <span className="vt-pool-tip">White ball in hand. Drag it anywhere</span>}
        {me && mustCall && call === null && !toast && <span className="vt-pool-tip">Tap the pocket for the eight</span>}
      </div>
      </div>
      {!bare && (
        <div className={cn('vt-pool-controls', !me && 'opacity-40')}>
          <button type="button" className="vt-pool-spin" disabled={!me} onClick={() => setSpinOpen(!spinOpen)} aria-expanded={spinOpen} aria-label={`Spin: ${spin.side === 0 && spin.lift === 0 ? 'none' : `${Math.round(spin.lift * 100)} up, ${Math.round(spin.side * 100)} right`}`}>
            <i style={{ left: `${50 + spin.side * 36}%`, top: `${50 - spin.lift * 36}%` }} />
          </button>
          <button type="button" className="vt-pool-nudge" disabled={!me} onClick={() => nudge(-0.25)} aria-label="Aim a hair to the left"><ChevronLeft className="h-5 w-5" /></button>
          <div
            ref={bar}
            className="vt-pool-power"
            onPointerDown={barDown}
            onPointerMove={barMove}
            onPointerUp={barUp}
            onPointerCancel={() => { pulling.current = null; setPull(0); }}
            role="slider"
            aria-label="Power. Pull and let go to shoot"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(power * 100)}
            tabIndex={me ? 0 : -1}
          >
            <span className="vt-pool-fill" style={{ '--p': power } as React.CSSProperties} />
            <span className="vt-pool-cue" style={{ '--p': power } as React.CSSProperties} />
            <span className="vt-pool-word">{power > 0 ? `${Math.round(power * 100)}%` : 'Pull to shoot'}</span>
          </div>
          <button type="button" className="vt-pool-nudge" disabled={!me} onClick={() => nudge(0.25)} aria-label="Aim a hair to the right"><ChevronRight className="h-5 w-5" /></button>
          {spinOpen && me && (
            <div className="vt-pool-spinbox">
              <div className="vt-pool-spinball" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); spinAt(e); }} onPointerMove={(e) => e.buttons > 0 && spinAt(e)}>
                <i style={{ left: `${50 + spin.side * 40}%`, top: `${50 - spin.lift * 40}%` }} />
              </div>
              <p>{spin.lift > 0.15 ? 'Follow: the white runs on' : spin.lift < -0.15 ? 'Draw: the white comes back' : 'No follow or draw'}{Math.abs(spin.side) > 0.15 ? `. ${spin.side > 0 ? 'Right' : 'Left'} side bends it off the cushion` : ''}</p>
              <button type="button" onClick={() => setSpin({ side: 0, lift: 0 })}>Centre</button>
            </div>
          )}
        </div>
      )}
      {!over && !bare && <div className="vt-pool-tools">{tools}<ResignButton show={!solo && (myPlayerId === undefined || state.playerOrder.includes(myPlayerId))} onResign={() => onAction({ type: 'resign' })} /></div>}
    </div>
  );
};
