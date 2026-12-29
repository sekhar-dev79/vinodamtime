import type { CSSProperties } from 'react';

/** Start offset, in squares, for the `vt-piece-glide` animation on an 8x8 board */
export function glideFrom(move: { from: number; to: number }, flipped: boolean): CSSProperties {
  const sign = flipped ? -1 : 1;
  const dc = ((move.from % 8) - (move.to % 8)) * sign;
  const dr = (Math.floor(move.from / 8) - Math.floor(move.to / 8)) * sign;
  return { '--glide-x': `${dc * 100}%`, '--glide-y': `${dr * 100}%` } as CSSProperties;
}
