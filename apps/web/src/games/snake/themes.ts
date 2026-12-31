import { SNAKE_PLAYER_COLORS } from '@vinodam/game-snake-and-ladder';

export type SnakeBoardThemeId =
  | 'classic-vibrant'
  | 'royal-wood'
  | 'pastel'
  | 'jungle'
  | 'ocean'
  | 'jaipur'
  | 'obsidian-glow'
  | 'coral-reef' | 'blocks' | 'cabinet';

export interface SnakeThemeConfig {
  label: string;
  swatch: string;
  isDark: boolean;
  frame: string;
  tiles: [string, string, string, string];
  tileText: [string, string, string, string];
  numStroke: string;
  pawnColors: ReadonlyArray<string>;
  pawnStroke: string;
  pawnText: string;
}

export const BOARD_THEMES: Record<SnakeBoardThemeId, SnakeThemeConfig> = {
  'classic-vibrant': {
    label: 'Classic',
    swatch: '#16A34A',
    isDark: false,
    frame: 'linear-gradient(145deg, #065F46 0%, #064E3B 55%, #047857 100%)',
    tiles: ['#2563EB', '#16A34A', '#FACC15', '#DC2626'],
    tileText: ['#FFFFFF', '#FFFFFF', '#1E293B', '#FFFFFF'],
    numStroke: 'rgba(15, 23, 42, 0.35)',
    pawnColors: SNAKE_PLAYER_COLORS,
    pawnStroke: '#FFFFFF',
    pawnText: '#FFFFFF',
  },
  'royal-wood': {
    label: 'Wood',
    swatch: '#854D27',
    isDark: false,
    frame: 'linear-gradient(145deg, #7C4422 0%, #4A2511 55%, #6B3618 100%)',
    tiles: ['#FEF3C7', '#FDE68A', '#FFFBEB', '#FCD34D'],
    tileText: ['#451A03', '#451A03', '#78350F', '#451A03'],
    numStroke: 'rgba(255, 255, 255, 0.65)',
    pawnColors: ['#B91C1C', '#1D4ED8', '#047857', '#6D28D9', '#BE185D', '#0F172A'],
    pawnStroke: '#FFFFFF',
    pawnText: '#FFFFFF',
  },
  pastel: {
    label: 'Pastel',
    swatch: '#7C3AED',
    isDark: false,
    frame: 'linear-gradient(145deg, #7C3AED 0%, #5B21B6 55%, #6D28D9 100%)',
    tiles: ['#BAE6FD', '#BBF7D0', '#FEF08A', '#FECDD3'],
    tileText: ['#0C4A6E', '#14532D', '#713F12', '#881337'],
    numStroke: 'rgba(255, 255, 255, 0.7)',
    pawnColors: ['#E11D48', '#2563EB', '#059669', '#7C3AED', '#EA580C', '#0F172A'],
    pawnStroke: '#FFFFFF',
    pawnText: '#FFFFFF',
  },
  jungle: {
    label: 'Jungle',
    swatch: '#3F6212',
    isDark: true,
    frame: 'linear-gradient(145deg, #431407 0%, #270C04 55%, #713F12 100%)',
    tiles: ['#3F6212', '#15803D', '#CA8A04', '#4D7C0F'],
    tileText: ['#FEFCE8', '#FEFCE8', '#1C1917', '#FEFCE8'],
    numStroke: 'rgba(0, 0, 0, 0.5)',
    pawnColors: ['#FB7185', '#38BDF8', '#FDE047', '#E879F9', '#FDBA74', '#F8FAFC'],
    pawnStroke: '#0F172A',
    pawnText: '#0F172A',
  },
  ocean: {
    label: 'Ocean',
    swatch: '#0284C7',
    isDark: false,
    frame: 'linear-gradient(145deg, #075985 0%, #0C4A6E 55%, #0284C7 100%)',
    tiles: ['#0EA5E9', '#06B6D4', '#FDE68A', '#FB7185'],
    tileText: ['#FFFFFF', '#FFFFFF', '#451A03', '#FFFFFF'],
    numStroke: 'rgba(15, 23, 42, 0.35)',
    pawnColors: ['#DC2626', '#1E3A8A', '#FACC15', '#7C3AED', '#10B981', '#0F172A'],
    pawnStroke: '#FFFFFF',
    pawnText: '#FFFFFF',
  },
  jaipur: {
    label: 'Jaipur',
    swatch: '#C2410C',
    isDark: false,
    frame: 'linear-gradient(145deg, #9A3412 0%, #7C2D12 55%, #B45309 100%)',
    tiles: ['#C2410C', '#0F766E', '#F59E0B', '#FEF3C7'],
    tileText: ['#FFFFFF', '#FFFFFF', '#451A03', '#7C2D12'],
    numStroke: 'rgba(0, 0, 0, 0.2)',
    pawnColors: ['#BE185D', '#1D4ED8', '#15803D', '#6D28D9', '#0F172A', '#E11D48'],
    pawnStroke: '#FFFFFF',
    pawnText: '#FFFFFF',
  },
  'obsidian-glow': {
    label: 'Obsidian',
    swatch: '#0F172A',
    isDark: true,
    frame: 'linear-gradient(145deg, #334155 0%, #020617 55%, #1E293B 100%)',
    tiles: ['#111827', '#1E293B', '#0F172A', '#1E1B4B'],
    tileText: ['#93C5FD', '#6EE7B7', '#FDE047', '#F9A8D4'],
    numStroke: 'rgba(0, 0, 0, 0.8)',
    pawnColors: ['#F43F5E', '#38BDF8', '#FDE047', '#4ADE80', '#C084FC', '#FB923C'],
    pawnStroke: '#020617',
    pawnText: '#020617',
  },
  'coral-reef': {
    label: 'Coral',
    swatch: '#0D9488',
    isDark: false,
    frame: 'linear-gradient(145deg, #115E59 0%, #134E4A 55%, #0F766E 100%)',
    tiles: ['#CCFBF1', '#FED7AA', '#E0F2FE', '#FDE68A'],
    tileText: ['#115E59', '#9A3412', '#075985', '#92400E'],
    numStroke: 'rgba(255, 255, 255, 0.6)',
    pawnColors: ['#DC2626', '#0369A1', '#15803D', '#9333EA', '#C2410C', '#0F172A'],
    pawnStroke: '#FFFFFF',
    pawnText: '#FFFFFF',
  },
  blocks: {
    label: 'Blocks', swatch: '#5DAE38', isDark: false, frame: 'linear-gradient(180deg, #6CC043 0 5%, #8C5A2E 5% 100%)',
    tiles: ['#8FD35F', '#C79A6B', '#B9E68C', '#DDBB8E'], tileText: ['#1D3A0B', '#3A2209', '#1D3A0B', '#3A2209'], numStroke: 'rgba(255, 255, 255, 0.55)',
    pawnColors: ['#D8402B', '#2F6FC2', '#EDB52B', '#7F57C2', '#1E1B18', '#2A9D93'], pawnStroke: '#FFFFFF', pawnText: '#FFFFFF',
  },
  cabinet: {
    label: 'Arcade', swatch: '#7B2CFF', isDark: true, frame: 'linear-gradient(145deg, #7B2CFF 0%, #0B0720 50%, #FF2E88 100%)',
    tiles: ['#241A55', '#3A1F6B', '#172A66', '#4A1B5C'], tileText: ['#FFE14A', '#8CF0FF', '#FF9CCB', '#A9FFC9'], numStroke: 'rgba(0, 0, 0, 0.6)',
    pawnColors: ['#FF3D5E', '#3F8BFF', '#2BE07A', '#FFE14A', '#FF8E2B', '#22D8D0'], pawnStroke: '#FFFFFF', pawnText: '#FFFFFF',
  },
};

export const SNAKE_THEME_IDS = Object.keys(BOARD_THEMES) as SnakeBoardThemeId[];
export const SNAKE_THEME_OPTIONS = SNAKE_THEME_IDS.map((id) => ({
  id,
  label: BOARD_THEMES[id].label,
  swatch: BOARD_THEMES[id].swatch,
  isDark: BOARD_THEMES[id].isDark,
}));
