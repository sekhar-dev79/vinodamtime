export type ChessBoardTheme = 'wood' | 'emerald' | 'slate' | 'midnight' | 'obsidian-gold' | 'rosewood' | 'sakura' | 'blocks' | 'cabinet';

export interface ChessPalette {
  label: string;
  swatch: string;
  isDark: boolean;
  light: string;
  dark: string;
  frame: string;
  whitePiece: string;
  blackPiece: string;
}

export const BOARD_COLORS: Record<ChessBoardTheme, ChessPalette> = {
  wood: {
    label: 'Walnut',
    swatch: '#A46A3D',
    isDark: false,
    light: '#F3DFC1',
    dark: '#A46A3D',
    frame: '#4A2511',
    whitePiece: '#FFFFFF',
    blackPiece: '#18181B',
  },
  emerald: {
    label: 'Emerald',
    swatch: '#4B7B54',
    isDark: false,
    light: '#EAEFDE',
    dark: '#4B7B54',
    frame: '#163A24',
    whitePiece: '#FFFDF7',
    blackPiece: '#141B17',
  },
  slate: {
    label: 'Marble',
    swatch: '#64748B',
    isDark: false,
    light: '#E2E8F0',
    dark: '#64748B',
    frame: '#1E293B',
    whitePiece: '#FFFFFF',
    blackPiece: '#0F172A',
  },
  midnight: {
    label: 'Midnight',
    swatch: '#1E3A8A',
    isDark: true,
    light: '#334155',
    dark: '#0F172A',
    frame: '#020617',
    whitePiece: '#F8FAFC',
    blackPiece: '#38BDF8',
  },
  'obsidian-gold': {
    label: 'Obsidian',
    swatch: '#D4AF37',
    isDark: true,
    light: '#27272A',
    dark: '#111113',
    frame: '#713F12',
    whitePiece: '#FEFCE8',
    blackPiece: '#FACC15',
  },
  rosewood: {
    label: 'Rosewood',
    swatch: '#881337',
    isDark: false,
    light: '#FCE7F3',
    dark: '#9F1239',
    frame: '#4C0519',
    whitePiece: '#FFFFFF',
    blackPiece: '#1E1B4B',
  },
  sakura: {
    label: 'Sakura',
    swatch: '#EC4899',
    isDark: false,
    light: '#FFF1F2',
    dark: '#F472B6',
    frame: '#831843',
    whitePiece: '#FFFFFF',
    blackPiece: '#312E81',
  },
  blocks: { label: 'Blocks', swatch: '#5DAE38', isDark: false, light: '#A9DB74', dark: '#5B9A38', frame: '#6E4522', whitePiece: '#FFF8E4', blackPiece: '#3A2412' },
  cabinet: { label: 'Arcade', swatch: '#7B2CFF', isDark: true, light: '#3A2A6E', dark: '#1D1442', frame: '#0B0720', whitePiece: '#FFE14A', blackPiece: '#FF5C9E' },
};

export const CHESS_THEME_IDS = Object.keys(BOARD_COLORS) as ChessBoardTheme[];
export const CHESS_THEME_OPTIONS = CHESS_THEME_IDS.map((id) => ({
  id,
  label: BOARD_COLORS[id].label,
  swatch: BOARD_COLORS[id].swatch,
  isDark: BOARD_COLORS[id].isDark,
}));
