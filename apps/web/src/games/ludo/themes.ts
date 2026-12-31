import type { LudoColor } from '@vinodam/game-ludo';

export type LudoBoardThemeId =
  | 'classic'
  | 'velvet'
  | 'heritage'
  | 'neon-arcade'
  | 'midnight-gold'
  | 'emerald-royal'
  | 'festival'
  | 'crystal' | 'blocks' | 'cabinet';

export interface LudoTokenStyle {
  bg: string;
  dark: string;
  light: string;
  gloss: string;
  text: string;
  pinBody: string;
}

export const DEFAULT_COLOR_HEX: Record<LudoColor, LudoTokenStyle> = {
  red: { bg: '#EF4444', dark: '#991B1B', light: '#FEE2E2', gloss: '#FCA5A5', text: '#FFFFFF', pinBody: '#FFFFFF' },
  green: { bg: '#16A34A', dark: '#14532D', light: '#DCFCE7', gloss: '#86EFAC', text: '#FFFFFF', pinBody: '#FFFFFF' },
  yellow: { bg: '#EAB308', dark: '#854D0E', light: '#FEF9C3', gloss: '#FEF08A', text: '#422006', pinBody: '#FFFFFF' },
  blue: { bg: '#2563EB', dark: '#1E3A8A', light: '#DBEAFE', gloss: '#93C5FD', text: '#FFFFFF', pinBody: '#FFFFFF' },
  pink: { bg: '#EC4899', dark: '#9D174D', light: '#FCE7F3', gloss: '#F9A8D4', text: '#FFFFFF', pinBody: '#FFFFFF' },
  orange: { bg: '#F97316', dark: '#9A3412', light: '#FFEDD5', gloss: '#FDBA74', text: '#FFFFFF', pinBody: '#FFFFFF' },
  purple: { bg: '#9333EA', dark: '#581C87', light: '#F3E8FF', gloss: '#D8B4FE', text: '#FFFFFF', pinBody: '#FFFFFF' },
  teal: { bg: '#0D9488', dark: '#115E59', light: '#CCFBF1', gloss: '#5EEAD4', text: '#FFFFFF', pinBody: '#FFFFFF' },
};

export interface LudoTheme {
  label: string;
  swatch: string;
  isDark: boolean;
  frame: string;
  frameRing: string;
  boardBg: string;
  yardInner: string;
  track: string;
  gridLine: string;
  centerBg: string;
  centerStarBg: string;
  centerStarFg: string;
  palette?: Record<LudoColor, LudoTokenStyle>;
}

export const LUDO_THEMES: Record<LudoBoardThemeId, LudoTheme> = {
  classic: {
    label: 'Classic',
    swatch: '#1E3A8A',
    isDark: false,
    frame: 'linear-gradient(145deg, #1E3A8A 0%, #0A1D3B 55%, #1D4ED8 100%)',
    frameRing: 'rgba(147, 197, 253, 0.35)',
    boardBg: '#FFFFFF',
    yardInner: '#FFFFFF',
    track: '#FFFDF9',
    gridLine: 'rgba(148, 163, 184, 0.72)',
    centerBg: '#F8FAFC',
    centerStarBg: '#FFFBEB',
    centerStarFg: '#B45309',
  },
  velvet: {
    label: 'Velvet',
    swatch: '#7E22CE',
    isDark: false,
    frame: 'linear-gradient(145deg, #6B21A8 0%, #2E1065 55%, #7E22CE 100%)',
    frameRing: 'rgba(216, 180, 254, 0.35)',
    boardBg: '#FAF5FF',
    yardInner: '#FFFFFF',
    track: '#FFFFFF',
    gridLine: 'rgba(167, 139, 250, 0.48)',
    centerBg: '#F5F3FF',
    centerStarBg: '#FEF3C7',
    centerStarFg: '#92400E',
  },
  heritage: {
    label: 'Wood',
    swatch: '#854D27',
    isDark: false,
    frame: 'linear-gradient(145deg, #854D27 0%, #3E1C0A 55%, #7C4422 100%)',
    frameRing: 'rgba(253, 230, 138, 0.32)',
    boardBg: '#FFFBEB',
    yardInner: '#FFFDF5',
    track: '#FFF8E7',
    gridLine: 'rgba(146, 64, 14, 0.35)',
    centerBg: '#FEF3C7',
    centerStarBg: '#FFFBEB',
    centerStarFg: '#92400E',
  },
  'neon-arcade': {
    label: 'Neon',
    swatch: '#0EA5E9',
    isDark: true,
    frame: 'linear-gradient(145deg, #0F172A 0%, #020617 55%, #1E1B4B 100%)',
    frameRing: 'rgba(56, 189, 248, 0.45)',
    boardBg: '#0B1120',
    yardInner: '#0F172A',
    track: '#1E293B',
    gridLine: 'rgba(125, 211, 252, 0.35)',
    centerBg: '#0F172A',
    centerStarBg: '#020617',
    centerStarFg: '#38BDF8',
    palette: {
      red: { bg: '#FB7185', dark: '#FFE4E6', light: '#4C0519', gloss: '#FFF1F2', text: '#4C0519', pinBody: '#FFF1F2' },
      green: { bg: '#34D399', dark: '#D1FAE5', light: '#064E3B', gloss: '#ECFDF5', text: '#022C22', pinBody: '#ECFDF5' },
      yellow: { bg: '#FDE047', dark: '#FEF9C3', light: '#422006', gloss: '#FFFFFF', text: '#422006', pinBody: '#FEFCE8' },
      blue: { bg: '#38BDF8', dark: '#E0F2FE', light: '#0C4A6E', gloss: '#F0F9FF', text: '#082F49', pinBody: '#F0F9FF' },
      pink: { bg: '#F472B6', dark: '#FCE7F3', light: '#500724', gloss: '#FDF2F8', text: '#500724', pinBody: '#FDF2F8' },
      orange: { bg: '#FB923C', dark: '#FFEDD5', light: '#431407', gloss: '#FFF7ED', text: '#431407', pinBody: '#FFF7ED' },
      purple: { bg: '#C084FC', dark: '#F3E8FF', light: '#3B0764', gloss: '#FAF5FF', text: '#3B0764', pinBody: '#FAF5FF' },
      teal: { bg: '#2DD4BF', dark: '#CCFBF1', light: '#042F2E', gloss: '#F0FDFA', text: '#042F2E', pinBody: '#F0FDFA' },
    },
  },
  'midnight-gold': {
    label: 'Midnight',
    swatch: '#D4AF37',
    isDark: true,
    frame: 'linear-gradient(145deg, #78350F 0%, #1C1917 50%, #B45309 100%)',
    frameRing: 'rgba(250, 204, 21, 0.55)',
    boardBg: '#111827',
    yardInner: '#18181B',
    track: '#1F2937',
    gridLine: 'rgba(250, 204, 21, 0.28)',
    centerBg: '#09090B',
    centerStarBg: '#451A03',
    centerStarFg: '#FDE047',
    palette: {
      red: { bg: '#F43F5E', dark: '#FECDD3', light: '#4C0519', gloss: '#FFE4E6', text: '#FFFFFF', pinBody: '#FEF3C7' },
      green: { bg: '#10B981', dark: '#A7F3D0', light: '#022C22', gloss: '#D1FAE5', text: '#FFFFFF', pinBody: '#FEF3C7' },
      yellow: { bg: '#FACC15', dark: '#FEF08A', light: '#451A03', gloss: '#FFFFFF', text: '#422006', pinBody: '#FEF3C7' },
      blue: { bg: '#60A5FA', dark: '#DBEAFE', light: '#172554', gloss: '#EFF6FF', text: '#0F172A', pinBody: '#FEF3C7' },
      pink: { bg: '#EC4899', dark: '#FBCFE8', light: '#500724', gloss: '#FCE7F3', text: '#FFFFFF', pinBody: '#FEF3C7' },
      orange: { bg: '#F97316', dark: '#FED7AA', light: '#431407', gloss: '#FFEDD5', text: '#FFFFFF', pinBody: '#FEF3C7' },
      purple: { bg: '#A855F7', dark: '#E9D5FF', light: '#2E1065', gloss: '#F3E8FF', text: '#FFFFFF', pinBody: '#FEF3C7' },
      teal: { bg: '#14B8A6', dark: '#99F6E4', light: '#042F2E', gloss: '#CCFBF1', text: '#042F2E', pinBody: '#FEF3C7' },
    },
  },
  'emerald-royal': {
    label: 'Royal',
    swatch: '#065F46',
    isDark: true,
    frame: 'linear-gradient(145deg, #CA8A04 0%, #064E3B 45%, #A16207 100%)',
    frameRing: 'rgba(254, 240, 138, 0.5)',
    boardBg: '#063B2B',
    yardInner: '#052E22',
    track: '#0B513B',
    gridLine: 'rgba(253, 224, 71, 0.26)',
    centerBg: '#052E22',
    centerStarBg: '#422006',
    centerStarFg: '#FACC15',
    palette: {
      red: { bg: '#F87171', dark: '#FEE2E2', light: '#450A0A', gloss: '#FFF1F2', text: '#450A0A', pinBody: '#FFFBEB' },
      green: { bg: '#4ADE80', dark: '#DCFCE7', light: '#052E16', gloss: '#F0FDF4', text: '#052E16', pinBody: '#FFFBEB' },
      yellow: { bg: '#FDE047', dark: '#FEF9C3', light: '#422006', gloss: '#FFFFFF', text: '#422006', pinBody: '#FFFBEB' },
      blue: { bg: '#7DD3FC', dark: '#E0F2FE', light: '#0C4A6E', gloss: '#F0F9FF', text: '#0C4A6E', pinBody: '#FFFBEB' },
      pink: { bg: '#F9A8D4', dark: '#FCE7F3', light: '#500724', gloss: '#FDF2F8', text: '#500724', pinBody: '#FFFBEB' },
      orange: { bg: '#FDBA74', dark: '#FFEDD5', light: '#431407', gloss: '#FFF7ED', text: '#431407', pinBody: '#FFFBEB' },
      purple: { bg: '#D8B4FE', dark: '#F3E8FF', light: '#3B0764', gloss: '#FAF5FF', text: '#3B0764', pinBody: '#FFFBEB' },
      teal: { bg: '#5EEAD4', dark: '#CCFBF1', light: '#042F2E', gloss: '#F0FDFA', text: '#042F2E', pinBody: '#FFFBEB' },
    },
  },
  festival: {
    label: 'Festival',
    swatch: '#C2410C',
    isDark: false,
    frame: 'linear-gradient(145deg, #C2410C 0%, #7C2D12 55%, #B45309 100%)',
    frameRing: 'rgba(253, 186, 116, 0.4)',
    boardBg: '#FFF7ED',
    yardInner: '#FFFBF5',
    track: '#FFFBEB',
    gridLine: 'rgba(217, 119, 6, 0.32)',
    centerBg: '#FFEDD5',
    centerStarBg: '#FEF3C7',
    centerStarFg: '#B45309',
    palette: {
      red: { bg: '#BE185D', dark: '#831843', light: '#FCE7F3', gloss: '#F9A8D4', text: '#FFFFFF', pinBody: '#FFFFFF' },
      green: { bg: '#0F766E', dark: '#115E59', light: '#CCFBF1', gloss: '#5EEAD4', text: '#FFFFFF', pinBody: '#FFFFFF' },
      yellow: { bg: '#D97706', dark: '#78350F', light: '#FEF3C7', gloss: '#FDE68A', text: '#FFFFFF', pinBody: '#FFFFFF' },
      blue: { bg: '#6D28D9', dark: '#4C1D95', light: '#EDE9FE', gloss: '#C4B5FD', text: '#FFFFFF', pinBody: '#FFFFFF' },
      pink: { bg: '#E11D48', dark: '#9F1239', light: '#FFE4E6', gloss: '#FDA4AF', text: '#FFFFFF', pinBody: '#FFFFFF' },
      orange: { bg: '#C2410C', dark: '#7C2D12', light: '#FFEDD5', gloss: '#FDBA74', text: '#FFFFFF', pinBody: '#FFFFFF' },
      purple: { bg: '#7E22CE', dark: '#581C87', light: '#F3E8FF', gloss: '#D8B4FE', text: '#FFFFFF', pinBody: '#FFFFFF' },
      teal: { bg: '#047857', dark: '#064E3B', light: '#D1FAE5', gloss: '#6EE7B7', text: '#FFFFFF', pinBody: '#FFFFFF' },
    },
  },
  crystal: {
    label: 'Crystal',
    swatch: '#475569',
    isDark: false,
    frame: 'linear-gradient(145deg, #475569 0%, #1E293B 55%, #64748B 100%)',
    frameRing: 'rgba(226, 232, 240, 0.45)',
    boardBg: '#F1F5F9',
    yardInner: '#FFFFFF',
    track: '#FFFFFF',
    gridLine: 'rgba(100, 116, 139, 0.32)',
    centerBg: '#E2E8F0',
    centerStarBg: '#FFFFFF',
    centerStarFg: '#0284C7',
    palette: {
      red: { bg: '#E11D48', dark: '#9F1239', light: '#FFE4E6', gloss: '#FDA4AF', text: '#FFFFFF', pinBody: '#FFFFFF' },
      green: { bg: '#0D9488', dark: '#115E59', light: '#CCFBF1', gloss: '#5EEAD4', text: '#FFFFFF', pinBody: '#FFFFFF' },
      yellow: { bg: '#F59E0B', dark: '#92400E', light: '#FEF3C7', gloss: '#FDE68A', text: '#422006', pinBody: '#FFFFFF' },
      blue: { bg: '#0284C7', dark: '#075985', light: '#E0F2FE', gloss: '#7DD3FC', text: '#FFFFFF', pinBody: '#FFFFFF' },
      pink: { bg: '#DB2777', dark: '#9D174D', light: '#FCE7F3', gloss: '#F9A8D4', text: '#FFFFFF', pinBody: '#FFFFFF' },
      orange: { bg: '#EA580C', dark: '#9A3412', light: '#FFEDD5', gloss: '#FDBA74', text: '#FFFFFF', pinBody: '#FFFFFF' },
      purple: { bg: '#7C3AED', dark: '#5B21B6', light: '#EDE9FE', gloss: '#C4B5FD', text: '#FFFFFF', pinBody: '#FFFFFF' },
      teal: { bg: '#0F766E', dark: '#134E4A', light: '#CCFBF1', gloss: '#5EEAD4', text: '#FFFFFF', pinBody: '#FFFFFF' },
    },
  },
  blocks: {
    label: 'Blocks', swatch: '#5DAE38', isDark: false,
    frame: 'linear-gradient(180deg, #6CC043 0 16%, #8C5A2E 16% 100%)', frameRing: 'rgba(255, 255, 255, 0.35)',
    boardBg: '#F6EEDC', yardInner: '#FBF6E9', track: '#FFFDF4', gridLine: 'rgba(90, 58, 28, 0.55)', centerBg: '#E9DCBE', centerStarBg: '#FFFFFF', centerStarFg: '#6E4522',
    palette: {
      red: { bg: '#D8402B', dark: '#7E1E10', light: '#FFD8CF', gloss: '#FF9C8C', text: '#FFFFFF', pinBody: '#FFFFFF' },
      green: { bg: '#4E9A2C', dark: '#264F13', light: '#DDF3C8', gloss: '#A6DE7F', text: '#FFFFFF', pinBody: '#FFFFFF' },
      yellow: { bg: '#EDB52B', dark: '#7A5506', light: '#FFF0C2', gloss: '#FFDF8A', text: '#3A2700', pinBody: '#FFFFFF' },
      blue: { bg: '#3C7FD0', dark: '#1A3F70', light: '#D6E8FF', gloss: '#9CC6FF', text: '#FFFFFF', pinBody: '#FFFFFF' },
      pink: { bg: '#D65E94', dark: '#7C264E', light: '#FFDCEB', gloss: '#F6A9CB', text: '#FFFFFF', pinBody: '#FFFFFF' },
      orange: { bg: '#DD7220', dark: '#7C3A08', light: '#FFE1C7', gloss: '#FFB97F', text: '#FFFFFF', pinBody: '#FFFFFF' },
      purple: { bg: '#7F57C2', dark: '#43276F', light: '#E9DDFF', gloss: '#C0A4F0', text: '#FFFFFF', pinBody: '#FFFFFF' },
      teal: { bg: '#2A9D93', dark: '#115049', light: '#CFF2EE', gloss: '#86DAD2', text: '#FFFFFF', pinBody: '#FFFFFF' },
    },
  },
  cabinet: {
    label: 'Arcade', swatch: '#7B2CFF', isDark: true,
    frame: 'linear-gradient(145deg, #7B2CFF 0%, #0B0720 45%, #FF2E88 100%)', frameRing: 'rgba(255, 225, 74, 0.55)',
    boardBg: '#120B2E', yardInner: '#1A1140', track: '#1E1549', gridLine: 'rgba(125, 230, 255, 0.42)', centerBg: '#0B0720', centerStarBg: '#2B1C66', centerStarFg: '#FFE14A',
    palette: {
      red: { bg: '#FF3D5E', dark: '#FFC2CC', light: '#4A0A18', gloss: '#FF9AAB', text: '#FFFFFF', pinBody: '#FFFFFF' },
      green: { bg: '#2BE07A', dark: '#C4FFDC', light: '#063D20', gloss: '#9CFFC6', text: '#04240F', pinBody: '#FFFFFF' },
      yellow: { bg: '#FFE14A', dark: '#FFF6C4', light: '#443700', gloss: '#FFF3B0', text: '#2B2200', pinBody: '#FFFFFF' },
      blue: { bg: '#3F8BFF', dark: '#CFE1FF', light: '#0B2558', gloss: '#A9CBFF', text: '#FFFFFF', pinBody: '#FFFFFF' },
      pink: { bg: '#FF5CB0', dark: '#FFD3EA', light: '#4C0A30', gloss: '#FFAAD6', text: '#FFFFFF', pinBody: '#FFFFFF' },
      orange: { bg: '#FF8E2B', dark: '#FFE0C2', light: '#4A2100', gloss: '#FFC48F', text: '#2B1200', pinBody: '#FFFFFF' },
      purple: { bg: '#A35CFF', dark: '#E9D6FF', light: '#2C0B58', gloss: '#D0A9FF', text: '#FFFFFF', pinBody: '#FFFFFF' },
      teal: { bg: '#22D8D0', dark: '#C8FFFC', light: '#04403D', gloss: '#97F6F1', text: '#032625', pinBody: '#FFFFFF' },
    },
  },
};

export const LUDO_THEME_IDS = Object.keys(LUDO_THEMES) as LudoBoardThemeId[];
export const LUDO_THEME_OPTIONS = LUDO_THEME_IDS.map((id) => ({
  id,
  label: LUDO_THEMES[id].label,
  swatch: LUDO_THEMES[id].swatch,
  isDark: LUDO_THEMES[id].isDark,
}));
