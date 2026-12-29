import React, { useEffect, useMemo, useState } from 'react';
import { Eraser, Lightbulb, Pencil, Undo2 } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import type { RandomSource } from '@vinodam/fairness';
import {
  findSudokuConflicts,
  generateSudokuPuzzle,
  isSudokuSolved,
  type SudokuDifficulty,
} from '@vinodam/game-sudoku';
import { Button, cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { formatClock, GameScreen } from '../stage/GameScreen';
import { useStage } from '../stage/GameStage';
import { StageOption } from '../stage/StageOption';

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

const DIFFICULTIES = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
  { id: 'expert', label: 'Expert' },
] as const satisfies ReadonlyArray<{ id: SudokuDifficulty; label: string }>;

export const SudokuGameView: React.FC<SudokuGameViewProps> = ({ rng }) => {
  const stage = useStage();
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
  const [finalMs, setFinalMs] = useState(0);
  const [solved, setSolved] = useState(false);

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
    setSolved(false);
  };

  const conflicts = useMemo(() => findSudokuConflicts(board), [board]);
  const selectedVal = selected !== null ? board[selected] ?? 0 : 0;

  const digitCounts = useMemo(() => {
    const counts = Array<number>(10).fill(0);
    for (const v of board) counts[v] = (counts[v] ?? 0) + 1;
    return counts;
  }, [board]);

  const finish = () => {
    setFinalMs(stage.clockMs());
    setSolved(true);
    audioManager.playSfx('winner');
  };

  const enterDigit = (num: number) => {
    if (!stage.active || selected === null || puzzle.givens[selected] !== 0 || solved) return;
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

    if (num === 0) setNotes((prev) => prev.map((n, i) => (i === selected ? new Set<number>() : n)));
    if (board[selected] === num) return;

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
    if (isSudokuSolved(next)) finish();
  };

  const handleHint = () => {
    if (!stage.active || solved) return;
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
    if (isSudokuSolved(next)) finish();
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    setBoard(history[history.length - 1]!);
    setHistory((h) => h.slice(0, -1));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!stage.active || solved || e.ctrlKey || e.metaKey || e.altKey) return;
      const step: Record<string, [number, number]> = {
        ArrowUp: [-1, 0],
        ArrowDown: [1, 0],
        ArrowLeft: [0, -1],
        ArrowRight: [0, 1],
      };
      const move = step[e.key];
      if (move) {
        e.preventDefault();
        const from = selected ?? 40;
        const r = (Math.floor(from / 9) + move[0] + 9) % 9;
        const c = ((from % 9) + move[1] + 9) % 9;
        setSelected(selected === null ? from : r * 9 + c);
      } else if (/^[1-9]$/.test(e.key)) {
        enterDigit(Number(e.key));
      } else if (e.key === '0' || e.key === 'Backspace' || e.key === 'Delete') {
        enterDigit(0);
      } else if (e.key.toLowerCase() === 'n') {
        setNoteMode((v) => !v);
      } else if (e.key.toLowerCase() === 'u') {
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const pal = SUDOKU_THEMES[themeId];
  const selR = selected !== null ? Math.floor(selected / 9) : -1;
  const selC = selected !== null ? selected % 9 : -1;
  const selBoxR = Math.floor(selR / 3);
  const selBoxC = Math.floor(selC / 3);

  const filled = board.filter(Boolean).length;
  const levelLabel = DIFFICULTIES.find((d) => d.id === difficulty)!.label;

  return (
    <GameScreen
      variant={levelLabel}
      status={solved ? 'Solved!' : `${81 - filled} to go${mistakes > 0 ? `, ${mistakes} ${mistakes === 1 ? 'mistake' : 'mistakes'}` : ''}`}
      setup={
        <>
          <StageOption label="Difficulty" options={DIFFICULTIES} value={difficulty} onChange={startNew} />
          <BoardThemePills options={SUDOKU_THEME_OPTIONS} value={themeId} onChange={setThemeId} label="Sudoku board style" />
        </>
      }
      result={
        solved
          ? {
              kind: 'done',
              headline: 'Puzzle solved!',
              subtitle: mistakes === 0 && hintsUsed === 0 ? 'No mistakes and no hints.' : undefined,
              // Hinted solves still count as played, but only unaided ones can set a best time
              score: hintsUsed === 0 ? { value: finalMs, label: formatClock(finalMs), better: 'low' } : undefined,
              stats: [
                { label: 'Time', value: formatClock(finalMs) },
                { label: 'Mistakes', value: mistakes },
                { label: 'Hints', value: hintsUsed },
              ],
            }
          : null
      }
      onRestart={() => startNew()}
    >
    <div className="vt-split">
      {/* 9x9 Crisp Grid */}
      <div
        className="vt-split-board vt-cq aspect-square overflow-hidden rounded-xl border-2 shadow-2xl"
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
                      'text-[5.6cqw] tabular-nums leading-none',
                      isGiven ? 'font-black' : 'font-extrabold',
                    )}
                    style={{ color: isConflict ? pal.conflictText : isGiven ? pal.givenText : pal.inputText }}
                  >
                    {val}
                  </span>
                ) : cellNotes.size > 0 ? (
                  <span
                    className="grid grid-cols-3 w-full h-full p-[1px] text-[2.5cqw] leading-none"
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

      <div className="vt-split-side vt-sudoku-pad">
      <div className="vt-sudoku-tools">
        <Button variant="outline" onClick={handleUndo} disabled={history.length === 0}>
          <Undo2 className="h-4 w-4" /> Undo
        </Button>
        <Button variant={noteMode ? 'primary' : 'outline'} aria-pressed={noteMode} onClick={() => setNoteMode((v) => !v)}>
          <Pencil className="h-4 w-4" /> Notes
        </Button>
        <Button variant="outline" onClick={() => enterDigit(0)}>
          <Eraser className="h-4 w-4" /> Erase
        </Button>
        <Button variant="outline" onClick={handleHint}>
          <Lightbulb className="h-4 w-4" /> Hint
        </Button>
      </div>

      <div className="vt-sudoku-digits">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
          const left = 9 - (digitCounts[d] ?? 0);
          return (
            <button
              key={d}
              type="button"
              disabled={left <= 0 && !noteMode}
              onClick={() => enterDigit(d)}
              aria-label={`Enter ${d}, ${Math.max(0, left)} left`}
              className="flex min-h-[52px] flex-col items-center justify-center rounded-xl bg-black/40 font-extrabold text-white transition-colors duration-150 hover:bg-black/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-35"
            >
              <span className="text-2xl leading-none tabular-nums">{d}</span>
              <span className="mt-1 text-[11px] font-bold leading-none text-[var(--vt-fg-muted)] tabular-nums">{left > 0 ? left : '✓'}</span>
            </button>
          );
        })}
      </div>

      </div>
    </div>
    </GameScreen>
  );
};
