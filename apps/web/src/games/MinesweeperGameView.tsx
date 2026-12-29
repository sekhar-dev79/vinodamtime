import React, { useRef, useState } from 'react';
import { Bomb, Flag, Pickaxe } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import type { RandomSource } from '@vinodam/fairness';
import {
  createMinesweeperState,
  MINESWEEPER_PRESETS,
  revealMinesweeperCell,
  toggleMinesweeperFlag,
  type MinesweeperDifficulty,
} from '@vinodam/game-minesweeper';
import { cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { formatClock, GameScreen } from '../stage/GameScreen';
import { useStage } from '../stage/GameStage';
import { StageOption } from '../stage/StageOption';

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

const DIFFICULTIES = (['easy', 'medium', 'hard'] as const).map((id) => ({ id, label: MINESWEEPER_PRESETS[id].label }));
const LONG_PRESS_MS = 380;

export const MinesweeperGameView: React.FC<{ rng: RandomSource }> = ({ rng }) => {
  const stage = useStage();
  const [themeId, setThemeId] = useBoardTheme<MineThemeId>('vt_mine_theme_v1', MINE_THEME_IDS, 'classic');
  const [difficulty, setDifficulty] = useState<MinesweeperDifficulty>('easy');
  const [state, setState] = useState(() => createMinesweeperState('easy'));
  const [flagMode, setFlagMode] = useState(false);
  const [finalMs, setFinalMs] = useState(0);
  const pressRef = useRef<{ timer?: ReturnType<typeof setTimeout>; flagged: boolean }>({ flagged: false });

  const reset = (d: MinesweeperDifficulty = difficulty) => {
    setDifficulty(d);
    setState(createMinesweeperState(d));
    setFlagMode(false);
  };

  const canPlay = stage.active && state.status === 'playing';

  const flag = (idx: number) => {
    if (!canPlay || state.revealed[idx]) return;
    audioManager.playSfx('mark');
    setState((prev) => toggleMinesweeperFlag(prev, idx));
  };

  const handleTap = (idx: number) => {
    // The click that ends a long press has already placed its flag
    if (pressRef.current.flagged) {
      pressRef.current.flagged = false;
      return;
    }
    if (!canPlay) return;
    if (flagMode) {
      flag(idx);
      return;
    }
    if (state.flagged[idx] || state.revealed[idx]) return;
    const next = revealMinesweeperCell(state, idx, rng);
    if (next.status !== 'playing') setFinalMs(stage.clockMs());
    const opened = next.revealed.filter(Boolean).length - state.revealed.filter(Boolean).length;
    audioManager.playSfx(next.status === 'lost' ? 'boom' : next.status === 'won' ? 'winner' : opened > 1 ? 'whoosh' : 'step');
    setState(next);
  };

  // A mouse has a right button, so only touch and pen need press-and-hold
  const startPress = (e: React.PointerEvent, idx: number) => {
    clearTimeout(pressRef.current.timer);
    pressRef.current.flagged = false;
    if (e.pointerType === 'mouse') return;
    pressRef.current.timer = setTimeout(() => {
      pressRef.current.flagged = true;
      flag(idx);
    }, LONG_PRESS_MS);
  };
  const endPress = () => clearTimeout(pressRef.current.timer);

  const pal = MINE_THEMES[themeId];
  const won = state.status === 'won';
  const minesLeft = Math.max(0, state.minesCount - state.flagsUsed);
  const safeLeft = state.rows * state.cols - state.minesCount - state.revealed.filter((r, i) => r && !state.mines[i]).length;

  return (
    <GameScreen
      variant={MINESWEEPER_PRESETS[difficulty].label}
      status={won ? 'Field cleared!' : state.status === 'lost' ? 'Boom!' : `${minesLeft} mines to flag`}
      setup={
        <>
          <StageOption label="Minefield" options={DIFFICULTIES} value={difficulty} onChange={reset} />
          <BoardThemePills options={MINE_THEME_OPTIONS} value={themeId} onChange={setThemeId} label="Minesweeper board style" />
        </>
      }
      result={
        state.status === 'playing'
          ? null
          : {
              kind: won ? 'win' : 'loss',
              headline: won ? 'Minefield cleared!' : 'You hit a mine',
              subtitle: won ? undefined : `${safeLeft} safe squares were left.`,
              score: won ? { value: finalMs, label: formatClock(finalMs), better: 'low' } : undefined,
              stats: [
                { label: 'Time', value: formatClock(finalMs) },
                { label: 'Grid', value: `${state.rows}×${state.cols}` },
                { label: 'Mines', value: state.minesCount },
              ],
            }
      }
      revealDelayMs={won ? 1300 : 2000}
      onRestart={() => reset()}
    >
      <div className="vt-split">
        <div
          className="vt-split-board vt-cq aspect-square touch-manipulation rounded-xl border-2 p-1 shadow-2xl"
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
              const exploded = state.explodedIdx === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleTap(idx)}
                  onPointerDown={(e) => startPress(e, idx)}
                  onPointerUp={endPress}
                  onPointerLeave={endPress}
                  onPointerCancel={endPress}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    // Touch long-press also raises contextmenu; the press timer handles that one
                    if ((e.nativeEvent as PointerEvent).pointerType !== 'touch') flag(idx);
                  }}
                  aria-label={`Row ${Math.floor(idx / state.cols) + 1}, column ${(idx % state.cols) + 1}: ${isOpen ? (isMine ? 'mine' : `${adj} adjacent mines`) : isFlag ? 'flagged' : 'hidden'}`}
                  className={cn(
                    'flex select-none items-center justify-center rounded-[4px] border font-black leading-none tabular-nums [-webkit-touch-callout:none]',
                    !isOpen && 'shadow-sm hover:brightness-110',
                    exploded && 'vt-win-cell',
                  )}
                  style={{
                    background: exploded ? '#DC2626' : isOpen ? pal.openBg : pal.hiddenBg,
                    borderColor: isOpen ? pal.openBorder : pal.hiddenBorder,
                    color: isOpen && adj > 0 ? pal.nums[adj] : undefined,
                    fontSize: `${54 / state.cols}cqw`,
                  }}
                >
                  {isOpen ? (isMine ? '💣' : adj > 0 ? adj : '') : isFlag ? '🚩' : ''}
                </button>
              );
            })}
          </div>
        </div>

        <div role="group" aria-label="Tap action" className="vt-split-side grid max-w-xs grid-cols-2 gap-1 rounded-2xl bg-black/35 p-1">
          {([
            [false, 'Dig', Pickaxe],
            [true, 'Flag', Flag],
          ] as const).map(([mode, label, Icon]) => (
            <button
              key={label}
              type="button"
              aria-pressed={flagMode === mode}
              onClick={() => setFlagMode(mode)}
              className={cn(
                'inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl text-sm font-extrabold transition-colors duration-150',
                flagMode === mode ? 'bg-[var(--vt-primary)] text-[var(--vt-primary-fg)]' : 'text-[var(--vt-fg-muted)] hover:text-white',
              )}
            >
              <Icon className="h-4 w-4" /> {label}
              {mode && (
                <span className="inline-flex items-center gap-1 tabular-nums opacity-80">
                  <Bomb className="h-3.5 w-3.5" />
                  {minesLeft}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </GameScreen>
  );
};
