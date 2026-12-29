import React, { useEffect, useState } from 'react';
import { audioManager } from '@vinodam/audio';
import type { RandomSource } from '@vinodam/fairness';
import { createSlidingPuzzleState, slideTile } from '@vinodam/game-sliding-puzzle';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { formatClock, GameScreen } from '../stage/GameScreen';
import { useStage } from '../stage/GameStage';
import { StageOption } from '../stage/StageOption';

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

const SIZES = [
  { id: 3, label: '3×3' },
  { id: 4, label: '4×4' },
  { id: 5, label: '5×5' },
];

export const SlidingPuzzleGameView: React.FC<{ rng: RandomSource }> = ({ rng }) => {
  const stage = useStage();
  const [themeId, setThemeId] = useBoardTheme<SlidingThemeId>('vt_sliding_theme_v1', SLIDING_THEME_IDS, 'amber-wood');
  const [size, setSize] = useState(4);
  const [state, setState] = useState(() => createSlidingPuzzleState(4, rng));
  const [finalMs, setFinalMs] = useState(0);

  const reset = (sz = size) => {
    setSize(sz);
    setState(createSlidingPuzzleState(sz as 3 | 4 | 5, rng));
  };

  const handleTap = (idx: number) => {
    if (!stage.active || state.solved) return;
    const next = slideTile(state, idx);
    if (next === state) return;
    if (next.solved) setFinalMs(stage.clockMs());
    audioManager.playSfx(next.solved ? 'winner' : 'step');
    setState(next);
  };

  // An arrow pushes the tile on the far side of the gap in that direction
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const gap = state.tiles.indexOf(0);
      const row = Math.floor(gap / size);
      const col = gap % size;
      const source: Record<string, number | false> = {
        ArrowUp: row < size - 1 && gap + size,
        ArrowDown: row > 0 && gap - size,
        ArrowLeft: col < size - 1 && gap + 1,
        ArrowRight: col > 0 && gap - 1,
      };
      if (!stage.active || !(e.key in source)) return;
      e.preventDefault();
      const idx = source[e.key];
      if (typeof idx === 'number') handleTap(idx);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const pal = SLIDING_THEMES[themeId];
  const inPlace = state.tiles.filter((v, i) => v === i + 1).length;
  const cell = 100 / size;

  return (
    <GameScreen
      variant={`${size}×${size}`}
      status={state.solved ? 'In order!' : `${state.moves} moves, ${inPlace} of ${size * size - 1} in place`}
      setup={
        <>
          <StageOption label="Grid" options={SIZES} value={size} onChange={reset} />
          <BoardThemePills options={SLIDING_THEME_OPTIONS} value={themeId} onChange={setThemeId} label="Sliding puzzle board style" />
        </>
      }
      result={
        state.solved
          ? {
              kind: 'done',
              headline: 'All in order!',
              score: { value: finalMs, label: formatClock(finalMs), better: 'low' },
              stats: [
                { label: 'Time', value: formatClock(finalMs) },
                { label: 'Moves', value: state.moves },
              ],
            }
          : null
      }
      onRestart={() => reset()}
    >
      <div className="vt-cq mx-auto w-full max-w-[var(--vt-board,380px)]">
        <div className="aspect-square w-full rounded-2xl p-[2.5%] shadow-2xl" style={{ backgroundColor: pal.frame }}>
          <div className="relative h-full w-full rounded-xl bg-black/35 shadow-inner">
            {/* Tiles are placed by transform so each move glides instead of jumping */}
            {state.tiles
              .map((val, idx) => ({ val, idx }))
              .filter(({ val }) => val !== 0)
              .sort((a, b) => a.val - b.val)
              .map(({ val, idx }) => {
                const correctSpot = val === idx + 1;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleTap(idx)}
                    aria-label={`Tile ${val}, row ${Math.floor(idx / size) + 1}, column ${(idx % size) + 1}`}
                    className="absolute left-0 top-0 p-[1%] transition-transform duration-150 ease-out focus-visible:z-10"
                    style={{
                      width: `${cell}%`,
                      height: `${cell}%`,
                      transform: `translate(${(idx % size) * 100}%, ${Math.floor(idx / size) * 100}%)`,
                    }}
                  >
                    <span
                      style={{
                        background: correctSpot ? pal.okBg : pal.tileBg,
                        borderColor: correctSpot ? pal.okBorder : pal.tileBorder,
                        color: correctSpot ? pal.okFg : pal.tileFg,
                        fontSize: `${38 / size}cqw`,
                      }}
                      className="flex h-full w-full items-center justify-center rounded-xl border-2 font-display font-extrabold leading-none tabular-nums shadow-md"
                    >
                      {val}
                    </span>
                  </button>
                );
              })}
          </div>
        </div>
      </div>
    </GameScreen>
  );
};
