import React, { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import type { RandomSource } from '@vinodam/fairness';
import { createSlidingPuzzleState, slideTile } from '@vinodam/game-sliding-puzzle';
import { Badge, Button, cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { GameResultsCard } from '../components/GameResultsCard';
import { useAppStore } from '../state/useAppStore';

type SlidingThemeId = 'amber-wood' | 'ocean' | 'midnight' | 'sakura' | 'emerald';

const SLIDING_THEMES: Record<
  SlidingThemeId,
  {
    label: string;
    swatch: string;
    isDark: boolean;
    frame: string;
    tileBg: string;
    tileBorder: string;
    tileFg: string;
    okBg: string;
    okBorder: string;
    okFg: string;
  }
> = {
  'amber-wood': {
    label: 'Wood',
    swatch: '#D97706',
    isDark: false,
    frame: '#3B1F0F',
    tileBg: 'linear-gradient(135deg, #FDE68A, #F59E0B 55%, #D97706)',
    tileBorder: '#FEF3C7',
    tileFg: '#451A03',
    okBg: 'linear-gradient(135deg, #10B981, #047857)',
    okBorder: '#A7F3D0',
    okFg: '#FFFFFF',
  },
  ocean: {
    label: 'Ocean',
    swatch: '#0284C7',
    isDark: false,
    frame: '#0C4A6E',
    tileBg: 'linear-gradient(135deg, #E0F2FE, #38BDF8 58%, #0284C7)',
    tileBorder: '#FFFFFF',
    tileFg: '#082F49',
    okBg: 'linear-gradient(135deg, #2DD4BF, #0F766E)',
    okBorder: '#CCFBF1',
    okFg: '#FFFFFF',
  },
  midnight: {
    label: 'Neon',
    swatch: '#0F172A',
    isDark: true,
    frame: '#020617',
    tileBg: 'linear-gradient(135deg, #334155, #1E293B)',
    tileBorder: '#38BDF8',
    tileFg: '#E0F2FE',
    okBg: 'linear-gradient(135deg, #8B5CF6, #4338CA)',
    okBorder: '#E9D5FF',
    okFg: '#FFFFFF',
  },
  sakura: {
    label: 'Sakura',
    swatch: '#EC4899',
    isDark: false,
    frame: '#831843',
    tileBg: 'linear-gradient(135deg, #FFE4E6, #F9A8D4 58%, #EC4899)',
    tileBorder: '#FFF1F2',
    tileFg: '#500724',
    okBg: 'linear-gradient(135deg, #A855F7, #7E22CE)',
    okBorder: '#F3E8FF',
    okFg: '#FFFFFF',
  },
  emerald: {
    label: 'Emerald',
    swatch: '#065F46',
    isDark: true,
    frame: '#052E16',
    tileBg: 'linear-gradient(135deg, #FEF08A, #EAB308 55%, #CA8A04)',
    tileBorder: '#FEFCE8',
    tileFg: '#422006',
    okBg: 'linear-gradient(135deg, #4ADE80, #16A34A)',
    okBorder: '#DCFCE7',
    okFg: '#052E16',
  },
};

const SLIDING_THEME_IDS = Object.keys(SLIDING_THEMES) as SlidingThemeId[];
const SLIDING_THEME_OPTIONS = SLIDING_THEME_IDS.map((id) => ({
  id,
  label: SLIDING_THEMES[id].label,
  swatch: SLIDING_THEMES[id].swatch,
  isDark: SLIDING_THEMES[id].isDark,
}));

export const SlidingPuzzleGameView: React.FC<{ rng: RandomSource }> = ({ rng }) => {
  const gameFullscreen = useAppStore((s) => s.gameFullscreen);
  const [themeId, setThemeId] = useBoardTheme<SlidingThemeId>('vt_sliding_theme_v1', SLIDING_THEME_IDS, 'amber-wood');
  const [size, setSize] = useState<3 | 4 | 5>(4);
  const [state, setState] = useState(() => createSlidingPuzzleState(4, rng));
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (state.solved || state.moves === 0) return undefined;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [state.solved, state.moves]);

  const reset = (sz: 3 | 4 | 5 = size) => {
    setSize(sz);
    setState(createSlidingPuzzleState(sz, rng));
    setElapsed(0);
  };

  const handleTap = (idx: number) => {
    audioManager.unlock();
    const next = slideTile(state, idx);
    if (next !== state) {
      audioManager.playSfx(next.solved ? 'winner' : 'step');
      setState(next);
    }
  };

  if (state.solved) {
    return (
      <GameResultsCard
        gameName="15-Puzzle"
        headline="All Tiles Ordered!"
        subtitle={`Solved ${size}×${size} sliding puzzle cleanly!`}
        stats={[
          { label: 'Moves', value: state.moves },
          { label: 'Time', value: `${elapsed}s` },
        ]}
        onPlayAgain={() => reset()}
        secondaryLinkTo="/solo"
        secondaryLinkLabel="All Solo Games"
      />
    );
  }

  const pal = SLIDING_THEMES[themeId];
  const isLocked = state.moves > 0 && !state.solved;

  return (
    <div className="flex flex-col items-center gap-2.5 w-full max-w-[380px] mx-auto">
      {!gameFullscreen && (
        <>
          <div className="flex flex-wrap justify-center gap-1.5">
            {([
              [3, '3×3 Easy'],
              [4, '4×4 Classic'],
              [5, '5×5 Master'],
            ] as const).map(([sz, label]) => (
              <Button
                key={sz}
                size="sm"
                variant={size === sz ? 'primary' : 'outline'}
                disabled={isLocked}
                onClick={() => reset(sz)}
                title={isLocked ? 'Locked during active game — tap Shuffle to change' : undefined}
              >
                {label}
              </Button>
            ))}
          </div>
          <BoardThemePills
            options={SLIDING_THEME_OPTIONS}
            value={themeId}
            onChange={setThemeId}
            compact
            label="15-Puzzle board style"
          />
        </>
      )}

      <div className="w-full flex items-center justify-between text-xs font-bold tabular-nums px-1">
        <Badge tone="primary">Moves: {state.moves}</Badge>
        <Badge tone="neutral">⏱ {elapsed}s</Badge>
      </div>

      <div
        className="w-full aspect-square rounded-2xl p-2.5 shadow-xl"
        style={{ backgroundColor: pal.frame }}
      >
        <div
          className="grid h-full w-full gap-1.5"
          style={{
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${size}, minmax(0, 1fr))`,
          }}
        >
          {state.tiles.map((val, idx) => {
            if (val === 0) return <div key={`empty-${idx}`} className="rounded-xl bg-black/35 shadow-inner" />;
            const correctSpot = val === idx + 1;
            return (
              <button
                key={val}
                type="button"
                onClick={() => handleTap(idx)}
                style={{
                  background: correctSpot ? pal.okBg : pal.tileBg,
                  borderColor: correctSpot ? pal.okBorder : pal.tileBorder,
                  color: correctSpot ? pal.okFg : pal.tileFg,
                }}
                className={cn(
                  'flex items-center justify-center rounded-xl border-2 font-display font-extrabold tabular-nums shadow-md transition-transform active:scale-95',
                  size === 5 ? 'text-xl' : size === 4 ? 'text-2xl' : 'text-3xl',
                )}
              >
                {val}
              </button>
            );
          })}
        </div>
      </div>

      {!gameFullscreen && (
        <p className="text-[11px] text-[var(--vt-fg-muted)] text-center">
          Tap any tile aligned with the empty slot to slide — highlighted tiles are in the right place!
        </p>
      )}
      <Button size="sm" variant="ghost" onClick={() => reset()}><RotateCcw className="h-4 w-4" /> Shuffle</Button>
    </div>
  );
};
