import React from 'react';
import { bit, type SudokuPuzzle } from '@vinodam/game-sudoku';
import { cn } from '@vinodam/ui';
import type { SUDOKU_THEMES } from './themes';

export interface SudokuBoardProps {
  puzzle: SudokuPuzzle;
  board: ReadonlyArray<number>;
  notes: ReadonlyArray<number>;
  palette: (typeof SUDOKU_THEMES)[keyof typeof SUDOKU_THEMES];
  selected: number | null;
  /** Digit whose every appearance is highlighted */
  focusDigit: number;
  wrong: ReadonlySet<number>;
  hintCells: ReadonlySet<number>;
  hintTarget: ReadonlySet<number>;
  /** Cells of a row, column or box that was just completed, with their delay in the wave */
  wave: ReadonlyMap<number, number>;
  onPick: (cell: number) => void;
}

export const SudokuBoard: React.FC<SudokuBoardProps> = ({
  puzzle, board, notes, palette: pal, selected, focusDigit, wrong, hintCells, hintTarget, wave, onPick,
}) => {
  const { layout, givens } = puzzle;
  const n = layout.size;
  const window = new Set(layout.units.filter((u) => u.kind === 'window').flatMap((u) => u.cells));
  const diagonal = new Set(layout.units.filter((u) => u.kind === 'diagonal').flatMap((u) => u.cells));
  const cageOf = new Map(layout.cages.flatMap((c, k) => c.cells.map((i) => [i, k] as const)));
  const digitSize = n === 6 ? 8.6 : 5.8;

  return (
    <div className="vt-sudoku vt-cq" style={{ borderColor: pal.outerBorder, backgroundColor: pal.cellBg, gridTemplateColumns: `repeat(${n}, 1fr)`, gridTemplateRows: `repeat(${n}, 1fr)` }} role="grid" aria-label="Sudoku board">
      {board.map((val, i) => {
        const r = Math.floor(i / n);
        const c = i % n;
        const given = givens[i] !== 0;
        const isSel = selected === i;
        const peer = selected !== null && layout.sees[selected * n * n + i] === 1;
        const same = focusDigit > 0 && val === focusDigit;
        const bad = wrong.has(i);
        const edge = (j: number, inside: boolean) => inside && layout.region[i] !== layout.region[j];
        const right = edge(i + 1, c < n - 1);
        const bottom = edge(i + n, r < n - 1);
        const special = window.has(i) || diagonal.has(i) || (layout.variant === 'jigsaw' && layout.region[i]! % 2 === 1);
        const base = special && !isSel && !same && !bad && !hintCells.has(i) ? `linear-gradient(${pal.specialTint}, ${pal.specialTint})` : undefined;
        const bg = bad ? pal.conflictBg : hintTarget.has(i) ? '#FFE07A' : isSel ? pal.selBg : same ? pal.sameBg : hintCells.has(i) ? pal.hintBg : peer ? pal.peerBg : pal.cellBg;
        const cage = cageOf.get(i);
        const joined = (j: number, inside: boolean) => inside && cageOf.get(j) === cage;
        const cageSum = cage !== undefined && layout.cages[cage]!.cells[0] === i ? layout.cages[cage]!.sum : null;
        const mask = notes[i]!;
        return (
          <button
            key={i}
            type="button"
            role="gridcell"
            tabIndex={isSel || (selected === null && i === 0) ? 0 : -1}
            aria-selected={isSel}
            aria-label={`Row ${r + 1}, column ${c + 1}, ${val || 'empty'}${given ? ', given' : ''}${bad ? ', wrong' : ''}${cageSum ? `, cage of ${cageSum}` : ''}`}
            onPointerDown={() => onPick(i)}
            // Screen readers click without a pointer
            onClick={(e) => e.detail === 0 && onPick(i)}
            onFocus={(e) => {
              if (e.target.matches(':focus-visible') && !isSel) onPick(i);
            }}
            style={{
              backgroundColor: bg,
              backgroundImage: base,
              borderRight: c === n - 1 ? 'none' : right ? `2.5px solid ${pal.boxLine}` : `1px solid ${pal.cellLine}`,
              borderBottom: r === n - 1 ? 'none' : bottom ? `2.5px solid ${pal.boxLine}` : `1px solid ${pal.cellLine}`,
              boxShadow: isSel ? `inset 0 0 0 3px ${pal.selRing}` : undefined,
              animationDelay: wave.has(i) ? `${wave.get(i)! * 38}ms` : undefined,
            }}
            className={cn('vt-sudoku-cell', wave.has(i) && 'vt-sudoku-wave')}
          >
            {cage !== undefined && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute"
                style={{
                  inset: '8%',
                  left: joined(i - 1, c > 0) ? '-8%' : '8%',
                  right: joined(i + 1, c < n - 1) ? '-8%' : '8%',
                  top: joined(i - n, r > 0) ? '-8%' : '8%',
                  bottom: joined(i + n, r < n - 1) ? '-8%' : '8%',
                  borderStyle: 'dashed',
                  borderColor: pal.noteText,
                  borderWidth: `${joined(i - n, r > 0) ? 0 : 1}px ${joined(i + 1, c < n - 1) ? 0 : 1}px ${joined(i + n, r < n - 1) ? 0 : 1}px ${joined(i - 1, c > 0) ? 0 : 1}px`,
                }}
              />
            )}
            {cageSum !== null && (
              <span className="absolute left-[4%] top-[2%] z-[1] px-[2%] font-extrabold leading-none" style={{ fontSize: 'max(8px, 2.7cqw)', color: pal.givenText, backgroundColor: bg }}>
                {cageSum}
              </span>
            )}
            {val > 0 ? (
              <span
                key={val}
                className={cn('relative leading-none tabular-nums', given ? 'font-extrabold' : 'vt-tile-pop font-bold')}
                style={{ fontSize: `${digitSize}cqw`, color: bad ? pal.conflictText : hintTarget.has(i) ? '#3B2A00' : given ? pal.givenText : pal.inputText }}
              >
                {val}
              </span>
            ) : mask > 0 ? (
              <span className="grid h-full w-full grid-cols-3 leading-none" style={{ color: pal.noteText, fontSize: `${n === 6 ? 3.8 : 2.7}cqw`, padding: cage !== undefined ? '16% 6% 6%' : '4%' }}>
                {Array.from({ length: n }, (_, k) => k + 1).map((d) => (
                  <span
                    key={d}
                    className={cn('flex items-center justify-center', focusDigit === d && 'rounded-sm font-extrabold')}
                    style={focusDigit === d && mask & bit(d) ? { color: pal.givenText, backgroundColor: pal.sameBg } : undefined}
                  >
                    {mask & bit(d) ? d : ''}
                  </span>
                ))}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
};
