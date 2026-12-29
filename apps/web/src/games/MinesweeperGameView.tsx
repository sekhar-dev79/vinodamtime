import React, { useEffect, useState } from 'react';
import { Bomb, Flag, Pickaxe, RotateCcw } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import type { RandomSource } from '@vinodam/fairness';
import {
  createMinesweeperState,
  MINESWEEPER_PRESETS,
  revealMinesweeperCell,
  toggleMinesweeperFlag,
  type MinesweeperDifficulty,
} from '@vinodam/game-minesweeper';
import { Badge, Button, cn } from '@vinodam/ui';
import { GameResultsCard } from '../components/GameResultsCard';

const NUM_COLORS = ['', '#2563EB', '#16A34A', '#DC2626', '#7C3AED', '#991B1B', '#0891B2', '#111827', '#64748B'];

export const MinesweeperGameView: React.FC<{ rng: RandomSource }> = ({ rng }) => {
  const [difficulty, setDifficulty] = useState<MinesweeperDifficulty>('easy');
  const [state, setState] = useState(() => createMinesweeperState('easy'));
  const [flagMode, setFlagMode] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (state.status !== 'playing' || !state.initialized) return undefined;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [state.status, state.initialized]);

  const reset = (d: MinesweeperDifficulty = difficulty) => {
    setDifficulty(d);
    setState(createMinesweeperState(d));
    setElapsed(0);
    setFlagMode(false);
  };

  const handleTap = (idx: number) => {
    if (state.status !== 'playing') return;
    audioManager.unlock();
    if (flagMode) {
      audioManager.playSfx('mark');
      setState(toggleMinesweeperFlag(state, idx));
      return;
    }
    const next = revealMinesweeperCell(state, idx, rng);
    audioManager.playSfx(next.status === 'lost' ? 'wrong' : next.status === 'won' ? 'winner' : 'step');
    setState(next);
  };

  if (state.status === 'won' || state.status === 'lost') {
    return (
      <GameResultsCard
        gameName="Minesweeper"
        headline={state.status === 'won' ? 'Minefield Cleared!' : 'Boom! Hit a Mine'}
        subtitle={state.status === 'won' ? 'Brilliant logical deduction!' : 'Try again — your first tap is always safe.'}
        isDraw={state.status === 'lost'}
        stats={[
          { label: 'Time', value: `${elapsed}s` },
          { label: 'Grid', value: `${state.rows}×${state.cols}` },
          { label: 'Mines', value: state.minesCount },
        ]}
        onPlayAgain={() => reset()}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="All Solo Games"
      />
    );
  }

  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-[440px] mx-auto">
      <div className="flex flex-wrap justify-center gap-1.5">
        {(['easy', 'medium', 'hard'] as MinesweeperDifficulty[]).map((d) => (
          <Button key={d} size="sm" variant={difficulty === d ? 'primary' : 'outline'} onClick={() => reset(d)}>
            {MINESWEEPER_PRESETS[d].label}
          </Button>
        ))}
      </div>

      <div className="w-full flex items-center justify-between text-xs font-bold tabular-nums px-1">
        <Badge tone="danger"><Bomb className="h-3.5 w-3.5" /> {Math.max(0, state.minesCount - state.flagsUsed)}</Badge>
        <div className="flex gap-1">
          <Button size="sm" variant={!flagMode ? 'primary' : 'outline'} onClick={() => setFlagMode(false)}>
            <Pickaxe className="h-3.5 w-3.5" /> Dig
          </Button>
          <Button size="sm" variant={flagMode ? 'accent' : 'outline'} onClick={() => setFlagMode(true)}>
            <Flag className="h-3.5 w-3.5" /> Flag
          </Button>
        </div>
        <Badge tone="neutral">⏱ {elapsed}s</Badge>
      </div>

      <div className="w-full aspect-square rounded-xl border-2 border-slate-500 bg-slate-300 dark:bg-slate-800 p-1 shadow-inner">
        <div
          className="grid h-full w-full gap-[2px]"
          style={{
            gridTemplateColumns: `repeat(${state.cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${state.rows}, minmax(0, 1fr))`,
          }}
        >
          {state.revealed.map((isOpen, idx) => {
            const isFlag = state.flagged[idx];
            const adj = state.adjacent[idx] ?? 0;
            const isMine = state.mines[idx];
            return (
              <button
                key={idx}
                type="button"
                onClick={() => handleTap(idx)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (!isOpen) setState(toggleMinesweeperFlag(state, idx));
                }}
                aria-label={isOpen ? (isMine ? 'Mine' : `${adj} adjacent mines`) : isFlag ? 'Flagged cell' : 'Hidden cell'}
                className={cn(
                  'flex items-center justify-center rounded-[4px] text-xs sm:text-sm font-black tabular-nums transition-colors select-none',
                  isOpen
                    ? 'bg-slate-100 dark:bg-slate-900 border border-slate-300/70 dark:border-slate-700'
                    : 'bg-gradient-to-b from-slate-200 to-slate-400 dark:from-slate-600 dark:to-slate-700 border border-white/50 shadow-sm hover:brightness-105',
                )}
                style={{ color: isOpen && adj > 0 ? NUM_COLORS[adj] : undefined }}
              >
                {isOpen ? (isMine ? '💣' : adj > 0 ? adj : '') : isFlag ? '🚩' : ''}
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-[11px] text-[var(--vt-fg-muted)]">First tap is always safe! Use <strong>Flag</strong> mode (or right-click) to mark mines.</p>
      <Button size="sm" variant="ghost" onClick={() => reset()}><RotateCcw className="h-4 w-4" /> Restart</Button>
    </div>
  );
};
