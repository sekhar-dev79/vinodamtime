import {
  getLudoGeometry,
  getRadialTokenPos,
  LUDO_HOME_COLUMNS,
  LUDO_TRACK_COORDS,
  toStateAbsoluteTrackSquare,
  type LudoState,
} from '@vinodam/game-ludo';

/** Board positions are percentages of the board, already turned so the viewer sits at the bottom */
export interface BoardPoint {
  x: number;
  y: number;
}

type Quarter = 'red' | 'green' | 'yellow' | 'blue';
/** Clockwise from the top left, which is also the direction of play */
const QUARTERS: ReadonlyArray<Quarter> = ['red', 'green', 'yellow', 'blue'];
const YARD_CENTRE: Record<Quarter, [number, number]> = { red: [3, 3], green: [12, 3], yellow: [12, 12], blue: [3, 12] };
const HOME_CENTRE: Record<Quarter, [number, number]> = { red: [6.62, 7.5], green: [7.5, 6.62], yellow: [8.38, 7.5], blue: [7.5, 8.38] };
export const YARD_SLOT_OFFSET = 0.88;

const rotate = (x: number, y: number, deg: number): BoardPoint => {
  const a = (deg * Math.PI) / 180;
  const dx = x - 50;
  const dy = y - 50;
  return { x: 50 + dx * Math.cos(a) - dy * Math.sin(a), y: 50 + dx * Math.sin(a) + dy * Math.cos(a) };
};

export const variantOf = (state: LudoState) => state.boardVariant ?? 'cross4';
export const armsOf = (state: LudoState): 4 | 6 | 8 => getLudoGeometry(variantOf(state)).arms as 4 | 6 | 8;

/** Degrees to turn the board so that `viewerId`'s yard ends up at the bottom (bottom left on the cross) */
export function boardTurn(state: LudoState, viewerId: string): number {
  const seat = seatIndex(state, viewerId);
  if (armsOf(state) === 4) return (3 - seat) * 90;
  return 180 - (seat + 0.5) * (360 / armsOf(state));
}

/** Which arm of the board a player owns, counted clockwise */
export function seatIndex(state: LudoState, playerId: string): number {
  if (armsOf(state) === 4) return Math.max(0, QUARTERS.indexOf(state.colors[playerId] as Quarter));
  return Math.max(0, state.playerOrder.indexOf(playerId));
}

/** Seats clockwise after the viewer: 0 is the viewer, on the cross 2 is straight across */
export function relativeSeat(state: LudoState, viewerId: string, playerId: string): number {
  const arms = armsOf(state);
  return (seatIndex(state, playerId) - seatIndex(state, viewerId) + arms) % arms;
}

export function tokenPoint(state: LudoState, playerId: string, relPos: number, tokenIndex: number, turnDeg: number): BoardPoint {
  const arms = armsOf(state);
  if (arms !== 4) {
    const p = getRadialTokenPos(arms, seatIndex(state, playerId), relPos, tokenIndex);
    return rotate(p.x / 10, p.y / 10, turnDeg);
  }
  const color = state.colors[playerId] as Quarter;
  const { homeEntry, finishedPos } = getLudoGeometry('cross4');
  let cx: number;
  let cy: number;
  if (relPos === -1) {
    cx = YARD_CENTRE[color][0] + (tokenIndex % 2 === 0 ? -YARD_SLOT_OFFSET : YARD_SLOT_OFFSET);
    cy = YARD_CENTRE[color][1] + (tokenIndex < 2 ? -YARD_SLOT_OFFSET : YARD_SLOT_OFFSET);
  } else if (relPos >= finishedPos) {
    [cx, cy] = HOME_CENTRE[color];
  } else {
    const [r, c] =
      relPos >= homeEntry
        ? LUDO_HOME_COLUMNS[color][relPos - homeEntry]!
        : LUDO_TRACK_COORDS[toStateAbsoluteTrackSquare(state, playerId, relPos)!]!;
    cx = c + 0.5;
    cy = r + 0.5;
  }
  return rotate((cx / 15) * 100, (cy / 15) * 100, turnDeg);
}

/** Width of one square as a percentage of the board */
export const squareSize = (arms: 4 | 6 | 8): number => (arms === 4 ? 100 / 15 : arms === 6 ? 4.6 : 3.8);

/** Fans out tokens that share a square, so none of them is ever hidden */
export function stackOffset(index: number, count: number): { dx: number; dy: number; scale: number } {
  if (count <= 1) return { dx: 0, dy: 0, scale: 1 };
  if (count === 2) return { dx: index === 0 ? -0.24 : 0.24, dy: 0, scale: 0.8 };
  const cols = count <= 4 ? 2 : 3;
  const rows = Math.ceil(count / cols);
  const col = index % cols;
  const row = Math.floor(index / cols);
  const step = count <= 4 ? 0.48 : 0.34;
  return { dx: (col - (cols - 1) / 2) * step, dy: (row - (rows - 1) / 2) * step, scale: count <= 4 ? 0.64 : 0.5 };
}
