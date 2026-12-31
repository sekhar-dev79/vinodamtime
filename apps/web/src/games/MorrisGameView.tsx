import React, { useEffect, useMemo, useRef, useState } from 'react';
import { audioManager } from '@vinodam/audio';
import { canFly, menOnBoard, MORRIS_BOARDS, morrisSide, morrisSteps, takeable, type MorrisAction, type MorrisState } from '@vinodam/game-morris';
import { cn } from '@vinodam/ui';
import { BoardThemePills, useBoardTheme } from '../components/BoardThemePills';
import { DuelTable, PlayerPlate } from './DuelTable';
import { ResignButton } from './ResignButton';

const SKINS = {
  stone: { label: 'Old stone', swatch: '#8F8878', isDark: true, bg: ['#9C9585', '#6B6557'], line: '#2E2A22', glint: 'rgba(255,255,255,0.22)', frame: '#4B463B' },
  walnut: { label: 'Walnut', swatch: '#7A4A26', isDark: true, bg: ['#A56C3C', '#6B3D1C'], line: '#2B1406', glint: 'rgba(255,226,180,0.28)', frame: '#3F210D' },
  parchment: { label: 'Parchment', swatch: '#E9D7AE', isDark: false, bg: ['#F4E7C6', '#DCC38C'], line: '#5C3D16', glint: 'rgba(255,255,255,0.5)', frame: '#8D672F' },
  night: { label: 'Night', swatch: '#1E2A4A', isDark: true, bg: ['#26345C', '#121A33'], line: '#8FB4FF', glint: 'rgba(143,180,255,0.18)', frame: '#0A1022' },
  blocks: { label: 'Blocks', swatch: '#5DAE38', isDark: false, bg: ['#8CCB5C', '#5B9A38'], line: '#3E230E', glint: 'rgba(255,255,255,0.35)', frame: '#6E4522' },
  cabinet: { label: 'Arcade', swatch: '#7B2CFF', isDark: true, bg: ['#2B1C66', '#120B2E'], line: '#FFE14A', glint: 'rgba(255,225,74,0.2)', frame: '#0B0720' },
} as const;
type SkinId = keyof typeof SKINS;
const SKIN_IDS = Object.keys(SKINS) as SkinId[];
const SKIN_OPTIONS = SKIN_IDS.map((id) => ({ id, label: SKINS[id].label, swatch: SKINS[id].swatch, isDark: SKINS[id].isDark }));
const TONES = ['#F6E9CB', '#232A36'] as const;

/** A turned disc of bone or slate, drawn in the board's own units */
const Man: React.FC<{ side: 0 | 1; r?: number }> = ({ side, r = 0.36 }) => (
  <>
    <ellipse cx={0.03} cy={0.07} rx={r} ry={r} fill="rgba(0,0,0,0.38)" />
    <circle r={r} fill={`url(#man${side})`} stroke={side ? '#0A0E15' : '#A98B52'} strokeWidth={0.03} />
    <circle r={r * 0.66} fill="none" stroke={side ? 'rgba(255,255,255,0.16)' : 'rgba(120,86,32,0.4)'} strokeWidth={0.03} />
    <path d={`M${-r * 0.62} ${-r * 0.36} A${r * 0.74} ${r * 0.74} 0 0 1 ${r * 0.1} ${-r * 0.72}`} fill="none" stroke={side ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.9)'} strokeWidth={0.05} strokeLinecap="round" />
  </>
);

export interface MorrisGameViewProps {
  state: MorrisState;
  playerName: (id: string) => string;
  /** Leave out when both players share the device */
  myPlayerId?: string;
  canAct: boolean;
  botThinking?: boolean;
  hint?: MorrisAction | null;
  tools?: React.ReactNode;
  /** The lesson has its own controls */
  bare?: boolean;
  onAction: (action: MorrisAction) => void;
}

export const MorrisGameView: React.FC<MorrisGameViewProps> = ({ state, playerName, myPlayerId, canAct, botThinking = false, hint, tools, bare = false, onAction }) => {
  const [skinId, setSkinId] = useBoardTheme<SkinId>('vt_morris_board_v1', SKIN_IDS, 'stone');
  const skin = SKINS[skinId];
  const b = MORRIS_BOARDS[state.board];
  const over = state.winnerPlayerId !== null || state.isDraw;
  const side = morrisSide(state, state.currentTurnPlayerId);
  const [picked, setPicked] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ from: number; x: number; y: number } | null>(null);
  const grab = useRef<{ from: number; x: number; y: number; moved: boolean; was: boolean } | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const steps = useMemo(() => (canAct && !over && !state.taking ? morrisSteps(state, side) : []), [canAct, over, state, side]);
  const prey = useMemo(() => new Set(canAct && state.taking ? takeable(b, state.cells, (1 - side) as 0 | 1) : []), [canAct, state, b, side]);
  const placing = state.hand[side] > 0;
  const movable = new Set(steps.map((s) => s.from));
  const from = !placing && picked !== null && movable.has(picked) ? picked : null;
  const targets = new Set(placing ? steps.map((s) => s.to) : steps.filter((s) => s.from === from).map((s) => s.to));

  const heard = useRef(state);
  useEffect(() => {
    const was = heard.current;
    heard.current = state;
    setPicked(null);
    setDrag(null);
    if (!state.last || was.last === state.last || (state.moves < was.moves)) return;
    const { kind, mills } = state.last;
    audioManager.playSfx(kind === 'take' ? 'peg-take' : kind === 'place' || kind === 'fly' ? 'peg' : 'peg-slide', state.last.by === state.playerOrder[0] ? 1 : 0.9);
    if (mills.length > 0) setTimeout(() => audioManager.playSfx('mill'), 160);
  }, [state]);

  const tap = (i: number) => {
    if (!canAct || over) return;
    if (state.taking) {
      if (prey.has(i)) onAction({ type: 'take', at: i });
      else audioManager.playSfx('error');
    } else if (placing) {
      if (targets.has(i)) onAction({ type: 'place', to: i });
      else if (state.cells[i] !== null) audioManager.playSfx('error');
    } else if (from !== null && targets.has(i)) onAction({ type: 'move', from, to: i });
    else if (movable.has(i)) setPicked(i === from ? null : i);
    else {
      if (state.cells[i] === side) audioManager.playSfx('error');
      setPicked(null);
    }
  };
  const toBoard = (e: React.PointerEvent) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 7.4 - 0.7, y: ((e.clientY - r.top) / r.height) * 7.4 - 0.7 };
  };
  const onPointerDown = (e: React.PointerEvent, i: number) => {
    if (placing || state.taking || !movable.has(i)) return;
    audioManager.unlock();
    svg.current!.setPointerCapture(e.pointerId);
    const p = toBoard(e);
    grab.current = { from: i, ...p, moved: false, was: from === i };
    if (from !== i) audioManager.playSfx('pick');
    setPicked(i);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const g = grab.current;
    if (!g) return;
    const p = toBoard(e);
    if (!g.moved && Math.hypot(p.x - g.x, p.y - g.y) < 0.18) return;
    g.moved = true;
    setDrag({ from: g.from, ...p });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const g = grab.current;
    grab.current = null;
    setDrag(null);
    if (!g) return;
    if (!g.moved) {
      if (g.was) setPicked(null);
      return;
    }
    const p = toBoard(e);
    const to = steps.filter((s) => s.from === g.from).find((s) => Math.hypot(b.points[s.to]![0] - p.x, b.points[s.to]![1] - p.y) < 0.75);
    if (to) onAction({ type: 'move', from: g.from, to: to.to });
  };

  const last = state.last;
  const glow = last && last.mills.length > 0 ? last.mills : [];
  const hintAt = hint ? (hint.type === 'take' ? [hint.at] : hint.type === 'move' ? [hint.from, hint.to] : hint.type === 'place' ? [hint.to] : []) : [];

  const plate = (who: 0 | 1, place: 'top' | 'me') => {
    const id = state.playerOrder[who];
    const live = !over && state.currentTurnPlayerId === id;
    return (
      <PlayerPlate
        place={place}
        name={playerName(id)}
        tone={TONES[who]}
        live={live}
        thinking={botThinking && live}
        badge={<svg viewBox="-0.5 -0.5 1 1" className="h-8 w-8"><Man side={who} r={0.4} /></svg>}
        detail={
          <span className="flex items-center gap-[2px]" aria-label={`${state.hand[who]} men to put down, ${state.lost[1 - who]} taken`}>
            {state.hand[who] > 0
              ? Array.from({ length: state.hand[who] }, (_, i) => <span key={i} className="-mr-1 h-4 w-4 rounded-full border border-black/50" style={{ background: TONES[who] }} />)
              : canFly(state, who) ? 'May fly to any point' : `Has taken ${state.lost[1 - who]}`}
          </span>
        }
        side={<span className="vt-heading text-2xl font-extrabold tabular-nums" aria-label="Men left">{state.hand[who] + menOnBoard(state.cells, who)}</span>}
      />
    );
  };
  const mine: 0 | 1 = myPlayerId && state.playerOrder[1] === myPlayerId ? 1 : 0;

  return (
    <DuelTable
      skins={!bare && <BoardThemePills options={SKIN_OPTIONS} value={skinId} onChange={setSkinId} compact label="Board style" />}
      top={plate((1 - mine) as 0 | 1, 'top')}
      me={plate(mine, 'me')}
      note={
        over || bare ? ''
        : state.taking ? (canAct ? 'A mill! Tap the man you want to take' : `${playerName(state.currentTurnPlayerId)} takes a man`)
        : canAct ? (placing ? 'Put a man on any free point' : from === null ? 'Choose a man to move' : 'Now choose where it goes') : ''
      }
      tools={!over && !bare && <>{tools}<ResignButton show={myPlayerId === undefined || state.playerOrder.includes(myPlayerId)} onResign={() => onAction({ type: 'resign' })} /></>}
      board={
        <svg
          ref={svg}
          viewBox="-0.7 -0.7 7.4 7.4"
          className="block aspect-square w-full touch-none select-none rounded-2xl shadow-2xl"
          role="group"
          aria-label={`${b.name} morris board`}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => { grab.current = null; setDrag(null); }}
        >
          <defs>
            <radialGradient id="morrisBg" cx="38%" cy="28%" r="90%"><stop offset="0" stopColor={skin.bg[0]} /><stop offset="1" stopColor={skin.bg[1]} /></radialGradient>
            <radialGradient id="man0" cx="36%" cy="30%" r="80%"><stop offset="0" stopColor="#FFFBEF" /><stop offset="0.55" stopColor="#F0DDB2" /><stop offset="1" stopColor="#B99654" /></radialGradient>
            <radialGradient id="man1" cx="36%" cy="30%" r="80%"><stop offset="0" stopColor="#5B6678" /><stop offset="0.55" stopColor="#262E3C" /><stop offset="1" stopColor="#0C1119" /></radialGradient>
          </defs>
          <rect x="-0.7" y="-0.7" width="7.4" height="7.4" rx="0.35" fill={skin.frame} />
          <rect x="-0.52" y="-0.52" width="7.04" height="7.04" rx="0.24" fill="url(#morrisBg)" />
          {/* Every line is cut twice, a dark groove and the light on its lower edge */}
          {([[skin.glint, 0.035], [skin.line, 0]] as const).map(([stroke, off]) => (
            <g key={stroke} stroke={stroke} strokeWidth={0.075} strokeLinecap="round" transform={`translate(${off} ${off})`}>
              {b.points.flatMap(([x, y], i) => b.neighbours[i]!.filter((n) => n > i).map((n) => <line key={`${i}-${n}`} x1={x} y1={y} x2={b.points[n]![0]} y2={b.points[n]![1]} />))}
            </g>
          ))}
          {glow.map((m) => (
            <line key={`${m.join()}-${state.moves}`} className="vt-mill-glow" x1={b.points[m[0]!]![0]} y1={b.points[m[0]!]![1]} x2={b.points[m[2]!]![0]} y2={b.points[m[2]!]![1]} stroke="var(--vt-primary)" strokeWidth={0.2} strokeLinecap="round" />
          ))}
          {b.points.map(([x, y], i) => {
            const man = state.cells[i] ?? null;
            const landed = last && last.to === i && last.kind !== 'take';
            const glide = landed && last.from !== null ? b.points[last.from]! : null;
            const held = drag?.from === i;
            const target = targets.has(i);
            return (
              <g
                key={i}
                transform={`translate(${held ? drag.x : x} ${held ? drag.y : y})`}
                role="button"
                tabIndex={canAct ? 0 : -1}
                aria-label={`Point ${i + 1}: ${man === null ? 'empty' : man === 0 ? 'light man' : 'dark man'}${prey.has(i) ? ', can be taken' : target ? ', can go here' : movable.has(i) ? ', can move' : ''}`}
                className="vt-point"
                style={held ? { pointerEvents: 'none' } : undefined}
                onPointerDown={(e) => onPointerDown(e, i)}
                onClick={() => { if (!(movable.has(i) && !placing && !state.taking)) tap(i); }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(i); } }}
              >
                <circle r={0.5} fill="transparent" />
                <circle r={0.5} className="vt-point-ring" fill="none" stroke="#fff" strokeWidth={0.06} />
                <circle r={0.12} fill={skin.line} />
                {target && man === null && <circle r={placing ? 0.17 : 0.24} className="vt-point-target" fill="var(--vt-primary)" />}
                {man !== null && (
                  <g key={landed ? `m${state.moves}` : 'still'} className={cn(landed && (glide ? 'vt-man-glide' : 'vt-man-drop'))} style={glide ? ({ '--gx': `${glide[0] - x}px`, '--gy': `${glide[1] - y}px` } as React.CSSProperties) : undefined}>
                    <g transform={from === i ? 'scale(1.14)' : undefined}><Man side={man} /></g>
                  </g>
                )}
                {last?.kind === 'take' && last.to === i && man === null && <g key={`t${state.moves}`} className="vt-man-gone"><Man side={(1 - morrisSide(state, last.by)) as 0 | 1} /></g>}
                {from === i && <circle r={0.46} fill="none" stroke="var(--vt-primary)" strokeWidth={0.07} />}
                {prey.has(i) && <circle r={0.46} fill="none" stroke="#FF6B5E" strokeWidth={0.09} className="vt-point-target" />}
                {hintAt.includes(i) && <circle r={0.52} fill="none" stroke="#FCD34D" strokeWidth={0.08} strokeDasharray="0.2 0.12" />}
              </g>
            );
          })}
        </svg>
      }
    />
  );
};
