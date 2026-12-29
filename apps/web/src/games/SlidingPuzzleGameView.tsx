import React, { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import type { RandomSource } from '@vinodam/fairness';
import { createSlidingPuzzleState, slideTile } from '@vinodam/game-sliding-puzzle';
import { Badge, Button, cn } from '@vinodam/ui';
import { GameResultsCard } from '../components/GameResultsCard';

export const SlidingPuzzleGameView: React.FC<{ rng: RandomSource }> = ({ rng }) => {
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

  return (
    <div className="flex flex-col items-center gap-3 w-full max-w-[380px] mx-auto">
      <div className="flex flex-wrap justify-center gap-1.5">
        {([
          [3, '3×3 Easy'],
          [4, '4×4 Classic'],
          [5, '5×5 Master'],
        ] as const).map(([sz, label]) => (
          <Button key={sz} size="sm" variant={size === sz ? 'primary' : 'outline'} onClick={() => reset(sz)}>
            {label}
          </Button>
        ))}
      </div>

      <div className="w-full flex items-center justify-between text-xs font-bold tabular-nums px-1">
        <Badge tone="primary">Moves: {state.moves}</Badge>
        <Badge tone="neutral">⏱ {elapsed}s</Badge>
      </div>

      <div className="w-full aspect-square rounded-2xl bg-[#3B1F0F] p-2.5 shadow-xl">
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
                className={cn(
                  'flex items-center justify-center rounded-xl border-2 font-display font-extrabold tabular-nums shadow-md transition-transform active:scale-95',
                  size === 5 ? 'text-xl' : size === 4 ? 'text-2xl' : 'text-3xl',
                  correctSpot
                    ? 'bg-gradient-to-br from-emerald-500 to-teal-700 border-emerald-200 text-white'
                    : 'bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 border-amber-100 text-amber-950',
                )}
              >
                {val}
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-[11px] text-[var(--vt-fg-muted)] text-center">
        Tap any tile aligned with the empty slot to slide — green tiles are in the right place!
      </p>
      <Button size="sm" variant="ghost" onClick={() => reset()}><RotateCcw className="h-4 w-4" /> Shuffle</Button>
    </div>
  );
};
