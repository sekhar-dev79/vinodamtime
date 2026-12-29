import { z } from 'zod';
import type { GameModule } from '@vinodam/game-engine';

export type CheckersColor = 'r' | 'b';
export interface CheckersPiece {
  color: CheckersColor;
  king: boolean;
}

export interface CheckersMove {
  from: number;
  to: number;
  capturedSq: number | null;
}

export const checkersConfigSchema = z.object({
  mandatoryCapture: z.boolean().default(true),
});
export type CheckersConfig = z.infer<typeof checkersConfigSchema>;

export interface CheckersState {
  playerOrder: string[];
  colors: Record<string, CheckersColor>;
  board: Array<CheckersPiece | null>; // 64 squares (dark squares: (r+c)%2 === 1)
  turn: CheckersColor;
  currentTurnPlayerId: string;
  forcedPieceSq: number | null; // mid multi-jump chain!
  winnerPlayerId: string | null;
  statusText: string;
  lastMove: { from: number; to: number } | null;
  movesCount: number;
}

export type CheckersAction = { type: 'move'; from: number; to: number };

const opp = (c: CheckersColor): CheckersColor => (c === 'r' ? 'b' : 'r');

function createInitialBoard(): Array<CheckersPiece | null> {
  const b: Array<CheckersPiece | null> = Array(64).fill(null);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if ((r + c) % 2 === 1) {
        if (r < 3) b[r * 8 + c] = { color: 'b', king: false };
        else if (r > 4) b[r * 8 + c] = { color: 'r', king: false };
      }
    }
  }
  return b;
}

function getPieceMoves(board: ReadonlyArray<CheckersPiece | null>, sq: number): { simple: CheckersMove[]; captures: CheckersMove[] } {
  const p = board[sq];
  if (!p) return { simple: [], captures: [] };
  const r = Math.floor(sq / 8);
  const c = sq % 8;
  const rowDirs = p.king ? [-1, 1] : p.color === 'r' ? [-1] : [1];
  const simple: CheckersMove[] = [];
  const captures: CheckersMove[] = [];
  for (const dr of rowDirs) {
    for (const dc of [-1, 1]) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) continue;
      const adj = nr * 8 + nc;
      const adjPiece = board[adj];
      if (!adjPiece) {
        simple.push({ from: sq, to: adj, capturedSq: null });
      } else if (adjPiece.color === opp(p.color)) {
        const jr = r + dr * 2;
        const jc = c + dc * 2;
        if (jr >= 0 && jr < 8 && jc >= 0 && jc < 8) {
          const jSq = jr * 8 + jc;
          if (!board[jSq]) captures.push({ from: sq, to: jSq, capturedSq: adj });
        }
      }
    }
  }
  return { simple, captures };
}

export function getLegalCheckersMoves(
  state: Pick<CheckersState, 'board' | 'turn' | 'forcedPieceSq'>,
  mandatoryCapture = true,
): CheckersMove[] {
  if (state.forcedPieceSq !== null) {
    return getPieceMoves(state.board, state.forcedPieceSq).captures;
  }
  const simple: CheckersMove[] = [];
  const captures: CheckersMove[] = [];
  for (let sq = 0; sq < 64; sq++) {
    const p = state.board[sq];
    if (!p || p.color !== state.turn) continue;
    const pm = getPieceMoves(state.board, sq);
    simple.push(...pm.simple);
    captures.push(...pm.captures);
  }
  if (mandatoryCapture && captures.length > 0) return captures;
  return [...captures, ...simple];
}

export const checkersModule: GameModule<CheckersConfig, CheckersState, CheckersAction> = {
  id: 'checkers',
  name: 'Checkers',
  description: 'Classic 8×8 Draughts with mandatory jumps, multi-jump chains & king promotion.',
  version: '1.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 1,
  maxPlayers: 2,
  offlineCapable: true,
  instructions: [
    'Move diagonally forward across dark squares. Red moves first.',
    'Jump over an opponent piece to capture it. Multi-jumps continue with the same piece!',
    'Reach the far row to crown a King — Kings move and capture both forward and backward.',
    'Win by capturing all opponent pieces or blocking all legal moves.',
  ],
  defaultConfig: { mandatoryCapture: true },
  configSchema: checkersConfigSchema,
  createInitialState(_config, ctx) {
    const players = ctx.playerIds.slice(0, 2);
    if (players.length === 1) players.push('Bot');
    const p1 = players[0]!;
    const p2 = players[1]!;
    return {
      state: {
        playerOrder: [p1, p2],
        colors: { [p1]: 'r', [p2]: 'b' },
        board: createInitialBoard(),
        turn: 'r',
        currentTurnPlayerId: p1,
        forcedPieceSq: null,
        winnerPlayerId: null,
        statusText: 'Red to move.',
        lastMove: null,
        movesCount: 0,
      },
      currentTurnPlayerId: p1,
    };
  },
  validateAction(state, playerId, action, config) {
    if (state.winnerPlayerId) return { valid: false, reason: 'Game already finished.' };
    if (state.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Wait for your turn.' };
    if (action.type !== 'move') return { valid: false, reason: 'Invalid action.' };
    const legal = getLegalCheckersMoves(state, config.mandatoryCapture);
    return legal.some((m) => m.from === action.from && m.to === action.to)
      ? { valid: true }
      : { valid: false, reason: 'Illegal move — check mandatory capture or diagonal rule.' };
  },
  applyAction(state, playerId, action, config) {
    const legal = getLegalCheckersMoves(state, config.mandatoryCapture);
    const mv = legal.find((m) => m.from === action.from && m.to === action.to)!;
    const board = state.board.slice();
    const piece = { ...board[mv.from]! };
    board[mv.from] = null;
    if (mv.capturedSq !== null) board[mv.capturedSq] = null;

    const toRow = Math.floor(mv.to / 8);
    let crowned = false;
    if (!piece.king && ((piece.color === 'r' && toRow === 0) || (piece.color === 'b' && toRow === 7))) {
      piece.king = true;
      crowned = true;
    }
    board[mv.to] = piece;

    // Multi-jump check (ends if piece was just crowned in standard rules)
    if (mv.capturedSq !== null && !crowned) {
      const moreCaps = getPieceMoves(board, mv.to).captures;
      if (moreCaps.length > 0) {
        return {
          state: {
            ...state,
            board,
            forcedPieceSq: mv.to,
            lastMove: { from: mv.from, to: mv.to },
            movesCount: state.movesCount + 1,
            statusText: `Jump chain! ${piece.color === 'r' ? 'Red' : 'Black'} must jump again!`,
          },
          winnerPlayerIds: [],
          isDraw: false,
          completed: false,
          currentTurnPlayerId: playerId,
        };
      }
    }

    const nextTurn = opp(state.turn);
    const nextPlayerId = state.playerOrder.find((id) => state.colors[id] === nextTurn)!;
    const oppPieces = board.filter((p) => p && p.color === nextTurn).length;
    const nextLegal = getLegalCheckersMoves({ board, turn: nextTurn, forcedPieceSq: null }, config.mandatoryCapture);

    const won = oppPieces === 0 || nextLegal.length === 0;
    return {
      state: {
        ...state,
        board,
        turn: nextTurn,
        currentTurnPlayerId: won ? playerId : nextPlayerId,
        forcedPieceSq: null,
        winnerPlayerId: won ? playerId : null,
        lastMove: { from: mv.from, to: mv.to },
        movesCount: state.movesCount + 1,
        statusText: won
          ? `🏆 ${state.turn === 'r' ? 'Red' : 'Black'} wins Checkers!`
          : crowned
            ? `👑 King crowned! ${nextTurn === 'r' ? 'Red' : 'Black'} to move.`
            : `${nextTurn === 'r' ? 'Red' : 'Black'} to move.`,
      },
      winnerPlayerIds: won ? [playerId] : [],
      isDraw: false,
      completed: won,
      currentTurnPlayerId: won ? null : nextPlayerId,
    };
  },
  getBotAction(state, botId, difficulty, config, rng) {
    if (state.winnerPlayerId || state.currentTurnPlayerId !== botId) return null;
    const legal = getLegalCheckersMoves(state, config.mandatoryCapture);
    if (legal.length === 0) return null;
    if (difficulty === 'easy') {
      const m = legal[rng.int(0, legal.length)]!;
      return { type: 'move', from: m.from, to: m.to };
    }
    let bestScore = -9999;
    let best: CheckersMove[] = [];
    for (const m of legal) {
      const board = state.board.slice();
      const piece = { ...board[m.from]! };
      board[m.from] = null;
      if (m.capturedSq !== null) board[m.capturedSq] = null;
      const tr = Math.floor(m.to / 8);
      let s = 0;
      if (m.capturedSq !== null) s += 150;
      if (!piece.king && ((piece.color === 'r' && tr === 0) || (piece.color === 'b' && tr === 7))) {
        piece.king = true;
        s += 120;
      }
      board[m.to] = piece;
      // Reward advancement & center control; penalize hanging pieces on hard/difficult
      s += piece.color === 'r' ? (7 - tr) * 6 : tr * 6;
      const tc = m.to % 8;
      if (tc >= 2 && tc <= 5) s += 8;
      if (difficulty === 'hard' || difficulty === 'difficult') {
        const oppLegal = getLegalCheckersMoves({ board, turn: opp(piece.color), forcedPieceSq: null }, true);
        if (oppLegal.some((om) => om.capturedSq === m.to)) s -= difficulty === 'difficult' ? 140 : 80;
      }
      if (s > bestScore) { bestScore = s; best = [m]; }
      else if (s === bestScore) best.push(m);
    }
    const chosen = best[rng.int(0, best.length)] ?? legal[0]!;
    return { type: 'move', from: chosen.from, to: chosen.to };
  },
};
