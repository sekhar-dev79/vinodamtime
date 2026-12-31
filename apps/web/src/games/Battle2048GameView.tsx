import React, { useEffect, useRef, useState } from 'react';
import { audioManager } from '@vinodam/audio';
import type { Battle2048Action, Battle2048State, Dir2048 } from '@vinodam/game-battle-2048';
import { cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { DuelTable } from './DuelTable';
import { rebuildTiles, slideTiles, type SlidingTile } from './slideTiles';

type Theme2048Id = 'classic' | 'midnight' | 'ocean' | 'forest' | 'candy' | 'blocks' | 'cabinet';

const THEMES_2048: Record<
  Theme2048Id,
  {
    label: string;
    swatch: string;
    isDark: boolean;
    boardBg: string;
    hudBg: string;
    hudFg: string;
    tiles: Record<number, { bg: string; fg: string }>;
    fallback: { bg: string; fg: string };
  }
> = {
  classic: {
    label: 'Sand',
    swatch: '#BBADA0',
    isDark: false,
    boardBg: '#BBADA0',
    hudBg: '#BBADA0',
    hudFg: '#FFFFFF',
    tiles: {
      0: { bg: '#CDC1B4', fg: 'transparent' },
      2: { bg: '#EEE4DA', fg: '#4F463F' },
      4: { bg: '#EDE0C8', fg: '#4F463F' },
      8: { bg: '#F2B179', fg: '#FFFFFF' },
      16: { bg: '#F59563', fg: '#FFFFFF' },
      32: { bg: '#F67C5F', fg: '#FFFFFF' },
      64: { bg: '#F65E3B', fg: '#FFFFFF' },
      128: { bg: '#EDCF72', fg: '#FFFFFF' },
      256: { bg: '#EDCC61', fg: '#FFFFFF' },
      512: { bg: '#EDC850', fg: '#FFFFFF' },
      1024: { bg: '#EDC53F', fg: '#FFFFFF' },
      2048: { bg: '#EDC22E', fg: '#422006' },
    },
    fallback: { bg: '#3C3A32', fg: '#FFFFFF' },
  },
  midnight: {
    label: 'Neon',
    swatch: '#0F172A',
    isDark: true,
    boardBg: '#0F172A',
    hudBg: '#1E293B',
    hudFg: '#E2E8F0',
    tiles: {
      0: { bg: '#1E293B', fg: 'transparent' },
      2: { bg: '#334155', fg: '#F8FAFC' },
      4: { bg: '#1D4ED8', fg: '#EFF6FF' },
      8: { bg: '#0284C7', fg: '#FFFFFF' },
      16: { bg: '#0D9488', fg: '#FFFFFF' },
      32: { bg: '#7C3AED', fg: '#FFFFFF' },
      64: { bg: '#C026D3', fg: '#FFFFFF' },
      128: { bg: '#E11D48', fg: '#FFFFFF' },
      256: { bg: '#EA580C', fg: '#FFFFFF' },
      512: { bg: '#F59E0B', fg: '#0F172A' },
      1024: { bg: '#FACC15', fg: '#0F172A' },
      2048: { bg: '#38BDF8', fg: '#020617' },
    },
    fallback: { bg: '#F43F5E', fg: '#FFFFFF' },
  },
  ocean: {
    label: 'Ocean',
    swatch: '#0284C7',
    isDark: false,
    boardBg: '#0C4A6E',
    hudBg: '#075985',
    hudFg: '#FFFFFF',
    tiles: {
      0: { bg: '#164E63', fg: 'transparent' },
      2: { bg: '#E0F2FE', fg: '#0C4A6E' },
      4: { bg: '#BAE6FD', fg: '#0C4A6E' },
      8: { bg: '#7DD3FC', fg: '#082F49' },
      16: { bg: '#38BDF8', fg: '#082F49' },
      32: { bg: '#0EA5E9', fg: '#FFFFFF' },
      64: { bg: '#0284C7', fg: '#FFFFFF' },
      128: { bg: '#0D9488', fg: '#FFFFFF' },
      256: { bg: '#14B8A6', fg: '#042F2E' },
      512: { bg: '#2DD4BF', fg: '#042F2E' },
      1024: { bg: '#FACC15', fg: '#422006' },
      2048: { bg: '#F59E0B', fg: '#FFFFFF' },
    },
    fallback: { bg: '#0F172A', fg: '#FFFFFF' },
  },
  forest: {
    label: 'Forest',
    swatch: '#166534',
    isDark: true,
    boardBg: '#052E16',
    hudBg: '#14532D',
    hudFg: '#ECFDF5',
    tiles: {
      0: { bg: '#0B3D20', fg: 'transparent' },
      2: { bg: '#DCFCE7', fg: '#052E16' },
      4: { bg: '#BBF7D0', fg: '#052E16' },
      8: { bg: '#4ADE80', fg: '#052E16' },
      16: { bg: '#22C55E', fg: '#052E16' },
      32: { bg: '#16A34A', fg: '#FFFFFF' },
      64: { bg: '#15803D', fg: '#FFFFFF' },
      128: { bg: '#CA8A04', fg: '#FFFFFF' },
      256: { bg: '#EAB308', fg: '#422006' },
      512: { bg: '#FACC15', fg: '#422006' },
      1024: { bg: '#FB923C', fg: '#431407' },
      2048: { bg: '#F97316', fg: '#FFFFFF' },
    },
    fallback: { bg: '#D97706', fg: '#FFFFFF' },
  },
  candy: {
    label: 'Candy',
    swatch: '#EC4899',
    isDark: false,
    boardBg: '#831843',
    hudBg: '#9D174D',
    hudFg: '#FFFFFF',
    tiles: {
      0: { bg: '#A21CAF', fg: 'transparent' },
      2: { bg: '#FCE7F3', fg: '#831843' },
      4: { bg: '#FBCFE8', fg: '#831843' },
      8: { bg: '#F9A8D4', fg: '#500724' },
      16: { bg: '#F472B6', fg: '#FFFFFF' },
      32: { bg: '#EC4899', fg: '#FFFFFF' },
      64: { bg: '#A855F7', fg: '#FFFFFF' },
      128: { bg: '#7C3AED', fg: '#FFFFFF' },
      256: { bg: '#38BDF8', fg: '#082F49' },
      512: { bg: '#22D3EE', fg: '#083344' },
      1024: { bg: '#FDE047', fg: '#422006' },
      2048: { bg: '#FACC15', fg: '#422006' },
    },
    fallback: { bg: '#4C1D95', fg: '#FFFFFF' },
  },
  blocks: {
    label: 'Blocks', swatch: '#5DAE38', isDark: false, boardBg: '#6E4522', hudBg: '#4A2D12', hudFg: '#FFFFFF',
    tiles: { 0: { bg: '#8A5C33', fg: 'transparent' }, 2: { bg: '#F6EEDC', fg: '#2A1D12' }, 4: { bg: '#DDF3C8', fg: '#1D3A0B' }, 8: { bg: '#A9DB74', fg: '#1D3A0B' }, 16: { bg: '#5DAE38', fg: '#FFFFFF' }, 32: { bg: '#3C7FD0', fg: '#FFFFFF' }, 64: { bg: '#2A9D93', fg: '#FFFFFF' }, 128: { bg: '#EDB52B', fg: '#2A1D12' }, 256: { bg: '#DD7220', fg: '#FFFFFF' }, 512: { bg: '#D8402B', fg: '#FFFFFF' }, 1024: { bg: '#7F57C2', fg: '#FFFFFF' }, 2048: { bg: '#35D6E6', fg: '#04262B' }, },
    fallback: { bg: '#1E1B18', fg: '#FFFFFF' },
  },
  cabinet: {
    label: 'Arcade', swatch: '#7B2CFF', isDark: true, boardBg: '#0B0720', hudBg: '#1E1549', hudFg: '#FFE14A',
    tiles: { 0: { bg: '#1A1140', fg: 'transparent' }, 2: { bg: '#3A2C78', fg: '#FFFDE8' }, 4: { bg: '#4B1FB0', fg: '#FFFDE8' }, 8: { bg: '#7B2CFF', fg: '#FFFFFF' }, 16: { bg: '#C22CD8', fg: '#FFFFFF' }, 32: { bg: '#FF2E88', fg: '#FFFFFF' }, 64: { bg: '#FF3D5E', fg: '#FFFFFF' }, 128: { bg: '#FF8E2B', fg: '#2B1200' }, 256: { bg: '#FFE14A', fg: '#2B2200' }, 512: { bg: '#2BE07A', fg: '#04240F' }, 1024: { bg: '#22D8D0', fg: '#032625' }, 2048: { bg: '#FFFFFF', fg: '#3A1391' }, },
    fallback: { bg: '#7DE6FF', fg: '#04262B' },
  },
};

const THEME_2048_IDS = Object.keys(THEMES_2048) as Theme2048Id[];
const THEME_2048_OPTIONS = THEME_2048_IDS.map((id) => ({
  id,
  label: THEMES_2048[id].label,
  swatch: THEMES_2048[id].swatch,
  isDark: THEMES_2048[id].isDark,
}));

const KEY_DIR: Record<string, Dir2048> = { ArrowUp: 'U', w: 'U', ArrowDown: 'D', s: 'D', ArrowLeft: 'L', a: 'L', ArrowRight: 'R', d: 'R' };
const ARROW: Record<Dir2048, string> = { U: 'M50 78V24M28 46l22-22 22 22', D: 'M50 22v54M28 54l22 22 22-22', L: 'M78 50H24M46 28 24 50l22 22', R: 'M22 50h54M54 28l22 22-22 22' };

export interface Battle2048GameViewProps {
  state: Battle2048State;
  myPlayerId: string;
  playerName: (id: string) => string;
  canAct: boolean;
  onAction: (action: Battle2048Action) => void;
  hint?: Dir2048 | null;
  tools?: React.ReactNode;
  /** Shown over the board, e.g. when the goal is reached */
  overlay?: React.ReactNode;
  best?: number;
}

export const Battle2048GameView: React.FC<Battle2048GameViewProps> = ({ state, myPlayerId, playerName, canAct, onAction, hint, tools, overlay, best }) => {
  const [themeId, setThemeId] = useBoardTheme<Theme2048Id>('vt_2048_theme_v1', THEME_2048_IDS, 'classic');
  const pal = THEMES_2048[themeId];
  const n = state.size;
  const cell = 100 / n;
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const mine = state.boards[myPlayerId] ?? state.boards[state.playerOrder[0]!]!;
  const code = mine.grid.join();
  const [slide, setSlide] = useState<{ code: string; tiles: SlidingTile[] }>(() => ({ code, tiles: rebuildTiles(mine.grid) }));
  if (slide.code !== code) setSlide({ code, tiles: slideTiles(slide.tiles, mine.grid) });

  const prev = useRef({ score: mine.score, moves: mine.moves, max: mine.maxTile });
  const [gain, setGain] = useState<{ n: number; at: number } | null>(null);
  useEffect(() => {
    const was = prev.current;
    prev.current = { score: mine.score, moves: mine.moves, max: mine.maxTile };
    if (mine.moves <= was.moves) {
      setGain(null);
      return undefined;
    }
    const n2 = mine.score - was.score;
    if (n2 > 0) setGain({ n: n2, at: mine.moves });
    // Heard when the tiles have arrived
    const t = setTimeout(() => {
      if (mine.reachedTarget) audioManager.playSfx('winner');
      else if (n2 > 0) audioManager.playSfx('tile-merge', 0.8 + Math.min(1, Math.log2(n2) / 11));
      else audioManager.playSfx('tile-slide');
    }, 90);
    return () => clearTimeout(t);
  }, [mine.moves, mine.score, mine.reachedTarget, mine.maxTile]);

  const go = (dir: Dir2048) => {
    if (!canAct || mine.done || !state.boards[myPlayerId]) return;
    audioManager.playSfx('swipe');
    onAction({ type: 'move', dir });
  };
  const goRef = useRef(go);
  goRef.current = go;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const dir = KEY_DIR[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!dir || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      goRef.current(dir);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const tileOf = (v: number) => pal.tiles[v] ?? pal.fallback;
  const rivals = state.playerOrder.filter((id) => id !== myPlayerId).sort((a, b) => state.boards[b]!.score - state.boards[a]!.score);
  const box = 'relative min-w-0 flex-1 rounded-xl px-2 py-1.5 text-center';

  return (
    <DuelTable
      skins={<BoardThemePills options={THEME_2048_OPTIONS} value={themeId} onChange={setThemeId} compact label="2048 board style" />}
      top={
        <div className="flex gap-2" style={{ color: pal.hudFg }}>
          {([['Score', mine.score.toLocaleString()], state.targetTile ? ['Goal', state.targetTile] : ['Biggest', mine.maxTile], ...(best ? [['Best', Math.max(best, mine.score).toLocaleString()]] : [])] as const).map(([label, value], i) => (
            <div key={label} className={box} style={{ backgroundColor: pal.hudBg }}>
              <span className="block text-xs font-bold">{label}</span>
              <span className="font-display text-xl font-extrabold leading-tight tabular-nums">{value}</span>
              {i === 0 && gain && <span key={gain.at} className="vt-gain">+{gain.n}</span>}
            </div>
          ))}
        </div>
      }
      board={
        <div
          onPointerDown={(e) => {
            swipe.current = { x: e.clientX, y: e.clientY };
            if (!(e.target as Element).closest('button')) e.currentTarget.setPointerCapture(e.pointerId);
          }}
          // Fires as soon as the swipe is clear, not on release, so the board feels attached to the finger
          onPointerMove={(e) => {
            const s = swipe.current;
            if (!s) return;
            const dx = e.clientX - s.x;
            const dy = e.clientY - s.y;
            if (Math.hypot(dx, dy) < 26) return;
            swipe.current = null;
            go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : dy > 0 ? 'D' : 'U');
          }}
          onPointerUp={() => { swipe.current = null; }}
          onPointerCancel={() => { swipe.current = null; }}
          style={{ backgroundColor: pal.boardBg }}
          className="vt-cq relative aspect-square cursor-grab touch-none select-none rounded-2xl p-[1.6%] shadow-2xl active:cursor-grabbing"
        >
          <div className="relative h-full w-full" role="img" aria-label={`Score ${mine.score}. ${Array.from({ length: n }, (_, r) => `Row ${r + 1}: ${mine.grid.slice(r * n, r * n + n).map((v) => v || 'empty').join(', ')}`).join('. ')}`}>
            <div className="grid h-full w-full" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
              {mine.grid.map((_, i) => (
                <div key={i} className="p-[6%]"><div className="h-full w-full rounded-xl" style={{ backgroundColor: tileOf(0).bg }} /></div>
              ))}
            </div>
            {slide.tiles.map((tile) => {
              const look = tileOf(tile.val);
              const digits = String(tile.val).length;
              return (
                <div
                  key={tile.id}
                  className="vt-2048-tile"
                  style={{ width: `${cell}%`, height: `${cell}%`, padding: `${cell * 0.06}%`, transform: `translate(${(tile.idx % n) * 100}%, ${Math.floor(tile.idx / n) * 100}%)`, zIndex: tile.ghost ? 1 : 2 }}
                >
                  <div
                    style={{ backgroundColor: look.bg, color: look.fg, fontSize: `${(digits > 4 ? 25 : digits > 3 ? 31 : digits > 2 ? 38 : 47) / n}cqw` }}
                    className={cn('vt-slab flex h-full w-full items-center justify-center rounded-xl font-display font-extrabold leading-none tabular-nums', tile.born && `vt-2048-${tile.born}`)}
                  >
                    {tile.val}
                  </div>
                </div>
              );
            })}
            {hint && <svg viewBox="0 0 100 100" className="vt-tile-pop pointer-events-none absolute inset-[30%] z-10 h-[40%] w-[40%]" aria-hidden="true"><circle cx="50" cy="50" r="48" fill="#0009" /><path d={ARROW[hint]} fill="none" stroke="#FFD166" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" /></svg>}
          </div>
          {overlay && <div className="absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-black/60 p-4">{overlay}</div>}
        </div>
      }
      me={
        rivals.length > 0 && (
          <ul className="flex justify-center gap-3 overflow-x-auto">
            {rivals.map((id) => {
              const b = state.boards[id]!;
              return (
                <li key={id} className="flex shrink-0 items-center gap-2 rounded-xl bg-black/35 p-1.5 pr-3">
                  <div className="grid w-[72px] shrink-0 gap-[2px] rounded-md p-[3px]" style={{ gridTemplateColumns: `repeat(${n}, 1fr)`, backgroundColor: pal.boardBg }} aria-hidden="true">
                    {b.grid.map((v, i) => <span key={i} className="flex aspect-square items-center justify-center rounded-[3px]" style={{ backgroundColor: tileOf(v).bg }} />)}
                  </div>
                  <p className="text-sm font-bold leading-tight text-white">
                    <span className="block max-w-[7rem] truncate">{playerName(id)}</span>
                    <span className={cn('block font-display text-lg tabular-nums', b.score > mine.score && 'text-[var(--vt-accent)]')}>{b.score.toLocaleString()}</span>
                    <span className="block text-white/85">{b.done && !b.reachedTarget ? 'Board full' : `Biggest ${b.maxTile}`}</span>
                  </p>
                </li>
              );
            })}
          </ul>
        )
      }
      note={mine.done && !mine.reachedTarget && !state.completed ? 'Your board is full. The others play on.' : null}
      tools={tools}
    />
  );
};
