import { z } from 'zod';
import type { GameModule } from '@vinodam/game-engine';
import { chooseChessMove } from './bot.js';

export { chessBalance, chooseChessMove, perft, type ChessLevel } from './bot.js';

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
  history: string[]; // standard algebraic notation
  /** Every position since the last capture or pawn move, to spot a threefold repetition */
  positions: string[];
  drawOfferBy: string | null;
  /** Move number of each player's last offer: one offer per move, so nobody can nag */
  lastOffer: Record<string, number>;
}

export type ChessAction =
  | { type: 'move'; from: number; to: number; promotion?: ChessPromoKind }
  /** Give up, or run out of time. Either way the player who sends it loses. */
  | { type: 'resign'; onTime?: boolean }
  | { type: 'offer-draw' }
  | { type: 'answer-draw'; accept: boolean };

const FILES = 'abcdefgh';
export const sqToCoord = (sq: number): [number, number] => [Math.floor(sq / 8), sq % 8];
export const coordToSq = (r: number, c: number): number => r * 8 + c;
export const sqLabel = (sq: number): string => `${FILES[sq % 8]}${8 - Math.floor(sq / 8)}`;
const oppColor = (c: ChessColor): ChessColor => (c === 'w' ? 'b' : 'w');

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
  // Bishops that all stand on one colour can never give mate, however many there are
  const squares = board.flatMap((p, i) => (p && p.kind !== 'k' ? [{ kind: p.kind, shade: (Math.floor(i / 8) + i) % 2 }] : []));
  if (squares.every((x) => x.kind === 'b' && x.shade === squares[0]!.shade)) return true;
  return false;
}

/** Two positions are the same when pieces, side to move, castling and en passant rights all match */
function positionKey(s: Pick<ChessState, 'board' | 'turn' | 'castling' | 'enPassantTarget'>): string {
  const pieces = s.board.map((p) => (p ? (p.color === 'w' ? p.kind.toUpperCase() : p.kind) : '.')).join('');
  const c = s.castling;
  // An en passant square only matters if a pawn can really take there
  const ep = s.enPassantTarget !== null && getLegalChessMoves(s).some((m) => m.to === s.enPassantTarget && s.board[m.from]!.kind === 'p') ? s.enPassantTarget : '-';
  return `${pieces}${s.turn}${+c.wK}${+c.wQ}${+c.bK}${+c.bQ}${ep}`;
}

/** Standard algebraic notation, with the file or rank added when two pieces could make the move */
function moveNote(state: ChessState, move: ChessMove, captured: boolean, castle: 'K' | 'Q' | null, suffix: string): string {
  if (castle) return `${castle === 'K' ? 'O-O' : 'O-O-O'}${suffix}`;
  const kind = state.board[move.from]!.kind;
  const to = `${captured ? 'x' : ''}${sqLabel(move.to)}`;
  if (kind === 'p') return `${captured ? FILES[move.from % 8] : ''}${to}${move.promotion ? `=${move.promotion.toUpperCase()}` : ''}${suffix}`;
  const twins = getLegalChessMoves(state).filter((m) => m.to === move.to && m.from !== move.from && state.board[m.from]!.kind === kind);
  const sameFile = twins.some((m) => m.from % 8 === move.from % 8);
  const sameRank = twins.some((m) => Math.floor(m.from / 8) === Math.floor(move.from / 8));
  const from = sqLabel(move.from);
  const which = twins.length === 0 ? '' : !sameFile ? from[0] : !sameRank ? from[1] : from;
  return `${kind.toUpperCase()}${which}${to}${suffix}`;
}

const colorName = (c: ChessColor) => (c === 'w' ? 'White' : 'Black');

export const chessModule: GameModule<ChessConfig, ChessState, ChessAction> = {
  id: 'chess',
  name: 'Chess',
  description: 'Classic strategy with legal move highlights, castling, en passant, promotion & smart AI.',
  version: '2.0.0',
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
        positions: [],
        drawOfferBy: null,
        lastOffer: {},
      },
      currentTurnPlayerId: p1,
    };
  },
  validateAction(state, playerId, action) {
    if (state.winnerPlayerId || state.isDraw) return { valid: false, reason: 'The game is over.' };
    if (!state.playerOrder.includes(playerId)) return { valid: false, reason: 'You are watching this game.' };
    if (action.type === 'resign') return { valid: true };
    if (action.type === 'offer-draw') {
      if (state.drawOfferBy) return { valid: false, reason: 'A draw offer is already waiting.' };
      return state.lastOffer[playerId] === state.fullMoveNumber ? { valid: false, reason: 'You can offer a draw again on your next move.' } : { valid: true };
    }
    if (action.type === 'answer-draw') {
      return state.drawOfferBy && state.drawOfferBy !== playerId ? { valid: true } : { valid: false, reason: 'There is no draw offer to answer.' };
    }
    if (state.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Wait for your turn.' };
    if (action.type !== 'move') return { valid: false, reason: 'Invalid chess action.' };
    const ok = getLegalChessMoves(state).some(
      (m) => m.from === action.from && m.to === action.to && (!m.promotion || m.promotion === (action.promotion ?? 'q')),
    );
    if (ok) return { valid: true };
    return { valid: false, reason: state.inCheck ? 'You are in check. Move the king, block, or take the attacker.' : 'That piece cannot go there.' };
  },
  applyAction(state, playerId, action) {
    const other = state.playerOrder.find((id) => id !== playerId)!;
    const same = { winnerPlayerIds: [], isDraw: false, completed: false, currentTurnPlayerId: state.currentTurnPlayerId };
    if (action.type === 'resign') {
      const rival = state.colors[other]!;
      // On time, a player whose rival has only a king left cannot lose
      if (action.onTime && state.board.every((p) => !p || p.color !== rival || p.kind === 'k')) {
        const statusText = `Draw: ${colorName(state.colors[playerId]!)} ran out of time, but ${colorName(rival)} has only a king`;
        return { state: { ...state, isDraw: true, drawOfferBy: null, statusText }, winnerPlayerIds: [], isDraw: true, completed: true, currentTurnPlayerId: null };
      }
      const statusText = `${colorName(state.colors[playerId]!)} ${action.onTime ? 'ran out of time' : 'resigned'}`;
      return {
        state: { ...state, winnerPlayerId: other, drawOfferBy: null, statusText },
        winnerPlayerIds: [other], isDraw: false, completed: true, currentTurnPlayerId: null,
      };
    }
    if (action.type === 'offer-draw') {
      return { ...same, state: { ...state, drawOfferBy: playerId, lastOffer: { ...state.lastOffer, [playerId]: state.fullMoveNumber } } };
    }
    if (action.type === 'answer-draw') {
      if (!action.accept) return { ...same, state: { ...state, drawOfferBy: null } };
      return {
        state: { ...state, drawOfferBy: null, isDraw: true, statusText: 'Draw by agreement' },
        winnerPlayerIds: [], isDraw: true, completed: true, currentTurnPlayerId: null,
      };
    }

    const piece = state.board[action.from]!;
    const lastRow = Math.floor(action.to / 8) % 7 === 0;
    const move: ChessMove = { from: action.from, to: action.to, ...(piece.kind === 'p' && lastRow ? { promotion: action.promotion ?? 'q' } : {}) };
    const { nextBoard, nextCastling, nextEp, capturedKind, isCastle } = applyRawMove(state.board, state.castling, state.enPassantTarget, move);
    const nextTurn = oppColor(state.turn);
    const nextPosition = { board: nextBoard, turn: nextTurn, castling: nextCastling, enPassantTarget: nextEp };
    const nextCheck = isKingInCheck(nextBoard, nextTurn);
    const stuck = getLegalChessMoves(nextPosition).length === 0;
    const irreversible = piece.kind === 'p' || capturedKind !== null;
    const halfMoveClock = irreversible ? 0 : state.halfMoveClock + 1;
    const key = positionKey(nextPosition);
    const seen = irreversible ? [] : state.positions.length ? state.positions : [positionKey(state)];
    const positions = [...seen, key];

    const mate = stuck && nextCheck;
    const drawBecause = mate
      ? null
      : stuck
        ? `Stalemate: ${colorName(nextTurn)} has no legal move`
        : isInsufficientMaterial(nextBoard)
          ? 'Draw: not enough pieces left to give mate'
          : positions.filter((k) => k === key).length >= 3
            ? 'Draw: the same position came up three times'
            : halfMoveClock >= 100
              ? 'Draw: fifty moves without a capture or a pawn move'
              : null;
    const completed = mate || drawBecause !== null;
    return {
      state: {
        ...state,
        ...nextPosition,
        currentTurnPlayerId: completed ? playerId : other,
        halfMoveClock,
        fullMoveNumber: state.turn === 'b' ? state.fullMoveNumber + 1 : state.fullMoveNumber,
        inCheck: nextCheck,
        winnerPlayerId: mate ? playerId : null,
        isDraw: drawBecause !== null,
        statusText: mate ? `Checkmate by ${colorName(state.turn)}` : (drawBecause ?? (nextCheck ? `${colorName(nextTurn)} is in check` : `${colorName(nextTurn)} to move`)),
        lastMove: { from: action.from, to: action.to },
        capturedByWhite: capturedKind && state.turn === 'w' ? [...state.capturedByWhite, capturedKind] : state.capturedByWhite,
        capturedByBlack: capturedKind && state.turn === 'b' ? [...state.capturedByBlack, capturedKind] : state.capturedByBlack,
        history: [...state.history, moveNote(state, move, capturedKind !== null, isCastle, mate ? '#' : nextCheck ? '+' : '')],
        positions,
        // Playing on is an answer to a draw offer, but your own offer stands until it is answered
        drawOfferBy: state.drawOfferBy === other ? null : state.drawOfferBy,
      },
      winnerPlayerIds: mate ? [playerId] : [],
      isDraw: drawBecause !== null,
      completed,
      currentTurnPlayerId: completed ? null : other,
    };
  },
  getBotAction(state, botId, difficulty, _config, rng) {
    if (state.winnerPlayerId || state.isDraw || state.currentTurnPlayerId !== botId) return null;
    const move = chooseChessMove(state, difficulty, rng, (m) => {
      const { nextBoard, nextCastling, nextEp } = applyRawMove(state.board, state.castling, state.enPassantTarget, m);
      return state.positions.includes(positionKey({ board: nextBoard, turn: oppColor(state.turn), castling: nextCastling, enPassantTarget: nextEp }));
    });
    return move && { type: 'move', ...move };
  },
};
