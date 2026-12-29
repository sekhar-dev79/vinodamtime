import { z } from 'zod';
import type { RandomSource } from '@vinodam/fairness';
import type { GameModule } from '@vinodam/game-engine';

export type ChessColor = 'w' | 'b';
export type ChessPieceKind = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export interface ChessPiece {
  color: ChessColor;
  kind: ChessPieceKind;
}
export type ChessPromoKind = 'q' | 'r' | 'b' | 'n';

export interface ChessMove {
  from: number; // 0..63 (row 0 = rank 8 / black back rank, row 7 = rank 1 / white back rank)
  to: number;
  promotion?: ChessPromoKind;
}

export interface ChessCastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

export const chessConfigSchema = z.object({
  allowUndoHint: z.boolean().default(true),
});
export type ChessConfig = z.infer<typeof chessConfigSchema>;

export interface ChessState {
  playerOrder: string[];
  colors: Record<string, ChessColor>;
  board: Array<ChessPiece | null>; // length 64
  turn: ChessColor;
  currentTurnPlayerId: string;
  castling: ChessCastlingRights;
  enPassantTarget: number | null; // square index behind pawn that double-stepped
  halfMoveClock: number;
  fullMoveNumber: number;
  inCheck: boolean;
  winnerPlayerId: string | null;
  isDraw: boolean;
  statusText: string;
  lastMove: { from: number; to: number } | null;
  capturedByWhite: ChessPieceKind[];
  capturedByBlack: ChessPieceKind[];
  history: string[]; // SAN-like move notation
}

export type ChessAction = { type: 'move'; from: number; to: number; promotion?: ChessPromoKind };

const FILES = 'abcdefgh';
export const sqToCoord = (sq: number): [number, number] => [Math.floor(sq / 8), sq % 8];
export const coordToSq = (r: number, c: number): number => r * 8 + c;
export const sqLabel = (sq: number): string => `${FILES[sq % 8]}${8 - Math.floor(sq / 8)}`;
const oppColor = (c: ChessColor): ChessColor => (c === 'w' ? 'b' : 'w');

const PIECE_VALUES: Record<ChessPieceKind, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Lightweight piece-square bonuses (white perspective; flipped for black)
const PST_PAWN = [
   0,  0,  0,  0,  0,  0,  0,  0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
   5,  5, 10, 25, 25, 10,  5,  5,
   0,  0,  0, 20, 20,  0,  0,  0,
   5, -5,-10,  0,  0,-10, -5,  5,
   5, 10, 10,-20,-20, 10, 10,  5,
   0,  0,  0,  0,  0,  0,  0,  0,
];
const PST_KNIGHT = [
 -50,-40,-30,-30,-30,-30,-40,-50,
 -40,-20,  0,  0,  0,  0,-20,-40,
 -30,  0, 10, 15, 15, 10,  0,-30,
 -30,  5, 15, 20, 20, 15,  5,-30,
 -30,  0, 15, 20, 20, 15,  0,-30,
 -30,  5, 10, 15, 15, 10,  5,-30,
 -40,-20,  0,  5,  5,  0,-20,-40,
 -50,-40,-30,-30,-30,-30,-40,-50,
];
const PST_BISHOP = [
 -20,-10,-10,-10,-10,-10,-10,-20,
 -10,  0,  0,  0,  0,  0,  0,-10,
 -10,  0,  5, 10, 10,  5,  0,-10,
 -10,  5,  5, 10, 10,  5,  5,-10,
 -10,  0, 10, 10, 10, 10,  0,-10,
 -10, 10, 10, 10, 10, 10, 10,-10,
 -10,  5,  0,  0,  0,  0,  5,-10,
 -20,-10,-10,-10,-10,-10,-10,-20,
];
const PST_KING_MID = [
 -30,-40,-40,-50,-50,-40,-40,-30,
 -30,-40,-40,-50,-50,-40,-40,-30,
 -30,-40,-40,-50,-50,-40,-40,-30,
 -30,-40,-40,-50,-50,-40,-40,-30,
 -20,-30,-30,-40,-40,-30,-30,-20,
 -10,-20,-20,-20,-20,-20,-20,-10,
  20, 20,  0,  0,  0,  0, 20, 20,
  20, 30, 10,  0,  0, 10, 30, 20,
];

function createInitialBoard(): Array<ChessPiece | null> {
  const b: Array<ChessPiece | null> = Array(64).fill(null);
  const back: ChessPieceKind[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  for (let c = 0; c < 8; c++) {
    b[coordToSq(0, c)] = { color: 'b', kind: back[c]! };
    b[coordToSq(1, c)] = { color: 'b', kind: 'p' };
    b[coordToSq(6, c)] = { color: 'w', kind: 'p' };
    b[coordToSq(7, c)] = { color: 'w', kind: back[c]! };
  }
  return b;
}

function isSquareAttacked(
  board: ReadonlyArray<ChessPiece | null>,
  targetSq: number,
  byColor: ChessColor,
): boolean {
  const [tr, tc] = sqToCoord(targetSq);

  // Pawn attacks
  const pawnFromRow = byColor === 'w' ? tr + 1 : tr - 1;
  if (pawnFromRow >= 0 && pawnFromRow < 8) {
    for (const dc of [-1, 1]) {
      const nc = tc + dc;
      if (nc >= 0 && nc < 8) {
        const p = board[coordToSq(pawnFromRow, nc)];
        if (p && p.color === byColor && p.kind === 'p') return true;
      }
    }
  }

  // Knight attacks
  const knightD: ReadonlyArray<[number, number]> = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightD) {
    const r = tr + dr;
    const c = tc + dc;
    if (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const p = board[coordToSq(r, c)];
      if (p && p.color === byColor && p.kind === 'n') return true;
    }
  }

  // King attacks
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = tr + dr;
      const c = tc + dc;
      if (r >= 0 && r < 8 && c >= 0 && c < 8) {
        const p = board[coordToSq(r, c)];
        if (p && p.color === byColor && p.kind === 'k') return true;
      }
    }
  }

  // Orthogonal rays (rook / queen)
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    let r = tr + dr;
    let c = tc + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const p = board[coordToSq(r, c)];
      if (p) {
        if (p.color === byColor && (p.kind === 'r' || p.kind === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Diagonal rays (bishop / queen)
  for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
    let r = tr + dr;
    let c = tc + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const p = board[coordToSq(r, c)];
      if (p) {
        if (p.color === byColor && (p.kind === 'b' || p.kind === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return false;
}

export function isKingInCheck(board: ReadonlyArray<ChessPiece | null>, color: ChessColor): boolean {
  const kSq = board.findIndex((p) => p && p.color === color && p.kind === 'k');
  if (kSq === -1) return false;
  return isSquareAttacked(board, kSq, oppColor(color));
}

function generatePseudoMoves(
  board: ReadonlyArray<ChessPiece | null>,
  color: ChessColor,
  castling: ChessCastlingRights,
  enPassantTarget: number | null,
): ChessMove[] {
  const moves: ChessMove[] = [];
  const enemy = oppColor(color);

  const pushPawn = (from: number, to: number) => {
    const [tr] = sqToCoord(to);
    if (tr === 0 || tr === 7) {
      moves.push({ from, to, promotion: 'q' });
      moves.push({ from, to, promotion: 'r' });
      moves.push({ from, to, promotion: 'b' });
      moves.push({ from, to, promotion: 'n' });
    } else {
      moves.push({ from, to });
    }
  };

  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (!p || p.color !== color) continue;
    const [r, c] = sqToCoord(sq);

    if (p.kind === 'p') {
      const dir = color === 'w' ? -1 : 1;
      const startRow = color === 'w' ? 6 : 1;
      const oneR = r + dir;
      if (oneR >= 0 && oneR < 8) {
        const oneSq = coordToSq(oneR, c);
        if (!board[oneSq]) {
          pushPawn(sq, oneSq);
          if (r === startRow) {
            const twoSq = coordToSq(r + dir * 2, c);
            if (!board[twoSq]) moves.push({ from: sq, to: twoSq });
          }
        }
        for (const dc of [-1, 1]) {
          const nc = c + dc;
          if (nc < 0 || nc >= 8) continue;
          const capSq = coordToSq(oneR, nc);
          const target = board[capSq];
          if ((target && target.color === enemy) || capSq === enPassantTarget) {
            pushPawn(sq, capSq);
          }
        }
      }
    } else if (p.kind === 'n') {
      for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]] as const) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
        const to = coordToSq(nr, nc);
        if (!board[to] || board[to]!.color === enemy) moves.push({ from: sq, to });
      }
    } else if (p.kind === 'b' || p.kind === 'r' || p.kind === 'q') {
      const dirs: Array<[number, number]> = [];
      if (p.kind === 'b' || p.kind === 'q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
      if (p.kind === 'r' || p.kind === 'q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
      for (const [dr, dc] of dirs) {
        let nr = r + dr;
        let nc = c + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          const to = coordToSq(nr, nc);
          const t = board[to];
          if (!t) {
            moves.push({ from: sq, to });
          } else {
            if (t.color === enemy) moves.push({ from: sq, to });
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    } else if (p.kind === 'k') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
          const to = coordToSq(nr, nc);
          if (!board[to] || board[to]!.color === enemy) moves.push({ from: sq, to });
        }
      }
      // Castling
      if (!isSquareAttacked(board, sq, enemy)) {
        if (color === 'w' && sq === 60) {
          if (castling.wK && !board[61] && !board[62] && !isSquareAttacked(board, 61, 'b') && !isSquareAttacked(board, 62, 'b')) {
            moves.push({ from: 60, to: 62 });
          }
          if (castling.wQ && !board[59] && !board[58] && !board[57] && !isSquareAttacked(board, 59, 'b') && !isSquareAttacked(board, 58, 'b')) {
            moves.push({ from: 60, to: 58 });
          }
        }
        if (color === 'b' && sq === 4) {
          if (castling.bK && !board[5] && !board[6] && !isSquareAttacked(board, 5, 'w') && !isSquareAttacked(board, 6, 'w')) {
            moves.push({ from: 4, to: 6 });
          }
          if (castling.bQ && !board[3] && !board[2] && !board[1] && !isSquareAttacked(board, 3, 'w') && !isSquareAttacked(board, 2, 'w')) {
            moves.push({ from: 4, to: 2 });
          }
        }
      }
    }
  }
  return moves;
}

function applyRawMove(
  board: ReadonlyArray<ChessPiece | null>,
  castling: ChessCastlingRights,
  enPassantTarget: number | null,
  move: ChessMove,
): {
  nextBoard: Array<ChessPiece | null>;
  nextCastling: ChessCastlingRights;
  nextEp: number | null;
  capturedKind: ChessPieceKind | null;
  isCastle: 'K' | 'Q' | null;
} {
  const nextBoard = board.slice();
  const piece = nextBoard[move.from]!;
  let capturedKind: ChessPieceKind | null = nextBoard[move.to]?.kind ?? null;
  let nextEp: number | null = null;
  let isCastle: 'K' | 'Q' | null = null;

  // En passant capture
  if (piece.kind === 'p' && move.to === enPassantTarget && !nextBoard[move.to]) {
    const capSq = piece.color === 'w' ? move.to + 8 : move.to - 8;
    capturedKind = nextBoard[capSq]?.kind ?? 'p';
    nextBoard[capSq] = null;
  }

  // Double pawn push sets EP square
  if (piece.kind === 'p' && Math.abs(move.to - move.from) === 16) {
    nextEp = (move.from + move.to) / 2;
  }

  // Place moving piece (with promotion if applicable)
  nextBoard[move.to] =
    piece.kind === 'p' && (Math.floor(move.to / 8) === 0 || Math.floor(move.to / 8) === 7)
      ? { color: piece.color, kind: move.promotion ?? 'q' }
      : piece;
  nextBoard[move.from] = null;

  // Castling rook shift
  if (piece.kind === 'k') {
    if (move.from === 60 && move.to === 62) { nextBoard[61] = nextBoard[63]!; nextBoard[63] = null; isCastle = 'K'; }
    else if (move.from === 60 && move.to === 58) { nextBoard[59] = nextBoard[56]!; nextBoard[56] = null; isCastle = 'Q'; }
    else if (move.from === 4 && move.to === 6) { nextBoard[5] = nextBoard[7]!; nextBoard[7] = null; isCastle = 'K'; }
    else if (move.from === 4 && move.to === 2) { nextBoard[3] = nextBoard[0]!; nextBoard[0] = null; isCastle = 'Q'; }
  }

  const nextCastling = { ...castling };
  if (move.from === 60 || move.to === 60) { nextCastling.wK = false; nextCastling.wQ = false; }
  if (move.from === 4 || move.to === 4) { nextCastling.bK = false; nextCastling.bQ = false; }
  if (move.from === 63 || move.to === 63) nextCastling.wK = false;
  if (move.from === 56 || move.to === 56) nextCastling.wQ = false;
  if (move.from === 7 || move.to === 7) nextCastling.bK = false;
  if (move.from === 0 || move.to === 0) nextCastling.bQ = false;

  return { nextBoard, nextCastling, nextEp, capturedKind, isCastle };
}

export function getLegalChessMoves(state: Pick<ChessState, 'board' | 'turn' | 'castling' | 'enPassantTarget'>): ChessMove[] {
  const pseudo = generatePseudoMoves(state.board, state.turn, state.castling, state.enPassantTarget);
  return pseudo.filter((mv) => {
    const { nextBoard } = applyRawMove(state.board, state.castling, state.enPassantTarget, mv);
    return !isKingInCheck(nextBoard, state.turn);
  });
}

function isInsufficientMaterial(board: ReadonlyArray<ChessPiece | null>): boolean {
  const pieces = board.filter((p): p is ChessPiece => p !== null);
  if (pieces.length === 2) return true; // K vs K
  if (pieces.length === 3 && pieces.some((p) => p.kind === 'b' || p.kind === 'n')) return true;
  if (pieces.length === 4) {
    const bishops = pieces.map((p, i) => ({ p, i })).filter((x) => x.p.kind === 'b');
    if (bishops.length === 2 && bishops[0]!.p.color !== bishops[1]!.p.color) {
      return true;
    }
  }
  return false;
}

function evalBoard(board: ReadonlyArray<ChessPiece | null>): number {
  let score = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (!p) continue;
    const idx = p.color === 'w' ? sq : (7 - Math.floor(sq / 8)) * 8 + (sq % 8);
    let val = PIECE_VALUES[p.kind];
    if (p.kind === 'p') val += PST_PAWN[idx]!;
    else if (p.kind === 'n') val += PST_KNIGHT[idx]!;
    else if (p.kind === 'b') val += PST_BISHOP[idx]!;
    else if (p.kind === 'k') val += PST_KING_MID[idx]!;
    score += p.color === 'w' ? val : -val;
  }
  return score;
}

function minimax(
  board: ReadonlyArray<ChessPiece | null>,
  turn: ChessColor,
  castling: ChessCastlingRights,
  ep: number | null,
  depth: number,
  alpha: number,
  beta: number,
): number {
  const moves = generatePseudoMoves(board, turn, castling, ep).filter((mv) => {
    const { nextBoard } = applyRawMove(board, castling, ep, mv);
    return !isKingInCheck(nextBoard, turn);
  });

  if (moves.length === 0) {
    if (isKingInCheck(board, turn)) return turn === 'w' ? -90000 - depth : 90000 + depth;
    return 0; // stalemate
  }
  if (depth === 0) return evalBoard(board);

  // Move ordering: captures & promotions first for fast alpha-beta pruning
  moves.sort((a, b) => {
    const ca = board[a.to] ? PIECE_VALUES[board[a.to]!.kind] : 0;
    const cb = board[b.to] ? PIECE_VALUES[board[b.to]!.kind] : 0;
    const pa = a.promotion ? 800 : 0;
    const pb = b.promotion ? 800 : 0;
    return cb + pb - (ca + pa);
  });

  const maxing = turn === 'w';
  let best = maxing ? -Infinity : Infinity;
  for (const mv of moves) {
    // Only explore queen promotion inside search for speed
    if (mv.promotion && mv.promotion !== 'q') continue;
    const { nextBoard, nextCastling, nextEp } = applyRawMove(board, castling, ep, mv);
    const val = minimax(nextBoard, oppColor(turn), nextCastling, nextEp, depth - 1, alpha, beta);
    if (maxing) {
      if (val > best) best = val;
      if (best > alpha) alpha = best;
    } else {
      if (val < best) best = val;
      if (best < beta) beta = best;
    }
    if (beta <= alpha) break;
  }
  return best;
}

function formatMoveNote(piece: ChessPiece, move: ChessMove, captured: ChessPieceKind | null, castle: 'K' | 'Q' | null, check: boolean, mate: boolean): string {
  if (castle === 'K') return `O-O${mate ? '#' : check ? '+' : ''}`;
  if (castle === 'Q') return `O-O-O${mate ? '#' : check ? '+' : ''}`;
  const sym = piece.kind === 'p' ? '' : piece.kind.toUpperCase();
  const cap = captured ? (piece.kind === 'p' ? `${FILES[move.from % 8]}x` : 'x') : '';
  const promo = move.promotion ? `=${move.promotion.toUpperCase()}` : '';
  return `${sym}${cap}${sqLabel(move.to)}${promo}${mate ? '#' : check ? '+' : ''}`;
}

export const chessModule: GameModule<ChessConfig, ChessState, ChessAction> = {
  id: 'chess',
  name: 'Chess',
  description: 'Classic strategy with legal move highlights, castling, en passant, promotion & smart AI.',
  version: '1.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 1,
  maxPlayers: 2,
  offlineCapable: true,
  instructions: [
    'Play White or Black on the classic 8×8 board. White moves first.',
    'Tap any of your pieces to see all legal destinations, then tap a highlighted square to move.',
    'Full rules supported: castling, en passant, pawn promotion, check, checkmate & stalemate.',
    'Outsmart the opponent king into checkmate to win!',
  ],
  defaultConfig: { allowUndoHint: true },
  configSchema: chessConfigSchema,
  createInitialState(_config, ctx) {
    const players = ctx.playerIds.slice(0, 2);
    if (players.length === 1) players.push('Bot');
    const p1 = players[0]!;
    const p2 = players[1]!;
    return {
      state: {
        playerOrder: [p1, p2],
        colors: { [p1]: 'w', [p2]: 'b' },
        board: createInitialBoard(),
        turn: 'w',
        currentTurnPlayerId: p1,
        castling: { wK: true, wQ: true, bK: true, bQ: true },
        enPassantTarget: null,
        halfMoveClock: 0,
        fullMoveNumber: 1,
        inCheck: false,
        winnerPlayerId: null,
        isDraw: false,
        statusText: 'White to move.',
        lastMove: null,
        capturedByWhite: [],
        capturedByBlack: [],
        history: [],
      },
      currentTurnPlayerId: p1,
    };
  },
  validateAction(state, playerId, action) {
    if (state.winnerPlayerId || state.isDraw) return { valid: false, reason: 'Game already ended.' };
    if (state.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Wait for your turn.' };
    if (action.type !== 'move') return { valid: false, reason: 'Invalid chess action.' };
    const legal = getLegalChessMoves(state);
    const match = legal.some(
      (m) => m.from === action.from && m.to === action.to && (!m.promotion || m.promotion === (action.promotion ?? 'q')),
    );
    return match ? { valid: true } : { valid: false, reason: 'Illegal chess move.' };
  },
  applyAction(state, playerId, action) {
    const piece = state.board[action.from]!;
    const { nextBoard, nextCastling, nextEp, capturedKind, isCastle } = applyRawMove(
      state.board,
      state.castling,
      state.enPassantTarget,
      { from: action.from, to: action.to, promotion: action.promotion },
    );

    const nextTurn = oppColor(state.turn);
    const nextPlayerId = state.playerOrder.find((id) => state.colors[id] === nextTurn)!;
    const nextCheck = isKingInCheck(nextBoard, nextTurn);
    const nextLegal = getLegalChessMoves({
      board: nextBoard,
      turn: nextTurn,
      castling: nextCastling,
      enPassantTarget: nextEp,
    });

    const halfMoveClock = piece.kind === 'p' || capturedKind ? 0 : state.halfMoveClock + 1;
    let winnerPlayerId: string | null = null;
    let isDraw = false;
    let statusText = nextCheck ? `${nextTurn === 'w' ? 'White' : 'Black'} is in check!` : `${nextTurn === 'w' ? 'White' : 'Black'} to move.`;
    let mate = false;

    if (nextLegal.length === 0) {
      if (nextCheck) {
        winnerPlayerId = playerId;
        mate = true;
        statusText = `Checkmate! ${state.turn === 'w' ? 'White' : 'Black'} wins!`;
      } else {
        isDraw = true;
        statusText = 'Stalemate — Draw!';
      }
    } else if (halfMoveClock >= 100) {
      isDraw = true;
      statusText = 'Draw by 50-move rule.';
    } else if (isInsufficientMaterial(nextBoard)) {
      isDraw = true;
      statusText = 'Draw — insufficient material.';
    }

    const note = formatMoveNote(piece, { from: action.from, to: action.to, promotion: action.promotion }, capturedKind, isCastle, nextCheck, mate);
    const completed = Boolean(winnerPlayerId) || isDraw;

    return {
      state: {
        ...state,
        board: nextBoard,
        turn: nextTurn,
        currentTurnPlayerId: completed ? playerId : nextPlayerId,
        castling: nextCastling,
        enPassantTarget: nextEp,
        halfMoveClock,
        fullMoveNumber: state.turn === 'b' ? state.fullMoveNumber + 1 : state.fullMoveNumber,
        inCheck: nextCheck,
        winnerPlayerId,
        isDraw,
        statusText,
        lastMove: { from: action.from, to: action.to },
        capturedByWhite: capturedKind && state.turn === 'w' ? [...state.capturedByWhite, capturedKind] : state.capturedByWhite,
        capturedByBlack: capturedKind && state.turn === 'b' ? [...state.capturedByBlack, capturedKind] : state.capturedByBlack,
        history: [...state.history, note].slice(-40),
      },
      winnerPlayerIds: winnerPlayerId ? [winnerPlayerId] : [],
      isDraw,
      completed,
      currentTurnPlayerId: completed ? null : nextPlayerId,
    };
  },
  getBotAction(state, botId, difficulty, _config, rng) {
    if (state.winnerPlayerId || state.isDraw || state.currentTurnPlayerId !== botId) return null;
    const moves = getLegalChessMoves(state).filter((m) => !m.promotion || m.promotion === 'q');
    if (moves.length === 0) return null;

    if (difficulty === 'easy') {
      const pick = moves[rng.int(0, moves.length)]!;
      return { type: 'move', ...pick };
    }

    const depth = difficulty === 'difficult' ? 2 : difficulty === 'hard' ? 1 : 0;
    const maxing = state.turn === 'w';
    let bestScore = maxing ? -Infinity : Infinity;
    let bestMoves: ChessMove[] = [];

    for (const mv of moves) {
      const { nextBoard, nextCastling, nextEp } = applyRawMove(state.board, state.castling, state.enPassantTarget, mv);
      const score = minimax(nextBoard, oppColor(state.turn), nextCastling, nextEp, depth, -Infinity, Infinity);
      if (maxing ? score > bestScore : score < bestScore) {
        bestScore = score;
        bestMoves = [mv];
      } else if (score === bestScore) {
        bestMoves.push(mv);
      }
    }

    const chosen = bestMoves[rng.int(0, bestMoves.length)] ?? moves[0]!;
    return { type: 'move', ...chosen };
  },
};
