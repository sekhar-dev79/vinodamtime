/** Board rules on a flat array: 0 empty, 1 man, 2 king; positive is Red, who moves up the board (towards row 0) */
export interface CheckersRules {
  /** Russian rules: men take backwards, kings fly, and a man crowned mid-capture carries on as a king */
  flying: boolean;
  mandatory: boolean;
}
export interface Position {
  b: Int8Array;
  side: 1 | -1;
  /** The piece in the middle of a capture, and what it has jumped. Jumped pieces leave the board when it lands for good. */
  forced: number;
  jumped: ReadonlyArray<number>;
}
export interface Step {
  from: number;
  to: number;
  over: number;
}

const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const;
const inside = (r: number, c: number) => r >= 0 && r < 8 && c >= 0 && c < 8;
const crowns = (sq: number, side: number) => (side > 0 ? sq < 8 : sq > 55);

export function capturesFrom(b: Int8Array, sq: number, rules: CheckersRules, jumped: ReadonlyArray<number>): Step[] {
  const piece = b[sq]!;
  const side = piece > 0 ? 1 : -1;
  const king = piece * side === 2;
  const out: Step[] = [];
  b[sq] = 0; // the piece has left this square, so it may pass over it again
  const r0 = sq >> 3;
  const c0 = sq & 7;
  for (const [dr, dc] of DIRS) {
    if (!king && !rules.flying && dr !== -side) continue;
    let r = r0 + dr;
    let c = c0 + dc;
    if (king && rules.flying) while (inside(r, c) && !b[r * 8 + c]) {
      r += dr;
      c += dc;
    }
    if (!inside(r, c)) continue;
    const over = r * 8 + c;
    if (b[over]! * side >= 0 || jumped.includes(over)) continue;
    const landings: Step[] = [];
    r += dr;
    c += dc;
    while (inside(r, c) && !b[r * 8 + c]) {
      landings.push({ from: sq, to: r * 8 + c, over });
      if (!king || !rules.flying) break;
      r += dr;
      c += dc;
    }
    // A flying king has to stop where it can take again, if there is such a square
    const onward = landings.length > 1 ? landings.filter(({ to }) => {
      b[to] = piece;
      const more = capturesFrom(b, to, rules, [...jumped, over]).length > 0;
      b[to] = 0;
      return more;
    }) : [];
    out.push(...(onward.length ? onward : landings));
  }
  b[sq] = piece;
  return out;
}

export function legalSteps({ b, side, forced, jumped }: Position, rules: CheckersRules): Step[] {
  if (forced >= 0) return capturesFrom(b, forced, rules, jumped);
  const takes: Step[] = [];
  const quiet: Step[] = [];
  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq]! * side;
    if (p <= 0) continue;
    takes.push(...capturesFrom(b, sq, rules, []));
    if (takes.length && rules.mandatory) continue;
    for (const [dr, dc] of DIRS) {
      if (p === 1 && dr !== -side) continue;
      let r = (sq >> 3) + dr;
      let c = (sq & 7) + dc;
      while (inside(r, c) && !b[r * 8 + c]) {
        quiet.push({ from: sq, to: r * 8 + c, over: -1 });
        if (p === 1 || !rules.flying) break;
        r += dr;
        c += dc;
      }
    }
  }
  return takes.length && rules.mandatory ? takes : [...takes, ...quiet];
}

export function playStep(pos: Position, step: Step, rules: CheckersRules): { next: Position; crowned: boolean } {
  const b = pos.b.slice();
  const { side } = pos;
  const crowned = b[step.from]! * side === 1 && crowns(step.to, side);
  b[step.to] = crowned ? 2 * side : b[step.from]!;
  b[step.from] = 0;
  if (step.over >= 0) {
    const jumped = [...pos.jumped, step.over];
    if ((!crowned || rules.flying) && capturesFrom(b, step.to, rules, jumped).length > 0) {
      return { next: { b, side, forced: step.to, jumped }, crowned };
    }
    for (const sq of jumped) b[sq] = 0;
  }
  return { next: { b, side: side > 0 ? -1 : 1, forced: -1, jumped: [] }, crowned };
}
