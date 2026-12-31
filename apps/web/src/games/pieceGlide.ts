import type { CSSProperties } from 'react';

/** How long a piece is on its way: a little longer the further it goes */
export function glideMs(move: { from: number; to: number }): number {
  const far = Math.hypot((move.from % 8) - (move.to % 8), Math.floor(move.from / 8) - Math.floor(move.to / 8));
  return Math.round(210 + Math.min(7, far) * 32);
}

/** Start offset, in squares, for the `vt-piece-glide` animation on an 8x8 board */
export function glideFrom(move: { from: number; to: number }, flipped: boolean): CSSProperties {
  const sign = flipped ? -1 : 1;
  const dc = ((move.from % 8) - (move.to % 8)) * sign;
  const dr = (Math.floor(move.from / 8) - Math.floor(move.to / 8)) * sign;
  return { '--glide-x': `${dc * 100}%`, '--glide-y': `${dr * 100}%`, '--glide-ms': `${glideMs(move)}ms` } as CSSProperties;
}
