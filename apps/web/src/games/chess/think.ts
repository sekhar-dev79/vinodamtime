import { chessModule, type ChessAction, type ChessLevel, type ChessState } from '@vinodam/game-chess';
import { browserRng } from '../solo/rng';

let worker: Worker | null | undefined;
let nextId = 0;
const waiting = new Map<number, { state: ChessState; level: ChessLevel; done: (a: ChessAction | null) => void }>();

const here = (state: ChessState, level: ChessLevel) =>
  chessModule.getBotAction!(state, state.currentTurnPlayerId, level, chessModule.defaultConfig, browserRng) as ChessAction | null;

function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try {
    const w = new Worker(new URL('./chess.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ id: number; action: ChessAction | null }>) => {
      waiting.get(e.data.id)?.done(e.data.action);
      waiting.delete(e.data.id);
    };
    // Old browsers cannot load module workers: answer on the page instead
    w.onerror = () => {
      worker = null;
      for (const { state, level, done } of waiting.values()) done(here(state, level));
      waiting.clear();
    };
    worker = w;
  } catch {
    worker = null;
  }
  return worker;
}

/** The move the bot would play for whoever is to move */
export function thinkChess(state: ChessState, level: ChessLevel): Promise<ChessAction | null> {
  const w = getWorker();
  if (!w) return Promise.resolve(here(state, level));
  return new Promise((done) => {
    const id = ++nextId;
    waiting.set(id, { state, level, done });
    w.postMessage({ id, state, level });
  });
}
