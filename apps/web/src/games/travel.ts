import { useAppStore } from '../state/useAppStore';

/**
 * Moves a piece along its whole way in one go. The browser is given every step beforehand and plays them by itself,
 * so a token keeps gliding evenly even while the page is busy with something else.
 */
export interface Stop {
  /** Where the piece is drawn, in hundredths of the board */
  x: number;
  y: number;
  /** Size against the size it set off with */
  scale?: number;
}

export interface Travel {
  done: Promise<void>;
  /** Hands the piece back to its own style. Call it once that style says where the piece now is. */
  release: () => void;
}

/** Runs `then` after each leg, for the sound of every step */
export function eachStep(legs: number, ms: number, then: (leg: number) => void): () => void {
  const timers = Array.from({ length: legs }, (_, i) => setTimeout(() => then(i), ms * (i + 0.9)));
  return () => timers.forEach(clearTimeout);
}

export function travel(el: HTMLElement, stops: ReadonlyArray<Stop>, { ms, hop = false, delay = 0 }: { ms: number; hop?: boolean; delay?: number }): Travel {
  const { reducedMotion, animationIntensity } = useAppStore.getState().preferences;
  if (reducedMotion || animationIntensity === 'off') return { done: new Promise((ok) => setTimeout(ok, 120)), release: () => {} };
  const legs = stops.length - 1;
  if (legs < 1 || typeof el.animate !== 'function') return { done: Promise.resolve(), release: () => {} };
  const total = ms * legs;
  const place = ({ x, y, scale = 1 }: Stop) => `translate(${x.toFixed(3)}cqw, ${y.toFixed(3)}cqw) scale(${scale.toFixed(4)})`;
  const timing: KeyframeAnimationOptions = { duration: total, delay, fill: 'both' };
  const all = [
    el.animate(stops.map((s, i) => ({ transform: place(s), offset: i / legs, easing: hop ? 'cubic-bezier(0.36, 0.08, 0.64, 0.92)' : 'linear' })), timing),
  ];
  const body = el.querySelector<HTMLElement>('[data-body]');
  const shade = el.querySelector<HTMLElement>('[data-shade]');
  if (hop && body) {
    // Up quickly, hanging for a moment, down again, and a small give where it lands
    const frames: Keyframe[] = [];
    const low: Keyframe[] = [];
    for (let i = 0; i < legs; i++) {
      const at = (t: number) => (i + t) / legs;
      frames.push(
        { offset: at(0), transform: 'translateY(0) scale(1.05, 0.94)', easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)' },
        { offset: at(0.46), transform: 'translateY(-40%) scale(0.98, 1.04)', easing: 'cubic-bezier(0.6, 0, 0.85, 0.5)' },
        { offset: at(0.94), transform: 'translateY(0) scale(1)', easing: 'linear' },
      );
      low.push({ offset: at(0), transform: 'scale(1)', opacity: 1, easing: 'ease-out' }, { offset: at(0.46), transform: 'translate(16%, 6%) scale(0.76)', opacity: 0.55, easing: 'ease-in' }, { offset: at(0.94), transform: 'scale(1)', opacity: 1 });
    }
    frames.push({ offset: 1, transform: 'translateY(0) scale(1)' });
    low.push({ offset: 1, transform: 'scale(1)', opacity: 1 });
    all.push(body.animate(frames, timing));
    if (shade) all.push(shade.animate(low, timing));
  }
  return {
    // A page in the background may hold its animations back, but the game goes on
    done: Promise.race([Promise.all(all.map((a) => a.finished)), new Promise((ok) => setTimeout(ok, delay + total + 300))]).then(() => undefined, () => undefined),
    release: () => all.forEach((a) => a.cancel()),
  };
}
