import React, { useState } from 'react';
import { audioManager } from '@vinodam/audio';
import { createNumberRushBoard, MISS_PENALTY_MS, nextTarget, reshuffleRest, type NumberRushOrder, type NumberRushSize } from '@vinodam/game-number-rush';
import { cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../../components/BoardThemePills';
import { GameScreen } from '../../stage/GameScreen';
import { useStage } from '../../stage/GameStage';
import { StageMore, StageOption } from '../../stage/StageOption';
import { NR_THEME_IDS, NR_THEME_OPTIONS, NR_THEMES, type NrThemeId } from '../classicBoardThemes';
import { gridKeyDown } from '../DuelTable';
import { browserRng } from './shared';

const ORDERS = [{ id: 'asc', label: 'Counting up' }, { id: 'desc', label: 'Down' }, { id: 'duo', label: 'Black and red' }] as const;
const ABOUT: Record<NumberRushOrder, string> = {
  asc: 'Find 1, then 2, all the way up.',
  desc: 'Start at the highest number and work down.',
  duo: 'Black counts up from 1, red counts down to 1, and they take turns.',
};

export const SoloNumberRush: React.FC = () => {
  const stage = useStage();
  const [skinId, setSkinId] = useBoardTheme<NrThemeId>('vt_nr_theme_v1', NR_THEME_IDS, 'classic');
  const pal = NR_THEMES[skinId];
  const [size, setSize] = useState<NumberRushSize>(4);
  const [order, setOrder] = useState<NumberRushOrder>('asc');
  const [moving, setMoving] = useState<'no' | 'yes'>('no');
  const [marks, setMarks] = useState<'fade' | 'stay'>('fade');
  const [board, setBoard] = useState(() => createNumberRushBoard(4, 'asc', browserRng));
  const [found, setFound] = useState(0);
  const [misses, setMisses] = useState(0);
  const [missed, setMissed] = useState<{ id: number; n: number } | null>(null);
  const [finalMs, setFinalMs] = useState(0);
  const [slowest, setSlowest] = useState({ value: 0, ms: 0, at: 0 });
  const target = nextTarget(board, found);

  const reset = ({ s = size, o = order } = {}) => {
    setSize(s);
    setOrder(o);
    setBoard(createNumberRushBoard(s, o, browserRng));
    setFound(0);
    setMisses(0);
    setMissed(null);
    setSlowest({ value: 0, ms: 0, at: 0 });
  };

  const tap = (id: number) => {
    if (!target || !stage.active || board.sequence.indexOf(id) < found) return;
    if (id !== target.id) {
      audioManager.playSfx('error');
      setMisses((m) => m + 1);
      setMissed({ id, n: misses });
      return;
    }
    const now = stage.clockMs();
    setSlowest((s) => (now - s.at > s.ms ? { value: target.value, ms: now - s.at, at: now } : { ...s, at: now }));
    setMissed(null);
    if (found + 1 === board.sequence.length) {
      setFinalMs(now + misses * MISS_PENALTY_MS);
      audioManager.playSfx('winner');
    } else {
      // The taps climb the scale as the board empties
      audioManager.playSfx('bubble', 0.8 + (0.7 * found) / board.sequence.length);
      if (moving === 'yes') setBoard(reshuffleRest(board, found + 1, browserRng));
    }
    setFound(found + 1);
  };

  const seconds = (finalMs / 1000).toFixed(2);
  return (
    <GameScreen
      variant={`${size}×${size}, ${ORDERS.find((o) => o.id === order)!.label.toLowerCase()}${moving === 'yes' ? ', moving' : ''}${marks === 'stay' ? ', unmarked' : ''}`}
      status={
        target === null ? 'Cleared!' : (
          <span className="inline-flex items-center gap-2">
            Find
            <span
              key={target.id}
              className="vt-tile-pop min-w-[2.2ch] rounded-lg px-2 py-0.5 text-center text-xl leading-tight"
              style={order === 'duo' ? { background: target.red ? '#C81E1E' : '#0F172A', color: '#fff' } : { background: 'var(--vt-primary)', color: 'var(--vt-primary-fg)' }}
            >
              {target.value}
            </span>
          </span>
        )
      }
      setup={
        <>
          <StageOption label="Grid" options={[{ id: 3, label: '3×3' }, { id: 4, label: '4×4' }, { id: 5, label: '5×5' }, { id: 6, label: '6×6' }]} value={size} onChange={(s) => reset({ s: s as NumberRushSize })} />
          <div>
            <StageOption label="Order" options={ORDERS} value={order} onChange={(o) => reset({ o })} />
            <p className="pt-1.5 text-sm font-semibold text-white/85">{ABOUT[order]}</p>
          </div>
          <StageMore>
            <StageOption label="Numbers move after every find" options={[{ id: 'no', label: 'No' }, { id: 'yes', label: 'Yes' }]} value={moving} onChange={setMoving} />
            <StageOption label="Found numbers" options={[{ id: 'fade', label: 'Fade out' }, { id: 'stay', label: 'Look the same' }]} value={marks} onChange={setMarks} />
          </StageMore>
        </>
      }
      revealDelayMs={700}
      result={
        target === null
          ? {
              kind: 'done',
              headline: `${seconds} seconds`,
              subtitle: misses === 0 ? 'Not a single miss.' : `Including ${misses} second${misses === 1 ? '' : 's'} for wrong taps.`,
              score: { value: finalMs, label: `${seconds}s`, better: 'low' },
              stats: [
                { label: 'Each number', value: `${(finalMs / 1000 / board.sequence.length).toFixed(2)}s` },
                { label: 'Hardest to find', value: slowest.value },
                { label: 'Misses', value: misses },
              ],
            }
          : null
      }
      onRestart={() => reset()}
    >
      <BoardThemePills options={NR_THEME_OPTIONS} value={skinId} onChange={setSkinId} compact label="Number Rush board style" />
      <div className="mx-auto w-full space-y-3" style={{ maxWidth: 'min(560px, var(--vt-board))' }}>
        <div className="flex items-center gap-3">
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-black/35" role="progressbar" aria-label="Numbers found" aria-valuenow={found} aria-valuemin={0} aria-valuemax={board.sequence.length}>
            <div className="h-full rounded-full bg-[var(--vt-primary)] transition-[width] duration-200" style={{ width: `${(found / board.sequence.length) * 100}%` }} />
          </div>
          <span className="min-w-[5.5rem] text-right text-sm font-bold tabular-nums text-white" aria-live="polite">{misses ? `+${misses}s for misses` : `${found} of ${board.sequence.length}`}</span>
        </div>
        <div className="grid gap-1.5 sm:gap-2.5" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }} onKeyDown={gridKeyDown(size)}>
          {board.tiles.map((t, i) => {
            const done = board.sequence.indexOf(t.id) < found;
            const shown = done && marks === 'fade';
            const wrong = missed?.id === t.id;
            const color = order === 'duo' ? (t.red ? '#fff' : pal.isDark ? '#E0F2FE' : '#0F172A') : pal.cellFg;
            return (
              <button
                key={i}
                type="button"
                data-cell={i}
                aria-label={`${order === 'duo' ? (t.red ? 'Red ' : 'Black ') : ''}${t.value}${done ? ', found' : ''}`}
                // The finger landing is the answer: waiting for it to lift would cost a tenth of a second
                onPointerDown={() => tap(t.id)}
                onClick={(e) => e.detail === 0 && tap(t.id)}
                style={{
                  backgroundColor: shown ? pal.doneBg : order === 'duo' && t.red ? '#C81E1E' : pal.cellBg,
                  borderColor: wrong ? '#FACC15' : shown ? pal.doneBorder : order === 'duo' && t.red ? '#FCA5A5' : pal.cellBorder,
                  color: shown ? pal.doneFg : color,
                }}
                className={cn(
                  'vt-cq flex aspect-square touch-none items-center justify-center rounded-2xl border-[3px] transition-[transform,opacity] duration-150 active:scale-90 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white',
                  shown && 'scale-90 opacity-30',
                )}
              >
                <span key={wrong ? `w${missed.n}` : `${t.id}`} className={cn('font-display text-[46cqw] font-extrabold tabular-nums leading-none', wrong && 'vt-no', moving === 'yes' && !done && 'vt-tile-pop')}>{t.value}</span>
              </button>
            );
          })}
        </div>
      </div>
    </GameScreen>
  );
};
