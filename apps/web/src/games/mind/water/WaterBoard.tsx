import React, { useEffect, useMemo, useRef, useState } from 'react';
import { audioManager } from '@vinodam/audio';
import { canPour, pour, TUBE, type WaterPuzzle, type WaterState } from '@vinodam/game-mind';
import { cn } from '@vinodam/ui';
import { useAppStore } from '../../../state/useAppStore';
import type { MindBoardProps } from '../types';
import { drawBack, drawCork, drawFront, drawStream, drawWater, MEASURES, onPage, pourLean, tubeShape, type Layer, type Pose, type TubeShape } from './glass';

const WATER = ['#E5484D', '#2F7CE8', '#FFCF33', '#3FB45F', '#F58A1F', '#8B5CF6', '#F78FC0', '#34C7D9', '#9A6236', '#B8C2CF', '#1E6B4A', '#5B2A86'];
/** Shapes for eyes that cannot tell two of the colours apart */
const MARK = ['●', '▲', '■', '◆', '★', '✚', '♥', '▼', '⬟', '○', '♣', '☾'];

const GO_MS = 300;
const POUR_MS = 190;
const BACK_MS = 300;
const TALL = 3.35;

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const sortedTube = (t: number[]) => t.length === TUBE && t.every((c) => c === t[0]);
const layersOf = (t: readonly number[]): Layer[] => {
  const out: Layer[] = [];
  for (const c of t) { const last = out[out.length - 1]; if (last?.c === c) last.v += 1; else out.push({ c, v: 1 }); }
  return out;
};

interface Flight { a: number; b: number; c: number; n: number; had: number; at: number; began: number | null; heard: boolean }
interface Tube { layers: Layer[]; lift: number; vLift: number; slosh: number; vSlosh: number; cork: number }

/** The pour that leads from one position to the next, if there is one */
function pourBetween(was: WaterState, now: WaterState): Omit<Flight, 'began' | 'heard' | 'at'> | null {
  if (was.length !== now.length) return null;
  const less = was.findIndex((t, i) => now[i]!.length < t.length);
  const more = was.findIndex((t, i) => now[i]!.length > t.length);
  if (less < 0 || more < 0 || pour(was, less, more).some((t, i) => t.join() !== now[i]!.join())) return null;
  return { a: less, b: more, c: was[less]![was[less]!.length - 1]!, n: was[less]!.length - now[less]!.length, had: was[less]!.length };
}

/** Everything that moves. The game's own state is always ahead of it; this plays out what has happened, move by move. */
class Shelf {
  tubes: Tube[] = [];
  flights: Flight[] = [];
  picked: number | null = null;
  calm = false;
  private size = { w: 0, h: 0, dpr: 1 };
  private shape: TubeShape = tubeShape(40, 40 * TALL);
  private homes: Array<{ x: number; y: number }> = [];
  private raf = 0;
  private last = 0;
  private shown: WaterState = [];
  /** The rack with every tube that stands still, drawn once and laid down as one picture */
  private readonly calmLayer = document.createElement('canvas');
  private calmKey = '';
  onPlace: (boxes: Array<{ x: number; y: number; w: number; h: number }>) => void = () => {};

  constructor(private readonly canvas: HTMLCanvasElement) {}

  resize(w: number, h: number): void {
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);
    if (w === this.size.w && h === this.size.h && dpr === this.size.dpr && this.homes.length === this.tubes.length) return;
    this.size = { w, h, dpr };
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.calmLayer.width = this.canvas.width;
    this.calmLayer.height = this.canvas.height;
    this.calmKey = '';
    const n = this.tubes.length;
    if (!n || !w || !h) return;
    // As large as the space allows, in one row, two or three
    let best = { tube: 0, rows: 1, cols: n };
    for (const rows of [1, 2, 3]) {
      const cols = Math.ceil(n / rows);
      const tube = Math.min(w / (cols * 1.42 + 0.35), h / rows / (TALL + 1.25), 66);
      if (tube > best.tube + 1) best = { tube, rows, cols };
    }
    const { tube, rows, cols } = best;
    this.shape = tubeShape(tube, tube * TALL);
    const stepX = Math.min(tube * 2.1, (w - tube * 0.6) / cols);
    const stepY = Math.min(h / rows, tube * (TALL + 1.7));
    const top = (h - stepY * rows) / 2;
    this.homes = this.tubes.map((_, i) => {
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, n - row * cols);
      return { x: w / 2 + ((i % cols) - (inRow - 1) / 2) * stepX, y: top + stepY * (row + 1) - tube * 0.38 };
    });
    this.onPlace(this.homes.map(({ x, y }) => ({ x: x - tube * 0.62, y: y - tube * (TALL + 0.25), w: tube * 1.24, h: tube * (TALL + 0.4) })));
    this.wake();
  }

  /** Shows a new position: poured if one pour leads there, otherwise as it is */
  show(s: WaterState): void {
    const fresh = this.shown.length !== s.length;
    const step = fresh || this.calm ? null : pourBetween(this.shown, s);
    this.shown = s;
    if (step) this.flights.push({ ...step, at: performance.now(), began: null, heard: false });
    else {
      this.flights = [];
      this.tubes = s.map((t, i) => ({ lift: 0, vLift: 0, slosh: 0, vSlosh: fresh ? 0 : 1.6, ...(this.tubes[i] ?? {}), layers: layersOf(t), cork: sortedTube(t) ? 1 : 0 }));
    }
    this.wake();
  }
  wake(): void {
    if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); }
  }
  stop(): void { cancelAnimationFrame(this.raf); this.raf = 0; }

  private readonly frame = (now: number): void => {
    this.raf = 0;
    const dt = Math.min(0.034, Math.max(0.001, (now - this.last) / 1000));
    this.last = now;
    if (this.draw(now, dt)) this.raf = requestAnimationFrame(this.frame);
  };

  private draw(now: number, dt: number): boolean {
    const top = this.canvas.getContext('2d');
    const under = this.calmLayer.getContext('2d');
    if (!top || !under || this.homes.length !== this.tubes.length) return false;
    const { w: W, h: H, dpr } = this.size;
    const t = this.shape;
    let busy = false;

    // Falling behind a quick player? Then everything goes faster.
    const pace = 1 + Math.max(0, this.flights.length - 1) * 0.7;
    const used = new Set<number>();
    const poses = this.homes.map((h, i): Pose => ({ x: h.x, y: h.y - this.tubes[i]!.lift, lean: 0, slosh: this.tubes[i]!.slosh }));
    const streams: Array<{ f: Flight; lip: [number, number]; head: number; tail: number }> = [];
    const over: number[] = [];

    for (const f of [...this.flights]) {
      if (used.has(f.a) || used.has(f.b)) { used.add(f.a); used.add(f.b); busy = true; continue; }
      used.add(f.a);
      used.add(f.b);
      busy = true;
      f.began ??= now;
      const time = (now - f.began) * pace;
      const flow = POUR_MS * f.n + 90;
      const [from, to] = [this.tubes[f.a]!, this.tubes[f.b]!];
      const home = this.homes[f.a]!;
      const goal = this.homes[f.b]!;
      // It comes from its own side, unless there is no room there
      const room = t.h * 0.95;
      const right = home.x === goal.x ? goal.x > W / 2 : home.x < goal.x;
      const side = right ? (goal.x - room < 0 && goal.x + room < W ? -1 : 1) : goal.x + room > W && goal.x - room > 0 ? 1 : -1;
      const poured = clamp((time - GO_MS) / flow);
      const left = f.had - f.n * poured;
      const lean = side * pourLean(t, Math.max(0.02, left));
      // Its lip hangs just over the middle of the other opening
      const lip: [number, number] = [goal.x - side * t.w * 0.1, goal.y - t.h - t.w * 0.42];
      const at = onPage({ x: 0, y: 0, lean, slosh: 0 }, (side * t.w) / 2, t.h);
      const there = { x: lip[0] - at[0], y: lip[1] - at[1], lean };
      const k = time < GO_MS ? ease(clamp(time / GO_MS)) : time < GO_MS + flow ? 1 : 1 - ease(clamp((time - GO_MS - flow) / BACK_MS));
      const lifted = this.tubes[f.a]!.lift;
      const arc = Math.sin(Math.PI * k) * t.w * 0.35 * (k < 1 ? 1 : 0);
      const was = poses[f.a]!;
      poses[f.a] = { x: home.x + (there.x - home.x) * k, y: home.y - lifted * (1 - k) + (there.y - home.y) * k - arc, lean: lean * k, slosh: 0 };
      from.vSlosh += ((poses[f.a]!.x - was.x) / t.w) * 0.02;
      over.push(f.a);
      // What has left the one is in the other a moment later
      const gone = f.n * poured;
      const come = f.n * clamp((time - GO_MS - 90) / (flow - 90));
      from.layers = layersOf(this.before(f.a, f)).map((l, i, all) => (i === all.length - 1 ? { ...l, v: Math.max(0, l.v - gone) } : l));
      const base = layersOf(this.before(f.b, f));
      const last = base[base.length - 1];
      to.layers = come <= 0 ? base : last?.c === f.c ? [...base.slice(0, -1), { c: f.c, v: last.v + come }] : [...base, { c: f.c, v: come }];
      if (time >= GO_MS && !f.heard) { f.heard = true; audioManager.playSfx('water-pour', 1.12 - f.n * 0.06); }
      if (time > GO_MS && time < GO_MS + flow + 60) {
        streams.push({ f, lip, head: clamp((time - GO_MS) / 90), tail: clamp((time - GO_MS - flow + 40) / 100) });
        to.vSlosh += Math.sin(now / 60) * 0.02;
      }
      if (time >= GO_MS + flow + BACK_MS) {
        this.flights.splice(this.flights.indexOf(f), 1);
        this.settle(f);
        from.vSlosh = side * -1.5;
        to.vSlosh += side * 0.7;
        if (sortedTube(this.now(f.b))) { to.cork = 0.001; audioManager.playSfx('cork'); }
      }
    }

    const stirred = new Set(used);
    // Springs: a picked tube comes up, and water that was moved swings out
    this.tubes.forEach((tube, i) => {
      const want = this.picked === i && !used.has(i) ? t.w * 0.55 : 0;
      tube.vLift += ((want - tube.lift) * 420 - tube.vLift * 30) * dt;
      tube.lift += tube.vLift * dt;
      tube.vSlosh += (-tube.slosh * 260 - tube.vSlosh * 5.5) * dt;
      tube.slosh = Math.max(-0.3, Math.min(0.3, tube.slosh + tube.vSlosh * dt));
      if (Math.abs(want - tube.lift) > 0.1 || Math.abs(tube.vLift) > 1 || Math.abs(tube.slosh) > 0.0015 || Math.abs(tube.vSlosh) > 0.03) { busy = true; stirred.add(i); }
      else { tube.slosh = 0; tube.vSlosh = 0; tube.lift = want; tube.vLift = 0; }
      if (tube.cork > 0 && tube.cork < 1) { tube.cork = Math.min(1, tube.cork + dt * 3.2); busy = true; stirred.add(i); }
      if (!used.has(i)) poses[i] = { x: this.homes[i]!.x, y: this.homes[i]!.y - tube.lift, lean: 0, slosh: tube.slosh };
    });

    const shadow = (g: CanvasRenderingContext2D, i: number) => {
      const h = this.homes[i]!;
      const up = over.includes(i) ? 1 : clamp(this.tubes[i]!.lift / t.w);
      g.fillStyle = `rgba(0, 0, 0, ${0.42 * (1 - up * 0.7)})`;
      g.beginPath();
      g.ellipse(h.x + t.w * 0.1, h.y + t.w * 0.04, t.w * (0.5 + up * 0.12), t.w * 0.13, 0, 0, Math.PI * 2);
      g.fill();
    };
    const one = (g: CanvasRenderingContext2D, i: number) => {
      const tube = this.tubes[i]!;
      const p = poses[i]!;
      const still = !used.has(i);
      drawBack(g, t, p);
      const surface = drawWater(g, t, p, tube.layers, WATER, still ? MARK : undefined);
      for (const { f, lip, head, tail } of streams) {
        if (f.b !== i) continue;
        const y = surface ?? p.y - t.w * 0.12;
        drawStream(g, lip, [p.x, y], t.w * 0.17, WATER[f.c]!, head, tail);
        if (head >= 1 && tail < 1) {
          g.strokeStyle = 'rgba(255, 255, 255, 0.55)';
          g.lineWidth = t.w * 0.025;
          for (const r of [0, 0.5]) {
            const q = ((now / 420 + r) % 1);
            g.globalAlpha = 1 - q;
            g.beginPath();
            g.ellipse(p.x, y, t.w * (0.1 + q * 0.3), t.w * (0.1 + q * 0.3) * 0.22, 0, 0, Math.PI * 2);
            g.stroke();
          }
          g.globalAlpha = 1;
        }
      }
      drawFront(g, t, p, tube.cork > 0 ? 'rgba(255, 224, 130, 0.95)' : null);
      if (tube.cork > 0) drawCork(g, t, p, tube.cork);
    };
    const key = this.tubes.map((tube, i) => (stirred.has(i) ? '~' : `${tube.layers.map((l) => `${l.c}x${l.v}`).join()}/${tube.lift.toFixed(1)}/${tube.cork}`)).join('|');
    if (key !== this.calmKey) {
      this.calmKey = key;
      under.setTransform(dpr, 0, 0, dpr, 0, 0);
      under.clearRect(0, 0, W, H);
      this.drawRack(under);
      this.tubes.forEach((_, i) => { if (!stirred.has(i)) { shadow(under, i); one(under, i); } });
    }
    top.setTransform(1, 0, 0, 1, 0, 0);
    top.clearRect(0, 0, this.canvas.width, this.canvas.height);
    top.drawImage(this.calmLayer, 0, 0);
    top.setTransform(dpr, 0, 0, dpr, 0, 0);
    stirred.forEach((i) => shadow(top, i));
    stirred.forEach((i) => { if (!over.includes(i)) one(top, i); });
    over.forEach((i) => one(top, i));
    return busy;
  }

  /** What was in a tube before this flight, without the ones still waiting */
  private before(i: number, f: Flight): number[] {
    return this.back(i, this.flights.indexOf(f));
  }
  /** Undoes the flights from `k` on */
  private back(i: number, k: number): number[] {
    let t = this.shown[i]!.slice();
    for (let j = this.flights.length - 1; j >= k; j--) {
      const f = this.flights[j]!;
      if (f.a === i) t = [...t, ...Array<number>(f.n).fill(f.c)];
      if (f.b === i) t = t.slice(0, t.length - f.n);
    }
    return t;
  }
  private now(i: number): number[] { return this.back(i, 0); }
  private settle(f: Flight): void {
    for (const i of [f.a, f.b]) this.tubes[i]!.layers = layersOf(this.now(i));
  }

  private drawRack(g: CanvasRenderingContext2D): void {
    const t = this.shape;
    for (const y of [...new Set(this.homes.map((h) => h.y))]) {
      const row = this.homes.filter((h) => h.y === y);
      const [x0, x1] = [row[0]!.x - t.w * 0.95, row[row.length - 1]!.x + t.w * 0.95];
      const [up, down] = [y - t.w * 0.2, y + t.w * 0.14];
      g.fillStyle = 'rgba(0, 0, 0, 0.35)';
      g.beginPath();
      g.roundRect(x0 + 4, down, x1 - x0, t.w * 0.22, 8);
      g.fill();
      const board = g.createLinearGradient(0, up, 0, down);
      board.addColorStop(0, '#8E6238');
      board.addColorStop(1, '#C28E54');
      g.fillStyle = board;
      g.beginPath();
      g.moveTo(x0 + t.w * 0.22, up);
      g.lineTo(x1 - t.w * 0.22, up);
      g.lineTo(x1, down);
      g.lineTo(x0, down);
      g.closePath();
      g.fill();
      const face = g.createLinearGradient(0, down, 0, down + t.w * 0.16);
      face.addColorStop(0, '#E0B277');
      face.addColorStop(0.2, '#A97440');
      face.addColorStop(1, '#6E4520');
      g.fillStyle = face;
      g.beginPath();
      g.roundRect(x0, down, x1 - x0, t.w * 0.16, [0, 0, 6, 6]);
      g.fill();
    }
  }
}

export const WaterBoard: React.FC<MindBoardProps<WaterPuzzle, WaterState>> = ({ s, look, active, onChange }) => {
  const [picked, setPicked] = useState<number | null>(null);
  const [boxes, setBoxes] = useState<Array<{ x: number; y: number; w: number; h: number }>>([]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const shelf = useRef<Shelf | null>(null);
  const calm = useAppStore((st) => st.preferences.reducedMotion || st.preferences.animationIntensity === 'off');
  const count = s.length;

  useEffect(() => {
    const it = new Shelf(canvas.current!);
    shelf.current = it;
    it.onPlace = setBoxes;
    it.show(s);
    const measure = () => it.resize(room.current!.clientWidth, room.current!.clientHeight);
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(room.current!);
    return () => { watch.disconnect(); it.stop(); shelf.current = null; };
    // A shelf is made for one number of tubes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);
  useEffect(() => { if (shelf.current) { shelf.current.calm = calm; shelf.current.show(s); } setPicked(null); }, [s, calm]);
  useEffect(() => { if (shelf.current) { shelf.current.picked = picked; shelf.current.wake(); } }, [picked]);

  const tap = (i: number) => {
    if (!active) return;
    audioManager.unlock();
    if (picked === null || picked === i) {
      if (picked === null && (s[i]!.length === 0 || sortedTube(s[i]!))) return;
      audioManager.playSfx(picked === i ? 'tube-down' : 'tube-lift');
      setPicked(picked === i ? null : i);
      return;
    }
    if (!canPour(s, picked, i)) {
      audioManager.playSfx('error');
      setPicked(s[i]!.length && !sortedTube(s[i]!) ? i : null);
      return;
    }
    onChange(pour(s, picked, i));
  };
  const labels = useMemo(() => s.map((t, i) => `Tube ${i + 1}: ${t.length ? [...t].reverse().map((c) => MARK[c]).join(' ') : 'empty'}${sortedTube(t) ? ', sorted' : ''}`), [s]);
  return (
    <div ref={room} className="vt-water" data-rows={count > 6 ? 2 : 1} role="group" aria-label="Tubes">
      <canvas ref={canvas} aria-hidden="true" />
      {boxes.length === count && s.map((_, i) => (
        <button
          key={i}
          type="button"
          onClick={() => tap(i)}
          aria-pressed={picked === i}
          aria-label={labels[i]}
          className={cn('vt-water-tap', look.has(i) && 'vt-water-look')}
          style={{ left: boxes[i]!.x, top: boxes[i]!.y, width: boxes[i]!.w, height: boxes[i]!.h }}
        />
      ))}
    </div>
  );
};
