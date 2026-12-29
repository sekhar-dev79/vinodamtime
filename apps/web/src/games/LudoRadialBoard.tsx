import React from 'react';
import {
  getLudoGeometry,
  getRadialCellPos,
  getRadialOuterTrackPos,
  getRadialSafeSquares,
  getRadialTokenPos,
  getRadialYardCenter,
  type LudoColor,
  type LudoState,
} from '@vinodam/game-ludo';

export interface RadialTokenPalette {
  bg: string;
  dark: string;
  light: string;
  gloss: string;
  text: string;
  pinBody: string;
}

export interface LudoRadialBoardProps {
  arms: 6 | 8;
  state: LudoState;
  displayTokens: Record<string, number[]>;
  colorMap: Record<LudoColor, RadialTokenPalette>;
  isDark: boolean;
  frameBg: string;
  boardBg: string;
  trackBg: string;
  gridLine: string;
  centerBg: string;
  centerStarBg: string;
  centerStarFg: string;
  canAct: boolean;
  isAnimating: boolean;
  hoppingKey: string | null;
  controlledPlayerId: string;
  onMoveToken: (tokenIndex: number) => void;
}

export const LudoRadialBoard: React.FC<LudoRadialBoardProps> = ({
  arms,
  state,
  displayTokens,
  colorMap,
  isDark,
  frameBg,
  boardBg,
  trackBg,
  gridLine,
  centerBg,
  centerStarBg,
  centerStarFg,
  canAct,
  isAnimating,
  hoppingKey,
  controlledPlayerId,
  onMoveToken,
}) => {
  const geo = getLudoGeometry(arms === 6 ? 'radial6' : 'radial8');
  const safeSet = new Set(getRadialSafeSquares(arms));
  const cellW = arms === 6 ? 32 : 25;
  const cellH = arms === 6 ? 56 : 52;
  const stepDeg = 360 / arms;

  // Map outer track cell indices -> owning player's start color if start square
  const armColors: LudoColor[] = [];
  for (let k = 0; k < arms; k++) {
    const pid = state.playerOrder[k];
    armColors.push(
      pid
        ? state.colors[pid]!
        : (['red', 'green', 'yellow', 'blue', 'pink', 'orange', 'purple', 'teal'][k] as LudoColor),
    );
  }

  // Group displayed tokens by visual position bucket so stacked pawns fan out cleanly
  const renderedTokens: Array<{
    key: string;
    pid: string;
    color: LudoColor;
    idx: number;
    x: number;
    y: number;
    movable: boolean;
    hopping: boolean;
  }> = [];

  const buckets = new Map<string, number>();
  state.playerOrder.forEach((pid, pIdx) => {
    const col = state.colors[pid]!;
    const arr = displayTokens[pid] ?? state.tokens[pid]!;
    arr.forEach((relPos, idx) => {
      const base = getRadialTokenPos(arms, pIdx, relPos, idx);
      const bKey = `${Math.round(base.x / 6)},${Math.round(base.y / 6)}`;
      const dup = buckets.get(bKey) ?? 0;
      buckets.set(bKey, dup + 1);
      const offset = dup === 0 ? 0 : (dup % 2 === 1 ? 1 : -1) * Math.ceil(dup / 2) * (arms === 6 ? 12 : 9);
      const movable =
        canAct &&
        !isAnimating &&
        state.phase === 'move' &&
        controlledPlayerId === pid &&
        state.movableTokenIndices.includes(idx);
      renderedTokens.push({
        key: `${pid}-${idx}`,
        pid,
        color: col,
        idx,
        x: base.x + offset,
        y: base.y - offset * 0.4,
        movable,
        hopping: hoppingKey === `${pid}-${idx}`,
      });
    });
  });

  // Compute outer polygon vertices for clean board silhouette
  const polyPoints = (radius: number, offsetDeg = -90) =>
    Array.from({ length: arms }, (_, i) => {
      const rad = ((offsetDeg + i * stepDeg) * Math.PI) / 180;
      return `${500 + Math.cos(rad) * radius},${500 + Math.sin(rad) * radius}`;
    }).join(' ');

  return (
    <div
      className="relative w-full aspect-square rounded-full p-2 sm:p-2.5 overflow-visible"
      style={{
        background: frameBg,
        boxShadow: '0 12px 30px -8px rgba(0,0,0,0.52), inset 0 2px 3px rgba(255,255,255,0.22)',
      }}
    >
      <svg
        viewBox="0 0 1000 1000"
        className="h-full w-full overflow-visible select-none"
        role="img"
        aria-label={`${arms}-player radial Ludo board`}
      >
        {/* Crisp board backing */}
        <circle cx="500" cy="500" r="485" fill={boardBg} stroke={isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.18)'} strokeWidth="6" />

        {/* Home Yards between arms */}
        {Array.from({ length: arms }, (_, k) => {
          const yc = getRadialYardCenter(arms, k);
          const col = armColors[k]!;
          const pal = colorMap[col];
          const pid = state.playerOrder[k];
          const isTurn = pid === state.currentTurnPlayerId && !state.winnerPlayerId;
          const yardR = arms === 6 ? 78 : 62;
          const off = arms === 6 ? 22 : 16;
          return (
            <g key={`yard-${k}`}>
              <circle
                cx={yc.x}
                cy={yc.y}
                r={yardR}
                fill={pal.bg}
                stroke={isTurn ? '#FACC15' : isDark ? '#FFFFFF' : pal.dark}
                strokeWidth={isTurn ? 12 : 6}
                opacity={pid ? 1 : 0.45}
              />
              <circle
                cx={yc.x}
                cy={yc.y}
                r={yardR * 0.72}
                fill={isDark ? '#0B1120' : '#FFFFFF'}
              />
              {[0, 1, 2, 3].map((s) => (
                <circle
                  key={s}
                  cx={yc.x + (s % 2 === 0 ? -off : off)}
                  cy={yc.y + (s < 2 ? -off : off)}
                  r={arms === 6 ? 15 : 11}
                  fill={pal.bg}
                  stroke={isDark ? '#FFFFFF' : pal.dark}
                  strokeWidth="2.5"
                  opacity="0.88"
                />
              ))}
            </g>
          );
        })}

        {/* Arm home lanes (4 colored cells pointing into center!) */}
        {Array.from({ length: arms }, (_, k) => {
          const col = armColors[k]!;
          const pal = colorMap[col];
          return ([0, 1, 2, 3] as const).map((depth) => {
            const p = getRadialCellPos(arms, k, 0, depth);
            return (
              <g
                key={`hc-${k}-${depth}`}
                transform={`translate(${p.x}, ${p.y}) rotate(${p.angleDeg + 90})`}
              >
                <rect
                  x={-cellW / 2}
                  y={-cellH / 2}
                  width={cellW}
                  height={cellH}
                  rx="6"
                  fill={pal.bg}
                  stroke={isDark ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.85)'}
                  strokeWidth="2.5"
                />
              </g>
            );
          });
        })}

        {/* Outer Ring Track Cells (54 cells for 6P, 72 cells for 8P!) */}
        {Array.from({ length: geo.trackLen }, (_, absIdx) => {
          const p = getRadialOuterTrackPos(arms, absIdx);
          const posInfo = getRadialCellPos(arms, p.armIndex, p.lane, p.depth);
          const local = absIdx % 9;
          const isStart = local === 0;
          const isTip = local === 8;
          const isSafe = safeSet.has(absIdx);
          const ownerPal = colorMap[armColors[p.armIndex]!];

          const fill = isStart
            ? ownerPal.bg
            : isTip
              ? isDark
                ? ownerPal.bg
                : ownerPal.light
              : trackBg;

          return (
            <g
              key={`tr-${absIdx}`}
              transform={`translate(${posInfo.x}, ${posInfo.y}) rotate(${posInfo.angleDeg + 90})`}
            >
              <rect
                x={-cellW / 2}
                y={-cellH / 2}
                width={cellW}
                height={cellH}
                rx="6"
                fill={fill}
                stroke={isTip ? (isDark ? '#FFFFFF' : ownerPal.dark) : gridLine}
                strokeWidth={isTip ? '3.5' : '2.2'}
              />
              {isTip && (
                <text
                  x="0"
                  y="8"
                  textAnchor="middle"
                  fontSize={arms === 6 ? 26 : 20}
                  fontWeight="900"
                  fill={isDark ? ownerPal.text : ownerPal.bg}
                >
                  ↓
                </text>
              )}
              {isSafe && !isTip && (
                <text
                  x="0"
                  y="7"
                  textAnchor="middle"
                  fontSize={arms === 6 ? 20 : 15}
                  fontWeight="900"
                  fill={isStart ? (isDark ? '#0F172A' : '#FFFFFF') : isDark ? '#FDE047' : '#94A3B8'}
                >
                  ★
                </text>
              )}
            </g>
          );
        })}

        {/* Center Home Star Polygon */}
        <polygon points={polyPoints(122, -90 - stepDeg / 2)} fill={centerBg} stroke={isDark ? '#FACC15' : '#FFFFFF'} strokeWidth="5" />
        {Array.from({ length: arms }, (_, k) => {
          const rad1 = ((-90 + (k - 0.5) * stepDeg) * Math.PI) / 180;
          const rad2 = ((-90 + (k + 0.5) * stepDeg) * Math.PI) / 180;
          const x1 = 500 + Math.cos(rad1) * 118;
          const y1 = 500 + Math.sin(rad1) * 118;
          const x2 = 500 + Math.cos(rad2) * 118;
          const y2 = 500 + Math.sin(rad2) * 118;
          return (
            <polygon
              key={`home-tri-${k}`}
              points={`500,500 ${x1},${y1} ${x2},${y2}`}
              fill={colorMap[armColors[k]!].bg}
              stroke={isDark ? '#0F172A' : '#FFFFFF'}
              strokeWidth="3"
            />
          );
        })}
        <circle cx="500" cy="500" r="38" fill={centerStarBg} stroke="#D97706" strokeWidth="6" />
        <text x="500" y="516" textAnchor="middle" fontSize="42" fontWeight="900" fill={centerStarFg}>★</text>

        {/* Crisp Interactive Tokens (ALWAYS rendered last — zero border clipping!) */}
        {renderedTokens.map((tk) => {
          const pal = colorMap[tk.color];
          const r = arms === 6 ? (tk.movable ? 24 : 18) : tk.movable ? 20 : 14;
          return (
            <g
              key={tk.key}
              transform={`translate(${tk.x}, ${tk.y})`}
              onClick={tk.movable ? () => onMoveToken(tk.idx) : undefined}
              style={{
                cursor: tk.movable ? 'pointer' : 'default',
                transition: 'transform 130ms ease-out',
              }}
            >
              {tk.movable && (
                <circle r={r + 9} fill="rgba(250,204,21,0.38)" stroke="#FACC15" strokeWidth="4.5" />
              )}
              <ellipse cx="0" cy={r * 0.72} rx={r * 0.85} ry={r * 0.35} fill="rgba(0,0,0,0.38)" />
              <circle
                r={r}
                fill={pal.pinBody}
                stroke={tk.movable ? '#CA8A04' : pal.dark}
                strokeWidth={tk.movable ? 5 : 3.5}
              />
              <circle r={r * 0.72} fill={pal.bg} stroke={isDark ? '#0F172A' : pal.dark} strokeWidth="2" />
              <text
                x="0"
                y={r * 0.28}
                textAnchor="middle"
                fill={pal.text}
                fontSize={arms === 6 ? 16 : 13}
                fontWeight="900"
              >
                {tk.idx + 1}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
