export type BrainvitaVariant = 'classic-english' | 'mini-plus' | 'european';

/** Cell values: -1 = void corner (not part of board), 0 = empty hole, 1 = marble present */
export type BrainvitaCell = -1 | 0 | 1;

export interface BrainvitaMove {
  from: number; // row * 7 + col
  over: number;
  to: number;
}

export interface BrainvitaState {
  variant: BrainvitaVariant;
  size: number;
  board: BrainvitaCell[];
  movesCount: number;
  marblesLeft: number;
  history: BrainvitaCell[][];
  completed: boolean;
  won: boolean;
}

const ENGLISH_MASK = [
  '..XXX..',
  '..XXX..',
  'XXXXXXX',
  'XXXOXXX',
  'XXXXXXX',
  '..XXX..',
  '..XXX..',
];

const EUROPEAN_MASK = [
  '..XXX..',
  '.XXXXX.',
  'XXXXXXX',
  'XXXOXXX',
  'XXXXXXX',
  '.XXXXX.',
  '..XXX..',
];

const MINI_MASK = [
  '..X..',
  '..X..',
  'XXOXX',
  '..X..',
  '..X..',
];

export function createBrainvitaState(variant: BrainvitaVariant = 'classic-english'): BrainvitaState {
  const mask =
    variant === 'mini-plus' ? MINI_MASK : variant === 'european' ? EUROPEAN_MASK : ENGLISH_MASK;
  const size = mask.length;
  const board: BrainvitaCell[] = [];
  let marblesLeft = 0;
  for (const row of mask) {
    for (const ch of row) {
      if (ch === 'X') { board.push(1); marblesLeft++; }
      else if (ch === 'O') board.push(0);
      else board.push(-1);
    }
  }
  return {
    variant,
    size,
    board,
    movesCount: 0,
    marblesLeft,
    history: [],
    completed: false,
    won: false,
  };
}

export function getLegalBrainvitaMoves(board: ReadonlyArray<BrainvitaCell>, size: number): BrainvitaMove[] {
  const moves: BrainvitaMove[] = [];
  const dirs: ReadonlyArray<[number, number]> = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const from = r * size + c;
      if (board[from] !== 1) continue;
      for (const [dr, dc] of dirs) {
        const mr = r + dr;
        const mc = c + dc;
        const tr = r + dr * 2;
        const tc = c + dc * 2;
        if (tr < 0 || tr >= size || tc < 0 || tc >= size) continue;
        const over = mr * size + mc;
        const to = tr * size + tc;
        if (board[over] === 1 && board[to] === 0) {
          moves.push({ from, over, to });
        }
      }
    }
  }
  return moves;
}

export function applyBrainvitaMove(state: BrainvitaState, move: BrainvitaMove): BrainvitaState {
  const legal = getLegalBrainvitaMoves(state.board, state.size);
  if (!legal.some((m) => m.from === move.from && m.to === move.to)) return state;
  const next = state.board.slice();
  next[move.from] = 0;
  next[move.over] = 0;
  next[move.to] = 1;
  const marblesLeft = next.filter((c) => c === 1).length;
  const nextMoves = getLegalBrainvitaMoves(next, state.size);
  return {
    ...state,
    board: next,
    history: [...state.history, state.board],
    movesCount: state.movesCount + 1,
    marblesLeft,
    completed: nextMoves.length === 0,
    won: marblesLeft === 1,
  };
}

export function undoBrainvitaMove(state: BrainvitaState): BrainvitaState {
  if (state.history.length === 0) return state;
  const prev = state.history[state.history.length - 1]!;
  return {
    ...state,
    board: prev,
    history: state.history.slice(0, -1),
    movesCount: Math.max(0, state.movesCount - 1),
    marblesLeft: prev.filter((c) => c === 1).length,
    completed: false,
    won: false,
  };
}

export function getBrainvitaRating(marblesLeft: number): { title: string; subtitle: string } {
  if (marblesLeft === 1) return { title: 'Genius! 🏆', subtitle: 'Only 1 marble left — legendary Brainvita mastery!' };
  if (marblesLeft === 2) return { title: 'Master Mind! 🌟', subtitle: 'Just 2 marbles left — so close to perfection!' };
  if (marblesLeft === 3) return { title: 'Clever! 👏', subtitle: '3 marbles left — great strategic thinking.' };
  if (marblesLeft === 4) return { title: 'Well Played!', subtitle: '4 marbles left — try keeping the center clear!' };
  return { title: 'Good Try!', subtitle: `${marblesLeft} marbles left — plan jumps to avoid stranding edges.` };
}
