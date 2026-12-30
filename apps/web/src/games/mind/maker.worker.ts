import { seededSource } from '@vinodam/game-mind';
import { MAKERS, type MakeOrder } from './makers';

const post = self.postMessage.bind(self) as (m: unknown) => void;
self.onmessage = (e: MessageEvent<MakeOrder>) => {
  const { no, id, level, seed, seen } = e.data;
  post({ no, p: MAKERS[id]!(level, seededSource(seed), seen) });
};
