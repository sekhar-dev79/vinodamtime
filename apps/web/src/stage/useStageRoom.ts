import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

/** Header, and the air above and below the board, on a plain screen */
const CHROME = 79;

/**
 * Boards are sized from the height of the screen. A notch, a gesture bar or a row of reactions takes some of that
 * away, so this measures what the board area really gets and hands it over as if the screen were that tall.
 */
export function useStageRoom(ref: RefObject<HTMLElement>): void {
  const on = useRef<{ el: HTMLElement; stop: () => void } | null>(null);
  // The board area can be a new one after a result screen, so this looks again after every render
  useLayoutEffect(() => {
    const el = ref.current;
    if (el === (on.current?.el ?? null)) return;
    on.current?.stop();
    on.current = null;
    const stage = el?.closest<HTMLElement>('.vt-stage');
    if (!el || !stage) return;
    const measure = () => {
      const { paddingTop, paddingBottom } = getComputedStyle(el);
      const room = el.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom);
      if (room > 0) stage.style.setProperty('--vt-vh', `${Math.floor(room + CHROME)}px`);
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    on.current = { el, stop: () => { watch.disconnect(); stage.style.removeProperty('--vt-vh'); } };
  });
  useEffect(() => () => { on.current?.stop(); on.current = null; }, []);
}
