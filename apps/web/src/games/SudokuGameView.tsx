import React, { useEffect, useMemo, useState } from 'react';
import { Eraser, Lightbulb, Pencil, RotateCcw, Undo2 } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import type { RandomSource } from '@vinodam/fairness';
import {
  findSudokuConflicts,
  generateSudokuPuzzle,
  isSudokuSolved,
  type SudokuDifficulty,
} from '@vinodam/game-sudoku';
import { Badge, Button, cn } from '@vinodam/ui';
import { GameResultsCard } from '../components/GameResultsCard';

export interface SudokuGameViewProps {
  rng: RandomSource;
}

export const SudokuGameView: React.FC<SudokuGameViewProps> = ({ rng }) => {
  const [difficulty, setDifficulty] = useState<SudokuDifficulty>('easy');
  const [puzzle, setPuzzle] = useState(() => generateSudokuPuzzle('easy', rng));
  const [board, setBoard] = useState<number[]>(() => puzzle.givens.slice());
  const [notes, setNotes] = useState<Array<Set<number>>>(() => Array.from({ length: 81 }, () => new Set<number>()));
  const [history, setHistory] = useState<number[][]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [noteMode, setNoteMode] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [solved, setSolved] = useState(false);

  useEffect(() => {
    if (solved) return undefined;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [solved]);

  const startNew = (diff: SudokuDifficulty = difficulty) => {
    const p = generateSudokuPuzzle(diff, rng);
    setDifficulty(diff);
    setPuzzle(p);
    setBoard(p.givens.slice());
    setNotes(Array.from({ length: 81 }, () => new Set<number>()));
    setHistory([]);
    setSelected(null);
    setMistakes(0);
    setHintsUsed(0);
    setElapsed(0);
    setSolved(false);
  };

  const conflicts = useMemo(() => findSudokuConflicts(board), [board]);
  const selectedVal = selected !== null ? board[selected] ?? 0 : 0;

  const digitCounts = useMemo(() => {
    const counts = Array<number>(10).fill(0);
    for (const v of board) counts[v] = (counts[v] ?? 0) + 1;
    return counts;
  }, [board]);

  const enterDigit = (num: number) => {
    if (selected === null || puzzle.givens[selected] !== 0 || solved) return;
    audioManager.unlock();
    if (noteMode && num > 0) {
      setNotes((prev) => {
        const next = prev.map((s) => new Set(s));
        if (next[selected]!.has(num)) next[selected]!.delete(num);
        else next[selected]!.add(num);
        return next;
      });
      audioManager.playSfx('step');
      return;
    }

    setHistory((h) => [...h.slice(-29), board]);
    const next = board.slice();
    next[selected] = num;
    setBoard(next);
    if (num > 0) {
      setNotes((prev) => {
        const copy = prev.map((s) => new Set(s));
        copy[selected]!.clear();
        return copy;
      });
      if (puzzle.solution[selected] !== num) {
        setMistakes((m) => m + 1);
        audioManager.playSfx('error');
      } else {
        audioManager.playSfx('mark');
      }
    }
    if (isSudokuSolved(next)) {
      setSolved(true);
      audioManager.playSfx('winner');
    }
  };

  const handleHint = () => {
    if (solved) return;
    const empties: number[] = [];
    for (let i = 0; i < 81; i++) {
      if (board[i] !== puzzle.solution[i]) empties.push(i);
    }
    if (empties.length === 0) return;
    const idx = selected !== null && empties.includes(selected) ? selected : empties[0]!;
    setHistory((h) => [...h.slice(-29), board]);
    const next = board.slice();
    next[idx] = puzzle.solution[idx]!;
    setBoard(next);
    setSelected(idx);
    setHintsUsed((h) => h + 1);
    audioManager.playSfx('correct');
    if (isSudokuSolved(next)) {
      setSolved(true);
      audioManager.playSfx('winner');
    }
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    setBoard(history[history.length - 1]!);
    setHistory((h) => h.slice(0, -1));
  };

  const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  if (solved) {
    return (
      <GameResultsCard
        gameName="Sudoku"
        headline="Puzzle Solved!"
        subtitle={`Completed ${difficulty.toUpperCase()} Sudoku accurately!`}
        stats={[
          { label: 'Time', value: fmtTime(elapsed) },
          { label: 'Mistakes', value: mistakes },
          { label: 'Hints', value: hintsUsed },
        ]}
        onPlayAgain={() => startNew()}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="All Solo Games"
      />
    );
  }

  const selR = selected !== null ? Math.floor(selected / 9) : -1;
  const selC = selected !== null ? selected % 9 : -1;
  const selBoxR = Math.floor(selR / 3);
  const selBoxC = Math.floor(selC / 3);

  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-[440px] mx-auto">
      <div className="w-full flex flex-wrap justify-center gap-1.5">
        {(['easy', 'medium', 'hard', 'expert'] as SudokuDifficulty[]).map((d) => (
          <Button key={d} size="sm" variant={difficulty === d ? 'primary' : 'outline'} onClick={() => startNew(d)} className="capitalize">
            {d}
          </Button>
        ))}
      </div>

      <div className="w-full flex items-center justify-between text-xs font-bold tabular-nums px-1">
        <Badge tone="neutral">⏱ {fmtTime(elapsed)}</Badge>
        <Badge tone={mistakes > 0 ? 'warning' : 'success'}>Mistakes: {mistakes}</Badge>
        <Badge tone="neutral">Hints: {hintsUsed}</Badge>
      </div>

      {/* 9x9 Crisp Grid */}
      <div className="w-full aspect-square rounded-xl border-2 border-[var(--vt-fg)] bg-white dark:bg-slate-900 overflow-hidden shadow-md">
        <div className="grid h-full w-full grid-cols-9 grid-rows-9">
          {board.map((val, i) => {
            const r = Math.floor(i / 9);
            const c = i % 9;
            const isGiven = puzzle.givens[i] !== 0;
            const isSel = selected === i;
            const inPeer = selected !== null && (r === selR || c === selC || (Math.floor(r / 3) === selBoxR && Math.floor(c / 3) === selBoxC));
            const sameDigit = selectedVal > 0 && val === selectedVal && !isSel;
            const isConflict = conflicts.has(i) || (val > 0 && !isGiven && val !== puzzle.solution[i]);
            const cellNotes = notes[i]!;

            return (
              <button
                key={i}
                type="button"
                onClick={() => setSelected(i)}
                className={cn(
                  'relative flex items-center justify-center border-[0.5px] border-slate-300 dark:border-slate-700 font-bold transition-colors',
                  c % 3 === 2 && c < 8 && 'border-r-2 border-r-slate-800 dark:border-r-slate-200',
                  r % 3 === 2 && r < 8 && 'border-b-2 border-b-slate-800 dark:border-b-slate-200',
                  inPeer && 'bg-indigo-50/90 dark:bg-indigo-950/50',
                  sameDigit && 'bg-sky-200/80 dark:bg-sky-900/60',
                  isSel && 'bg-indigo-200 dark:bg-indigo-800 ring-2 ring-inset ring-indigo-600 z-10',
                  isConflict && 'bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300',
                )}
              >
                {val > 0 ? (
                  <span
                    className={cn(
                      'text-base sm:text-xl tabular-nums leading-none',
                      isGiven ? 'font-black text-slate-900 dark:text-white' : isConflict ? 'font-extrabold' : 'font-extrabold text-indigo-700 dark:text-sky-300',
                    )}
                  >
                    {val}
                  </span>
                ) : cellNotes.size > 0 ? (
                  <span className="grid grid-cols-3 w-full h-full p-[1px] text-[7px] sm:text-[8px] leading-none text-slate-500">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                      <span key={d} className="flex items-center justify-center">
                        {cellNotes.has(d) ? d : ''}
                      </span>
                    ))}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      {/* Action Bar */}
      <div className="grid grid-cols-4 gap-2 w-full">
        <Button size="sm" variant="outline" onClick={handleUndo} disabled={history.length === 0}>
          <Undo2 className="h-4 w-4" /> Undo
        </Button>
        <Button size="sm" variant={noteMode ? 'accent' : 'outline'} onClick={() => setNoteMode((v) => !v)}>
          <Pencil className="h-4 w-4" /> Notes
        </Button>
        <Button size="sm" variant="outline" onClick={() => enterDigit(0)}>
          <Eraser className="h-4 w-4" /> Erase
        </Button>
        <Button size="sm" variant="secondary" onClick={handleHint}>
          <Lightbulb className="h-4 w-4" /> Hint
        </Button>
      </div>

      {/* Tactile 1–9 Number Pad */}
      <div className="grid grid-cols-9 gap-1 w-full">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
          const left = 9 - (digitCounts[d] ?? 0);
          return (
            <button
              key={d}
              type="button"
              disabled={left <= 0 && !noteMode}
              onClick={() => enterDigit(d)}
              className="flex flex-col items-center justify-center min-h-[48px] rounded-xl border border-[var(--vt-border-strong)] bg-[var(--vt-surface)] font-extrabold text-base hover:bg-[var(--vt-surface-muted)] disabled:opacity-35 active:scale-95 transition-transform"
            >
              <span className="tabular-nums">{d}</span>
              <span className="text-[9px] font-bold text-[var(--vt-fg-muted)] tabular-nums">{left > 0 ? left : '✓'}</span>
            </button>
          );
        })}
      </div>

      <Button size="sm" variant="ghost" onClick={() => startNew()}><RotateCcw className="h-4 w-4" /> New Puzzle</Button>
    </div>
  );
};
