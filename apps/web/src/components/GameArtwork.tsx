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
  chess: { bg: '#F5EFE6', fg: '#3E2723', accent: '#B45309' },
  checkers: { bg: '#FEF2F2', fg: '#991B1B', accent: '#1F2937' },
  sudoku: { bg: '#EEF2FF', fg: '#3730A3', accent: '#0EA5E9' },
  brainvita: { bg: '#ECFDF5', fg: '#065F46', accent: '#D97706' },
  minesweeper: { bg: '#F1F5F9', fg: '#1E293B', accent: '#DC2626' },
  'sliding-puzzle': { bg: '#FFF7ED', fg: '#C2410C', accent: '#0F766E' },
  'nine-mens-morris': { bg: '#F3EEE3', fg: '#5B4A2F', accent: '#0F766E' },
  reversi: { bg: '#E7F6EF', fg: '#0F5F45', accent: '#111827' },
  'vamana-guntalu': { bg: '#FFF3E0', fg: '#8A3B12', accent: '#D97706' },
  'last-card': { bg: '#F3ECFF', fg: '#5B21B6', accent: '#E11D48' },
  '8-ball-pool': { bg: '#E6F1FB', fg: '#0B3B66', accent: '#F59E0B' },
  'magic-cube': { bg: '#EEF1FF', fg: '#1E2A5A', accent: '#F59E0B' },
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
        {gameId === 'ludo' && (
          <>
            <rect x="52" y="10" width="76" height="76" rx="10" fill="#FFFDF9" stroke="#334155" strokeWidth="2.5" />
            <rect x="56" y="14" width="28" height="28" rx="5" fill="#DC2626" />
            <rect x="96" y="14" width="28" height="28" rx="5" fill="#16A34A" />
            <rect x="56" y="54" width="28" height="28" rx="5" fill="#2563EB" />
            <rect x="96" y="54" width="28" height="28" rx="5" fill="#EAB308" />
            <polygon points="84,42 96,42 90,48" fill="#16A34A" />
            <polygon points="96,42 96,54 90,48" fill="#EAB308" />
            <polygon points="84,54 96,54 90,48" fill="#2563EB" />
            <polygon points="84,42 84,54 90,48" fill="#DC2626" />
            <circle cx="70" cy="28" r="5" fill="#FFF" />
            <circle cx="110" cy="68" r="5" fill="#FFF" />
          </>
        )}
        {gameId === 'snake-and-ladder' && (
          <>
            <rect x="44" y="12" width="92" height="72" rx="10" fill="#FFFDF9" stroke={p.fg} strokeWidth="2.5" />
            <line x1="66" y1="74" x2="88" y2="24" stroke="#B45309" strokeWidth="4" strokeLinecap="round" />
            <line x1="78" y1="74" x2="100" y2="24" stroke="#B45309" strokeWidth="4" strokeLinecap="round" />
            {[0, 1, 2, 3].map((k) => (
              <line key={k} x1={69 + k * 5.5} y1={66 - k * 12} x2={81 + k * 5.5} y2={66 - k * 12} stroke="#B45309" strokeWidth="2.5" />
            ))}
            <path d="M122 22 C108 32, 130 44, 112 56 C100 64, 122 72, 110 78" stroke="#DC2626" strokeWidth="5" strokeLinecap="round" />
            <circle cx="122" cy="22" r="4" fill="#DC2626" />
          </>
        )}
        {gameId === 'carrom' && (
          <>
            <rect x="46" y="10" width="88" height="76" rx="10" fill="#FEF3C7" stroke="#78350F" strokeWidth="5" />
            <circle cx="56" cy="20" r="6" fill="#1E293B" />
            <circle cx="124" cy="20" r="6" fill="#1E293B" />
            <circle cx="56" cy="76" r="6" fill="#1E293B" />
            <circle cx="124" cy="76" r="6" fill="#1E293B" />
            <circle cx="90" cy="48" r="7" fill="#BE123C" />
            <circle cx="81" cy="43" r="4.5" fill="#F8FAFC" stroke="#475569" strokeWidth="1.2" />
            <circle cx="99" cy="43" r="4.5" fill="#1E293B" />
            <circle cx="90" cy="68" r="6" fill="#38BDF8" stroke="#0F172A" strokeWidth="1.5" />
          </>
        )}
        {gameId === 'word-hunt' && (
          <>
            {[0, 1, 2, 3].map((c) =>
              [0, 1, 2].map((r) => {
                const hi = r === 1;
                const letters = ['S', 'M', 'I', 'L', 'W', 'O', 'R', 'D', 'G', 'A', 'M', 'E'];
                return (
                  <g key={`${r}-${c}`}>
                    <rect
                      x={42 + c * 25}
                      y={16 + r * 22}
                      width="22"
                      height="19"
                      rx="5"
                      fill={hi ? p.accent : '#FFF'}
                      stroke={p.fg}
                      strokeOpacity={hi ? 1 : 0.35}
                      strokeWidth="1.5"
                    />
                    <text
                      x={53 + c * 25}
                      y={30 + r * 22}
                      textAnchor="middle"
                      fill={hi ? '#FFF' : p.fg}
                      fontSize="11"
                      fontWeight="800"
                    >
                      {letters[r * 4 + c]}
                    </text>
                  </g>
                );
              }),
            )}
          </>
        )}
        {gameId === 'quiz-battle' && (
          <>
            <rect x="44" y="16" width="92" height="64" rx="14" fill={p.fg} />
            <circle cx="90" cy="46" r="21" fill="#FFF" />
            <text x="90" y="54" textAnchor="middle" fill={p.fg} fontSize="26" fontWeight="900">?</text>
            <circle cx="58" cy="28" r="4" fill="#FACC15" />
            <circle cx="122" cy="68" r="4" fill="#34D399" />
          </>
        )}
        {gameId === 'maze-race' && (
          <>
            <rect x="46" y="14" width="88" height="68" rx="8" fill="#FFF" stroke={p.fg} strokeWidth="3" />
            <path d="M46 36 H96 M72 14 V58 M112 36 V82 M72 60 H92 M92 58 V82" stroke={p.fg} strokeWidth="3" strokeLinecap="round" />
            <circle cx="59" cy="25" r="5" fill="#DC2626" />
            <rect x="118" y="65" width="10" height="10" rx="2" fill="#16A34A" />
          </>
        )}
        {gameId === 'battle-2048' && (
          <>
            {[
              { x: 46, y: 14, v: '2', bg: '#EEE4DA', fg: '#776E65' },
              { x: 92, y: 14, v: '4', bg: '#EDE0C8', fg: '#776E65' },
              { x: 46, y: 50, v: '8', bg: '#F2B179', fg: '#FFF' },
              { x: 92, y: 50, v: '2048', bg: '#EDC22E', fg: '#FFF' },
            ].map((t) => (
              <g key={t.v}>
                <rect x={t.x} y={t.y} width="42" height="32" rx="7" fill={t.bg} />
                <text x={t.x + 21} y={t.y + 21} textAnchor="middle" fill={t.fg} fontSize={t.v.length > 2 ? '11' : '15'} fontWeight="900">
                  {t.v}
                </text>
              </g>
            ))}
          </>
        )}
        {gameId === 'chess' && (
          <>
            <rect x="46" y="10" width="88" height="76" rx="8" fill="#FFFDF9" stroke={p.fg} strokeWidth="3" />
            {[0, 1, 2, 3].map((r) =>
              [0, 1, 2, 3].map((c) => (
                <rect
                  key={`${r}-${c}`}
                  x={48 + c * 21}
                  y={12 + r * 18}
                  width="21"
                  height="18"
                  fill={(r + c) % 2 === 1 ? '#8D6E63' : '#EFEBE9'}
                />
              )),
            )}
            <text x="69" y="61" textAnchor="middle" fontSize="28" fill="#1E1B18">♞</text>
            <text x="111" y="45" textAnchor="middle" fontSize="30" fill="#B45309">♛</text>
          </>
        )}
        {gameId === 'checkers' && (
          <>
            <rect x="46" y="10" width="88" height="76" rx="8" fill="#FFFDF9" stroke={p.fg} strokeWidth="3" />
            {[0, 1, 2, 3].map((r) =>
              [0, 1, 2, 3].map((c) => (
                <rect
                  key={`${r}-${c}`}
                  x={48 + c * 21}
                  y={12 + r * 18}
                  width="21"
                  height="18"
                  fill={(r + c) % 2 === 1 ? '#374151' : '#F3F4F6'}
                />
              )),
            )}
            <circle cx="79" cy="39" r="7.5" fill="#DC2626" stroke="#FFFFFF" strokeWidth="1.5" />
            <circle cx="100" cy="57" r="7.5" fill="#111827" stroke="#FACC15" strokeWidth="2" />
            <text x="100" y="60.5" textAnchor="middle" fontSize="9" fill="#FACC15" fontWeight="900">♛</text>
          </>
        )}
        {gameId === 'sudoku' && (
          <>
            <rect x="52" y="10" width="76" height="76" rx="8" fill="#FFFFFF" stroke={p.fg} strokeWidth="3" />
            <line x1="77" y1="10" x2="77" y2="86" stroke={p.fg} strokeWidth="2" />
            <line x1="103" y1="10" x2="103" y2="86" stroke={p.fg} strokeWidth="2" />
            <line x1="52" y1="35" x2="128" y2="35" stroke={p.fg} strokeWidth="2" />
            <line x1="52" y1="61" x2="128" y2="61" stroke={p.fg} strokeWidth="2" />
            <text x="64" y="28" textAnchor="middle" fontSize="15" fontWeight="900" fill={p.fg}>5</text>
            <text x="90" y="28" textAnchor="middle" fontSize="15" fontWeight="900" fill={p.accent}>3</text>
            <text x="115" y="54" textAnchor="middle" fontSize="15" fontWeight="900" fill={p.fg}>9</text>
            <text x="64" y="79" textAnchor="middle" fontSize="15" fontWeight="900" fill={p.accent}>7</text>
            <text x="90" y="54" textAnchor="middle" fontSize="15" fontWeight="900" fill={p.fg}>1</text>
            <text x="115" y="79" textAnchor="middle" fontSize="15" fontWeight="900" fill={p.fg}>4</text>
          </>
        )}
        {gameId === 'brainvita' && (
          <>
            <circle cx="90" cy="48" r="39" fill="#065F46" stroke="#D97706" strokeWidth="3" />
            {[
              [90, 26, '#38BDF8'], [72, 26, '#38BDF8'], [108, 26, '#38BDF8'],
              [90, 48, '#022C22'], [72, 48, '#FACC15'], [108, 48, '#38BDF8'],
              [54, 48, '#38BDF8'], [126, 48, '#38BDF8'],
              [90, 70, '#38BDF8'], [72, 70, '#38BDF8'], [108, 70, '#38BDF8'],
            ].map(([cx, cy, fill], i) => (
              <circle key={i} cx={cx as number} cy={cy as number} r="6.2" fill={fill as string} stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1" />
            ))}
          </>
        )}
        {gameId === 'minesweeper' && (
          <>
            {[0, 1, 2].map((r) =>
              [0, 1, 2].map((c) => (
                <rect
                  key={`${r}-${c}`}
                  x={54 + c * 25}
                  y={14 + r * 24}
                  width="22"
                  height="21"
                  rx="4"
                  fill={r === 1 && c === 1 ? '#FEE2E2' : (r + c) % 2 === 0 ? '#CBD5E1' : '#E2E8F0'}
                  stroke="#94A3B8"
                  strokeWidth="1.2"
                />
              )),
            )}
            <text x="65" y="29" textAnchor="middle" fontSize="13" fontWeight="900" fill="#2563EB">1</text>
            <text x="115" y="29" textAnchor="middle" fontSize="13" fontWeight="900" fill="#16A34A">2</text>
            <text x="90" y="54" textAnchor="middle" fontSize="15">🚩</text>
            <circle cx="90" cy="72" r="6" fill="#0F172A" />
          </>
        )}
        {gameId === 'nine-mens-morris' && (
          <g fill="none" stroke={p.fg} strokeWidth="2.6" strokeLinejoin="round">
            <rect x="54" y="12" width="72" height="72" /><rect x="66" y="24" width="48" height="48" /><rect x="78" y="36" width="24" height="24" />
            <path d="M90 12v24M90 60v24M54 48h24M102 48h24" />
            {[[54, 12, 0], [90, 12, 0], [126, 12, 0], [90, 36, 1], [102, 48, 1], [66, 72, 0], [90, 84, 1], [78, 60, 1]].map(([x, y, d], i) => (
              <circle key={i} cx={x} cy={y} r="6.6" fill={d ? '#1F2937' : '#FBF4E2'} stroke={d ? '#0B1220' : '#8B6B34'} strokeWidth="1.8" />
            ))}
          </g>
        )}
        {gameId === 'reversi' && (
          <>
            <rect x="50" y="8" width="80" height="80" rx="7" fill="#15795A" stroke={p.fg} strokeWidth="3" />
            <path d="M70 8v80M90 8v80M110 8v80M50 28h80M50 48h80M50 68h80" stroke="#0B4A37" strokeWidth="1.6" />
            {[[80, 38, 1], [100, 38, 0], [80, 58, 0], [100, 58, 0], [120, 58, 0], [60, 38, 1], [100, 18, 1], [80, 78, 1]].map(([x, y, w], i) => (
              <circle key={i} cx={x} cy={y} r="7.6" fill={w ? '#FBFAF3' : '#171C1A'} stroke={w ? '#C9C6B6' : '#000'} strokeWidth="1.2" />
            ))}
          </>
        )}
        {gameId === 'vamana-guntalu' && (
          <>
            <rect x="24" y="22" width="132" height="52" rx="26" fill="#9A4A1C" stroke="#5D260A" strokeWidth="3" />
            {[0, 1, 2, 3, 4].map((c) => [0, 1].map((k) => <circle key={`${c}${k}`} cx={44 + c * 23} cy={37 + k * 22} r="8.4" fill="#6A2C0D" />))}
            {[[41, 35], [46, 39], [44, 33], [66, 37], [69, 40], [88, 58], [92, 60], [90, 55], [94, 56], [114, 36], [134, 59], [138, 61], [137, 56], [65, 59]].map(([x, y], i) => (
              <ellipse key={i} cx={x} cy={y} rx="2.7" ry="2.1" fill={i % 3 ? '#F7DDA5' : '#E8B65A'} stroke="#4A1D06" strokeWidth="0.6" />
            ))}
          </>
        )}
        {gameId === 'last-card' && (
          <>
            {[['#E5484D', -20, 60], ['#F2B705', -7, 78], ['#1F9D63', 7, 98], ['#2F7CE8', 20, 118]].map(([fill, turn, x], i) => (
              <g key={i} transform={`rotate(${turn} ${x} 90)`}>
                <rect x={(x as number) - 17} y="20" width="36" height="54" rx="6" fill="#fff" stroke="#1B1436" strokeWidth="2.2" />
                <rect x={(x as number) - 13.5} y="23.5" width="29" height="47" rx="4" fill={fill as string} />
                <text x={(x as number) + 1} y="54" textAnchor="middle" fontSize="20" fontWeight="900" fill="#fff">{['7', '3', '9', '1'][i]}</text>
              </g>
            ))}
          </>
        )}
        {gameId === '8-ball-pool' && (
          <>
            <rect x="26" y="14" width="128" height="68" rx="9" fill="#6B3A17" />
            <rect x="33" y="21" width="114" height="54" rx="3" fill="#1C6FB3" />
            {[[33, 21], [90, 19], [147, 21], [33, 75], [90, 77], [147, 75]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="5" fill="#0A0F18" />)}
            <path d="M40 60 L70 52" stroke="#E9C58B" strokeWidth="3" strokeLinecap="round" />
            <circle cx="77" cy="50" r="5.4" fill="#fff" />
            <circle cx="108" cy="42" r="8" fill="#14161B" /><circle cx="108" cy="42" r="4" fill="#fff" /><text x="108" y="44.6" textAnchor="middle" fontSize="7" fontWeight="900" fill="#14161B">8</text>
            <circle cx="122" cy="56" r="5.4" fill="#F4B400" /><circle cx="126" cy="36" r="5.4" fill="#D8322E" />
          </>
        )}
        {gameId === 'magic-cube' && (
          <g stroke="#10152E" strokeWidth="2.4" strokeLinejoin="round">
            {[0, 1, 2].map((a) => [0, 1, 2].map((b) => (
              <React.Fragment key={`${a}${b}`}>
                <path d={`M${90 + (a - b) * 12} ${10 + (a + b) * 7} l12 7 l-12 7 l-12 -7z`} fill={['#FFE14D', '#FFFFFF', '#FFE14D', '#FFE14D', '#FFE14D', '#FF8A3D', '#FFE14D', '#FFE14D', '#FFE14D'][a * 3 + b]} />
                <path d={`M${54 + a * 12} ${31 + a * 7 + b * 14} l12 7 v14 l-12 -7z`} fill={['#E5484D', '#E5484D', '#1F9D63', '#E5484D', '#E5484D', '#E5484D', '#2F7CE8', '#E5484D', '#E5484D'][a * 3 + b]} />
                <path d={`M${90 + a * 12} ${52 - a * 7 + b * 14} l12 -7 v14 l-12 7z`} fill={['#2F7CE8', '#2F7CE8', '#2F7CE8', '#FFFFFF', '#2F7CE8', '#2F7CE8', '#2F7CE8', '#2F7CE8', '#E5484D'][a * 3 + b]} />
              </React.Fragment>
            )))}
          </g>
        )}
        {gameId === 'sliding-puzzle' && (
          <>
            <rect x="52" y="10" width="76" height="76" rx="8" fill="#431407" />
            {[
              { r: 0, c: 0, t: '1', bg: '#F97316' }, { r: 0, c: 1, t: '2', bg: '#0F766E' }, { r: 0, c: 2, t: '3', bg: '#F59E0B' },
              { r: 1, c: 0, t: '4', bg: '#0F766E' }, { r: 1, c: 1, t: '5', bg: '#F97316' }, { r: 1, c: 2, t: '6', bg: '#0F766E' },
              { r: 2, c: 0, t: '7', bg: '#F59E0B' }, { r: 2, c: 1, t: '8', bg: '#0F766E' },
            ].map((cell) => (
              <g key={cell.t}>
                <rect x={57 + cell.c * 23} y={15 + cell.r * 23} width="20" height="20" rx="4" fill={cell.bg} />
                <text x={67 + cell.c * 23} y={29 + cell.r * 23} textAnchor="middle" fontSize="11" fontWeight="900" fill="#FFF">{cell.t}</text>
              </g>
            ))}
          </>
        )}
      </svg>
    </div>
  );
};
