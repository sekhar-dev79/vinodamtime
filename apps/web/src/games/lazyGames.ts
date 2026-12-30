import { lazy } from 'react';
import chessWorkerUrl from './chess/chess.worker?worker&url';
import mindWorkerUrl from './mind/maker.worker?worker&url';

const loadSolo = () => import('./soloGames');
const loadOnline = () => import('./jaldi/OnlineTambola');

export const SoloGame = lazy(loadSolo);
export const OnlineTambola = lazy(() => loadOnline().then((m) => ({ default: m.OnlineTambola })));

/** Resolves once the service worker is keeping files for this page, or after a while without one */
const offlineReady = () =>
  new Promise<void>((resolve) => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator) || navigator.serviceWorker.controller) return resolve();
    navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
    setTimeout(resolve, 8000);
    return undefined;
  });

/**
 * Fetches the games once the page has settled, so the next tap opens at once. The files this page started
 * with are asked for again, because on a first visit they came before the service worker could keep them.
 * After that a single visit is enough to play solo games without a connection.
 */
export async function warmGames(): Promise<void> {
  await offlineReady();
  await new Promise<void>((resolve) => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(() => resolve(), { timeout: 4000 });
    else setTimeout(resolve, 1500);
  });
  const loaded = performance.getEntriesByType('resource').map((r) => r.name).filter((u) => u.startsWith(`${location.origin}/assets/`));
  if (import.meta.env.PROD) [...loaded, chessWorkerUrl, mindWorkerUrl].forEach((u) => void fetch(u).catch(() => {}));
  await Promise.allSettled([loadSolo().then((m) => m.warmMind()), loadOnline()]);
}
