import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Eraser, Lightbulb, Pencil, Redo2, Undo2, Wand2 } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import type { RandomSource } from '@vinodam/fairness';
import {
  bit, candidatesOf, findSudokuConflicts, generateSudokuPuzzle, getSudokuHint, isSudokuSolved,
  type SudokuDifficulty, type SudokuHint, type SudokuVariant,
} from '@vinodam/game-sudoku';
import { Button, cn, Switch } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { formatClock, GameScreen } from '../stage/GameScreen';
import { StageOptions, useStage } from '../stage/GameStage';
import { StageMore, StageOption } from '../stage/StageOption';
import { SudokuBoard } from './sudoku/SudokuBoard';
import { SUDOKU_THEME_IDS, SUDOKU_THEME_OPTIONS, SUDOKU_THEMES, type SudokuThemeId } from './sudoku/themes';

const DIFFICULTIES = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
  { id: 'expert', label: 'Expert' },
] as const satisfies ReadonlyArray<{ id: SudokuDifficulty; label: string }>;

const VARIANTS = [
  { id: 'classic', label: 'Classic' },
  { id: 'mini', label: 'Mini 6×6' },
  { id: 'diagonal', label: 'Diagonal' },
  { id: 'windoku', label: 'Windows' },
  { id: 'jigsaw', label: 'Jigsaw' },
  { id: 'killer', label: 'Killer' },
] as const satisfies ReadonlyArray<{ id: SudokuVariant; label: string }>;

const VARIANT_RULE: Record<SudokuVariant, string> = {
  classic: 'Every row, column and box holds 1 to 9 once.',
  mini: 'A quick one: rows, columns and boxes hold 1 to 6.',
  diagonal: 'Both long diagonals must hold 1 to 9 as well.',
  windoku: 'The four shaded windows must hold 1 to 9 as well.',
  jigsaw: 'The boxes are irregular shapes. Same rule, new eyes.',
  killer: 'Each dashed cage adds up to its number, with no repeats.',
};
const MISTAKES = [
  { id: 'off', label: 'Never tell me' },
  { id: 'show', label: 'Show them' },
  { id: 'three', label: 'Three and out' },
] as const;
type MistakeRule = (typeof MISTAKES)[number]['id'];

interface Position {
  board: number[];
  /** Bit mask of pencilled digits per square */
  notes: number[];
}

/** The same puzzle for everyone on the same day */
function dailyRng(): RandomSource {
  let s = Number(new Date().toLocaleDateString('en-CA').replaceAll('-', ''));
  return {
    int: (min, maxExclusive) => {
      s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
      return min + Math.floor((s / 2 ** 32) * (maxExclusive - min));
    },
  };
}

const NO_CELLS: ReadonlySet<number> = new Set();
const NO_WAVE: ReadonlyMap<number, number> = new Map();

export const SudokuGameView: React.FC<{ rng: RandomSource }> = ({ rng }) => {
  const stage = useStage();
  const [themeId, setThemeId] = useBoardTheme<SudokuThemeId>('vt_sudoku_theme_v1', SUDOKU_THEME_IDS, 'classic');
  const [mistakeRule, setMistakeRule] = useBoardTheme<MistakeRule>('vt_sudoku_mistakes', MISTAKES.map((m) => m.id), 'show');
  const [tidy, setTidy] = useBoardTheme<'on' | 'off'>('vt_sudoku_tidy', ['on', 'off'], 'on');
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>('easy');
  const [variant, setVariant] = useState<SudokuVariant>('classic');
  const [daily, setDaily] = useState(false);
  const [puzzle, setPuzzle] = useState(() => generateSudokuPuzzle('easy', rng));
  const [now, setNow] = useState<Position>(() => ({ board: puzzle.givens.slice(), notes: puzzle.givens.map(() => 0) }));
  const [past, setPast] = useState<Position[]>([]);
  const [future, setFuture] = useState<Position[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  /** A digit picked first: every empty square tapped after that takes it */
  const [armed, setArmed] = useState(0);
  const [noteMode, setNoteMode] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hint, setHint] = useState<SudokuHint | null>(null);
  const [wave, setWave] = useState(NO_WAVE);
  const [finalMs, setFinalMs] = useState(0);
  const [outcome, setOutcome] = useState<'solved' | 'failed' | null>(null);

  const { layout, solution, givens } = puzzle;
  const size = layout.size;
  const { board, notes } = now;

  const startNew = ({ d = difficulty, v = variant, today = daily } = {}) => {
    const p = generateSudokuPuzzle(d, today ? dailyRng() : rng, v);
    setDifficulty(d);
    setVariant(v);
    setDaily(today);
    setPuzzle(p);
    setNow({ board: p.givens.slice(), notes: p.givens.map(() => 0) });
    setPast([]);
    setFuture([]);
    setSelected(null);
    setArmed(0);
    setMistakes(0);
    setHintsUsed(0);
    setHint(null);
    setWave(NO_WAVE);
    setOutcome(null);
  };

  const commit = (next: Position) => {
    setPast((h) => [...h.slice(-199), now]);
    setFuture([]);
    setNow(next);
    setHint(null);
  };

  /** Ripple through every row, column and box this square completed */
  const celebrate = (cell: number, next: number[]) => {
    const done = layout.units.filter((u) => u.cells.includes(cell) && u.cells.every((i) => next[i] === solution[i]));
    if (done.length === 0) return;
    setWave(new Map(done.flatMap((u) => u.cells.map((i) => [i, Math.abs(u.cells.indexOf(i) - u.cells.indexOf(cell))] as const))));
    audioManager.playSfx('unit-done');
  };

  const enter = (cell: number, digit: number) => {
    if (!stage.active || outcome || givens[cell] !== 0) return;
    if (noteMode && digit > 0) {
      if (board[cell]) return;
      const next = notes.slice();
      next[cell]! ^= bit(digit);
      commit({ board, notes: next });
      audioManager.playSfx('pencil');
      return;
    }
    if (digit === 0 && !board[cell] && !notes[cell]) return;
    const same = board[cell] === digit;
    const nextBoard = board.slice();
    nextBoard[cell] = same ? 0 : digit;
    const nextNotes = notes.slice();
    nextNotes[cell] = 0;
    const right = digit > 0 && !same && solution[cell] === digit;
    // Cross the digit off its neighbours, unless that would give a hidden mistake away
    if (digit > 0 && !same && tidy === 'on') for (const p of layout.peers[cell]!) nextNotes[p]! &= ~bit(digit);
    commit({ board: nextBoard, notes: nextNotes });
    if (digit === 0 || same) {
      audioManager.playSfx('rub');
      return;
    }
    if (!right) {
      const total = mistakes + 1;
      setMistakes(total);
      audioManager.playSfx(mistakeRule === 'off' ? 'pen' : 'pen-wrong');
      if (mistakeRule === 'three' && total >= 3) {
        setFinalMs(stage.clockMs());
        setOutcome('failed');
      }
      return;
    }
    audioManager.playSfx('pen');
    celebrate(cell, nextBoard);
    if (armed && nextBoard.filter((v) => v === armed).length >= size) setArmed(0);
    if (isSudokuSolved(nextBoard, layout)) {
      setFinalMs(stage.clockMs());
      setOutcome('solved');
      audioManager.playSfx('winner');
    }
  };

  const pickCell = (cell: number) => {
    if (!stage.active) return;
    setSelected(cell);
    if (armed && !givens[cell] && (board[cell] === 0 || board[cell] === armed)) enter(cell, armed);
  };

  const pickDigit = (digit: number) => {
    if (!stage.active || outcome) return;
    if (armed) {
      setArmed(armed === digit ? 0 : digit);
      return;
    }
    const editable = selected !== null && !givens[selected] && board[selected] !== solution[selected];
    if (editable) enter(selected, digit);
    else {
      setArmed(digit);
      setSelected(null);
    }
  };

  const undo = () => {
    const last = past.at(-1);
    if (!last || outcome) return;
    setFuture((f) => [now, ...f]);
    setPast((h) => h.slice(0, -1));
    setNow(last);
    setHint(null);
    audioManager.playSfx('rub');
  };
  const redo = () => {
    const next = future[0];
    if (!next || outcome) return;
    setPast((h) => [...h, now]);
    setFuture((f) => f.slice(1));
    setNow(next);
    setHint(null);
    audioManager.playSfx('pencil');
  };
  const fillNotes = () => {
    if (!stage.active || outcome) return;
    commit({ board, notes: candidatesOf(layout, board) });
    audioManager.playSfx('pencil');
  };
  const askHint = () => {
    if (!stage.active || outcome) return;
    const found = getSudokuHint(puzzle, board, notes);
    if (!found) return;
    setHint(found);
    setArmed(0);
    if (found.kind === 'step') setSelected(null);
    audioManager.playSfx('hint');
  };
  const applyHint = () => {
    if (!hint) return;
    if (hint.kind === 'mistake') {
      commit({ board: board.map((v, i) => (hint.cells.includes(i) ? 0 : v)), notes });
      return;
    }
    setHintsUsed((h) => h + 1);
    if (hint.place) {
      const { cell, digit } = hint.place;
      setSelected(cell);
      const nextBoard = board.slice();
      nextBoard[cell] = digit;
      const nextNotes = notes.map((m, i) => (i === cell ? 0 : layout.peers[cell]!.includes(i) ? m & ~bit(digit) : m));
      commit({ board: nextBoard, notes: nextNotes });
      audioManager.playSfx('pen');
      celebrate(cell, nextBoard);
      if (isSudokuSolved(nextBoard, layout)) {
        setFinalMs(stage.clockMs());
        setOutcome('solved');
        audioManager.playSfx('winner');
      }
      return;
    }
    const cands = candidatesOf(layout, board);
    const next = notes.slice();
    for (const { cell, mask } of hint.remove ?? []) next[cell] = (next[cell] || cands[cell]!) & cands[cell]! & ~mask;
    commit({ board, notes: next });
    audioManager.playSfx('rub');
  };

  useEffect(() => {
    if (wave.size === 0) return undefined;
    const t = setTimeout(() => setWave(NO_WAVE), 900);
    return () => clearTimeout(t);
  }, [wave]);

  const gridRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!stage.active || outcome || e.altKey) return;
      const key = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if (key === 'z') {
          e.preventDefault();
          if (e.shiftKey) redo();
          else undo();
        } else if (key === 'y') {
          e.preventDefault();
          redo();
        }
        return;
      }
      const step = ({ arrowup: [-1, 0], arrowdown: [1, 0], arrowleft: [0, -1], arrowright: [0, 1] } as Record<string, [number, number]>)[key];
      if (step) {
        e.preventDefault();
        const from = selected ?? Math.floor((size * size) / 2);
        const r = (Math.floor(from / size) + step[0] + size) % size;
        const c = ((from % size) + step[1] + size) % size;
        const to = selected === null ? from : r * size + c;
        setArmed(0);
        setSelected(to);
        gridRef.current?.querySelectorAll<HTMLButtonElement>('[role=gridcell]')[to]?.focus();
      } else if (/^[1-9]$/.test(e.key) && Number(e.key) <= size) {
        if (selected !== null) enter(selected, Number(e.key));
      } else if (['0', 'backspace', 'delete'].includes(key)) {
        if (selected !== null) enter(selected, 0);
      } else if (key === 'n') setNoteMode((v) => !v);
      else if (key === 'u') undo();
      else if (key === 'h') askHint();
      else if (key === 'escape') {
        setArmed(0);
        setHint(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const wrong = useMemo(() => {
    if (mistakeRule === 'off') return NO_CELLS;
    const bad = findSudokuConflicts(board, layout);
    board.forEach((v, i) => {
      if (v && v !== solution[i]) bad.add(i);
    });
    return new Set([...bad].filter((i) => !givens[i]));
  }, [board, layout, solution, givens, mistakeRule]);
  const hintCells = useMemo(() => (hint ? new Set(hint.kind === 'mistake' ? hint.cells : hint.because) : NO_CELLS), [hint]);
  const hintTarget = useMemo(
    () => (hint?.kind === 'step' ? new Set(hint.place ? [hint.place.cell] : hint.remove!.map((x) => x.cell)) : NO_CELLS),
    [hint],
  );
  const left = (d: number) => size - board.filter((v) => v === d).length;
  const empty = board.filter((v) => !v).length;
  const full = empty === 0 && !outcome;
  const focusDigit = armed || (selected !== null ? board[selected]! : 0);
  const digits = Array.from({ length: size }, (_, i) => i + 1);

  return (
    <GameScreen
      variant={`${VARIANTS.find((v) => v.id === variant)!.label}, ${daily ? "today's puzzle" : DIFFICULTIES.find((d) => d.id === difficulty)!.label}`}
      status={
        outcome === 'solved' ? 'Solved!' : outcome ? 'Three mistakes' : full ? 'Something is off' : `${empty} to go${mistakeRule !== 'off' && mistakes > 0 ? `, ${mistakes}${mistakeRule === 'three' ? ' of 3' : ''} ${mistakes === 1 && mistakeRule !== 'three' ? 'mistake' : 'mistakes'}` : ''}`
      }
      setup={
        <>
          <StageOption label="Puzzle type" options={VARIANTS} value={variant} onChange={(v) => startNew({ v })} />
          <p className="-mt-2 px-1 text-sm text-[var(--vt-fg-muted)]">{VARIANT_RULE[variant]}</p>
          <StageOption label="Difficulty" options={DIFFICULTIES} value={difficulty} onChange={(d) => startNew({ d })} />
          <StageMore>
            <StageOption
              label="Puzzle"
              options={[{ id: 'new', label: 'A new one' }, { id: 'today', label: "Today's puzzle" }]}
              value={daily ? 'today' : 'new'}
              onChange={(v) => startNew({ today: v === 'today' })}
            />
            <StageOption label="Mistakes" options={MISTAKES} value={mistakeRule} onChange={setMistakeRule} />
          </StageMore>
          <BoardThemePills options={SUDOKU_THEME_OPTIONS} value={themeId} onChange={setThemeId} label="Sudoku board style" />
        </>
      }
      result={
        outcome
          ? {
              kind: outcome === 'solved' ? 'done' : 'loss',
              headline: outcome === 'solved' ? 'Puzzle solved!' : 'Out of chances',
              subtitle:
                outcome === 'failed' ? 'Three mistakes ends this one. Try again, or let mistakes show without a limit.' : mistakes === 0 && hintsUsed === 0 ? 'No mistakes and no hints.' : undefined,
              // Hinted solves still count as played, but only unaided ones can set a best time
              score: outcome === 'solved' && hintsUsed === 0 ? { value: finalMs, label: formatClock(finalMs), better: 'low' } : undefined,
              stats: [
                { label: 'Time', value: formatClock(finalMs) },
                { label: 'Mistakes', value: mistakes },
                { label: 'Hints', value: hintsUsed },
              ],
            }
          : null
      }
      revealDelayMs={outcome === 'solved' ? 1100 : 500}
      onRestart={() => startNew()}
    >
      <StageOptions inline={null}>
        <Switch label="Clear matching notes when I place a number" checked={tidy === 'on'} onChange={(on) => setTidy(on ? 'on' : 'off')} />
      </StageOptions>
      <div className="vt-split">
        <div className="vt-split-board" ref={gridRef}>
          <SudokuBoard
            puzzle={puzzle}
            board={board}
            notes={notes}
            palette={SUDOKU_THEMES[themeId]}
            selected={selected}
            focusDigit={focusDigit}
            wrong={wrong}
            hintCells={hintCells}
            hintTarget={hintTarget}
            wave={wave}
            onPick={pickCell}
          />
        </div>

        <div className="vt-split-side vt-sudoku-pad">
          {hint ? (
            <div className="vt-sudoku-hint" role="status">
              <p>{hint.text}</p>
              <div className="mt-2 flex gap-2">
                <Button size="sm" onClick={applyHint}>
                  {hint.kind === 'mistake' ? 'Clear it' : hint.place ? `Place ${hint.place.digit}` : 'Update notes'}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setHint(null)}>
                  I'll do it
                </Button>
              </div>
            </div>
          ) : (
            <div className="vt-sudoku-tools">
              <Button variant="outline" onClick={undo} disabled={past.length === 0} aria-label="Undo">
                <Undo2 className="h-5 w-5" />
              </Button>
              <Button variant="outline" onClick={redo} disabled={future.length === 0} aria-label="Redo">
                <Redo2 className="h-5 w-5" />
              </Button>
              <Button variant="outline" onClick={() => selected !== null && enter(selected, 0)} aria-label="Erase">
                <Eraser className="h-5 w-5" />
              </Button>
              <Button variant="outline" onClick={fillNotes} aria-label="Fill in all notes">
                <Wand2 className="h-5 w-5" />
              </Button>
              <Button className="vt-sudoku-wide" variant={noteMode ? 'primary' : 'outline'} aria-pressed={noteMode} onClick={() => setNoteMode((v) => !v)}>
                <Pencil className="h-4 w-4" /> Notes {noteMode ? 'on' : 'off'}
              </Button>
              <Button className="vt-sudoku-wide" variant="outline" onClick={askHint}>
                <Lightbulb className="h-4 w-4" /> Hint
              </Button>
            </div>
          )}

          <div className="vt-sudoku-digits" data-size={size}>
            {digits.map((d) => {
              const rest = left(d);
              return (
                <button
                  key={d}
                  type="button"
                  disabled={rest <= 0 && !noteMode && armed !== d}
                  onClick={() => pickDigit(d)}
                  aria-pressed={armed === d}
                  aria-label={`${d}, ${Math.max(0, rest)} left`}
                  className={cn('vt-sudoku-digit', armed === d && 'vt-sudoku-digit-armed', noteMode && 'vt-sudoku-digit-note')}
                >
                  <span className="text-2xl leading-none tabular-nums">{d}</span>
                  <span className="mt-1 text-xs font-bold leading-none tabular-nums opacity-70">{rest > 0 ? rest : '✓'}</span>
                </button>
              );
            })}
          </div>
          <p className="min-h-[1.25rem] text-center text-sm text-[var(--vt-fg-muted)]">
            {full ? 'All filled in, but not right yet. A hint will show you where.' : armed ? `Tap squares to ${noteMode ? 'note' : 'place'} ${armed}. Tap ${armed} again to stop.` : ''}
          </p>
        </div>
      </div>
    </GameScreen>
  );
};
