import React from 'react';
import { Trophy } from 'lucide-react';
import { squareToGridCoord } from '@vinodam/game-snake-and-ladder';
import { cn } from '@vinodam/ui';
import { snakeBody, snakeSpine, squareCentre } from './geometry';
import type { SnakeThemeConfig } from './themes';

/** Body, belly pattern, outline */
const SKINS = [
  ['#2E9E4F', '#B7F0A0', '#0E3F1E'],
  ['#8E3BD1', '#E3B8FF', '#3C0F66'],
  ['#E0457B', '#FFD0DF', '#6B0F33'],
  ['#E08A12', '#FFE7A8', '#6A3B00'],
  ['#1E8FC9', '#C2EEFF', '#0A3C5A'],
  ['#D93A2B', '#FFC9B8', '#661109'],
  ['#12958A', '#B4F5EA', '#07443F'],
  ['#5560D8', '#D3D8FF', '#1F2670'],
] as const;

const Ladder: React.FC<{ from: number; to: number }> = ({ from, to }) => {
  const a = squareCentre(from);
  const b = squareCentre(to);
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  const rungs = Math.max(3, Math.round(len / 4.4));
  const rail = (y: number) => (
    <g key={y}>
      <rect x={-1} y={y - 0.75} width={len + 2} height={1.5} rx={0.75} fill="#5A2C0A" />
      <rect x={-0.7} y={y - 0.5} width={len + 1.4} height={0.55} rx={0.27} fill="#F0B45C" />
    </g>
  );
  return (
    <g transform={`translate(${a.x} ${a.y}) rotate(${angle})`}>
      <g opacity="0.28" transform="translate(0.6 0.9)">
        <rect x={-1} y={-2.6} width={len + 2} height={1.5} rx={0.75} />
        <rect x={-1} y={1.1} width={len + 2} height={1.5} rx={0.75} />
      </g>
      {Array.from({ length: rungs }, (_, i) => {
        const x = ((i + 0.5) * len) / rungs;
        return (
          <g key={i}>
            <rect x={x - 0.62} y={-1.9} width={1.24} height={3.8} rx={0.4} fill="#5A2C0A" />
            <rect x={x - 0.36} y={-1.800} width={0.5} height={3.6} rx={0.25} fill="#FFD488" />
          </g>
        );
      })}
      {rail(-1.85)}
      {rail(1.85)}
    </g>
  );
};

const Snake: React.FC<{ head: number; tail: number; skin: (typeof SKINS)[number] }> = ({ head, tail, skin: [body, spots, line] }) => {
  const spine = snakeSpine(head, tail);
  const h = spine[0]!;
  // The head looks back up its own neck, away from the body
  const angle = (Math.atan2(h.y - spine[3]!.y, h.x - spine[3]!.x) * 180) / Math.PI;
  const back = snakeBody(spine, 3.3);
  return (
    <g>
      <path d={back} transform="translate(0.7 1)" fill="rgba(0,0,0,0.3)" />
      <path d={back} fill={body} stroke={line} strokeWidth="0.55" strokeLinejoin="round" />
      {spine.slice(4, -8).filter((_, i) => i % 3 === 0).map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={0.72} fill={spots} />
      ))}
      <g transform={`translate(${h.x} ${h.y}) rotate(${angle})`}>
        <path d="M3 0h2.300l1-0.700M5.300 0l1 0.700" stroke="#C8102E" strokeWidth="0.45" fill="none" strokeLinecap="round" />
        <path d="M-2.600-1.500C-1-3 2.200-2.500 3.400-0.900 3.800-0.300 3.800 0.300 3.400 0.900 2.200 2.500-1 3-2.600 1.500z" fill={body} stroke={line} strokeWidth="0.55" />
        {[-1, 1].map((s) => (
          <g key={s}>
            <circle cx={0.9} cy={s * 1.35} r={0.95} fill="#fff" stroke={line} strokeWidth="0.3" />
            <circle cx={1.250} cy={s * 1.35} r={0.45} fill="#111" />
          </g>
        ))}
      </g>
    </g>
  );
};

const TOP_TO_BOTTOM = Array.from({ length: 100 }, (_, i) => {
  const up = 9 - Math.floor(i / 10);
  return up * 10 + (up % 2 === 0 ? i % 10 : 9 - (i % 10)) + 1;
});

/** The printed board. It only changes with the layout or the theme, never during play. */
export const SnakeBoardArt = React.memo<{ ladders: Record<number, number>; snakes: Record<number, number>; theme: SnakeThemeConfig }>(({ ladders, snakes, theme }) => (
  <>
    <div className="grid h-full w-full grid-cols-10 grid-rows-10 overflow-hidden rounded-lg" aria-hidden="true">
      {TOP_TO_BOTTOM.map((sq) => {
        const [r, c] = squareToGridCoord(sq);
        const tile = (r * 3 + c) % 4;
        return (
          <span
            key={sq}
            className={cn('relative border-[0.5px]', theme.isDark ? 'border-white/15' : 'border-black/15')}
            style={{ background: sq === 100 ? 'linear-gradient(135deg, #FDE68A, #F59E0B)' : theme.tiles[tile], color: sq === 100 ? '#451A03' : theme.tileText[tile] }}
          >
            <span className="vt-snake-num">{sq}</span>
            {sq === 100 && <Trophy className="absolute inset-[26%] h-[48%] w-[48%]" />}
          </span>
        );
      })}
    </div>
    <svg viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
      {Object.entries(ladders).map(([from, to]) => <Ladder key={from} from={Number(from)} to={to} />)}
      {Object.entries(snakes).map(([head, tail], i) => <Snake key={head} head={Number(head)} tail={tail} skin={SKINS[i % SKINS.length]!} />)}
    </svg>
  </>
));
SnakeBoardArt.displayName = 'SnakeBoardArt';
