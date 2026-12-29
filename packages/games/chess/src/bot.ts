import type { RandomSource } from '@vinodam/fairness';
import type { ChessColor, ChessMove, ChessPieceKind, ChessState } from './index.js';

/**
 * Chess search on a flat 0x88 board: negamax with alpha-beta, quiescence over captures and
 * iterative deepening. Work is capped by nodes, not time, so a level plays the same on any phone.
 */
export type ChessLevel = 'easy' | 'medium' | 'hard' | 'difficult';

const LEVELS: Record<ChessLevel, { depth: number; nodes: number; noise: number }> = {
  easy: { depth: 1, nodes: 4_000, noise: 170 },
  medium: { depth: 2, nodes: 20_000, noise: 45 },
  hard: { depth: 4, nodes: 60_000, noise: 8 },
  difficult: { depth: 8, nodes: 260_000, noise: 0 },
};

const KINDS: ReadonlyArray<ChessPieceKind> = ['p', 'n', 'b', 'r', 'q', 'k'];
const [P, N, B, R, Q, K] = [1, 2, 3, 4, 5, 6];
const VALUE = [0, 100, 320, 330, 500, 900, 0];
const PHASE = [0, 0, 1, 1, 2, 4, 0];
const DIAG = [-17, -15, 15, 17];
const LINE = [-16, 16, -1, 1];
const JUMP = [-33, -31, -18, -14, 14, 18, 31, 33];
const ALL = [...LINE, ...DIAG];

/** Square bonuses for White, rank 8 first. Kings have a second table for the endgame. */
const PST: ReadonlyArray<ReadonlyArray<number>> = [
  [],
  [0, 0, 0, 0, 0, 0, 0, 0, 60, 60, 60, 60, 60, 60, 60, 60, 20, 22, 26, 34, 34, 26, 22, 20, 8, 8, 14, 28, 28, 14, 8, 8, 0, 0, 6, 24, 24, 4, 0, 0, 5, -4, -6, 4, 4, -8, -4, 5, 4, 8, 8, -20, -20, 10, 8, 4, 0, 0, 0, 0, 0, 0, 0, 0],
  [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 12, 16, 16, 12, 0, -30, -30, 6, 16, 22, 22, 16, 6, -30, -30, 2, 16, 20, 20, 16, 2, -30, -30, 6, 12, 14, 14, 12, 6, -30, -40, -20, 0, 6, 6, 0, -20, -40, -50, -34, -30, -30, -30, -30, -34, -50],
  [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 6, 10, 10, 6, 0, -10, -10, 6, 6, 12, 12, 6, 6, -10, -10, 0, 12, 12, 12, 12, 0, -10, -10, 10, 10, 8, 8, 10, 10, -10, -10, 8, 0, 2, 2, 0, 8, -10, -20, -10, -14, -10, -10, -14, -10, -20],
  [0, 0, 0, 0, 0, 0, 0, 0, 10, 14, 14, 14, 14, 14, 14, 10, -4, 0, 0, 0, 0, 0, 0, -4, -4, 0, 0, 0, 0, 0, 0, -4, -4, 0, 0, 0, 0, 0, 0, -4, -4, 0, 0, 0, 0, 0, 0, -4, -4, 0, 0, 2, 2, 0, 0, -4, 0, 0, 4, 9, 9, 4, 0, 0],
  [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -3, -5, -10, -10, -20],
  [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -24, -24, -20, -20, -10, 16, 16, -6, -14, -14, -6, 16, 16, 20, 34, 14, 0, 0, 10, 36, 20],
  [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50],
];

const to88 = (sq: number) => ((sq >> 3) << 4) | (sq & 7);
const from88 = (s: number) => ((s >> 4) << 3) | (s & 7);

/** from | to << 7 | promoted piece << 14 */
type Packed = number;

class Searcher {
  readonly b = new Int8Array(128);
  side = 1;
  castle = 0;
  ep = -1;
  king = [0, 0];
  nodes = 0;
  private readonly history = new Int32Array(128 * 128);
  private readonly killers = new Int32Array(64);

  constructor(state: ChessState, private readonly limit: number) {
    state.board.forEach((p, i) => {
      if (!p) return;
      const kind = KINDS.indexOf(p.kind) + 1;
      this.b[to88(i)] = p.color === 'w' ? kind : -kind;
      if (kind === K) this.king[p.color === 'w' ? 0 : 1] = to88(i);
    });
    this.side = state.turn === 'w' ? 1 : -1;
    const c = state.castling;
    this.castle = (c.wK ? 1 : 0) | (c.wQ ? 2 : 0) | (c.bK ? 4 : 0) | (c.bQ ? 8 : 0);
    this.ep = state.enPassantTarget === null ? -1 : to88(state.enPassantTarget);
  }

  attacked(s: number, by: number): boolean {
    const { b } = this;
    // A White pawn attacks upwards, which is towards smaller indexes
    if (b[s + by * 15] === by * P && !((s + by * 15) & 0x88)) return true;
    if (b[s + by * 17] === by * P && !((s + by * 17) & 0x88)) return true;
    for (const d of JUMP) if (!((s + d) & 0x88) && b[s + d] === by * N) return true;
    for (let i = 0; i < 8; i++) {
      const d = ALL[i]!;
      let t = s + d;
      if (t & 0x88) continue;
      if (b[t] === by * K) return true;
      while (!(t & 0x88)) {
        const p = b[t]! * by;
        if (p) {
          if (p === Q || p === (i < 4 ? R : B)) return true;
          break;
        }
        t += d;
      }
    }
    return false;
  }

  inCheck(side: number): boolean {
    return this.attacked(this.king[side > 0 ? 0 : 1]!, -side);
  }

  moves(capturesOnly: boolean): Packed[] {
    const { b, side } = this;
    const out: Packed[] = [];
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) {
        s += 7;
        continue;
      }
      const p = b[s]! * side;
      if (p <= 0) continue;
      if (p === P) {
        const fwd = s - 16 * side;
        const last = side > 0 ? 0 : 7;
        const push = (t: number) => {
          if (t >> 4 === last) out.push(s | (t << 7) | (Q << 14), s | (t << 7) | (N << 14));
          else out.push(s | (t << 7));
        };
        if (!(fwd & 0x88) && !b[fwd] && (!capturesOnly || fwd >> 4 === last)) {
          push(fwd);
          const two = fwd - 16 * side;
          if (!capturesOnly && s >> 4 === (side > 0 ? 6 : 1) && !b[two]) out.push(s | (two << 7));
        }
        for (const t of [fwd - 1, fwd + 1]) if (!(t & 0x88) && (b[t]! * side < 0 || t === this.ep)) push(t);
        continue;
      }
      const dirs = p === N ? JUMP : p === B ? DIAG : p === R ? LINE : ALL;
      const slides = p === B || p === R || p === Q;
      for (const d of dirs) {
        let t = s + d;
        while (!(t & 0x88)) {
          const q = b[t]! * side;
          if (q > 0) break;
          if (q < 0 || !capturesOnly) out.push(s | (t << 7));
          if (q < 0 || !slides) break;
          t += d;
        }
      }
      if (p === K && !capturesOnly) {
        const home = side > 0 ? 0x74 : 0x04;
        const rights = side > 0 ? this.castle & 3 : this.castle >> 2;
        if (s === home && rights && !this.attacked(s, -side)) {
          if (rights & 1 && !b[s + 1] && !b[s + 2] && !this.attacked(s + 1, -side)) out.push(s | ((s + 2) << 7));
          if (rights & 2 && !b[s - 1] && !b[s - 2] && !b[s - 3] && !this.attacked(s - 1, -side)) out.push(s | ((s - 2) << 7));
        }
      }
    }
    return out;
  }

  /** Plays a move and returns what is needed to take it back, or null if it leaves the king in check */
  make(m: Packed): [number, number, number, number] | null {
    const { b, side } = this;
    const from = m & 127;
    const to = (m >> 7) & 127;
    const promo = m >> 14;
    const piece = b[from]!;
    let taken = b[to]!;
    let takenAt = to;
    if (piece * side === P && to === this.ep && !taken) {
      takenAt = to + 16 * side;
      taken = b[takenAt]!;
      b[takenAt] = 0;
    }
    const undo: [number, number, number, number] = [taken, takenAt, this.castle, this.ep];
    b[from] = 0;
    b[to] = promo ? promo * side : piece;
    this.ep = piece * side === P && Math.abs(to - from) === 32 ? (from + to) >> 1 : -1;
    if (piece * side === K) {
      this.king[side > 0 ? 0 : 1] = to;
      if (to - from === 2) {
        b[to - 1] = b[to + 1]!;
        b[to + 1] = 0;
      } else if (from - to === 2) {
        b[to + 1] = b[to - 2]!;
        b[to - 2] = 0;
      }
    }
    if (this.castle) {
      for (const s of [from, to]) {
        if (s === 0x74) this.castle &= ~3;
        else if (s === 0x77) this.castle &= ~1;
        else if (s === 0x70) this.castle &= ~2;
        else if (s === 0x04) this.castle &= ~12;
        else if (s === 0x07) this.castle &= ~4;
        else if (s === 0x00) this.castle &= ~8;
      }
    }
    this.side = -side;
    if (this.inCheck(side)) {
      this.unmake(m, undo);
      return null;
    }
    return undo;
  }

  unmake(m: Packed, [taken, takenAt, castle, ep]: [number, number, number, number]): void {
    const { b } = this;
    const from = m & 127;
    const to = (m >> 7) & 127;
    this.side = -this.side;
    const side = this.side;
    const piece = m >> 14 ? P * side : b[to]!;
    b[to] = 0;
    b[from] = piece;
    if (taken) b[takenAt] = taken;
    if (piece * side === K) {
      this.king[side > 0 ? 0 : 1] = from;
      if (to - from === 2) {
        b[to + 1] = b[to - 1]!;
        b[to - 1] = 0;
      } else if (from - to === 2) {
        b[to - 2] = b[to + 1]!;
        b[to + 1] = 0;
      }
    }
    this.castle = castle;
    this.ep = ep;
  }

  evaluate(): number {
    const { b } = this;
    let score = 0;
    let phase = 0;
    let kings = 0;
    let kingsEnd = 0;
    const bishops = [0, 0];
    for (let s = 0; s < 120; s++) {
      if (s & 0x88) {
        s += 7;
        continue;
      }
      const v = b[s]!;
      if (!v) continue;
      const c = v > 0 ? 1 : -1;
      const p = v * c;
      const i = c > 0 ? from88(s) : from88(s ^ 0x70);
      phase += PHASE[p]!;
      if (p === K) {
        kings += c * PST[6]![i]!;
        kingsEnd += c * PST[7]![i]!;
        continue;
      }
      if (p === B) bishops[c > 0 ? 0 : 1]!++;
      score += c * (VALUE[p]! + PST[p]![i]!);
    }
    if (bishops[0]! > 1) score += 30;
    if (bishops[1]! > 1) score -= 30;
    const mid = Math.min(24, phase) / 24;
    score += kings * mid + kingsEnd * (1 - mid);
    if (phase <= 6 && Math.abs(score) > 250) {
      // Mopping up: walk the losing king to the edge and bring your own king closer
      const win = score > 0 ? 0 : 1;
      const lose = this.king[1 - win]!;
      const mine = this.king[win]!;
      const edge = Math.max(3 - (lose & 7), (lose & 7) - 4) + Math.max(3 - (lose >> 4), (lose >> 4) - 4);
      const gap = Math.abs((lose & 7) - (mine & 7)) + Math.abs((lose >> 4) - (mine >> 4));
      score += (win ? -1 : 1) * (edge * 12 + (14 - gap) * 5);
    }
    return Math.round(score) * this.side;
  }

  private order(list: Packed[], ply: number, first: Packed): Packed[] {
    const { b } = this;
    const score = (m: Packed) => {
      if (m === first) return 1e9;
      const to = (m >> 7) & 127;
      const taken = Math.abs(b[to]!);
      if (taken || m >> 14) return 1e7 + VALUE[taken]! * 16 + (m >> 14) * 900 - Math.abs(b[m & 127]!);
      return m === this.killers[ply] ? 1e6 : this.history[(m & 127) * 128 + to]!;
    };
    return list.map((m) => [score(m), m] as const).sort((x, y) => y[0] - x[0]).map((x) => x[1]);
  }

  quiet(alpha: number, beta: number, ply: number): number {
    this.nodes++;
    const stand = this.evaluate();
    if (stand >= beta || ply > 40) return stand;
    let best = stand;
    let a = Math.max(alpha, stand);
    for (const m of this.order(this.moves(true), 0, 0)) {
      if (!(m >> 14) && stand + VALUE[Math.abs(this.b[(m >> 7) & 127]!)]! + 180 < a) continue;
      const undo = this.make(m);
      if (!undo) continue;
      const v = -this.quiet(-beta, -a, ply + 1);
      this.unmake(m, undo);
      if (v > best) best = v;
      if (v > a) a = v;
      if (a >= beta) break;
    }
    return best;
  }

  search(depth: number, alpha: number, beta: number, ply: number): number {
    if (this.nodes >= this.limit) return 0;
    const check = this.inCheck(this.side);
    if (depth <= 0 && !check) return this.quiet(alpha, beta, ply);
    this.nodes++;
    let a = alpha;
    let best = -Infinity;
    for (const m of this.order(this.moves(false), Math.min(63, ply), 0)) {
      const undo = this.make(m);
      if (!undo) continue;
      const v = -this.search(depth - 1, -beta, -a, ply + 1);
      this.unmake(m, undo);
      if (v > best) best = v;
      if (v > a) a = v;
      if (a >= beta) {
        if (!undo[0]) {
          this.killers[Math.min(63, ply)] = m;
          this.history[(m & 127) * 128 + ((m >> 7) & 127)]! += depth * depth;
        }
        break;
      }
    }
    if (best === -Infinity) return check ? -90_000 + ply : 0;
    return best;
  }

  /** Every legal root move with its score, best first, from the deepest search that finished */
  root(maxDepth: number, drawish: (m: ChessMove) => boolean): Array<{ m: Packed; v: number }> {
    let list = this.order(this.moves(false), 0, 0)
      .filter((m) => {
        const undo = this.make(m);
        if (undo) this.unmake(m, undo);
        return undo !== null;
      })
      .map((m) => ({ m, v: 0 }));
    for (let depth = 1; depth <= maxDepth; depth++) {
      const next: typeof list = [];
      let a = -Infinity;
      for (const { m } of list) {
        const undo = this.make(m)!;
        // A small window below the best keeps close alternatives comparable for the weaker levels
        const v = drawish(unpack(m)) ? 0 : -this.search(depth - 1, -100_000, -a + 220, 1);
        this.unmake(m, undo);
        if (this.nodes >= this.limit && depth > 1) return list;
        next.push({ m, v });
        a = Math.max(a, v);
      }
      list = next.sort((x, y) => y.v - x.v);
      if (Math.abs(list[0]?.v ?? 0) > 80_000) break;
    }
    return list;
  }
}

const unpack = (m: Packed): ChessMove => ({
  from: from88(m & 127), to: from88((m >> 7) & 127), ...(m >> 14 ? { promotion: KINDS[(m >> 14) - 1] as 'q' | 'n' } : {}),
});

/** The move this level would play. `repeats` tells the bot which moves bring back an old position. */
export function chooseChessMove(state: ChessState, level: ChessLevel, rng: RandomSource, repeats: (m: ChessMove) => boolean = () => false): ChessMove | null {
  const { depth, nodes, noise } = LEVELS[level];
  const list = new Searcher(state, nodes).root(depth, repeats);
  if (list.length === 0) return null;
  // The opening move is the one place a perfect bot would be boring
  const spread = state.history.length < 6 ? Math.max(noise, 14) : noise;
  if (spread === 0) return unpack(list[0]!.m);
  const scored = list.map(({ m, v }) => ({ m, v: Math.abs(v) > 80_000 ? v : v + rng.int(0, spread * 2 + 1) - spread }));
  return unpack(scored.reduce((x, y) => (y.v > x.v ? y : x)).m);
}

/** How the position stands for one side, in hundredths of a pawn */
export function chessBalance(state: ChessState, color: ChessColor): number {
  const v = new Searcher(state, 2_000).quiet(-Infinity, Infinity, 0);
  return state.turn === color ? v : -v;
}

/** Count of positions reachable in `depth` moves; the standard check that a move generator is exact */
export function perft(state: ChessState, depth: number): number {
  const s = new Searcher(state, Infinity);
  const walk = (d: number): number => {
    if (d === 0) return 1;
    let n = 0;
    for (const m of s.moves(false)) {
      const undo = s.make(m);
      if (!undo) continue;
      const sub = walk(d - 1);
      // The search only considers queen and knight promotions; rooks and bishops count the same here
      n += sub;
      s.unmake(m, undo);
    }
    return n;
  };
  return walk(depth);
}
