import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { audioManager } from '@vinodam/audio';
import { resolveStraightLineCells, wordOnLine, type WordHuntAction, type WordHuntState } from '@vinodam/game-word-hunt';
import { cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { DuelTable, gridKeyDown } from './DuelTable';
import { RaceBar, raceTones } from './RaceBar';

type WordThemeId = 'classic' | 'parchment' | 'midnight' | 'emerald' | 'rose' | 'blocks' | 'cabinet';

const WORD_THEMES: Record<
  WordThemeId,
  {
    label: string;
    swatch: string;
    isDark: boolean;
    frameBg: string;
    frameBorder: string;
    cellBg: string;
    cellBorder: string;
    cellFg: string;
    startBg: string;
    startFg: string;
    previewBg: string;
    previewFg: string;
    foundBg: string;
    foundBorder: string;
    foundFg: string;
  }
> = {
  classic: {
    label: 'Paper',
    swatch: '#FFFFFF',
    isDark: false,
    frameBg: '#F8FAFC',
    frameBorder: '#CBD5E1',
    cellBg: '#FFFFFF',
    cellBorder: '#E2E8F0',
    cellFg: '#0F172A',
    startBg: '#4F46E5',
    startFg: '#FFFFFF',
    previewBg: '#FDE68A',
    previewFg: '#451A03',
    foundBg: '#BBF7D0',
    foundBorder: '#16A34A',
    foundFg: '#14532D',
  },
  parchment: {
    label: 'Warm',
    swatch: '#FDE68A',
    isDark: false,
    frameBg: '#FEF3C7',
    frameBorder: '#92400E',
    cellBg: '#FFFBEB',
    cellBorder: '#E7D5B4',
    cellFg: '#451A03',
    startBg: '#B45309',
    startFg: '#FFFFFF',
    previewBg: '#FDBA74',
    previewFg: '#431407',
    foundBg: '#86EFAC',
    foundBorder: '#15803D',
    foundFg: '#052E16',
  },
  midnight: {
    label: 'Midnight',
    swatch: '#0F172A',
    isDark: true,
    frameBg: '#0F172A',
    frameBorder: '#38BDF8',
    cellBg: '#1E293B',
    cellBorder: '#334155',
    cellFg: '#F8FAFC',
    startBg: '#38BDF8',
    startFg: '#020617',
    previewBg: '#7C3AED',
    previewFg: '#FFFFFF',
    foundBg: '#065F46',
    foundBorder: '#34D399',
    foundFg: '#ECFDF5',
  },
  emerald: {
    label: 'Emerald',
    swatch: '#166534',
    isDark: false,
    frameBg: '#DCFCE7',
    frameBorder: '#166534',
    cellBg: '#F0FDF4',
    cellBorder: '#BBF7D0',
    cellFg: '#052E16',
    startBg: '#15803D',
    startFg: '#FFFFFF',
    previewBg: '#FDE047',
    previewFg: '#422006',
    foundBg: '#2DD4BF',
    foundBorder: '#0F766E',
    foundFg: '#042F2E',
  },
  rose: {
    label: 'Rose',
    swatch: '#EC4899',
    isDark: false,
    frameBg: '#FCE7F3',
    frameBorder: '#9D174D',
    cellBg: '#FFF1F2',
    cellBorder: '#FBCFE8',
    cellFg: '#500724',
    startBg: '#DB2777',
    startFg: '#FFFFFF',
    previewBg: '#C4B5FD',
    previewFg: '#2E1065',
    foundBg: '#A7F3D0',
    foundBorder: '#059669',
    foundFg: '#064E3B',
  },
  blocks: {
    label: 'Blocks', swatch: '#5DAE38', isDark: false, frameBg: '#F6EEDC', frameBorder: '#6E4522', cellBg: '#F6EEDC', cellBorder: '#DCC9A2', cellFg: '#2A1D12', startBg: '#1F5FA8', startFg: '#FFFFFF',
    previewBg: '#FFDF6B', previewFg: '#2A1D12', foundBg: '#A9DB74', foundBorder: '#33691E', foundFg: '#1D3A0B',
  },
  cabinet: {
    label: 'Arcade', swatch: '#7B2CFF', isDark: true, frameBg: '#0B0720', frameBorder: '#7B2CFF', cellBg: '#150D38', cellBorder: '#2B1C66', cellFg: '#FFFDE8', startBg: '#FF2E88', startFg: '#FFFFFF',
    previewBg: '#FFE14A', previewFg: '#1C1600', foundBg: '#0E5C34', foundBorder: '#2BE07A', foundFg: '#D9FFE8',
  },
};

const WORD_THEME_IDS = Object.keys(WORD_THEMES) as WordThemeId[];
const WORD_THEME_OPTIONS = WORD_THEME_IDS.map((id) => ({
  id,
  label: WORD_THEMES[id].label,
  swatch: WORD_THEMES[id].swatch,
  isDark: WORD_THEMES[id].isDark,
}));

export interface WordHuntGameViewProps {
  state: WordHuntState;
  playerName: (id: string) => string;
  myPlayerId: string;
  canAct: boolean;
  onAction: (action: WordHuntAction) => void;
  /** A square to point at */
  hint?: number | null;
  tools?: React.ReactNode;
}

export const WordHuntGameView: React.FC<WordHuntGameViewProps> = ({ state, playerName, myPlayerId, canAct, onAction, hint = null, tools }) => {
  const [themeId, setThemeId] = useBoardTheme<WordThemeId>('vt_wordhunt_theme_v1', WORD_THEME_IDS, 'classic');
  const pal = WORD_THEMES[themeId];
  const n = state.gridSize;
  const tones = raceTones(state.playerOrder, myPlayerId);
  const boardRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ from: number; id: number } | null>(null);
  const [picked, setPicked] = useState<{ from: number; to: number } | null>(null);
  const [miss, setMiss] = useState<number[] | null>(null);
  const prevFound = useRef(state.foundCount);

  useEffect(() => {
    if (state.foundCount > prevFound.current) audioManager.playSfx(state.completed ? 'winner' : 'word', 1 + (state.foundCount / state.words.length) * 0.3);
    prevFound.current = state.foundCount;
  }, [state.foundCount, state.completed, state.words.length]);
  useEffect(() => {
    if (!miss) return undefined;
    const t = setTimeout(() => setMiss(null), 380);
    return () => clearTimeout(t);
  }, [miss]);

  const line = picked ? resolveStraightLineCells(n, picked.from, picked.to) ?? [picked.from] : [];
  const spelled = line.map((i) => state.grid[i]).join('');

  const claim = (from: number, to: number) => {
    const cells = resolveStraightLineCells(n, from, to);
    setPicked(null);
    if (!cells || cells.length < 2) return;
    if (wordOnLine(state, cells)) onAction({ type: 'claim_word', startIdx: from, endIdx: to });
    else {
      audioManager.playSfx('error');
      setMiss(cells);
    }
  };
  /** The square under a point, or the nearest one when the finger strays off the edge */
  const cellAt = (e: React.PointerEvent) => {
    const r = boardRef.current!.getBoundingClientRect();
    const at = (v: number, from: number, span: number) => Math.max(0, Math.min(n - 1, Math.floor(((v - from) / span) * n)));
    return at(e.clientY, r.top, r.height) * n + at(e.clientX, r.left, r.width);
  };
  // Swipes are rarely perfectly straight, so pull the end onto the nearest of the eight directions
  const snap = (from: number, to: number): number => {
    const r0 = Math.floor(from / n);
    const c0 = from % n;
    const dr = Math.floor(to / n) - r0;
    const dc = (to % n) - c0;
    const angle = Math.round(Math.atan2(dr, dc) / (Math.PI / 4)) * (Math.PI / 4);
    const sr = Math.round(Math.sin(angle));
    const sc = Math.round(Math.cos(angle));
    let len = Math.max(Math.abs(dr), Math.abs(dc));
    const inside = (v: number) => v >= 0 && v < n;
    while (len > 0 && !(inside(r0 + sr * len) && inside(c0 + sc * len))) len--;
    return (r0 + sr * len) * n + c0 + sc * len;
  };
  const tap = (idx: number) => {
    if (!canAct) return;
    if (picked?.from === idx) setPicked(null);
    else if (picked && resolveStraightLineCells(n, picked.from, idx)) claim(picked.from, idx);
    else {
      audioManager.playSfx('letter');
      setPicked({ from: idx, to: idx });
    }
  };

  const capsule = (cells: ReadonlyArray<number>, colour: string, key: string, extra?: React.SVGProps<SVGLineElement>) => {
    const [a, b] = [cells[0]!, cells[cells.length - 1]!];
    return (
      <line key={key} x1={(a % n) + 0.5} y1={Math.floor(a / n) + 0.5} x2={(b % n) + 0.5 + (a === b ? 0.001 : 0)} y2={Math.floor(b / n) + 0.5} stroke={colour} strokeWidth="0.78" strokeLinecap="round" {...extra} />
    );
  };
  const top = Math.max(...Object.values(state.scores));

  return (
    <DuelTable
      skins={<BoardThemePills options={WORD_THEME_OPTIONS} value={themeId} onChange={setThemeId} compact label="Word Hunt board style" />}
      top={<RaceBar racers={state.playerOrder.map((id) => ({ id, name: playerName(id), tone: tones[id]!, value: state.scores[id] ?? 0, leading: top > 0 && state.scores[id] === top }))} />}
      board={
        <div className={cn('vt-cq rounded-2xl border-2 p-[2%] shadow-2xl', miss && 'vt-shake')} style={{ backgroundColor: pal.frameBg, borderColor: pal.frameBorder }}>
          <div
            ref={boardRef}
            role="group"
            aria-label="Letters"
            className="relative grid touch-none select-none"
            style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, fontSize: `${(state.language === 'en' ? 58 : 46) / n}cqw`, color: pal.cellFg }}
            onKeyDown={gridKeyDown(n)}
            onPointerDown={(e) => {
              if (!canAct) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { from: cellAt(e), id: e.pointerId };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || d.id !== e.pointerId) return;
              const to = snap(d.from, cellAt(e));
              if (to === (picked?.from === d.from ? picked.to : d.from)) return;
              audioManager.playSfx('letter', 1 + Math.abs(to - d.from) / (n * n));
              setPicked({ from: d.from, to });
            }}
            onPointerUp={(e) => {
              const d = drag.current;
              drag.current = null;
              if (!d) return;
              const to = snap(d.from, cellAt(e));
              if (to === d.from) tap(d.from);
              else claim(d.from, to);
            }}
            onPointerCancel={() => { drag.current = null; setPicked(null); }}
          >
            <svg viewBox={`0 0 ${n} ${n}`} className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
              {state.words.map((w) =>
                w.foundBy ? capsule(w.cells, tones[w.foundBy] ?? pal.foundBg, w.word, { className: 'vt-capsule', opacity: 0.5 })
                  // Words nobody found are shown once the time is up
                  : state.completed && w.cells.length > 0 ? capsule(w.cells, pal.cellFg, w.word, { opacity: 0.18 }) : null)}
              {hint !== null && <circle cx={(hint % n) + 0.5} cy={Math.floor(hint / n) + 0.5} r="0.42" fill="none" stroke="#F59E0B" strokeWidth="0.1" className="animate-pulse" />}
              {line.length > 0 && capsule(line, pal.startBg, 'now', { opacity: 0.55 })}
              {miss && capsule(miss, '#DC2626', 'miss', { opacity: 0.5 })}
            </svg>
            {state.grid.map((ch, idx) => (
              <button
                key={idx}
                type="button"
                data-cell={idx}
                tabIndex={idx === 0 ? 0 : -1}
                // Pointers are handled on the grid; a click without one comes from the keyboard
                onClick={(e) => e.detail === 0 && tap(idx)}
                aria-label={`${ch}, row ${Math.floor(idx / n) + 1}, column ${(idx % n) + 1}`}
                className="relative flex aspect-square items-center justify-center rounded-lg font-extrabold leading-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-current"
              >
                {ch}
              </button>
            ))}
          </div>
        </div>
      }
      me={null}
      note={spelled && <span className="vt-heading text-xl tracking-wide">{spelled}</span>}
      tools={tools}
      log={
        <ul className="vt-words flex flex-wrap justify-center gap-1.5" aria-label="Words to find">
          {state.words.map((w) => (
            <li
              key={w.word}
              className={cn('inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold', w.foundBy ? 'text-white line-through decoration-2' : 'bg-black/35 text-white')}
              style={w.foundBy ? { background: `color-mix(in srgb, ${tones[w.foundBy]} 45%, #0b1a1d)` } : undefined}
              title={w.foundBy ? `Found by ${playerName(w.foundBy)}` : undefined}
            >
              {w.foundBy && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
              {w.word}
              {w.foundBy && <span className="sr-only"> found by {playerName(w.foundBy)}</span>}
            </li>
          ))}
        </ul>
      }
    />
  );
};
