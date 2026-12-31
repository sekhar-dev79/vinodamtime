import React, { useEffect, useRef, useState } from 'react';
import { Eye, Lightbulb, Undo2 } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import type { RandomSource } from '@vinodam/fairness';
import { createSlidingPuzzleState, hintSlidingTile, slideTile, type SlidingPuzzleState } from '@vinodam/game-sliding-puzzle';
import { Button, cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { formatClock, GameScreen } from '../stage/GameScreen';
import { useStage } from '../stage/GameStage';
import { StageMore, StageOption } from '../stage/StageOption';
import { PICTURES, type PictureId } from './sliding/pictures';

type SlidingThemeId = 'amber-wood' | 'ocean' | 'midnight' | 'sakura' | 'emerald' | 'blocks' | 'cabinet';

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
  blocks: {
    label: 'Blocks', swatch: '#5DAE38', isDark: false, frame: '#4A2D12', tileBg: 'linear-gradient(180deg, #7CCB4C 0 22%, #B07C4A 22% 100%)', tileBorder: '#D9EFC2', tileFg: '#24150A',
    okBg: 'linear-gradient(180deg, #7CCB4C 0 22%, #F6C63C 22% 100%)', okBorder: '#FFF0B8', okFg: '#24150A',
  },
  cabinet: {
    label: 'Arcade', swatch: '#7B2CFF', isDark: true, frame: '#0B0720', tileBg: 'linear-gradient(180deg, #8B45FF, #4B1FB0)', tileBorder: '#D0A9FF', tileFg: '#FFFFFF',
    okBg: 'linear-gradient(180deg, #FFE14A, #E0A800)', okBorder: '#FFF6C4', okFg: '#1C1600',
  },
};

const SLIDING_THEME_IDS = Object.keys(SLIDING_THEMES) as SlidingThemeId[];
const SLIDING_THEME_OPTIONS = SLIDING_THEME_IDS.map((id) => ({
  id,
  label: SLIDING_THEMES[id].label,
  swatch: SLIDING_THEMES[id].swatch,
  isDark: SLIDING_THEMES[id].isDark,
}));

const SIZES = [{ id: 3, label: '3×3' }, { id: 4, label: '4×4' }, { id: 5, label: '5×5' }] as const;
type Size = (typeof SIZES)[number]['id'];
type Face = 'numbers' | PictureId;
const FACES: ReadonlyArray<{ id: Face; label: string }> = [{ id: 'numbers', label: 'Numbers' }, ...(Object.keys(PICTURES) as PictureId[]).map((id) => ({ id, label: PICTURES[id].label }))];

export const SlidingPuzzleGameView: React.FC<{ rng: RandomSource }> = ({ rng }) => {
  const stage = useStage();
  const [themeId, setThemeId] = useBoardTheme<SlidingThemeId>('vt_sliding_theme_v1', SLIDING_THEME_IDS, 'amber-wood');
  const [face, setFace] = useBoardTheme<Face>('vt_sliding_face_v1', FACES.map((f) => f.id), 'numbers');
  const [labels, setLabels] = useState<'off' | 'on'>('off');
  const [size, setSize] = useState<Size>(4);
  const [state, setState] = useState(() => createSlidingPuzzleState(4, rng));
  const [past, setPast] = useState<SlidingPuzzleState[]>([]);
  const [finalMs, setFinalMs] = useState(0);
  const [hint, setHint] = useState<number | null>(null);
  const [helped, setHelped] = useState(false);
  const [peek, setPeek] = useState(false);
  const [drag, setDrag] = useState<{ tiles: Set<number>; x: number; y: number } | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const grab = useRef<{ idx: number; x: number; y: number; dx: number; dy: number; tiles: Set<number>; pull: number } | null>(null);

  const reset = (sz = size) => {
    setSize(sz);
    setState(createSlidingPuzzleState(sz, rng));
    setPast([]);
    setHint(null);
    setHelped(false);
  };
  const push = (idx: number) => {
    if (!stage.active || state.solved) return;
    const next = slideTile(state, idx);
    if (next === state) return;
    if (next.solved) setFinalMs(stage.clockMs());
    audioManager.playSfx(next.solved ? 'winner' : 'block-slide', 0.92 + Math.random() * 0.16);
    setPast([...past, state]);
    setHint(null);
    setState(next);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const el = (e.target as Element).closest<HTMLElement>('[data-tile]');
    if (!el || !stage.active || state.solved) return;
    const idx = Number(el.dataset.tile);
    const gap = state.tiles.indexOf(0);
    const across = Math.floor(idx / size) === Math.floor(gap / size);
    if (!across && idx % size !== gap % size) return;
    const step = across ? Math.sign(gap - idx) : Math.sign(gap - idx) * size;
    const tiles = new Set<number>();
    for (let i = idx; i !== gap; i += step) tiles.add(state.tiles[i]!);
    e.currentTarget.setPointerCapture(e.pointerId);
    grab.current = { idx, x: e.clientX, y: e.clientY, dx: across ? Math.sign(step) : 0, dy: across ? 0 : Math.sign(step), tiles, pull: 0 };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const g = grab.current;
    if (!g) return;
    const w = boardRef.current!.getBoundingClientRect().width / size;
    // The tiles only travel towards the gap, and only one square
    g.pull = Math.max(0, Math.min(1, ((e.clientX - g.x) * g.dx + (e.clientY - g.y) * g.dy) / w));
    setDrag({ tiles: g.tiles, x: g.dx * g.pull * 100, y: g.dy * g.pull * 100 });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const g = grab.current;
    grab.current = null;
    setDrag(null);
    if (!g) return;
    const travelled = Math.hypot(e.clientX - g.x, e.clientY - g.y);
    if (travelled < 10 || g.pull > 0.3) push(g.idx);
  };

  // An arrow pushes the tile on the far side of the gap in that direction
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const gap = state.tiles.indexOf(0);
      const row = Math.floor(gap / size);
      const col = gap % size;
      const source: Record<string, number | false> = {
        ArrowUp: row < size - 1 && gap + size, ArrowDown: row > 0 && gap - size, ArrowLeft: col < size - 1 && gap + 1, ArrowRight: col > 0 && gap - 1,
      };
      if (!stage.active || !(e.key in source)) return;
      e.preventDefault();
      const idx = source[e.key];
      if (typeof idx === 'number') push(idx);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const pal = SLIDING_THEMES[themeId];
  const picture = face === 'numbers' ? null : PICTURES[face].image;
  const inPlace = state.tiles.filter((v, i) => v === i + 1).length;
  const cell = 100 / size;

  return (
    <GameScreen
      variant={`${size}×${size}${helped ? ', with hints' : ''}`}
      status={state.solved ? (picture ? 'Picture complete!' : 'In order!') : `${state.moves} moves, ${inPlace} of ${size * size - 1} in place`}
      setup={
        <>
          <StageOption label="Grid" options={SIZES} value={size} onChange={(s) => reset(s as Size)} />
          <StageOption label="Tiles" options={FACES} value={face} onChange={setFace} />
          <StageMore>
            <StageOption label="Numbers on the pictures" options={[{ id: 'off', label: 'Off' }, { id: 'on', label: 'On' }]} value={labels} onChange={setLabels} />
          </StageMore>
        </>
      }
      revealDelayMs={picture ? 1800 : 1000}
      result={
        state.solved
          ? {
              kind: 'done',
              headline: picture ? 'Picture complete!' : 'All in order!',
              score: { value: finalMs, label: formatClock(finalMs), better: 'low' },
              stats: [{ label: 'Time', value: formatClock(finalMs) }, { label: 'Moves', value: state.moves }, { label: 'Moves a second', value: (state.moves / Math.max(1, finalMs / 1000)).toFixed(1) }],
            }
          : null
      }
      onRestart={() => reset()}
    >
      <BoardThemePills options={SLIDING_THEME_OPTIONS} value={themeId} onChange={setThemeId} label="Sliding puzzle board style" />
      <div className="vt-split">
        <div className="vt-split-board vt-cq">
          <div className="aspect-square w-full rounded-2xl p-[2.5%] shadow-2xl" style={{ backgroundColor: pal.frame }}>
            <div
              ref={boardRef}
              className="relative h-full w-full touch-none select-none rounded-xl bg-black/35 shadow-inner"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={() => { grab.current = null; setDrag(null); }}
            >
              {/* Tiles are placed by transform so each move glides instead of jumping */}
              {state.tiles
                .map((val, idx) => ({ val, idx }))
                .filter(({ val }) => val !== 0)
                .sort((a, b) => a.val - b.val)
                .map(({ val, idx }) => {
                  const home = val === idx + 1;
                  const held = drag?.tiles.has(val) ? drag : null;
                  const col = (val - 1) % size;
                  const row = Math.floor((val - 1) / size);
                  return (
                    <button
                      key={val}
                      type="button"
                      data-tile={idx}
                      onClick={(e) => e.detail === 0 && push(idx)}
                      aria-label={`Tile ${val}, row ${Math.floor(idx / size) + 1}, column ${(idx % size) + 1}${home ? ', in place' : ''}`}
                      className={cn('absolute left-0 top-0 transition-transform ease-out focus-visible:z-10 focus-visible:outline-none', state.solved ? 'p-0' : 'p-[0.8%]', held ? 'duration-0' : 'duration-150')}
                      style={{
                        width: `${cell}%`,
                        height: `${cell}%`,
                        transform: `translate(${(idx % size) * 100 + (held?.x ?? 0)}%, ${Math.floor(idx / size) * 100 + (held?.y ?? 0)}%)`,
                      }}
                    >
                      <span
                        style={
                          picture
                            ? { backgroundImage: picture, backgroundSize: `${size * 100}% ${size * 100}%`, backgroundPosition: `${(col / (size - 1)) * 100}% ${(row / (size - 1)) * 100}%`, borderColor: 'rgba(255,255,255,0.65)', borderWidth: state.solved ? 0 : 1, fontSize: `${16 / size}cqw` }
                            : { background: home ? pal.okBg : pal.tileBg, borderColor: home ? pal.okBorder : pal.tileBorder, color: home ? pal.okFg : pal.tileFg, fontSize: `${38 / size}cqw` }
                        }
                        className={cn(
                          'flex h-full w-full border-2 font-display font-extrabold leading-none tabular-nums transition-[border-radius] duration-300',
                          picture ? 'items-start justify-start' : 'items-center justify-center',
                          state.solved && picture ? 'rounded-none' : 'rounded-xl shadow-md',
                          hint === idx && 'vt-target-pulse ring-4 ring-amber-300',
                        )}
                      >
                        {picture ? labels === 'on' && <span className="m-[6%] rounded-md bg-black/65 px-[8%] py-[5%] text-white">{val}</span> : val}
                      </span>
                    </button>
                  );
                })}
              {/* The last corner, which was the gap, completes the picture */}
              {picture && (peek || state.solved) && <span className="vt-peek absolute inset-0 z-20 rounded-xl" style={{ backgroundImage: picture, backgroundSize: '100% 100%' }} aria-hidden="true" />}
            </div>
          </div>
        </div>
        <div className="vt-split-side flex flex-wrap justify-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={!stage.active || state.solved || past.length === 0}
            onClick={() => {
              setState({ ...past[past.length - 1]!, moves: state.moves + 1 });
              setPast(past.slice(0, -1));
              setHint(null);
            }}
          >
            <Undo2 className="h-4 w-4" /> Undo
          </Button>
          <Button size="sm" variant="secondary" disabled={!stage.active || state.solved} onClick={() => { setHelped(true); setHint(hintSlidingTile(state)); }}>
            <Lightbulb className="h-4 w-4" /> Hint
          </Button>
          {picture && (
            <Button size="sm" variant="secondary" aria-pressed={peek} onClick={() => setPeek(!peek)}>
              <Eye className="h-4 w-4" /> {peek ? 'Back to the tiles' : 'See the picture'}
            </Button>
          )}
        </div>
      </div>
    </GameScreen>
  );
};
