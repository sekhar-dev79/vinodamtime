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
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { GameResultsCard } from '../components/GameResultsCard';
import { useAppStore } from '../state/useAppStore';

type SudokuThemeId = 'classic' | 'parchment' | 'midnight' | 'sage' | 'sky';

const SUDOKU_THEMES: Record<
  SudokuThemeId,
  {
    label: string;
    swatch: string;
    isDark: boolean;
    outerBorder: string;
    cellBg: string;
    cellLine: string;
    boxLine: string;
    peerBg: string;
    sameBg: string;
    selBg: string;
    selRing: string;
    givenText: string;
    inputText: string;
    conflictBg: string;
    conflictText: string;
    noteText: string;
  }
> = {
  classic: {
    label: 'Paper',
    swatch: '#FFFFFF',
    isDark: false,
    outerBorder: '#0F172A',
    cellBg: '#FFFFFF',
    cellLine: '#CBD5E1',
    boxLine: '#1E293B',
    peerBg: '#EEF2FF',
    sameBg: '#BAE6FD',
    selBg: '#C7D2FE',
    selRing: '#4F46E5',
    givenText: '#0F172A',
    inputText: '#4338CA',
    conflictBg: '#FEE2E2',
    conflictText: '#B91C1C',
    noteText: '#64748B',
  },
  parchment: {
    label: 'Warm',
    swatch: '#FDE68A',
    isDark: false,
    outerBorder: '#78350F',
    cellBg: '#FFFBEB',
    cellLine: '#E7D5B4',
    boxLine: '#92400E',
    peerBg: '#FEF3C7',
    sameBg: '#FDE68A',
    selBg: '#FCD34D',
    selRing: '#B45309',
    givenText: '#451A03',
    inputText: '#B45309',
    conflictBg: '#FEE2E2',
    conflictText: '#991B1B',
    noteText: '#92400E',
  },
  midnight: {
    label: 'Midnight',
    swatch: '#0F172A',
    isDark: true,
    outerBorder: '#38BDF8',
    cellBg: '#0F172A',
    cellLine: '#334155',
    boxLine: '#94A3B8',
    peerBg: '#1E293B',
    sameBg: '#0C4A6E',
    selBg: '#1D4ED8',
    selRing: '#38BDF8',
    givenText: '#F8FAFC',
    inputText: '#7DD3FC',
    conflictBg: '#450A0A',
    conflictText: '#FCA5A5',
    noteText: '#94A3B8',
  },
  sage: {
    label: 'Sage',
    swatch: '#166534',
    isDark: false,
    outerBorder: '#14532D',
    cellBg: '#F0FDF4',
    cellLine: '#BBF7D0',
    boxLine: '#166534',
    peerBg: '#DCFCE7',
    sameBg: '#A7F3D0',
    selBg: '#6EE7B7',
    selRing: '#047857',
    givenText: '#052E16',
    inputText: '#047857',
    conflictBg: '#FEE2E2',
    conflictText: '#B91C1C',
    noteText: '#15803D',
  },
  sky: {
    label: 'Sky',
    swatch: '#0284C7',
    isDark: false,
    outerBorder: '#075985',
    cellBg: '#F0F9FF',
    cellLine: '#BAE6FD',
    boxLine: '#0369A1',
    peerBg: '#E0F2FE',
    sameBg: '#7DD3FC',
    selBg: '#38BDF8',
    selRing: '#0369A1',
    givenText: '#082F49',
    inputText: '#0284C7',
    conflictBg: '#FEE2E2',
    conflictText: '#B91C1C',
    noteText: '#0369A1',
  },
};

const SUDOKU_THEME_IDS = Object.keys(SUDOKU_THEMES) as SudokuThemeId[];
const SUDOKU_THEME_OPTIONS = SUDOKU_THEME_IDS.map((id) => ({
  id,
  label: SUDOKU_THEMES[id].label,
  swatch: SUDOKU_THEMES[id].swatch,
  isDark: SUDOKU_THEMES[id].isDark,
}));

export interface SudokuGameViewProps {
  rng: RandomSource;
}

export const SudokuGameView: React.FC<SudokuGameViewProps> = ({ rng }) => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [themeId, setThemeId] = useBoardTheme<SudokuThemeId>('vt_sudoku_theme_v1', SUDOKU_THEME_IDS, 'classic');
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

  const pal = SUDOKU_THEMES[themeId];
  const isLocked =
    !solved &&
    (history.length > 0 || mistakes > 0 || hintsUsed > 0 || board.some((v, i) => v !== puzzle.givens[i]));
  const selR = selected !== null ? Math.floor(selected / 9) : -1;
  const selC = selected !== null ? selected % 9 : -1;
  const selBoxR = Math.floor(selR / 3);
  const selBoxC = Math.floor(selC / 3);

  return (
    <div className="flex flex-col items-center gap-2.5 w-full max-w-[440px] mx-auto">
      {!gameFullscreen && (
        <>
          <div className="w-full flex flex-wrap justify-center gap-1.5">
            {(['easy', 'medium', 'hard', 'expert'] as SudokuDifficulty[]).map((d) => (
              <Button
                key={d}
                size="sm"
                variant={difficulty === d ? 'primary' : 'outline'}
                disabled={isLocked}
                onClick={() => startNew(d)}
                className="capitalize"
                title={isLocked ? 'Locked during active game — tap New Puzzle to change difficulty' : undefined}
              >
                {d}
              </Button>
            ))}
          </div>
          {isLocked && (
            <p className="text-[10px] font-semibold text-[var(--vt-fg-muted)]">
              Difficulty locked mid-puzzle — tap New Puzzle to change.
            </p>
          )}
          <BoardThemePills
            options={SUDOKU_THEME_OPTIONS}
            value={themeId}
            onChange={setThemeId}
            compact
            label="Sudoku board style"
          />
        </>
      )}

      <div className="w-full flex items-center justify-between text-xs font-bold tabular-nums px-1">
        <Badge tone="neutral">⏱ {fmtTime(elapsed)}</Badge>
        <Badge tone={mistakes > 0 ? 'warning' : 'success'}>Mistakes: {mistakes}</Badge>
        <Badge tone="neutral">Hints: {hintsUsed}</Badge>
      </div>

      {/* 9x9 Crisp Grid */}
      <div
        className="w-full aspect-square rounded-xl border-2 overflow-hidden shadow-md"
        style={{ borderColor: pal.outerBorder, backgroundColor: pal.cellBg }}
      >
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

            const bg = isConflict
              ? pal.conflictBg
              : isSel
                ? pal.selBg
                : sameDigit
                  ? pal.sameBg
                  : inPeer
                    ? pal.peerBg
                    : pal.cellBg;

            return (
              <button
                key={i}
                type="button"
                onClick={() => setSelected(i)}
                style={{
                  backgroundColor: bg,
                  borderRightWidth: c % 3 === 2 && c < 8 ? 2 : 0.5,
                  borderBottomWidth: r % 3 === 2 && r < 8 ? 2 : 0.5,
                  borderRightColor: c % 3 === 2 && c < 8 ? pal.boxLine : pal.cellLine,
                  borderBottomColor: r % 3 === 2 && r < 8 ? pal.boxLine : pal.cellLine,
                  boxShadow: isSel ? `inset 0 0 0 2px ${pal.selRing}` : undefined,
                }}
                className={cn(
                  'relative flex items-center justify-center border-solid font-bold transition-colors',
                  isSel && 'z-10',
                )}
              >
                {val > 0 ? (
                  <span
                    className={cn(
                      'text-base sm:text-xl tabular-nums leading-none',
                      isGiven ? 'font-black' : 'font-extrabold',
                    )}
                    style={{ color: isConflict ? pal.conflictText : isGiven ? pal.givenText : pal.inputText }}
                  >
                    {val}
                  </span>
                ) : cellNotes.size > 0 ? (
                  <span
                    className="grid grid-cols-3 w-full h-full p-[1px] text-[7px] sm:text-[8px] leading-none"
                    style={{ color: pal.noteText }}
                  >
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
