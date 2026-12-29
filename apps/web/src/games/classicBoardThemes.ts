export type TttThemeId = 'classic' | 'chalkboard' | 'wood' | 'neon' | 'pastel';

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
};

export const TTT_THEME_IDS = Object.keys(TTT_THEMES) as TttThemeId[];
export const TTT_THEME_OPTIONS = TTT_THEME_IDS.map((id) => ({
  id,
  label: TTT_THEMES[id].label,
  swatch: TTT_THEMES[id].swatch,
  isDark: TTT_THEMES[id].isDark,
}));

export type C4ThemeId = 'classic' | 'obsidian' | 'emerald' | 'royal' | 'sunset';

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
    slotBg: '#EFF6FF',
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
    slotBg: '#FFF7ED',
    p0Bg: '#0EA5E9',
    p0Fg: '#FFFFFF',
    p1Bg: '#FACC15',
    p1Fg: '#422006',
    btnBg: 'rgba(255,255,255,0.25)',
  },
};

export const C4_THEME_IDS = Object.keys(C4_THEMES) as C4ThemeId[];
export const C4_THEME_OPTIONS = C4_THEME_IDS.map((id) => ({
  id,
  label: C4_THEMES[id].label,
  swatch: C4_THEMES[id].swatch,
  isDark: C4_THEMES[id].isDark,
}));
