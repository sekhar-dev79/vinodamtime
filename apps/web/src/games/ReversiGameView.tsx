import React, { useEffect, useMemo, useRef } from 'react';
import { audioManager } from '@vinodam/audio';
import { countDiscs, reversiFlips, reversiMoves, reversiSide, type ReversiAction, type ReversiState } from '@vinodam/game-reversi';
import { cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { DuelTable, gridKeyDown, PlayerPlate } from './DuelTable';
import { ResignButton } from './ResignButton';

const SKINS = {
  felt: { label: 'Green felt', swatch: '#15795A', isDark: true, a: '#1A8763', b: '#14704F', line: '#0A3D2C', frame: '#2C1A0D' },
  ocean: { label: 'Ocean', swatch: '#1C5FA8', isDark: true, a: '#2470BF', b: '#1A5A9E', line: '#0B2F57', frame: '#0A1B30' },
  clay: { label: 'Clay', swatch: '#B4532E', isDark: true, a: '#C4623A', b: '#A84B28', line: '#5E2410', frame: '#371409' },
  slate: { label: 'Slate', swatch: '#4B5563', isDark: true, a: '#5B6676', b: '#495464', line: '#262D38', frame: '#12161D' },
  blocks: { label: 'Blocks', swatch: '#5DAE38', isDark: true, a: '#66B53E', b: '#549A31', line: '#2F5E17', frame: '#6E4522' },
  cabinet: { label: 'Arcade', swatch: '#7B2CFF', isDark: true, a: '#4527A0', b: '#35208A', line: '#150D38', frame: '#0B0720' },
} as const;
type SkinId = keyof typeof SKINS;
const SKIN_IDS = Object.keys(SKINS) as SkinId[];
const SKIN_OPTIONS = SKIN_IDS.map((id) => ({ id, label: SKINS[id].label, swatch: SKINS[id].swatch, isDark: SKINS[id].isDark }));

const Disc: React.FC<{ side: 0 | 1; className?: string }> = ({ side, className }) => (
  <span className={cn('vt-rv-disc', className)} data-side={side}><i /><i /></span>
);

export interface ReversiGameViewProps {
  state: ReversiState;
  playerName: (id: string) => string;
  myPlayerId?: string;
  canAct: boolean;
  botThinking?: boolean;
  hint?: ReversiAction | null;
  showMoves?: boolean;
  tools?: React.ReactNode;
  bare?: boolean;
  onAction: (action: ReversiAction) => void;
}

export const ReversiGameView: React.FC<ReversiGameViewProps> = ({ state, playerName, myPlayerId, canAct, botThinking = false, hint, showMoves = true, tools, bare = false, onAction }) => {
  const [skinId, setSkinId] = useBoardTheme<SkinId>('vt_reversi_board_v1', SKIN_IDS, 'felt');
  const skin = SKINS[skinId];
  const { size, cells, last } = state;
  const over = state.winnerPlayerId !== null || state.isDraw;
  const side = reversiSide(state, state.currentTurnPlayerId);
  const legal = useMemo(() => new Set(canAct && !over ? reversiMoves(cells, size, side) : []), [canAct, over, cells, size, side]);
  const flipped = useMemo(() => new Map((last?.flipped ?? []).map((i) => [i, Math.max(Math.abs(Math.floor(i / size) - Math.floor(last!.at / size)), Math.abs((i % size) - (last!.at % size)))])), [last, size]);

  const heard = useRef(state.moves);
  useEffect(() => {
    const fresh = state.moves > heard.current;
    heard.current = state.moves;
    if (!fresh || !state.last) return undefined;
    audioManager.playSfx('stone-place');
    // One click for each ring of discs that turns
    const rings = Math.max(0, ...[...flipped.values()]);
    const timers = Array.from({ length: rings }, (_, i) => setTimeout(() => audioManager.playSfx('stone-flip', 0.92 + i * 0.07), 150 + i * 85));
    return () => timers.forEach(clearTimeout);
  }, [state, flipped]);

  const plate = (who: 0 | 1, place: 'top' | 'me') => {
    const id = state.playerOrder[who];
    const live = !over && state.currentTurnPlayerId === id;
    const n = countDiscs(cells, who);
    return (
      <PlayerPlate
        place={place}
        name={playerName(id)}
        tone={who === 0 ? '#111816' : '#F4F1E4'}
        live={live}
        thinking={botThinking && live}
        badge={<span className="relative block h-9 w-9"><Disc side={who} /></span>}
        detail={state.passed === id ? 'Had no move and passed' : who === 0 ? 'Dark, moves first' : 'Light'}
        side={<span className="vt-heading text-3xl font-extrabold tabular-nums" aria-label={`${n} discs`}>{n}</span>}
      />
    );
  };
  const mine: 0 | 1 = myPlayerId && state.playerOrder[1] === myPlayerId ? 1 : 0;
  const dark = countDiscs(cells, 0);
  const light = countDiscs(cells, 1);
  const tap = (i: number) => {
    if (legal.has(i)) onAction({ type: 'place', at: i });
    else if (canAct && cells[i] === null) audioManager.playSfx('error');
  };

  return (
    <DuelTable
      skins={!bare && <BoardThemePills options={SKIN_OPTIONS} value={skinId} onChange={setSkinId} compact label="Board style" />}
      top={plate((1 - mine) as 0 | 1, 'top')}
      me={plate(mine, 'me')}
      note={over || bare ? '' : state.passed && canAct ? `${playerName(state.passed)} had no move, so it is your turn again` : ''}
      tools={!over && !bare && <>{tools}<ResignButton show={myPlayerId === undefined || state.playerOrder.includes(myPlayerId)} onResign={() => onAction({ type: 'resign' })} /></>}
      board={
        <div className="vt-rv-frame" style={{ background: skin.frame }}>
          <div className="vt-rv-bar" aria-hidden="true"><i style={{ width: `${(dark / Math.max(1, dark + light)) * 100}%` }} /></div>
          <div
            className="vt-rv-board"
            style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`, background: skin.line }}
            role="group"
            aria-label="Reversi board"
            onKeyDown={gridKeyDown(size)}
          >
            {cells.map((c, i) => {
              const turns = flipped.get(i);
              const can = legal.has(i);
              return (
                <button
                  key={i}
                  type="button"
                  data-cell={i}
                  onClick={() => tap(i)}
                  aria-label={`${String.fromCharCode(97 + (i % size))}${Math.floor(i / size) + 1}: ${c === null ? (can ? `free, turns ${reversiFlips(cells, size, i, side).length}` : 'free') : c === 0 ? 'dark' : 'light'}`}
                  className={cn('vt-rv-sq', last?.at === i && 'vt-rv-last', hint?.type === 'place' && hint.at === i && 'vt-rv-hint')}
                  style={{ background: (Math.floor(i / size) + i) % 2 ? skin.a : skin.b }}
                >
                  {c !== null && (
                    <span
                      key={turns !== undefined || last?.at === i ? `n${state.moves}` : 'still'}
                      className={cn('vt-rv-disc', turns !== undefined && 'vt-rv-turn', last?.at === i && 'vt-rv-drop')}
                      data-side={c}
                      style={turns !== undefined ? { animationDelay: `${70 + turns * 85}ms` } : undefined}
                    ><i /><i /></span>
                  )}
                  {can && showMoves && <span className="vt-rv-can" data-side={side} />}
                </button>
              );
            })}
          </div>
        </div>
      }
    />
  );
};
