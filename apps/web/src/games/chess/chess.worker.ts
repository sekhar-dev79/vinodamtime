import { chessModule, type ChessLevel, type ChessState } from '@vinodam/game-chess';
import { browserRng } from '../solo/rng';

/** The deeper levels can think for a second or two, so they do it away from the page */
self.onmessage = (e: MessageEvent<{ id: number; state: ChessState; level: ChessLevel }>) => {
  const { id, state, level } = e.data;
  self.postMessage({ id, action: chessModule.getBotAction!(state, state.currentTurnPlayerId, level, chessModule.defaultConfig, browserRng) });
};
