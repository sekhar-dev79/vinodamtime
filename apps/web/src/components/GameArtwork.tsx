import React from 'react';
import type { GameId } from '@vinodam/shared-types';

const PALETTES: Record<GameId, { bg: string; fg: string; accent: string }> = {
  'jaldi-five': { bg: '#FFF1E6', fg: '#C2410C', accent: '#0F766E' },
  'tic-tac-toe': { bg: '#E6F4F1', fg: '#0F766E', accent: '#EA580C' },
  'connect-four': { bg: '#EFF6FF', fg: '#1D4ED8', accent: '#D97706' },
  'memory-match': { bg: '#FDF2F8', fg: '#BE185D', accent: '#D97706' },
  'number-rush': { bg: '#FEF9C3', fg: '#A16207', accent: '#0F766E' },
  'color-rush': { bg: '#F5F3FF', fg: '#6D28D9', accent: '#EA580C' },
  'reaction-battle': { bg: '#ECFDF5', fg: '#047857', accent: '#DC2626' },
  ludo: { bg: '#FFF7ED', fg: '#B45309', accent: '#16A34A' },
  'snake-and-ladder': { bg: '#F0FDF4', fg: '#15803D', accent: '#C2410C' },
  carrom: { bg: '#FEF3C7', fg: '#92400E', accent: '#1E293B' },
  'word-hunt': { bg: '#E0F2FE', fg: '#0369A1', accent: '#D97706' },
  'quiz-battle': { bg: '#FCE7F3', fg: '#9D174D', accent: '#0F766E' },
  'maze-race': { bg: '#F1F5F9', fg: '#334155', accent: '#0284C7' },
  'battle-2048': { bg: '#FFEDD5', fg: '#9A3412', accent: '#EAB308' },
};

export const GameArtwork: React.FC<{ gameId: GameId; className?: string }> = ({ gameId, className = 'h-24 w-full' }) => {
  const p = PALETTES[gameId];
  return (
    <div
      className={`flex items-center justify-center rounded-xl overflow-hidden ${className}`}
      style={{ backgroundColor: p.bg }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 180 96" className="h-full w-full max-w-[200px]" fill="none">
        {gameId === 'jaldi-five' && (
          <>
            <rect x="20" y="16" width="140" height="64" rx="10" fill="#FFFDF9" stroke={p.fg} strokeWidth="3" />
            {[0, 1, 2, 3, 4].map((c) => (
              <line key={c} x1={48 + c * 28} y1="16" x2={48 + c * 28} y2="80" stroke={p.fg} strokeOpacity="0.25" strokeWidth="2" />
            ))}
            <line x1="20" y1="37" x2="160" y2="37" stroke={p.fg} strokeOpacity="0.25" strokeWidth="2" />
            <line x1="20" y1="58" x2="160" y2="58" stroke={p.fg} strokeOpacity="0.25" strokeWidth="2" />
            <circle cx="34" cy="26" r="8" fill={p.accent} />
            <circle cx="90" cy="48" r="9" fill={p.fg} />
            <circle cx="146" cy="69" r="8" fill="#D97706" />
            <text x="90" y="52" textAnchor="middle" fill="white" fontSize="9" fontWeight="800">5</text>
          </>
        )}
        {gameId === 'tic-tac-toe' && (
          <>
            <line x1="72" y1="14" x2="72" y2="82" stroke={p.fg} strokeWidth="4" strokeLinecap="round" />
            <line x1="108" y1="14" x2="108" y2="82" stroke={p.fg} strokeWidth="4" strokeLinecap="round" />
            <line x1="38" y1="37" x2="142" y2="37" stroke={p.fg} strokeWidth="4" strokeLinecap="round" />
            <line x1="38" y1="59" x2="142" y2="59" stroke={p.fg} strokeWidth="4" strokeLinecap="round" />
            <path d="M48 20L62 32M62 20L48 32" stroke={p.accent} strokeWidth="4" strokeLinecap="round" />
            <circle cx="90" cy="48" r="8" stroke={p.fg} strokeWidth="4" />
            <path d="M118 64L132 76M132 64L118 76" stroke={p.accent} strokeWidth="4" strokeLinecap="round" />
          </>
        )}
        {gameId === 'connect-four' && (
          <>
            <rect x="42" y="14" width="96" height="68" rx="10" fill={p.fg} />
            {[0, 1, 2, 3].map((c) =>
              [0, 1, 2].map((r) => (
                <circle
                  key={`${r}-${c}`}
                  cx={58 + c * 21}
                  cy={30 + r * 19}
                  r="7"
                  fill={
                    (r === 2 && c === 0) || (r === 1 && c === 1) || (r === 0 && c === 2)
                      ? '#F59E0B'
                      : r === 2 && c === 1
                        ? '#EF4444'
                        : '#EFF6FF'
                  }
                />
              )),
            )}
          </>
        )}
        {gameId === 'memory-match' && (
          <>
            <rect x="42" y="18" width="42" height="58" rx="8" fill={p.fg} />
            <rect x="96" y="18" width="42" height="58" rx="8" fill="#FFF" stroke={p.accent} strokeWidth="3" />
            <text x="63" y="54" textAnchor="middle" fill="#FFF" fontSize="22" fontWeight="800">?</text>
            <circle cx="117" cy="48" r="12" fill={p.accent} />
          </>
        )}
        {gameId === 'number-rush' && (
          <>
            {[1, 2, 3, 4].map((n, i) => (
              <g key={n}>
                <rect x={34 + i * 29} y={i % 2 === 0 ? 22 : 34} width="24" height="34" rx="7" fill={i === 1 ? p.accent : p.fg} />
                <text x={46 + i * 29} y={i % 2 === 0 ? 45 : 57} textAnchor="middle" fill="#FFF" fontWeight="800" fontSize="16">{n}</text>
              </g>
            ))}
          </>
        )}
        {gameId === 'color-rush' && (
          <>
            <circle cx="54" cy="48" r="16" fill="#DC2626" />
            <rect x="78" y="32" width="32" height="32" rx="6" fill="#2563EB" />
            <polygon points="132,30 150,64 114,64" fill="#16A34A" />
          </>
        )}
        {gameId === 'reaction-battle' && (
          <>
            <circle cx="90" cy="48" r="28" fill={p.fg} fillOpacity="0.16" />
            <path d="M94 22L74 52H90L86 74L108 42H92L94 22Z" fill={p.fg} />
          </>
        )}
        {gameId !== 'jaldi-five' &&
          gameId !== 'tic-tac-toe' &&
          gameId !== 'connect-four' &&
          gameId !== 'memory-match' &&
          gameId !== 'number-rush' &&
          gameId !== 'color-rush' &&
          gameId !== 'reaction-battle' && (
            <>
              <rect x="46" y="20" width="88" height="56" rx="14" fill="#FFF" stroke={p.fg} strokeWidth="3" strokeDasharray="6 4" />
              <circle cx="90" cy="48" r="12" fill={p.accent} />
              <text x="90" y="52" textAnchor="middle" fill="#FFF" fontSize="10" fontWeight="800">★</text>
            </>
          )}
      </svg>
    </div>
  );
};
