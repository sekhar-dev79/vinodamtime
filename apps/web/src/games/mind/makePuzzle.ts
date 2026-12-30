import { seededSource } from '@vinodam/game-mind';
import { MAKERS, type MakeOrder } from './makers';

/*
 * The largest boards take a second or more to think up on a phone, so a worker does it and the screen never stands still.
 * Where a worker cannot run, the page does the thinking itself.
 */
let worker: Worker | null = null;
let broken = false;
let count = 0;
const waiting = new Map<number, { order: MakeOrder; give: (p: unknown) => void }>();

const here = (o: MakeOrder) => MAKERS[o.id]!(o.level, seededSource(o.seed), o.seen);
const giveUp = () => {
  broken = true;
  worker?.terminate();
  worker = null;
  for (const { order, give } of waiting.values()) give(here(order));
  waiting.clear();
};

export function makePuzzle(ask: Omit<MakeOrder, 'no'>): Promise<unknown> {
  const order = { ...ask, no: ++count };
  if (!broken && !worker) {
    try {
      worker = new Worker(new URL('./maker.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<{ no: number; p: unknown }>) => {
        waiting.get(e.data.no)?.give(e.data.p);
        waiting.delete(e.data.no);
      };
      worker.onerror = giveUp;
    } catch {
      broken = true;
    }
  }
  if (broken || !worker) return new Promise((give) => { setTimeout(() => give(here(order)), 20); });
  // An older order still being thought up is no longer wanted by anyone
  return new Promise((give) => {
    waiting.set(order.no, { order, give });
    worker!.postMessage(order);
  });
}
