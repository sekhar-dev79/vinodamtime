import { useAppStore } from '../state/useAppStore';

/** Whether things may fly about at all */
export const still = (): boolean => {
  const { reducedMotion, animationIntensity } = useAppStore.getState().preferences;
  return reducedMotion || animationIntensity === 'off' || document.hidden || typeof Element.prototype.animate !== 'function';
};

export interface Flight {
  ms?: number;
  delay?: number;
  /** Degrees it is turned by when it sets off */
  spin?: number;
  /** How much bigger it is halfway, held up to the eye */
  lift?: number;
  /** The real thing at the end of the way, kept out of sight until this one arrives */
  hide?: HTMLElement | null;
}

/**
 * Sends a copy of something from one place to another across a layer that nothing cuts off, such as a card from the
 * deck to a hand. The browser gets the whole way at once, so it stays smooth while the page redraws the rest.
 */
export function fly(layer: HTMLElement, what: HTMLElement, from: DOMRect, to: DOMRect, { ms = 380, delay = 0, spin = 0, lift = 1.12, hide }: Flight = {}): void {
  if (still() || from.width === 0 || to.width === 0) return;
  const base = layer.getBoundingClientRect();
  const copy = what.cloneNode(true) as HTMLElement;
  copy.removeAttribute('id');
  copy.setAttribute('aria-hidden', 'true');
  copy.inert = true;
  Object.assign(copy.style, { position: 'absolute', left: `${to.left - base.left}px`, top: `${to.top - base.top}px`, width: `${to.width}px`, height: `${to.height}px`, margin: '0', transform: 'none', rotate: 'none', translate: 'none', animation: 'none', transition: 'none', pointerEvents: 'none', zIndex: '40' });
  layer.appendChild(copy);
  const dx = from.left + from.width / 2 - to.left - to.width / 2;
  const dy = from.top + from.height / 2 - to.top - to.height / 2;
  const size = from.width / to.width;
  const at = (s: number, up: number) => `translate(${(dx * (1 - s)).toFixed(1)}px, ${(dy * (1 - s)).toFixed(1)}px) rotate(${(spin * (1 - s)).toFixed(1)}deg) scale(${((size + (1 - size) * s) * up).toFixed(3)})`;
  const timing: KeyframeAnimationOptions = { duration: ms, delay, fill: 'both' };
  const frames: Keyframe[] = [];
  for (let k = 0; k <= 12; k++) {
    const t = k / 12;
    // Leaves gently, arrives gently
    const s = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2;
    frames.push({ transform: at(s, 1 + (lift - 1) * Math.sin(Math.PI * t)), offset: t });
  }
  const way = copy.animate(frames, timing);
  hide?.animate([{ opacity: 0 }, { opacity: 0 }], { duration: ms + delay, fill: 'backwards' });
  const done = () => copy.remove();
  way.finished.then(done, done);
  // A page in the background may never finish its animations
  setTimeout(done, ms + delay + 400);
}
