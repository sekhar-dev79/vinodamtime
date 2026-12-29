import type { SudokuCage, SudokuLayout, SudokuUnit } from './layout.js';

/** Candidates are bit masks: bit 0 stands for 1 */
export const bit = (digit: number): number => 1 << (digit - 1);
export const maskDigits = (mask: number): number[] => Array.from({ length: 9 }, (_, i) => i + 1).filter((d) => mask & bit(d));
const count = (m: number) => {
  let n = 0;
  for (let x = m; x; x &= x - 1) n++;
  return n;
};
const digitOf = (m: number) => 32 - Math.clz32(m);

export function candidatesOf(layout: SudokuLayout, board: ReadonlyArray<number>): number[] {
  const all = (1 << layout.size) - 1;
  return board.map((v, i) => {
    if (v) return 0;
    let used = 0;
    for (const p of layout.peers[i]!) if (board[p]) used |= bit(board[p]!);
    return all & ~used;
  });
}

export type SudokuTechnique = 'last-cell' | 'hidden-single' | 'naked-single' | 'cage-sum' | 'locked' | 'pair' | 'triple' | 'x-wing';
/** 1 anyone, 2 needs care, 3 needs notes, 4 needs patterns */
export const TECHNIQUE_LEVEL: Record<SudokuTechnique, 1 | 2 | 3 | 4> = {
  'last-cell': 1, 'hidden-single': 1, 'naked-single': 2, 'cage-sum': 2, locked: 3, pair: 3, triple: 4, 'x-wing': 4,
};

export interface SudokuStep {
  technique: SudokuTechnique;
  /** One short lesson in plain words */
  text: string;
  /** Cells that explain the step */
  because: number[];
  place?: { cell: number; digit: number };
  remove?: Array<{ cell: number; mask: number }>;
}

/** Digits each cell of a cage can still take, given its sum */
function cageMasks(cage: SudokuCage, board: ReadonlyArray<number>, cands: ReadonlyArray<number>): number[] {
  const open = cage.cells.filter((i) => !board[i]);
  let need = cage.sum;
  let used = 0;
  for (const i of cage.cells) if (board[i]) { need -= board[i]!; used |= bit(board[i]!); }
  const possible = open.map(() => 0);
  const pick: number[] = [];
  const walk = (k: number, left: number, taken: number): void => {
    if (k === open.length) {
      if (left === 0) pick.forEach((d, i) => (possible[i]! |= bit(d)));
      return;
    }
    for (let d = 1; d <= 9 && d <= left; d++) {
      const m = bit(d);
      if (!(cands[open[k]!]! & m) || taken & m) continue;
      pick[k] = d;
      walk(k + 1, left - d, taken | m);
    }
  };
  walk(0, need, used);
  return possible;
}

const cellName = (layout: SudokuLayout, i: number) => `row ${Math.floor(i / layout.size) + 1}, column ${(i % layout.size) + 1}`;
const list = (ds: number[]) => (ds.length < 2 ? String(ds[0]) : `${ds.slice(0, -1).join(', ')} and ${ds.at(-1)}`);

function subsets<T>(items: ReadonlyArray<T>, k: number): T[][] {
  if (k === 0) return [[]];
  return items.flatMap((x, i) => subsets(items.slice(i + 1), k - 1).map((rest) => [x, ...rest]));
}

/** The easiest next deduction, or null when nothing in the toolbox applies */
export function findSudokuStep(layout: SudokuLayout, board: ReadonlyArray<number>, cands: ReadonlyArray<number>, maxLevel = 4): SudokuStep | null {
  const { units, size } = layout;
  const removal = (technique: SudokuTechnique, because: number[], hits: Array<{ cell: number; mask: number }>, text: string): SudokuStep | null => {
    const remove = hits.map(({ cell, mask }) => ({ cell, mask: mask & cands[cell]! })).filter((h) => h.mask);
    return remove.length > 0 ? { technique, because, remove, text } : null;
  };

  let single: SudokuStep | null = null;
  for (const u of units) {
    const open = u.cells.filter((i) => !board[i]);
    if (open.length === 1 && cands[open[0]!]) {
      const digit = digitOf(cands[open[0]!]!);
      return { technique: 'last-cell', because: u.cells, place: { cell: open[0]!, digit }, text: `Only one square is left in ${u.name}, and ${digit} is the missing number.` };
    }
    if (single) continue;
    for (let d = 1; d <= size; d++) {
      const spots = open.filter((i) => cands[i]! & bit(d));
      if (spots.length === 1) {
        single = { technique: 'hidden-single', because: u.cells, place: { cell: spots[0]!, digit: d }, text: `In ${u.name}, ${d} fits in only one square.` };
        break;
      }
    }
  }
  if (single) return single;
  if (maxLevel < 2) return null;

  for (let i = 0; i < board.length; i++) {
    if (!board[i] && count(cands[i]!) === 1) {
      const digit = digitOf(cands[i]!);
      return { technique: 'naked-single', because: layout.peers[i]!.filter((p) => board[p]), place: { cell: i, digit }, text: `Every other number is already used around ${cellName(layout, i)}. Only ${digit} is left.` };
    }
  }
  for (const cage of layout.cages) {
    const open = cage.cells.filter((i) => !board[i]);
    if (open.length === 0) continue;
    const ok = cageMasks(cage, board, cands);
    const step = removal('cage-sum', cage.cells, open.map((cell, k) => ({ cell, mask: ~ok[k]! })), `This cage must add up to ${cage.sum}. Some numbers cannot be part of any way to do that.`);
    if (step) return step;
  }
  if (maxLevel < 3) return null;

  const n = board.length;
  const seesAll = (cell: number, group: number[]) => group.every((g) => layout.sees[cell * n + g]);
  for (const u of units) {
    for (let d = 1; d <= size; d++) {
      const spots = u.cells.filter((i) => cands[i]! & bit(d));
      if (spots.length < 2 || spots.length > 3) continue;
      const hits = cands.flatMap((m, i) => (m & bit(d) && !spots.includes(i) && seesAll(i, spots) ? [{ cell: i, mask: bit(d) }] : []));
      const step = removal('locked', spots, hits, `In ${u.name}, ${d} has to be in one of these ${spots.length} squares. Any square that lines up with all of them cannot be ${d}.`);
      if (step) return step;
    }
  }
  const subset = (k: 2 | 3): SudokuStep | null => {
    const word = k === 2 ? 'pair' : 'triple';
    for (const u of units) {
      const open = u.cells.filter((i) => !board[i]);
      if (open.length <= k) continue;
      for (const group of subsets(open.filter((i) => count(cands[i]!) <= k), k)) {
        const mask = group.reduce((m, i) => m | cands[i]!, 0);
        if (count(mask) !== k) continue;
        const step = removal(word, group, open.filter((i) => !group.includes(i)).map((cell) => ({ cell, mask })), `These ${k} squares in ${u.name} hold ${list(maskDigits(mask))} between them, so no other square there can.`);
        if (step) return step;
      }
      const digits = Array.from({ length: size }, (_, i) => i + 1).filter((d) => {
        const c = open.filter((i) => cands[i]! & bit(d)).length;
        return c >= 1 && c <= k;
      });
      for (const ds of subsets(digits, k)) {
        const mask = ds.reduce((m, d) => m | bit(d), 0);
        const group = open.filter((i) => cands[i]! & mask);
        if (group.length !== k) continue;
        const step = removal(word, group, group.map((cell) => ({ cell, mask: ~mask })), `In ${u.name}, ${list(ds)} only fit in these ${k} squares, so nothing else can go there.`);
        if (step) return step;
      }
    }
    return null;
  };
  const pair = subset(2);
  if (pair || maxLevel < 4) return pair;
  const triple = subset(3);
  if (triple) return triple;

  const lines = (kind: SudokuUnit['kind']) => units.filter((u) => u.kind === kind);
  for (const [base, cross, name] of [['row', 'column', 'columns'], ['column', 'row', 'rows']] as const) {
    const crossUnits = lines(cross);
    for (let d = 1; d <= size; d++) {
      const pairs = lines(base).map((u) => u.cells.flatMap((i, k) => (cands[i]! & bit(d) ? [k] : []))).map((ks, line) => ({ ks, line })).filter((x) => x.ks.length === 2);
      for (const [a, b] of subsets(pairs, 2)) {
        if (a!.ks[0] !== b!.ks[0] || a!.ks[1] !== b!.ks[1]) continue;
        const corners = [a!, b!].flatMap(({ ks, line }) => ks.map((k) => lines(base)[line]!.cells[k]!));
        const hits = a!.ks.flatMap((k) => crossUnits[k]!.cells.filter((i) => !corners.includes(i)).map((cell) => ({ cell, mask: bit(d) })));
        const step = removal('x-wing', corners, hits, `In two ${base}s, ${d} can only go in the same two ${name}. Those four corners use up ${d} for both ${name}.`);
        if (step) return step;
      }
    }
  }
  return null;
}

export interface LogicResult {
  solved: boolean;
  board: number[];
  /** Hardest technique level needed */
  level: number;
}

/** Solves by deduction only. Success also proves that the solution is unique. */
export function solveByLogic(layout: SudokuLayout, givens: ReadonlyArray<number>, maxLevel: number): LogicResult {
  const board = givens.slice();
  const cands = candidatesOf(layout, board);
  let level = 1;
  let open = board.filter((v) => !v).length;
  const place = (cell: number, digit: number) => {
    board[cell] = digit;
    cands[cell] = 0;
    open--;
    for (const p of layout.peers[cell]!) cands[p]! &= ~bit(digit);
  };
  while (open > 0) {
    // Fast path: sweep every single before looking for anything clever
    let moved = false;
    for (const u of layout.units) {
      let once = 0;
      let twice = 0;
      for (const i of u.cells) {
        twice |= once & cands[i]!;
        once |= cands[i]!;
      }
      let lone = once & ~twice;
      while (lone) {
        const m = lone & -lone;
        lone ^= m;
        const cell = u.cells.find((i) => cands[i]! & m);
        if (cell !== undefined) {
          place(cell, digitOf(m));
          moved = true;
        }
      }
    }
    if (moved) continue;
    const step = findSudokuStep(layout, board, cands, maxLevel);
    if (!step) break;
    level = Math.max(level, TECHNIQUE_LEVEL[step.technique]);
    if (step.place) place(step.place.cell, step.place.digit);
    step.remove?.forEach(({ cell, mask }) => (cands[cell]! &= ~mask));
  }
  return { solved: open === 0, board, level };
}
