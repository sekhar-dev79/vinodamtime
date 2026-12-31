export type TttThemeId = 'classic' | 'chalkboard' | 'wood' | 'neon' | 'pastel' | 'blocks' | 'cabinet';

export const TTT_THEMES: Record<
  TttThemeId,
  {
    label: string;
    swatch: string;
    isDark: boolean;
    cellBg: string;
    cellBorder: string;
    xColor: string;
    oColor: string;
    winBg: string;
    winBorder: string;
    winText: string;
  }
> = {
  classic: {
    label: 'Classic',
    swatch: '#FFFFFF',
    isDark: false,
    cellBg: '#FFFFFF',
    cellBorder: '#CBD5E1',
    xColor: '#4F46E5',
    oColor: '#DC2626',
    winBg: '#DCFCE7',
    winBorder: '#16A34A',
    winText: '#14532D',
  },
  chalkboard: {
    label: 'Chalk',
    swatch: '#14532D',
    isDark: true,
    cellBg: '#064E3B',
    cellBorder: '#34D399',
    xColor: '#FEF08A',
    oColor: '#F9A8D4',
    winBg: '#065F46',
    winBorder: '#FDE047',
    winText: '#FEF9C3',
  },
  wood: {
    label: 'Wood',
    swatch: '#854D27',
    isDark: false,
    cellBg: '#FFFBEB',
    cellBorder: '#92400E',
    xColor: '#7C2D12',
    oColor: '#0F766E',
    winBg: '#FDE68A',
    winBorder: '#B45309',
    winText: '#451A03',
  },
  neon: {
    label: 'Neon',
    swatch: '#0F172A',
    isDark: true,
    cellBg: '#0F172A',
    cellBorder: '#38BDF8',
    xColor: '#38BDF8',
    oColor: '#FB7185',
    winBg: '#1E1B4B',
    winBorder: '#4ADE80',
    winText: '#4ADE80',
  },
  pastel: {
    label: 'Pastel',
    swatch: '#EC4899',
    isDark: false,
    cellBg: '#FFF1F2',
    cellBorder: '#F9A8D4',
    xColor: '#7C3AED',
    oColor: '#DB2777',
    winBg: '#BBF7D0',
    winBorder: '#059669',
    winText: '#064E3B',
  },
  blocks: { label: 'Blocks', swatch: '#5DAE38', isDark: false, cellBg: '#DCF2C2', cellBorder: '#5DAE38', xColor: '#8C3A12', oColor: '#1F5FA8', winBg: '#FFE48A', winBorder: '#B27B00', winText: '#2A1D12' },
  cabinet: { label: 'Arcade', swatch: '#7B2CFF', isDark: true, cellBg: '#150D38', cellBorder: '#7B2CFF', xColor: '#FFE14A', oColor: '#FF5CB0', winBg: '#2B1C66', winBorder: '#7DE6FF', winText: '#7DE6FF' },
};

export const TTT_THEME_IDS = Object.keys(TTT_THEMES) as TttThemeId[];
export const TTT_THEME_OPTIONS = TTT_THEME_IDS.map((id) => ({
  id,
  label: TTT_THEMES[id].label,
  swatch: TTT_THEMES[id].swatch,
  isDark: TTT_THEMES[id].isDark,
}));

export type C4ThemeId = 'classic' | 'obsidian' | 'emerald' | 'royal' | 'sunset' | 'blocks' | 'cabinet';

export const C4_THEMES: Record<
  C4ThemeId,
  {
    label: string;
    swatch: string;
    isDark: boolean;
    frameBg: string;
    slotBg: string;
    p0Bg: string;
    p0Fg: string;
    p1Bg: string;
    p1Fg: string;
    btnBg: string;
  }
> = {
  classic: {
    label: 'Blue',
    swatch: '#1E40AF',
    isDark: false,
    frameBg: '#1E40AF',
    slotBg: '#0B1A57',
    p0Bg: '#F59E0B',
    p0Fg: '#0F172A',
    p1Bg: '#DC2626',
    p1Fg: '#FFFFFF',
    btnBg: 'rgba(255,255,255,0.22)',
  },
  obsidian: {
    label: 'Obsidian',
    swatch: '#0F172A',
    isDark: true,
    frameBg: '#0F172A',
    slotBg: '#1E293B',
    p0Bg: '#38BDF8',
    p0Fg: '#020617',
    p1Bg: '#FACC15',
    p1Fg: '#422006',
    btnBg: 'rgba(56,189,248,0.25)',
  },
  emerald: {
    label: 'Emerald',
    swatch: '#065F46',
    isDark: true,
    frameBg: '#065F46',
    slotBg: '#022C22',
    p0Bg: '#FDE047',
    p0Fg: '#422006',
    p1Bg: '#FB7185',
    p1Fg: '#4C0519',
    btnBg: 'rgba(255,255,255,0.2)',
  },
  royal: {
    label: 'Royal',
    swatch: '#881337',
    isDark: true,
    frameBg: '#4C0519',
    slotBg: '#27030D',
    p0Bg: '#F59E0B',
    p0Fg: '#451A03',
    p1Bg: '#E2E8F0',
    p1Fg: '#0F172A',
    btnBg: 'rgba(253,224,71,0.22)',
  },
  sunset: {
    label: 'Sunset',
    swatch: '#EA580C',
    isDark: false,
    frameBg: '#9A3412',
    slotBg: '#431407',
    p0Bg: '#0EA5E9',
    p0Fg: '#FFFFFF',
    p1Bg: '#FACC15',
    p1Fg: '#422006',
    btnBg: 'rgba(255,255,255,0.25)',
  },
  blocks: { label: 'Blocks', swatch: '#5DAE38', isDark: false, frameBg: '#5DAE38', slotBg: '#4A2D12', p0Bg: '#F6C63C', p0Fg: '#2B1C0B', p1Bg: '#D8402B', p1Fg: '#FFFFFF', btnBg: 'rgba(255,255,255,0.25)' },
  cabinet: { label: 'Arcade', swatch: '#7B2CFF', isDark: true, frameBg: '#4B1FB0', slotBg: '#0B0720', p0Bg: '#FFE14A', p0Fg: '#1C1600', p1Bg: '#FF2E88', p1Fg: '#FFFFFF', btnBg: 'rgba(255,255,255,0.2)' },
};

export const C4_THEME_IDS = Object.keys(C4_THEMES) as C4ThemeId[];
export const C4_THEME_OPTIONS = C4_THEME_IDS.map((id) => ({
  id,
  label: C4_THEMES[id].label,
  swatch: C4_THEMES[id].swatch,
  isDark: C4_THEMES[id].isDark,
}));

export const MEM_THEMES = {
  classic: { label: 'Classic', swatch: '#4F46E5', isDark: false, backBg: '#4F46E5', backFg: '#FFFFFF', openBg: '#FFFFFF', openBorder: '#4F46E5', matchBg: '#DCFCE7', matchBorder: '#16A34A' },
  midnight: { label: 'Midnight', swatch: '#0F172A', isDark: true, backBg: '#1E293B', backFg: '#38BDF8', openBg: '#0F172A', openBorder: '#38BDF8', matchBg: '#065F46', matchBorder: '#34D399' },
  wood: { label: 'Wood', swatch: '#854D27', isDark: false, backBg: '#7C4422', backFg: '#FDE68A', openBg: '#FFFBEB', openBorder: '#B45309', matchBg: '#FEF3C7', matchBorder: '#D97706' },
  sakura: { label: 'Sakura', swatch: '#EC4899', isDark: false, backBg: '#DB2777', backFg: '#FFF1F2', openBg: '#FFF1F2', openBorder: '#EC4899', matchBg: '#DCFCE7', matchBorder: '#10B981' },
  ocean: { label: 'Ocean', swatch: '#0284C7', isDark: false, backBg: '#0369A1', backFg: '#E0F2FE', openBg: '#F0F9FF', openBorder: '#0284C7', matchBg: '#CCFBF1', matchBorder: '#0D9488' },
} as const;
export type MemThemeId = keyof typeof MEM_THEMES;
export const MEM_THEME_IDS = Object.keys(MEM_THEMES) as MemThemeId[];
export const MEM_THEME_OPTIONS = MEM_THEME_IDS.map((id) => ({ id, label: MEM_THEMES[id].label, swatch: MEM_THEMES[id].swatch, isDark: MEM_THEMES[id].isDark }));

export const NR_THEMES = {
  classic: { label: 'Paper', swatch: '#FFFFFF', isDark: false, cellBg: '#FFFFFF', cellBorder: '#CBD5E1', cellFg: '#0F172A', doneBg: '#DCFCE7', doneBorder: '#16A34A', doneFg: '#166534' },
  midnight: { label: 'Neon', swatch: '#0F172A', isDark: true, cellBg: '#0F172A', cellBorder: '#38BDF8', cellFg: '#E0F2FE', doneBg: '#064E3B', doneBorder: '#34D399', doneFg: '#6EE7B7' },
  emerald: { label: 'Emerald', swatch: '#166534', isDark: false, cellBg: '#F0FDF4', cellBorder: '#16A34A', cellFg: '#052E16', doneBg: '#FEF08A', doneBorder: '#CA8A04', doneFg: '#422006' },
  amber: { label: 'Warm', swatch: '#D97706', isDark: false, cellBg: '#FFFBEB', cellBorder: '#D97706', cellFg: '#451A03', doneBg: '#BBF7D0', doneBorder: '#15803D', doneFg: '#052E16' },
  sky: { label: 'Sky', swatch: '#0284C7', isDark: false, cellBg: '#F0F9FF', cellBorder: '#0284C7', cellFg: '#082F49', doneBg: '#C4B5FD', doneBorder: '#7C3AED', doneFg: '#2E1065' },
} as const;
export type NrThemeId = keyof typeof NR_THEMES;
export const NR_THEME_IDS = Object.keys(NR_THEMES) as NrThemeId[];
export const NR_THEME_OPTIONS = NR_THEME_IDS.map((id) => ({ id, label: NR_THEMES[id].label, swatch: NR_THEMES[id].swatch, isDark: NR_THEMES[id].isDark }));
