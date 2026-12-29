import React from 'react';
import {
  getLudoGeometry,
  getRadialCellPos,
  getRadialOuterTrackPos,
  getRadialSafeSquares,
  getRadialYardCenter,
  LUDO_HOME_COLUMNS,
  LUDO_SAFE_SQUARES,
  LUDO_TRACK_COORDS,
  type LudoColor,
  type LudoState,
} from '@vinodam/game-ludo';
import { seatIndex, YARD_SLOT_OFFSET } from './geometry';
import type { LudoTheme, LudoTokenStyle } from './themes';

export type LudoPalette = Record<LudoColor, LudoTokenStyle>;

interface ArtProps {
  theme: LudoTheme;
  palette: LudoPalette;
  turnDeg: number;
  /** Yards of these colours belong to somebody; the rest are dimmed */
  seated: ReadonlyArray<LudoColor>;
  activeColor: LudoColor | null;
}

const starPath = (cx: number, cy: number, r: number) =>
  `${Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    return `${i === 0 ? 'M' : 'L'}${cx + Math.cos(a) * rr} ${cy + Math.sin(a) * rr}`;
  }).join('')}Z`;

const QUARTERS = [
  { color: 'red', x: 0, y: 0, arrow: [0.5, 7.5, 0] },
  { color: 'green', x: 9, y: 0, arrow: [7.5, 0.5, 90] },
  { color: 'yellow', x: 9, y: 9, arrow: [14.5, 7.5, 180] },
  { color: 'blue', x: 0, y: 9, arrow: [7.5, 14.5, 270] },
] as const;
const START_SQUARE: Record<number, LudoColor> = { 0: 'red', 13: 'green', 26: 'yellow', 39: 'blue' };

/** The four-arm board. Drawn once per theme and turned as a whole, so every seat sees itself at the bottom. */
const CrossArt: React.FC<ArtProps> = ({ theme, palette, turnDeg, seated, activeColor }) => (
  <svg viewBox="0 0 15 15" className="h-full w-full" role="img" aria-label="Ludo board">
    <defs>
      <clipPath id="vt-ludo-clip">
        <rect width="15" height="15" rx="0.55" />
      </clipPath>
    </defs>
    <g transform={`rotate(${turnDeg} 7.5 7.5)`} clipPath="url(#vt-ludo-clip)">
      <rect width="15" height="15" fill={theme.boardBg} />
      {QUARTERS.map(({ color, x, y }) => {
        const pal = palette[color];
        const taken = seated.includes(color);
        const active = activeColor === color;
        return (
          <g key={color} opacity={taken ? 1 : 0.42}>
            <rect x={x} y={y} width="6" height="6" fill={pal.bg} />
            {active && <rect x={x + 0.14} y={y + 0.14} width="5.72" height="5.72" rx="0.3" fill="none" stroke="#fff" strokeWidth="0.26" className="vt-ludo-yard-live" />}
            <rect x={x + 0.95} y={y + 1.03} width="4.1" height="4.1" rx="0.85" fill="rgba(0,0,0,0.22)" />
            <rect x={x + 0.95} y={y + 0.95} width="4.1" height="4.1" rx="0.85" fill={theme.yardInner} />
            {[0, 1, 2, 3].map((i) => {
              const cx = x + 3 + (i % 2 === 0 ? -YARD_SLOT_OFFSET : YARD_SLOT_OFFSET);
              const cy = y + 3 + (i < 2 ? -YARD_SLOT_OFFSET : YARD_SLOT_OFFSET);
              return (
                <g key={i}>
                  <circle cx={cx} cy={cy} r="0.62" fill={pal.bg} opacity="0.32" />
                  <circle cx={cx} cy={cy} r="0.62" fill="none" stroke={pal.bg} strokeWidth="0.1" />
                </g>
              );
            })}
          </g>
        );
      })}
      {LUDO_TRACK_COORDS.map(([r, c], i) => {
        const start = START_SQUARE[i];
        return (
          <g key={i}>
            <rect x={c} y={r} width="1" height="1" fill={start ? palette[start].bg : theme.track} stroke={theme.gridLine} strokeWidth="0.035" />
            {LUDO_SAFE_SQUARES.includes(i) && (
              <path
                d={starPath(c + 0.5, r + 0.53, 0.36)}
                fill={start ? 'rgba(255,255,255,0.92)' : theme.isDark ? 'rgba(253,230,138,0.28)' : 'rgba(148,163,184,0.28)'}
                stroke={start ? 'none' : theme.isDark ? '#FDE68A' : '#94A3B8'}
                strokeWidth="0.045"
              />
            )}
          </g>
        );
      })}
      {QUARTERS.map(({ color, arrow: [ax, ay, deg] }) => (
        <g key={color}>
          {LUDO_HOME_COLUMNS[color].map(([r, c]) => (
            <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill={palette[color].bg} stroke="rgba(255,255,255,0.5)" strokeWidth="0.035" />
          ))}
          <path d="M-0.26 -0.24 L0.3 0 L-0.26 0.24 L-0.12 0 Z" fill={palette[color].bg} transform={`translate(${ax} ${ay}) rotate(${deg})`} />
        </g>
      ))}
      <polygon points="6,6 9,6 7.5,7.5" fill={palette.green.bg} />
      <polygon points="9,6 9,9 7.5,7.5" fill={palette.yellow.bg} />
      <polygon points="6,9 9,9 7.5,7.5" fill={palette.blue.bg} />
      <polygon points="6,6 6,9 7.5,7.5" fill={palette.red.bg} />
      <path d="M6 6L9 9M9 6L6 9" stroke="rgba(255,255,255,0.75)" strokeWidth="0.06" />
      <rect x="6" y="6" width="3" height="3" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="0.06" />
    </g>
  </svg>
);

/** Six and eight arm boards for 5 to 8 players */
const RadialArt: React.FC<ArtProps & { arms: 6 | 8; armColors: ReadonlyArray<LudoColor> }> = ({
  theme, palette, turnDeg, seated, activeColor, arms, armColors,
}) => {
  const { trackLen } = getLudoGeometry(arms === 6 ? 'radial6' : 'radial8');
  const safe = getRadialSafeSquares(arms);
  const cellW = arms === 6 ? 33 : 26;
  const cellH = arms === 6 ? 59 : 55;
  const step = 360 / arms;
  const ring = (deg: number, r: number) => {
    const a = (deg * Math.PI) / 180;
    return `${500 + Math.cos(a) * r},${500 + Math.sin(a) * r}`;
  };
  const yardR = arms === 6 ? 80 : 63;
  const slot = arms === 6 ? 22 : 16;
  return (
    <svg viewBox="0 0 1000 1000" className="h-full w-full" role="img" aria-label={`${arms} arm Ludo board`}>
      <circle cx="500" cy="500" r="494" fill={theme.boardBg} />
      <g transform={`rotate(${turnDeg} 500 500)`}>
        {armColors.map((color, k) => {
          const c = getRadialYardCenter(arms, k);
          const pal = palette[color];
          return (
            <g key={color} opacity={seated.includes(color) ? 1 : 0.35}>
              <circle cx={c.x} cy={c.y} r={yardR} fill={pal.bg} />
              {activeColor === color && <circle cx={c.x} cy={c.y} r={yardR - 6} fill="none" stroke="#fff" strokeWidth="11" className="vt-ludo-yard-live" />}
              <circle cx={c.x} cy={c.y} r={yardR * 0.7} fill={theme.yardInner} />
              {[0, 1, 2, 3].map((i) => (
                <circle
                  key={i}
                  cx={c.x + (i % 2 === 0 ? -slot : slot)}
                  cy={c.y + (i < 2 ? -slot : slot)}
                  r={slot * 0.72}
                  fill={pal.bg}
                  fillOpacity="0.3"
                  stroke={pal.bg}
                  strokeWidth="3"
                />
              ))}
            </g>
          );
        })}
        {armColors.map((color, k) =>
          ([0, 1, 2, 3] as const).map((depth) => {
            const p = getRadialCellPos(arms, k, 0, depth);
            return (
              <rect
                key={`${color}-${depth}`}
                x={-cellW / 2} y={-cellH / 2} width={cellW} height={cellH} rx="5"
                fill={palette[color].bg} stroke="rgba(255,255,255,0.7)" strokeWidth="2.5"
                transform={`translate(${p.x} ${p.y}) rotate(${p.angleDeg + 90})`}
              />
            );
          }),
        )}
        {Array.from({ length: trackLen }, (_, abs) => {
          const p = getRadialOuterTrackPos(arms, abs);
          const cell = getRadialCellPos(arms, p.armIndex, p.lane, p.depth);
          const start = abs % 9 === 0;
          const tip = abs % 9 === 8;
          const pal = palette[armColors[p.armIndex]!];
          return (
            <g key={abs} transform={`translate(${cell.x} ${cell.y}) rotate(${cell.angleDeg + 90})`}>
              <rect x={-cellW / 2} y={-cellH / 2} width={cellW} height={cellH} rx="5" fill={start ? pal.bg : tip ? pal.light : theme.track} stroke={theme.gridLine} strokeWidth="2.5" />
              {tip && <path d="M-9 -8 L0 12 L9 -8 L0 -3 Z" fill={pal.bg} />}
              {safe.includes(abs) && !tip && <path d={starPath(0, 1, arms === 6 ? 13 : 10)} fill={start ? 'rgba(255,255,255,0.92)' : theme.isDark ? '#FDE68A' : '#94A3B8'} />}
            </g>
          );
        })}
        {armColors.map((color, k) => (
          <polygon
            key={color}
            points={`500,500 ${ring(-90 + (k - 0.5) * step, 122)} ${ring(-90 + (k + 0.5) * step, 122)}`}
            fill={palette[color].bg}
            stroke="rgba(255,255,255,0.8)"
            strokeWidth="4"
          />
        ))}
      </g>
    </svg>
  );
};

/** Pure artwork: re-renders only when the theme, seat or active player changes, never while tokens move */
export const LudoBoardArt = React.memo<{
  state: Pick<LudoState, 'boardVariant' | 'colors' | 'playerOrder'>;
  arms: 4 | 6 | 8;
  theme: LudoTheme;
  palette: LudoPalette;
  turnDeg: number;
  activeId: string | null;
}>(
  ({ state, arms, theme, palette, turnDeg, activeId }) => {
    const seated = state.playerOrder.map((p) => state.colors[p]!);
    const activeColor = activeId ? state.colors[activeId]! : null;
    const common = { theme, palette, turnDeg, seated, activeColor };
    if (arms === 4) return <CrossArt {...common} />;
    const spare = (Object.keys(palette) as LudoColor[]).filter((c) => !seated.includes(c));
    const armColors = Array.from({ length: arms }, (_, k) => {
      const owner = state.playerOrder.find((p) => seatIndex(state as LudoState, p) === k);
      return owner ? state.colors[owner]! : spare.shift()!;
    });
    return <RadialArt {...common} arms={arms} armColors={armColors} />;
  },
  (a, b) =>
    a.state.colors === b.state.colors && a.theme === b.theme && a.turnDeg === b.turnDeg && a.activeId === b.activeId && a.arms === b.arms,
);
LudoBoardArt.displayName = 'LudoBoardArt';
