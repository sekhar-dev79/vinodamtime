import { fisherYatesShuffle, type RandomSource } from '@vinodam/fairness';

export type MinesweeperDifficulty = 'pocket' | 'easy' | 'medium' | 'hard';

/** Beginner, Intermediate and Expert are the sizes everyone knows. Pocket fits a phone without scrolling. */
export const MINESWEEPER_PRESETS: Record<MinesweeperDifficulty, { rows: number; cols: number; mines: number; label: string }> = {
  easy: { rows: 9, cols: 9, mines: 10, label: 'Beginner' },
  pocket: { rows: 13, cols: 10, mines: 22, label: 'Pocket' },
  medium: { rows: 16, cols: 16, mines: 40, label: 'Intermediate' },
  hard: { rows: 16, cols: 30, mines: 99, label: 'Expert' },
};

export interface MinesweeperState {
  difficulty: MinesweeperDifficulty;
  rows: number;
  cols: number;
  minesCount: number;
  /** Mines are laid on the first dig, so it is always safe */
  initialized: boolean;
  /** Proven to be solvable without a guess */
  noGuess: boolean;
  mines: boolean[];
  adjacent: number[];
  revealed: boolean[];
  flagged: boolean[];
  status: 'playing' | 'won' | 'lost';
  explodedIdx: number | null;
  flagsUsed: number;
  safeRemaining: number;
}

/** `turned` lays a wide board on its side, for screens that are taller than they are wide */
export function createMinesweeperState(difficulty: MinesweeperDifficulty = 'easy', turned = false): MinesweeperState {
  const preset = MINESWEEPER_PRESETS[difficulty];
  const rows = turned ? preset.cols : preset.rows;
  const cols = turned ? preset.rows : preset.cols;
  const n = rows * cols;
  return {
    difficulty, rows, cols, minesCount: preset.mines, initialized: false, noGuess: false,
    mines: Array<boolean>(n).fill(false), adjacent: Array<number>(n).fill(0),
    revealed: Array<boolean>(n).fill(false), flagged: Array<boolean>(n).fill(false),
    status: 'playing', explodedIdx: null, flagsUsed: 0, safeRemaining: n - preset.mines,
  };
}

const neighborCache = new Map<string, number[][]>();
function neighborTable(rows: number, cols: number): number[][] {
  const key = `${rows}/${cols}`;
  let table = neighborCache.get(key);
  if (!table) {
    table = Array.from({ length: rows * cols }, (_, i) => {
      const r = Math.floor(i / cols);
      const c = i % cols;
      const out: number[] = [];
      for (let nr = r - 1; nr <= r + 1; nr++) for (let nc = c - 1; nc <= c + 1; nc++) {
        if ((nr !== r || nc !== c) && nr >= 0 && nr < rows && nc >= 0 && nc < cols) out.push(nr * cols + nc);
      }
      return out;
    });
    neighborCache.set(key, table);
  }
  return table;
}
export const minesweeperNeighbors = (rows: number, cols: number, idx: number): readonly number[] => neighborTable(rows, cols)[idx]!;

interface Known {
  safe: Set<number>;
  mines: Set<number>;
}

/**
 * Everything that follows from the open numbers, by the two patterns players use: a number whose mines or
 * free squares are all settled, and one number's squares lying inside another's. Then the mine counter.
 */
function deduce(table: number[][], open: ReadonlyArray<boolean>, adjacent: ReadonlyArray<number>, minesCount: number, known: Set<number>): Known {
  const found: Known = { safe: new Set(), mines: new Set() };
  const groups: Array<{ cells: number[]; mines: number }> = [];
  const touching = new Map<number, number[]>();
  open.forEach((isOpen, i) => {
    if (!isOpen || adjacent[i] === 0) return;
    const cells: number[] = [];
    let mines = adjacent[i]!;
    for (const n of table[i]!) {
      if (known.has(n)) mines--;
      else if (!open[n]) cells.push(n);
    }
    if (cells.length === 0) return;
    for (const c of cells) {
      const list = touching.get(c);
      if (list) list.push(groups.length);
      else touching.set(c, [groups.length]);
    }
    groups.push({ cells, mines });
  });
  const settle = (cells: number[], mines: number) => {
    if (mines === 0) cells.forEach((c) => found.safe.add(c));
    else if (mines === cells.length) cells.forEach((c) => found.mines.add(c));
  };
  groups.forEach((g) => settle(g.cells, g.mines));
  if (found.safe.size || found.mines.size) return found;
  for (const [i, a] of groups.entries()) {
    const others = new Set(a.cells.flatMap((c) => touching.get(c)!));
    others.delete(i);
    for (const j of others) {
      const b = groups[j]!;
      const onlyB = b.cells.filter((c) => !a.cells.includes(c));
      const shared = b.cells.length - onlyB.length;
      // All of a's squares lie in b, or b needs so many more that its own squares must all be mines
      if (shared === a.cells.length) settle(onlyB, b.mines - a.mines);
      else if (onlyB.length > 0 && b.mines - a.mines === onlyB.length) {
        onlyB.forEach((c) => found.mines.add(c));
        a.cells.filter((c) => !b.cells.includes(c)).forEach((c) => found.safe.add(c));
      }
    }
  }
  if (found.safe.size || found.mines.size) return found;
  const rest: number[] = [];
  open.forEach((isOpen, i) => !isOpen && !known.has(i) && rest.push(i));
  settle(rest, minesCount - known.size);
  return found;
}

const countAround = (table: number[][], mines: ReadonlyArray<boolean>) => mines.map((m, i) => (m ? 0 : table[i]!.reduce((n, x) => n + (mines[x] ? 1 : 0), 0)));

function flood(table: number[][], adjacent: ReadonlyArray<number>, open: boolean[], blocked: ReadonlyArray<boolean> | null, from: number): void {
  if (open[from]) return;
  open[from] = true;
  const queue = [from];
  while (queue.length > 0) {
    const cur = queue.pop()!;
    if (adjacent[cur] !== 0) continue;
    for (const n of table[cur]!) if (!open[n] && !blocked?.[n]) {
      open[n] = true;
      queue.push(n);
    }
  }
}

/** Plays a field from its first dig with logic alone. Returns what stays closed, or an empty list if it all opens. */
function stuckAt(table: number[][], mines: boolean[], adjacent: number[], minesCount: number, start: number): { closed: number[]; open: boolean[] } {
  const open = Array<boolean>(mines.length).fill(false);
  const known = new Set<number>();
  flood(table, adjacent, open, null, start);
  for (;;) {
    const { safe, mines: found } = deduce(table, open, adjacent, minesCount, known);
    if (safe.size === 0 && found.size === 0) break;
    found.forEach((c) => known.add(c));
    safe.forEach((c) => flood(table, adjacent, open, null, c));
  }
  const closed: number[] = [];
  open.forEach((o, i) => !o && !known.has(i) && closed.push(i));
  return { closed, open };
}

function layMines(state: MinesweeperState, start: number, rng: RandomSource): Pick<MinesweeperState, 'mines' | 'adjacent' | 'noGuess'> {
  const table = neighborTable(state.rows, state.cols);
  const n = state.rows * state.cols;
  const clear = new Set([start, ...table[start]!]);
  const cells = Array.from({ length: n }, (_, i) => i).filter((i) => !clear.has(i));
  let mines: boolean[] = [];
  for (let attempt = 0; attempt < 12; attempt++) {
    mines = Array<boolean>(n).fill(false);
    for (const i of fisherYatesShuffle(cells, rng).slice(0, state.minesCount)) mines[i] = true;
    // Where logic runs out, move a mine from the sticking point into the untouched part, and try again
    for (let repair = 0; repair < 60; repair++) {
      const adjacent = countAround(table, mines);
      const { closed, open } = stuckAt(table, mines, adjacent, state.minesCount, start);
      if (closed.length === 0) return { mines, adjacent, noGuess: true };
      const edge = closed.filter((c) => mines[c] && table[c]!.some((x) => open[x]));
      const away = closed.filter((c) => !mines[c] && !table[c]!.some((x) => open[x]));
      const spare = away.length > 0 ? away : cells.filter((c) => !mines[c] && !closed.includes(c));
      if (edge.length === 0 || spare.length === 0) break;
      mines[edge[rng.int(0, edge.length)]!] = false;
      mines[spare[rng.int(0, spare.length)]!] = true;
    }
  }
  return { mines, adjacent: countAround(table, mines), noGuess: false };
}

const digAll = (state: MinesweeperState, cells: readonly number[]): MinesweeperState => {
  const table = neighborTable(state.rows, state.cols);
  const revealed = state.revealed.slice();
  const hit = cells.find((c) => state.mines[c]);
  if (hit !== undefined) {
    state.mines.forEach((m, i) => { if (m && !state.flagged[i]) revealed[i] = true; });
    return { ...state, revealed, status: 'lost', explodedIdx: hit };
  }
  for (const c of cells) flood(table, state.adjacent, revealed, state.flagged, c);
  const safeRemaining = revealed.filter((r, i) => !r && !state.mines[i]).length;
  if (safeRemaining > 0) return { ...state, revealed, safeRemaining };
  return { ...state, revealed, safeRemaining, status: 'won', flagged: state.mines.slice(), flagsUsed: state.minesCount };
};

export function revealMinesweeperCell(state: MinesweeperState, idx: number, rng: RandomSource): MinesweeperState {
  if (state.status !== 'playing' || state.flagged[idx] || state.revealed[idx]) return state;
  return digAll(state.initialized ? state : { ...state, ...layMines(state, idx, rng), initialized: true }, [idx]);
}

/** Tap an open number whose mines are all flagged, and the rest of its neighbours open together */
export function chordMinesweeperCell(state: MinesweeperState, idx: number): MinesweeperState {
  if (state.status !== 'playing' || !state.revealed[idx] || !state.adjacent[idx]) return state;
  const around = minesweeperNeighbors(state.rows, state.cols, idx);
  const closed = around.filter((n) => !state.revealed[n] && !state.flagged[n]);
  return closed.length > 0 && around.filter((n) => state.flagged[n]).length === state.adjacent[idx] ? digAll(state, closed) : state;
}

export function toggleMinesweeperFlag(state: MinesweeperState, idx: number): MinesweeperState {
  if (state.status !== 'playing' || state.revealed[idx]) return state;
  const flagged = state.flagged.slice();
  flagged[idx] = !flagged[idx];
  return { ...state, flagged, flagsUsed: flagged.filter(Boolean).length };
}

export type MinesweeperHint = { kind: 'safe' | 'mine' | 'wrong-flag'; cell: number } | { kind: 'guess' };

/** The next thing that can be known for certain from what is on the board */
export function hintMinesweeper(state: MinesweeperState): MinesweeperHint {
  if (!state.initialized) return { kind: 'safe', cell: Math.floor(state.rows / 2) * state.cols + Math.floor(state.cols / 2) };
  const wrong = state.flagged.findIndex((f, i) => f && !state.mines[i]);
  if (wrong >= 0) return { kind: 'wrong-flag', cell: wrong };
  const table = neighborTable(state.rows, state.cols);
  const known = new Set<number>();
  let firstMine: number | undefined;
  for (;;) {
    const { safe, mines } = deduce(table, state.revealed, state.adjacent, state.minesCount, known);
    const [cell] = safe;
    if (cell !== undefined) return { kind: 'safe', cell };
    const fresh = [...mines].filter((c) => !known.has(c));
    if (fresh.length === 0) break;
    firstMine ??= fresh.find((c) => !state.flagged[c]);
    fresh.forEach((c) => known.add(c));
  }
  return firstMine !== undefined ? { kind: 'mine', cell: firstMine } : { kind: 'guess' };
}

/** The fewest clicks that would clear the field: one for each opening, one for each number not beside an opening */
export function minesweeper3BV(state: MinesweeperState): number {
  const table = neighborTable(state.rows, state.cols);
  const seen = state.mines.slice();
  let clicks = 0;
  state.adjacent.forEach((a, i) => {
    if (a !== 0 || seen[i]) return;
    clicks++;
    flood(table, state.adjacent, seen, null, i);
  });
  return clicks + seen.filter((s) => !s).length;
}
