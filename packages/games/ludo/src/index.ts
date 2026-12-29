import { z } from 'zod';
import type { RandomSource } from '@vinodam/fairness';
import type { GameModule } from '@vinodam/game-engine';

export type LudoColor =
  | 'red'
  | 'green'
  | 'yellow'
  | 'blue'
  | 'pink'
  | 'orange'
  | 'purple'
  | 'teal';

export type LudoMode = 'classic' | 'quick' | 'master' | 'team';

export const LUDO_COLORS: ReadonlyArray<LudoColor> = [
  'red',
  'green',
  'yellow',
  'blue',
  'pink',
  'orange',
  'purple',
  'teal',
];

/** Classic 4-player cross board constants */
export const LUDO_START_OFFSETS: Record<LudoColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
  pink: 0,
  orange: 13,
  purple: 26,
  teal: 39,
};

/** Safe squares on the classic 52-cell outer loop */
export const LUDO_SAFE_SQUARES: ReadonlyArray<number> = [0, 8, 13, 21, 26, 34, 39, 47];

export const LUDO_HOME_ENTRY = 51;
export const LUDO_FINISHED_POS = 56;

/** Exact 15×15 classic board coordinates [row, col] for each of the 52 outer loop cells. */
export const LUDO_TRACK_COORDS: ReadonlyArray<readonly [number, number]> = [
  [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7], [0, 8],
  [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14], [8, 14],
  [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7], [14, 6],
  [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0], [6, 0],
];

export const LUDO_HOME_COLUMNS: Record<'red' | 'green' | 'yellow' | 'blue', ReadonlyArray<readonly [number, number]>> = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
};

export const LUDO_YARD_COORDS: Record<'red' | 'green' | 'yellow' | 'blue', ReadonlyArray<readonly [number, number]>> = {
  red: [[2, 2], [2, 3], [3, 2], [3, 3]],
  green: [[2, 11], [2, 12], [3, 11], [3, 12]],
  yellow: [[11, 11], [11, 12], [12, 11], [12, 12]],
  blue: [[11, 2], [11, 3], [12, 2], [12, 3]],
};

export const LUDO_FINISH_COORDS: Record<'red' | 'green' | 'yellow' | 'blue', readonly [number, number]> = {
  red: [7, 6],
  green: [6, 7],
  yellow: [7, 8],
  blue: [8, 7],
};

/* --- Board Geometry Metadata (supports 4-arm Cross, 6-arm Hex, and 8-arm Octagon!) --- */
export function getLudoBoardVariant(playerCount: number): 'cross4' | 'radial6' | 'radial8' {
  if (playerCount <= 4) return 'cross4';
  if (playerCount <= 6) return 'radial6';
  return 'radial8';
}

export function getLudoGeometry(variant: 'cross4' | 'radial6' | 'radial8') {
  if (variant === 'cross4') {
    return { arms: 4, trackLen: 52, homeEntry: 51, homeColLen: 5, finishedPos: 56, armStep: 13 };
  }
  const arms = variant === 'radial6' ? 6 : 8;
  // Each arm contributes 9 outer cells: 4 inward (+1 lane), 4 outward on next arm (-1 lane), 1 outer tip (0 lane)
  const armStep = 9;
  const trackLen = arms * armStep;
  // After walking 0..trackLen-1 (ending on OWN arm tip!), token enters 4-square home column -> finish!
  const homeEntry = trackLen;
  const homeColLen = 4;
  return { arms, trackLen, homeEntry, homeColLen, finishedPos: homeEntry + homeColLen, armStep };
}

export function getRadialSafeSquares(arms: 6 | 8): number[] {
  const out: number[] = [];
  for (let k = 0; k < arms; k++) {
    out.push(k * 9); // Each player's start square
    out.push(k * 9 + 5); // Mid-arm star square
  }
  return out;
}

export const ludoConfigSchema = z.object({
  mode: z.enum(['classic', 'quick', 'master', 'team']).default('classic'),
  tokensPerPlayer: z.union([z.literal(2), z.literal(4)]).default(4),
  requireSixToExit: z.boolean().default(true),
  forfeitOnThreeSixes: z.boolean().default(true),
  /** Which rolls bring a token out of its yard (only read while `requireSixToExit` is on) */
  exitOn: z.enum(['six', 'one-or-six']).default('six'),
  /** 'first' ends the match with the first player home, 'places' plays on for 2nd, 3rd, ... */
  finish: z.enum(['first', 'places']).default('first'),
});

export type LudoConfig = z.infer<typeof ludoConfigSchema>;

/** What the last action did, so every screen can replay exactly the same thing */
export type LudoEvent =
  | { kind: 'roll'; playerId: string; dice: number; outcome: 'move' | 'no-move' | 'three-sixes' }
  | {
      kind: 'move';
      playerId: string;
      ownerId: string;
      tokenIndex: number;
      dice: number;
      from: number;
      /** Every square touched, in order; the last one is where the token stands */
      path: number[];
      captured: Array<{ playerId: string; tokenIndex: number; from: number }>;
      home: boolean;
      bonus: boolean;
    };

export interface LudoState {
  playerOrder: string[];
  colors: Record<string, LudoColor>;
  /** Board variant: cross4 (2-4P), radial6 (5-6P hex), radial8 (7-8P octagon) */
  boardVariant?: 'cross4' | 'radial6' | 'radial8';
  mode?: LudoMode;
  /** Optional team assignment for 2v2 Team Up mode (0 = Red+Yellow, 1 = Green+Blue) */
  teams?: Record<string, 0 | 1>;
  /** Start offset on the outer loop for each playerId (handles 4P, 6P, 8P uniformly!) */
  startOffsets?: Record<string, number>;
  /** Track capture count per player (required in Quick & Master modes!) */
  captures?: Record<string, number>;
  tokens: Record<string, number[]>;
  tokensPerPlayer: number;
  currentTurnPlayerId: string;
  phase: 'roll' | 'move';
  lastDice: number | null;
  consecutiveSixes: number;
  movableTokenIndices: number[];
  /** When a teammate already finished in Team Up, stores whose tokens are being moved */
  actingForPlayerId?: string | null;
  rankings: string[];
  winningTeam?: 0 | 1 | null;
  lastEvent: string;
  event?: LudoEvent | null;
  movesCount: number;
  winnerPlayerId: string | null;
  log: string[];
}

export type LudoAction = { type: 'roll' } | { type: 'move'; tokenIndex: number };

function resolveGeo(state: Pick<LudoState, 'boardVariant'>) {
  return getLudoGeometry(state.boardVariant ?? 'cross4');
}

function resolveStartOffset(state: LudoState, playerId: string): number {
  if (state.startOffsets && state.startOffsets[playerId] !== undefined) {
    return state.startOffsets[playerId]!;
  }
  return LUDO_START_OFFSETS[state.colors[playerId]!];
}

function resolveSafeSquares(state: Pick<LudoState, 'boardVariant'>): ReadonlyArray<number> {
  if (state.boardVariant === 'radial6') return getRadialSafeSquares(6);
  if (state.boardVariant === 'radial8') return getRadialSafeSquares(8);
  return LUDO_SAFE_SQUARES;
}

export function toAbsoluteTrackSquare(color: LudoColor, relPos: number): number | null {
  if (relPos < 0 || relPos >= LUDO_HOME_ENTRY) return null;
  return (LUDO_START_OFFSETS[color] + relPos) % 52;
}

export function toStateAbsoluteTrackSquare(state: LudoState, playerId: string, relPos: number): number | null {
  const geo = resolveGeo(state);
  if (relPos < 0 || relPos >= geo.homeEntry) return null;
  return (resolveStartOffset(state, playerId) + relPos) % geo.trackLen;
}

export function getTokenBoardCoord(
  color: LudoColor,
  relPos: number,
  tokenIndex: number,
): readonly [number, number] {
  const c4 = (color === 'red' || color === 'green' || color === 'yellow' || color === 'blue' ? color : 'red');
  if (relPos === -1) return LUDO_YARD_COORDS[c4][tokenIndex % 4]!;
  if (relPos === LUDO_FINISHED_POS) return LUDO_FINISH_COORDS[c4];
  if (relPos >= LUDO_HOME_ENTRY) {
    const colIdx = Math.min(4, relPos - LUDO_HOME_ENTRY);
    return LUDO_HOME_COLUMNS[c4][colIdx]!;
  }
  const abs = toAbsoluteTrackSquare(c4, relPos)!;
  return LUDO_TRACK_COORDS[abs]!;
}

/** Coordinates on a 1000×1000 SVG canvas for 6-arm hex & 8-arm octagonal radial Ludo boards */
export function getRadialCellPos(
  arms: 6 | 8,
  armIndex: number,
  lane: -1 | 0 | 1,
  depth: 0 | 1 | 2 | 3 | 4,
): { x: number; y: number; angleDeg: number } {
  const cx = 500;
  const cy = 500;
  const angleDeg = -90 + armIndex * (360 / arms);
  const rad = (angleDeg * Math.PI) / 180;
  const ux = Math.cos(rad);
  const uy = Math.sin(rad);
  // Perpendicular vector (clockwise right = +1)
  const px = -uy;
  const py = ux;
  const laneSpacing = arms === 6 ? 34 : 26;
  const rStart = arms === 6 ? 156 : 162;
  const rStep = arms === 6 ? 62 : 58;
  const r = rStart + depth * rStep;
  return {
    x: cx + ux * r + px * lane * laneSpacing,
    y: cy + uy * r + py * lane * laneSpacing,
    angleDeg,
  };
}

export function getRadialOuterTrackPos(
  arms: 6 | 8,
  absIndex: number,
): { x: number; y: number; armIndex: number; lane: -1 | 0 | 1; depth: 0 | 1 | 2 | 3 | 4 } {
  const norm = ((absIndex % (arms * 9)) + arms * 9) % (arms * 9);
  const arm = Math.floor(norm / 9);
  const local = norm % 9;
  if (local <= 3) {
    // Going inward on right lane (+1), depths 3, 2, 1, 0
    const depth = (3 - local) as 0 | 1 | 2 | 3;
    const p = getRadialCellPos(arms, arm, 1, depth);
    return { x: p.x, y: p.y, armIndex: arm, lane: 1, depth };
  }
  const nextArm = (arm + 1) % arms;
  if (local <= 7) {
    // Going outward on next arm's left lane (-1), depths 0, 1, 2, 3
    const depth = (local - 4) as 0 | 1 | 2 | 3;
    const p = getRadialCellPos(arms, nextArm, -1, depth);
    return { x: p.x, y: p.y, armIndex: nextArm, lane: -1, depth };
  }
  // Outer tip square (local === 8) on next arm center lane (0, depth 4)
  const p = getRadialCellPos(arms, nextArm, 0, 4);
  return { x: p.x, y: p.y, armIndex: nextArm, lane: 0, depth: 4 };
}

export function getRadialYardCenter(arms: 6 | 8, armIndex: number): { x: number; y: number } {
  const angleDeg = -90 + (armIndex + 0.5) * (360 / arms);
  const rad = (angleDeg * Math.PI) / 180;
  const r = arms === 6 ? 372 : 386;
  return { x: 500 + Math.cos(rad) * r, y: 500 + Math.sin(rad) * r };
}

export function getRadialTokenPos(
  arms: 6 | 8,
  armIndex: number,
  relPos: number,
  tokenIndex: number,
): { x: number; y: number } {
  const geo = getLudoGeometry(arms === 6 ? 'radial6' : 'radial8');
  if (relPos === -1) {
    const yc = getRadialYardCenter(arms, armIndex);
    const off = arms === 6 ? 22 : 16;
    const dx = tokenIndex % 2 === 0 ? -off : off;
    const dy = tokenIndex < 2 ? -off : off;
    return { x: yc.x + dx, y: yc.y + dy };
  }
  if (relPos >= geo.finishedPos) {
    const angleDeg = -90 + armIndex * (360 / arms);
    const rad = (angleDeg * Math.PI) / 180;
    const r = 64 + (tokenIndex % 2) * 16;
    return { x: 500 + Math.cos(rad) * r, y: 500 + Math.sin(rad) * r };
  }
  if (relPos >= geo.homeEntry) {
    const step = Math.min(3, relPos - geo.homeEntry);
    const depth = (3 - step) as 0 | 1 | 2 | 3;
    const p = getRadialCellPos(arms, armIndex, 0, depth);
    return { x: p.x, y: p.y };
  }
  const abs = (armIndex * 9 + relPos) % geo.trackLen;
  const p = getRadialOuterTrackPos(arms, abs);
  return { x: p.x, y: p.y };
}

export function computeMovableTokens(
  playerTokens: ReadonlyArray<number>,
  dice: number,
  requireSixToExit: boolean,
  finishedPos = LUDO_FINISHED_POS,
  exitOn: 'six' | 'one-or-six' = 'six',
): number[] {
  const movable: number[] = [];
  for (let i = 0; i < playerTokens.length; i++) {
    const pos = playerTokens[i]!;
    if (pos === finishedPos) continue;
    if (pos === -1) {
      if (!requireSixToExit || dice === 6 || (exitOn === 'one-or-six' && dice === 1)) movable.push(i);
    } else if (pos + dice <= finishedPos) {
      movable.push(i);
    }
  }
  return movable;
}

/**
 * Squares a token touches for a roll. In Master mode the home lane stays shut until the owner has
 * made a capture, so the token runs another lap instead of getting stuck at the gate.
 */
export function getLudoPath(state: LudoState, ownerId: string, from: number, dice: number): number[] {
  if (from === -1) return [0];
  const geo = resolveGeo(state);
  const homeLocked = state.mode === 'master' && (state.captures?.[ownerId] ?? 0) < 1;
  return Array.from({ length: dice }, (_, i) => {
    const pos = from + i + 1;
    return homeLocked && from < geo.homeEntry ? pos % geo.homeEntry : pos;
  });
}

function getTeammateId(state: LudoState, playerId: string): string | null {
  if (!state.teams || state.mode !== 'team') return null;
  const myTeam = state.teams[playerId];
  if (myTeam === undefined) return null;
  return state.playerOrder.find((p) => p !== playerId && state.teams?.[p] === myTeam) ?? null;
}

function getControlledPlayerId(state: LudoState, turnPlayerId: string): string {
  const geo = resolveGeo(state);
  const myDone = (state.tokens[turnPlayerId] ?? []).every((p) => p === geo.finishedPos);
  if (state.mode === 'team' && myDone) {
    const mate = getTeammateId(state, turnPlayerId);
    if (mate && !(state.tokens[mate] ?? []).every((p) => p === geo.finishedPos)) {
      return mate;
    }
  }
  return turnPlayerId;
}

function nextActivePlayer(state: LudoState, fromPlayerId: string): string {
  const idx = state.playerOrder.indexOf(fromPlayerId);
  for (let step = 1; step <= state.playerOrder.length; step++) {
    const cand = state.playerOrder[(idx + step) % state.playerOrder.length]!;
    if (state.mode === 'team') return cand; // Finished teammate rolls for partner!
    if (!state.rankings.includes(cand)) return cand;
  }
  return fromPlayerId;
}

function isTeammate(state: LudoState, a: string, b: string): boolean {
  if (state.mode !== 'team' || !state.teams) return false;
  return state.teams[a] !== undefined && state.teams[a] === state.teams[b];
}

/** Two rival tokens together off the stars: nobody else may land there or pass (Master mode) */
function isSquareBlockadedByEnemy(state: LudoState, playerId: string, absSq: number): boolean {
  if (state.mode !== 'master' || resolveSafeSquares(state).includes(absSq)) return false;
  for (const oppId of state.playerOrder) {
    if (oppId === playerId || isTeammate(state, playerId, oppId)) continue;
    const count = (state.tokens[oppId] ?? []).filter(
      (pos) => toStateAbsoluteTrackSquare(state, oppId, pos) === absSq,
    ).length;
    if (count >= 2) return true;
  }
  return false;
}

function computeStateMovable(state: LudoState, ownerId: string, dice: number, config: LudoConfig): number[] {
  const { finishedPos } = resolveGeo(state);
  const tokens = state.tokens[ownerId]!;
  const homeLocked = state.mode === 'master' && (state.captures?.[ownerId] ?? 0) < 1;
  return computeMovableTokens(
    // A token kept out of its home lane laps the board, so it can always use the roll
    homeLocked ? tokens.map((p) => (p > 0 ? 0 : p)) : tokens,
    dice,
    config.requireSixToExit,
    finishedPos,
    config.exitOn,
  ).filter((i) =>
    getLudoPath(state, ownerId, tokens[i]!, dice).every((pos) => {
      const abs = toStateAbsoluteTrackSquare(state, ownerId, pos);
      return abs === null || !isSquareBlockadedByEnemy(state, ownerId, abs);
    }),
  );
}

function pickDefaultRng(): RandomSource {
  return {
    int(min: number, maxExclusive: number): number {
      const span = maxExclusive - min;
      const limit = Math.floor(0x100000000 / span) * span;
      const buf = new Uint32Array(1);
      while (true) {
        globalThis.crypto.getRandomValues(buf);
        const val = buf[0]!;
        if (val < limit) return min + (val % span);
      }
    },
  };
}

export const ludoModule: GameModule<LudoConfig, LudoState, LudoAction> = {
  id: 'ludo',
  name: 'Ludo',
  description: 'Race four tokens home. 2 to 8 players, with Classic, Quick, Master and 2v2 rules.',
  version: '3.0.0',
  supportedModes: ['online_private', 'solo', 'same_device', 'offline'],
  minPlayers: 1,
  maxPlayers: 8,
  offlineCapable: true,
  instructions: [
    'Tap your dice to roll. A 6 brings a token out of its yard.',
    'Tap a glowing token to move it. Landing on a rival sends that token back to its yard.',
    'A 6, a capture or a token reaching home earns another roll. Three 6s in a row lose the turn.',
    'Star squares are safe. Master mode adds blockades and keeps your home lane shut until you make a capture.',
  ],
  defaultConfig: {
    mode: 'classic',
    tokensPerPlayer: 4,
    requireSixToExit: true,
    forfeitOnThreeSixes: true,
    exitOn: 'six',
    finish: 'first',
  },
  configSchema: ludoConfigSchema,
  createInitialState(config, ctx) {
    const mode: LudoMode = config.mode ?? 'classic';
    const players = mode === 'team' ? ctx.playerIds.slice(0, 4) : ctx.playerIds.slice(0, 8);
    if (players.length === 1) players.push('Bot-1');
    if (mode === 'team') {
      while (players.length < 4) players.push(`Bot-${players.length}`);
    }

    const boardVariant = getLudoBoardVariant(players.length);
    const geo = getLudoGeometry(boardVariant);
    const colors: Record<string, LudoColor> = {};
    const startOffsets: Record<string, number> = {};
    const tokens: Record<string, number[]> = {};
    const captures: Record<string, number> = {};
    const teams: Record<string, 0 | 1> | undefined = mode === 'team' ? {} : undefined;

    const palette: LudoColor[] =
      players.length === 2
        ? ['red', 'yellow']
        : players.length <= 4
          ? ['red', 'green', 'yellow', 'blue']
          : players.length === 5
            ? ['red', 'green', 'yellow', 'blue', 'pink']
            : players.length === 6
              ? ['red', 'green', 'yellow', 'blue', 'pink', 'orange']
              : players.length === 7
                ? ['red', 'green', 'yellow', 'blue', 'pink', 'orange', 'purple']
                : ['red', 'green', 'yellow', 'blue', 'pink', 'orange', 'purple', 'teal'];

    const tCount = mode === 'quick' ? 4 : config.tokensPerPlayer;

    players.forEach((pid, i) => {
      const col = palette[i] ?? LUDO_COLORS[i % LUDO_COLORS.length]!;
      colors[pid] = col;
      startOffsets[pid] =
        boardVariant === 'cross4'
          ? LUDO_START_OFFSETS[col]
          : i * geo.armStep;
      captures[pid] = 0;
      if (teams) teams[pid] = i % 2 === 0 ? 0 : 1; // Red+Yellow (0) vs Green+Blue (1)
      if (mode === 'quick') {
        // Ludo King Quick Mode: 2 tokens start immediately on the track!
        tokens[pid] = tCount >= 4 ? [0, 2, -1, -1] : [0, -1];
      } else {
        tokens[pid] = Array<number>(tCount).fill(-1);
      }
    });

    const first = players[0]!;
    return {
      state: {
        playerOrder: players,
        colors,
        boardVariant,
        mode,
        teams,
        startOffsets,
        captures,
        tokens,
        tokensPerPlayer: tCount,
        currentTurnPlayerId: first,
        phase: 'roll',
        lastDice: null,
        consecutiveSixes: 0,
        movableTokenIndices: [],
        actingForPlayerId: first,
        rankings: [],
        winningTeam: null,
        lastEvent:
          mode === 'quick'
            ? 'One capture and one token home wins.'
            : mode === 'team'
              ? 'Partners sit opposite. Bring all eight tokens home.'
              : mode === 'master'
                ? 'Capture once to open your home lane.'
                : 'Tap the dice to start.',
        event: null,
        movesCount: 0,
        winnerPlayerId: null,
        log: [],
      },
      currentTurnPlayerId: first,
    };
  },
  validateAction(state, playerId, action) {
    if (state.winnerPlayerId) return { valid: false, reason: 'Game has already ended.' };
    if (state.currentTurnPlayerId !== playerId) return { valid: false, reason: 'Wait for your turn.' };
    if (action.type === 'roll') {
      if (state.phase !== 'roll') return { valid: false, reason: 'Select a token to move first.' };
      return { valid: true };
    }
    if (action.type === 'move') {
      if (state.phase !== 'move') return { valid: false, reason: 'Roll the die first.' };
      if (!state.movableTokenIndices.includes(action.tokenIndex)) {
        return { valid: false, reason: 'That token cannot move with the current roll.' };
      }
      return { valid: true };
    }
    return { valid: false, reason: 'Unknown Ludo action.' };
  },
  applyAction(state, playerId, action, config, rngArg) {
    const rng = rngArg ?? pickDefaultRng();
    const geo = resolveGeo(state);
    const safeSquares = resolveSafeSquares(state);
    const mode: LudoMode = state.mode ?? 'classic';
    const ownerId = getControlledPlayerId(state, playerId);
    const color = state.colors[ownerId]!;
    const rollerColor = state.colors[playerId]!;

    if (action.type === 'roll') {
      const dice = rng.int(1, 7);
      const nextSixes = dice === 6 ? state.consecutiveSixes + 1 : 0;
      if (config.forfeitOnThreeSixes && nextSixes >= 3) {
        const nextTurn = nextActivePlayer(state, playerId);
        const msg = `Three 6s in a row! ${rollerColor.toUpperCase()} forfeits turn.`;
        return {
          state: {
            ...state,
            lastDice: dice,
            consecutiveSixes: 0,
            phase: 'roll',
            movableTokenIndices: [],
            actingForPlayerId: getControlledPlayerId(state, nextTurn),
            currentTurnPlayerId: nextTurn,
            lastEvent: msg,
            event: { kind: 'roll', playerId, dice, outcome: 'three-sixes' },
            movesCount: state.movesCount + 1,
            log: [msg, ...state.log].slice(0, 12),
          },
          winnerPlayerIds: [],
          isDraw: false,
          completed: false,
          currentTurnPlayerId: nextTurn,
        };
      }

      const movable = computeStateMovable(state, ownerId, dice, config);
      if (movable.length === 0) {
        const nextTurn = dice === 6 ? playerId : nextActivePlayer(state, playerId);
        const msg = `${rollerColor.toUpperCase()} rolled ${dice} — no moves available.`;
        return {
          state: {
            ...state,
            lastDice: dice,
            consecutiveSixes: dice === 6 ? nextSixes : 0,
            phase: 'roll',
            movableTokenIndices: [],
            actingForPlayerId: getControlledPlayerId(state, nextTurn),
            currentTurnPlayerId: nextTurn,
            lastEvent: msg,
            event: { kind: 'roll', playerId, dice, outcome: 'no-move' },
            movesCount: state.movesCount + 1,
            log: [msg, ...state.log].slice(0, 12),
          },
          winnerPlayerIds: [],
          isDraw: false,
          completed: false,
          currentTurnPlayerId: nextTurn,
        };
      }

      const helpNote = ownerId !== playerId ? ` (helping ${color.toUpperCase()})` : '';
      const msg = `${rollerColor.toUpperCase()} rolled ${dice}${helpNote}! Choose a token.`;
      return {
        state: {
          ...state,
          lastDice: dice,
          consecutiveSixes: nextSixes,
          phase: 'move',
          movableTokenIndices: movable,
          actingForPlayerId: ownerId,
          lastEvent: msg,
          event: { kind: 'roll', playerId, dice, outcome: 'move' },
          movesCount: state.movesCount + 1,
          log: [msg, ...state.log].slice(0, 12),
        },
        winnerPlayerIds: [],
        isDraw: false,
        completed: false,
        currentTurnPlayerId: playerId,
      };
    }

    // Move action (acts on `ownerId`, which equals `playerId` except when finished teammate helps partner!)
    const dice = state.lastDice ?? 1;
    const nextTokens: Record<string, number[]> = {};
    for (const pid of state.playerOrder) nextTokens[pid] = state.tokens[pid]!.slice();
    const nextCaptures: Record<string, number> = { ...(state.captures ?? {}) };

    const curPos = nextTokens[ownerId]![action.tokenIndex]!;
    const path = getLudoPath(state, ownerId, curPos, dice);
    const newPos = path[path.length - 1]!;
    const capturedTokens: Array<{ playerId: string; tokenIndex: number; from: number }> = [];
    nextTokens[ownerId]![action.tokenIndex] = newPos;

    let captured = false;
    const finishedToken = newPos === geo.finishedPos;
    let eventMsg = `${color.toUpperCase()} moved token ${action.tokenIndex + 1} by ${dice}.`;

    if (curPos === -1) {
      eventMsg = `${color.toUpperCase()} brought token ${action.tokenIndex + 1} onto the board!`;
    } else if (finishedToken) {
      eventMsg = `${color.toUpperCase()} brought token ${action.tokenIndex + 1} HOME!`;
    }

    // Check captures on non-safe outer track squares (never capture teammates; respect Master blockades!)
    const destAbs = toStateAbsoluteTrackSquare(state, ownerId, newPos);
    if (destAbs !== null && !safeSquares.includes(destAbs) && !isSquareBlockadedByEnemy(state, ownerId, destAbs)) {
      for (const oppId of state.playerOrder) {
        if (oppId === ownerId || isTeammate(state, ownerId, oppId)) continue;
        const oppColor = state.colors[oppId]!;
        const oppArr = nextTokens[oppId]!;
        for (let t = 0; t < oppArr.length; t++) {
          const oppAbs = toStateAbsoluteTrackSquare(state, oppId, oppArr[t]!);
          if (oppAbs === destAbs) {
            capturedTokens.push({ playerId: oppId, tokenIndex: t, from: oppArr[t]! });
            oppArr[t] = -1;
            captured = true;
            nextCaptures[ownerId] = (nextCaptures[ownerId] ?? 0) + 1;
            if (ownerId !== playerId) nextCaptures[playerId] = (nextCaptures[playerId] ?? 0) + 1;
            eventMsg = `${color.toUpperCase()} captured ${oppColor.toUpperCase()}! Extra roll!`;
          }
        }
      }
    }

    // Mode-specific win evaluation
    let rankings = state.rankings;
    let winningTeam: 0 | 1 | null = state.winningTeam ?? null;
    let winnerPlayerId: string | null = null;
    let completed = false;

    if (mode === 'quick') {
      const hasHome = nextTokens[ownerId]!.some((p) => p === geo.finishedPos);
      const hasKill = (nextCaptures[ownerId] ?? 0) >= 1;
      const allHome = nextTokens[ownerId]!.every((p) => p === geo.finishedPos);
      // Everyone home without a capture still wins, otherwise the match could never end
      if ((hasHome && hasKill) || allHome) {
        winnerPlayerId = ownerId;
        rankings = [ownerId];
        completed = true;
      } else if (hasHome && !hasKill) {
        eventMsg = `Token home! Now capture 1 opponent to win Quick Mode!`;
      }
    } else if (mode === 'team' && state.teams) {
      const myTeam = state.teams[ownerId]!;
      const teamMembers = state.playerOrder.filter((p) => state.teams?.[p] === myTeam);
      const allTeamDone = teamMembers.every((m) => nextTokens[m]!.every((p) => p === geo.finishedPos));
      if (allTeamDone) {
        winningTeam = myTeam;
        winnerPlayerId = teamMembers[0]!;
        rankings = [...teamMembers, ...state.playerOrder.filter((p) => state.teams?.[p] !== myTeam)];
        completed = true;
      }
    } else {
      const allDone = nextTokens[ownerId]!.every((p) => p === geo.finishedPos);
      if (allDone && !state.rankings.includes(ownerId)) {
        rankings = [...state.rankings, ownerId];
      }
      const stillRacing = state.playerOrder.filter((p) => !rankings.includes(p));
      completed = rankings.length > 0 && (config.finish !== 'places' || stillRacing.length <= 1);
      if (completed) {
        if (stillRacing.length === 1) rankings = [...rankings, stillRacing[0]!];
        winnerPlayerId = rankings[0] ?? null;
      }
    }

    // Someone who has just taken a place has nothing left to roll for
    const outOfRace = mode !== 'team' && rankings.includes(ownerId);
    const extraRoll = !completed && !outOfRace && (dice === 6 || captured || finishedToken);
    const nextStateBase: LudoState = {
      ...state,
      tokens: nextTokens,
      captures: nextCaptures,
      rankings,
      winningTeam,
    };
    const nextTurn = completed
      ? playerId
      : extraRoll
        ? playerId
        : nextActivePlayer(nextStateBase, playerId);

    return {
      state: {
        ...nextStateBase,
        phase: 'roll',
        movableTokenIndices: [],
        consecutiveSixes: extraRoll && dice === 6 ? state.consecutiveSixes : 0,
        currentTurnPlayerId: nextTurn,
        actingForPlayerId: getControlledPlayerId(nextStateBase, nextTurn),
        winnerPlayerId,
        lastEvent: completed
          ? mode === 'team'
            ? `Team ${winningTeam === 0 ? 'A (Red+Yellow)' : 'B (Green+Blue)'} wins Team Up!`
            : `${color.toUpperCase()} wins Ludo!`
          : eventMsg,
        event: {
          kind: 'move',
          playerId,
          ownerId,
          tokenIndex: action.tokenIndex,
          dice,
          from: curPos,
          path,
          captured: capturedTokens,
          home: finishedToken,
          bonus: extraRoll,
        },
        movesCount: state.movesCount + 1,
        log: [eventMsg, ...state.log].slice(0, 12),
      },
      winnerPlayerIds: winnerPlayerId
        ? mode === 'team' && winningTeam !== null && state.teams
          ? state.playerOrder.filter((p) => state.teams?.[p] === winningTeam)
          : [winnerPlayerId]
        : [],
      isDraw: false,
      completed,
      currentTurnPlayerId: completed ? null : nextTurn,
    };
  },
  getBotAction(state, botPlayerId, difficulty, _config, rng) {
    if (state.currentTurnPlayerId !== botPlayerId || state.winnerPlayerId) return null;
    if (state.phase === 'roll') return { type: 'roll' };

    const geo = resolveGeo(state);
    const safeSquares = resolveSafeSquares(state);
    const ownerId = getControlledPlayerId(state, botPlayerId);
    const dice = state.lastDice ?? 1;
    const myTokens = state.tokens[ownerId]!;
    const movable = state.movableTokenIndices;
    if (movable.length === 0) return null;

    if (difficulty === 'easy') {
      return { type: 'move', tokenIndex: movable[rng.int(0, movable.length)]! };
    }

    let bestIdx = movable[0]!;
    let bestScore = -9999;

    for (const idx of movable) {
      const cur = myTokens[idx]!;
      const next = getLudoPath(state, ownerId, cur, dice).at(-1)!;
      let score = next * 1.2;

      if (next === geo.finishedPos) score += difficulty === 'difficult' ? 350 : 220;
      if (next >= geo.homeEntry) score += difficulty === 'difficult' ? 95 : 50;
      if (cur === -1) score += difficulty === 'difficult' ? 120 : 80;

      const abs = toStateAbsoluteTrackSquare(state, ownerId, next);
      if (abs !== null) {
        if (safeSquares.includes(abs)) {
          score += difficulty === 'difficult' ? 65 : 35;
        } else if (!isSquareBlockadedByEnemy(state, ownerId, abs)) {
          let canCapture = false;
          let dangerAhead = 0;
          for (const opp of state.playerOrder) {
            if (opp === ownerId || isTeammate(state, ownerId, opp)) continue;
            for (const op of state.tokens[opp]!) {
              const oppAbs = toStateAbsoluteTrackSquare(state, opp, op);
              if (oppAbs === null) continue;
              if (oppAbs === abs) canCapture = true;
              const distBehind = (abs - oppAbs + geo.trackLen) % geo.trackLen;
              if (distBehind >= 1 && distBehind <= 6) {
                dangerAhead += difficulty === 'difficult' ? 45 : difficulty === 'hard' ? 25 : 0;
              }
            }
          }
          if (canCapture) {
            const needKill = (state.mode === 'quick' || state.mode === 'master') && (state.captures?.[ownerId] ?? 0) === 0;
            score += (difficulty === 'difficult' ? 260 : difficulty === 'hard' ? 180 : 120) + (needKill ? 150 : 0);
          }
          score -= dangerAhead;
        }
      }

      const curAbs = toStateAbsoluteTrackSquare(state, ownerId, cur);
      if (curAbs !== null && !safeSquares.includes(curAbs) && (difficulty === 'hard' || difficulty === 'difficult')) {
        for (const opp of state.playerOrder) {
          if (opp === ownerId || isTeammate(state, ownerId, opp)) continue;
          for (const op of state.tokens[opp]!) {
            const oppAbs = toStateAbsoluteTrackSquare(state, opp, op);
            if (oppAbs === null) continue;
            const d = (curAbs - oppAbs + geo.trackLen) % geo.trackLen;
            if (d >= 1 && d <= 6) score += difficulty === 'difficult' ? 55 : 30;
          }
        }
      }

      score += difficulty === 'medium' ? rng.int(0, 45) : rng.int(0, 4);
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    }
    return { type: 'move', tokenIndex: bestIdx };
  },
};
