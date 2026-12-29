/** Cell values: -1 = not part of the board, 0 = empty hole, 1 = marble */
export type BrainvitaCell = -1 | 0 | 1;

/** Blank is off the board, O a hole, X a marble. Every one of these can be brought down to a single marble. */
const BOARDS = {
  english: { name: 'Classic', rows: ['  XXX  ', '  XXX  ', 'XXXXXXX', 'XXXOXXX', 'XXXXXXX', '  XXX  ', '  XXX  '] },
  // With the hole in the middle the 37-hole board cannot be solved, so it opens at the side
  european: { name: 'European', rows: ['  XXX  ', ' XXXXX ', 'OXXXXXX', 'XXXXXXX', 'XXXXXXX', ' XXXXX ', '  XXX  '] },
  cross: { name: 'Cross', rows: ['  OOO  ', '  OXO  ', 'OOXXXOO', 'OOOXOOO', 'OOOXOOO', '  OOO  ', '  OOO  '] },
  plus: { name: 'Plus', rows: ['  OOO  ', '  OXO  ', 'OOOXOOO', 'OXXXXXO', 'OOOXOOO', '  OXO  ', '  OOO  '] },
  fireplace: { name: 'Fireplace', rows: ['  XXX  ', '  XXX  ', 'OOXXXOO', 'OOXOXOO', 'OOOOOOO', '  OOO  ', '  OOO  '] },
  pyramid: { name: 'Pyramid', rows: ['  OOO  ', '  OXO  ', 'OOXXXOO', 'OXXXXXO', 'XXXXXXX', '  OOO  ', '  OOO  '] },
  arrow: { name: 'Arrow', rows: ['  OXO  ', '  XXX  ', 'OXXXXXO', 'OOOXOOO', 'OOOXOOO', '  XXX  ', '  XXX  '] },
  diamond: { name: 'Diamond', rows: ['  OXO  ', '  XXX  ', 'OXXXXXO', 'XXXOXXX', 'OXXXXXO', '  XXX  ', '  OXO  '] },
} as const;

export type BrainvitaVariant = keyof typeof BOARDS;
export const BRAINVITA_VARIANTS = (Object.keys(BOARDS) as BrainvitaVariant[]).map((id) => ({
  id, name: BOARDS[id].name, marbles: BOARDS[id].rows.join('').split('X').length - 1,
}));

export interface BrainvitaMove {
  from: number;
  over: number;
  to: number;
}

export interface BrainvitaState {
  variant: BrainvitaVariant;
  size: number;
  board: BrainvitaCell[];
  marblesLeft: number;
  /** Jumps made so far, and the ones taken back that can be played again */
  played: BrainvitaMove[];
  undone: BrainvitaMove[];
  completed: boolean;
  won: boolean;
  /** One marble, and it stands in the middle */
  perfect: boolean;
}

const rate = (s: Omit<BrainvitaState, 'marblesLeft' | 'completed' | 'won' | 'perfect'>): BrainvitaState => {
  const marblesLeft = s.board.filter((c) => c === 1).length;
  const won = marblesLeft === 1;
  return { ...s, marblesLeft, won, completed: won || getLegalBrainvitaMoves(s.board, s.size).length === 0, perfect: won && s.board[(s.board.length - 1) / 2] === 1 };
};

export function createBrainvitaState(variant: BrainvitaVariant = 'english'): BrainvitaState {
  const { rows } = BOARDS[variant];
  const board = [...rows.join('')].map((ch): BrainvitaCell => (ch === 'X' ? 1 : ch === 'O' ? 0 : -1));
  return rate({ variant, size: rows.length, board, played: [], undone: [] });
}

const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;

export function getLegalBrainvitaMoves(board: ReadonlyArray<BrainvitaCell>, size: number): BrainvitaMove[] {
  const moves: BrainvitaMove[] = [];
  board.forEach((cell, from) => {
    if (cell !== 1) return;
    const r = Math.floor(from / size);
    const c = from % size;
    for (const [dr, dc] of DIRS) {
      const tr = r + dr * 2;
      const tc = c + dc * 2;
      if (tr < 0 || tr >= size || tc < 0 || tc >= size) continue;
      const over = (r + dr) * size + c + dc;
      const to = tr * size + tc;
      if (board[over] === 1 && board[to] === 0) moves.push({ from, over, to });
    }
  });
  return moves;
}

const jump = (board: ReadonlyArray<BrainvitaCell>, m: BrainvitaMove, back = false): BrainvitaCell[] => {
  const next = board.slice();
  next[m.from] = back ? 1 : 0;
  next[m.over] = back ? 1 : 0;
  next[m.to] = back ? 0 : 1;
  return next;
};

export function applyBrainvitaMove(state: BrainvitaState, move: Pick<BrainvitaMove, 'from' | 'to'>): BrainvitaState {
  const legal = getLegalBrainvitaMoves(state.board, state.size).find((m) => m.from === move.from && m.to === move.to);
  return legal ? rate({ ...state, board: jump(state.board, legal), played: [...state.played, legal], undone: [] }) : state;
}

export function undoBrainvitaMove(state: BrainvitaState): BrainvitaState {
  const last = state.played[state.played.length - 1];
  return last ? rate({ ...state, board: jump(state.board, last, true), played: state.played.slice(0, -1), undone: [...state.undone, last] }) : state;
}

export function redoBrainvitaMove(state: BrainvitaState): BrainvitaState {
  const next = state.undone[state.undone.length - 1];
  return next ? rate({ ...state, board: jump(state.board, next), played: [...state.played, next], undone: state.undone.slice(0, -1) }) : state;
}

/**
 * Looks for a way down to one marble. `moves` is a full solution, 'none' means there is proof that no way
 * exists, and 'unsure' that the search ran out of time.
 */
export function solveBrainvita(board: ReadonlyArray<BrainvitaCell>, size: number, budget = 600_000): BrainvitaMove[] | 'none' | 'unsure' {
  const jumps: BrainvitaMove[] = [];
  board.forEach((cell, from) => {
    if (cell === -1) return;
    const r = Math.floor(from / size);
    const c = from % size;
    for (const [dr, dc] of DIRS) {
      const tr = r + dr * 2;
      const tc = c + dc * 2;
      if (tr < 0 || tr >= size || tc < 0 || tc >= size) continue;
      const over = (r + dr) * size + c + dc;
      const to = tr * size + tc;
      if (board[over] !== -1 && board[to] !== -1) jumps.push({ from, over, to });
    }
  });
  const key = board.map((_, i) => 2 ** board.slice(0, i).filter((c) => c !== -1).length);
  // The order the jumps are tried in decides whether a solution turns up at once or never, so a few get a turn
  const orders = [jumps, jumps.slice().reverse(), jumps.slice().sort((a, b) => a.to - b.to), jumps.slice().sort((a, b) => b.over - a.over || a.from - b.from)];
  for (const order of orders) {
    const b = Int8Array.from(board);
    const dead = new Set<number>();
    let left = b.filter((c) => c === 1).length;
    let hash = b.reduce((sum, c, i) => (c === 1 ? sum + key[i]! : sum), 0);
    let nodes = 0;
    const path: BrainvitaMove[] = [];
    const search = (): boolean => {
      if (left === 1) return true;
      if (++nodes > budget / orders.length || dead.has(hash)) return false;
      for (const m of order) {
        if (b[m.from] !== 1 || b[m.over] !== 1 || b[m.to] !== 0) continue;
        const change = key[m.to]! - key[m.from]! - key[m.over]!;
        b[m.from] = 0; b[m.over] = 0; b[m.to] = 1;
        hash += change;
        left--;
        path.push(m);
        if (search()) return true;
        path.pop();
        left++;
        hash -= change;
        b[m.from] = 1; b[m.over] = 1; b[m.to] = 0;
      }
      dead.add(hash);
      return false;
    };
    if (search()) return path;
    if (nodes <= budget / orders.length) return 'none';
  }
  return 'unsure';
}

export function getBrainvitaRating({ marblesLeft, perfect }: Pick<BrainvitaState, 'marblesLeft' | 'perfect'>): { title: string; subtitle: string } {
  if (perfect) return { title: 'Perfect!', subtitle: 'One marble, right in the middle.' };
  if (marblesLeft === 1) return { title: 'Solved!', subtitle: 'One marble left. Can you finish in the middle?' };
  if (marblesLeft === 2) return { title: 'So close', subtitle: 'Two marbles left.' };
  if (marblesLeft <= 4) return { title: 'Well played', subtitle: `${marblesLeft} marbles left. Clear the arms before the middle.` };
  return { title: 'No jumps left', subtitle: `${marblesLeft} marbles left. Work from the edges in, and keep the marbles together.` };
}
