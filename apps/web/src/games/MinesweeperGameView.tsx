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
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { GameResultsCard } from '../components/GameResultsCard';
import { useAppStore } from '../state/useAppStore';

type MineThemeId = 'classic' | 'slate' | 'forest' | 'midnight' | 'sand';

const MINE_THEMES: Record<
  MineThemeId,
  {
    label: string;
    swatch: string;
    isDark: boolean;
    frameBg: string;
    frameBorder: string;
    hiddenBg: string;
    hiddenBorder: string;
    openBg: string;
    openBorder: string;
    nums: string[];
  }
> = {
  classic: {
    label: 'Steel',
    swatch: '#94A3B8',
    isDark: false,
    frameBg: '#CBD5E1',
    frameBorder: '#64748B',
    hiddenBg: 'linear-gradient(180deg, #E2E8F0, #94A3B8)',
    hiddenBorder: 'rgba(255,255,255,0.65)',
    openBg: '#F1F5F9',
    openBorder: '#CBD5E1',
    nums: ['', '#2563EB', '#16A34A', '#DC2626', '#7C3AED', '#991B1B', '#0891B2', '#111827', '#475569'],
  },
  slate: {
    label: 'Slate',
    swatch: '#475569',
    isDark: true,
    frameBg: '#1E293B',
    frameBorder: '#475569',
    hiddenBg: 'linear-gradient(180deg, #475569, #334155)',
    hiddenBorder: 'rgba(203,213,225,0.35)',
    openBg: '#0F172A',
    openBorder: '#334155',
    nums: ['', '#60A5FA', '#4ADE80', '#F87171', '#C084FC', '#FDBA74', '#22D3EE', '#F8FAFC', '#94A3B8'],
  },
  forest: {
    label: 'Meadow',
    swatch: '#16A34A',
    isDark: false,
    frameBg: '#15803D',
    frameBorder: '#14532D',
    hiddenBg: 'linear-gradient(180deg, #86EFAC, #22C55E)',
    hiddenBorder: 'rgba(255,255,255,0.6)',
    openBg: '#FEFCE8',
    openBorder: '#D9F99D',
    nums: ['', '#1D4ED8', '#15803D', '#DC2626', '#7E22CE', '#9A3412', '#0E7490', '#1C1917', '#57534E'],
  },
  midnight: {
    label: 'Neon',
    swatch: '#0F172A',
    isDark: true,
    frameBg: '#020617',
    frameBorder: '#38BDF8',
    hiddenBg: 'linear-gradient(180deg, #312E81, #1E1B4B)',
    hiddenBorder: 'rgba(125,211,252,0.45)',
    openBg: '#090D16',
    openBorder: '#1E293B',
    nums: ['', '#38BDF8', '#34D399', '#FB7185', '#E879F9', '#FBBF24', '#67E8F9', '#F8FAFC', '#94A3B8'],
  },
  sand: {
    label: 'Sand',
    swatch: '#D97706',
    isDark: false,
    frameBg: '#D6B98C',
    frameBorder: '#92400E',
    hiddenBg: 'linear-gradient(180deg, #FEF3C7, #D97706)',
    hiddenBorder: 'rgba(255,251,235,0.65)',
    openBg: '#FFFBEB',
    openBorder: '#FDE68A',
    nums: ['', '#1D4ED8', '#047857', '#B91C1C', '#6D28D9', '#92400E', '#0E7490', '#451A03', '#78350F'],
  },
};

const MINE_THEME_IDS = Object.keys(MINE_THEMES) as MineThemeId[];
const MINE_THEME_OPTIONS = MINE_THEME_IDS.map((id) => ({
  id,
  label: MINE_THEMES[id].label,
  swatch: MINE_THEMES[id].swatch,
  isDark: MINE_THEMES[id].isDark,
}));

export const MinesweeperGameView: React.FC<{ rng: RandomSource }> = ({ rng }) => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [themeId, setThemeId] = useBoardTheme<MineThemeId>('vt_mine_theme_v1', MINE_THEME_IDS, 'classic');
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

  const pal = MINE_THEMES[themeId];
  const isLocked = state.initialized && state.status === 'playing';

  return (
    <div className="flex flex-col items-center gap-2.5 w-full max-w-[440px] mx-auto">
      {!gameFullscreen && (
        <>
          <div className="flex flex-wrap justify-center gap-1.5">
            {(['easy', 'medium', 'hard'] as MinesweeperDifficulty[]).map((d) => (
              <Button
                key={d}
                size="sm"
                variant={difficulty === d ? 'primary' : 'outline'}
                disabled={isLocked}
                onClick={() => reset(d)}
                title={isLocked ? 'Locked during active game — tap Restart to change' : undefined}
              >
                {MINESWEEPER_PRESETS[d].label}
              </Button>
            ))}
          </div>
          <BoardThemePills
            options={MINE_THEME_OPTIONS}
            value={themeId}
            onChange={setThemeId}
            compact
            label="Minesweeper board style"
          />
        </>
      )}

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

      <div
        className="w-full aspect-square rounded-xl border-2 p-1 shadow-inner"
        style={{ backgroundColor: pal.frameBg, borderColor: pal.frameBorder }}
      >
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
                  'flex items-center justify-center rounded-[4px] border text-xs sm:text-sm font-black tabular-nums transition-colors select-none',
                  !isOpen && 'shadow-sm hover:brightness-105',
                )}
                style={{
                  background: isOpen ? pal.openBg : pal.hiddenBg,
                  borderColor: isOpen ? pal.openBorder : pal.hiddenBorder,
                  color: isOpen && adj > 0 ? pal.nums[adj] : undefined,
                }}
              >
                {isOpen ? (isMine ? '💣' : adj > 0 ? adj : '') : isFlag ? '🚩' : ''}
              </button>
            );
          })}
        </div>
      </div>

      {!gameFullscreen && (
        <p className="text-[11px] text-[var(--vt-fg-muted)]">First tap is always safe! Use <strong>Flag</strong> mode (or right-click) to mark mines.</p>
      )}
      <Button size="sm" variant="ghost" onClick={() => reset()}><RotateCcw className="h-4 w-4" /> Restart</Button>
    </div>
  );
};
