export type CheckersThemeId = 'classic-slate' | 'walnut' | 'emerald' | 'obsidian-gold' | 'royal-plum' | 'ocean' | 'blocks' | 'cabinet';

export const CHECKERS_THEMES: Record<
  CheckersThemeId,
  {
    label: string;
    swatch: string;
    isDark: boolean;
    frame: string;
    light: string;
    dark: string;
    p1: string;
    p1Border: string;
    p1Crown: string;
    p1Dot: string;
    p2: string;
    p2Border: string;
    p2Crown: string;
    p2Dot: string;
  }
> = {
  'classic-slate': {
    label: 'Slate',
    swatch: '#334155',
    isDark: false,
    frame: '#3B1F0F',
    light: '#F1E4CF',
    dark: '#334155',
    p1: 'linear-gradient(135deg, #F87171, #DC2626 55%, #7F1D1D)',
    p1Border: '#FECACA',
    p1Crown: '#FDE047',
    p1Dot: '#DC2626',
    p2: 'linear-gradient(135deg, #94A3B8, #334155 55%, #0F172A)',
    p2Border: '#E2E8F0',
    p2Crown: '#FDE047',
    p2Dot: '#334155',
  },
  walnut: {
    label: 'Wood',
    swatch: '#854D27',
    isDark: false,
    frame: '#3E1C0A',
    light: '#F5DEB3',
    dark: '#7C4422',
    p1: 'linear-gradient(135deg, #FB7185, #BE123C 55%, #4C0519)',
    p1Border: '#FFE4E6',
    p1Crown: '#FDE047',
    p1Dot: '#BE123C',
    p2: 'linear-gradient(135deg, #F8FAFC, #CBD5E1 55%, #64748B)',
    p2Border: '#FFFFFF',
    p2Crown: '#B45309',
    p2Dot: '#CBD5E1',
  },
  emerald: {
    label: 'Emerald',
    swatch: '#166534',
    isDark: false,
    frame: '#064E3B',
    light: '#ECFDF5',
    dark: '#166534',
    p1: 'linear-gradient(135deg, #FDBA74, #EA580C 55%, #7C2D12)',
    p1Border: '#FFEDD5',
    p1Crown: '#FEF9C3',
    p1Dot: '#EA580C',
    p2: 'linear-gradient(135deg, #FEF9C3, #EAB308 55%, #854D0E)',
    p2Border: '#FFFFFF',
    p2Crown: '#451A03',
    p2Dot: '#EAB308',
  },
  'obsidian-gold': {
    label: 'Obsidian',
    swatch: '#D4AF37',
    isDark: true,
    frame: '#713F12',
    light: '#27272A',
    dark: '#09090B',
    p1: 'linear-gradient(135deg, #FB7185, #E11D48 55%, #881337)',
    p1Border: '#FECDD3',
    p1Crown: '#FEF08A',
    p1Dot: '#E11D48',
    p2: 'linear-gradient(135deg, #FEF08A, #EAB308 55%, #A16207)',
    p2Border: '#FFFBEB',
    p2Crown: '#422006',
    p2Dot: '#EAB308',
  },
  'royal-plum': {
    label: 'Plum',
    swatch: '#6B21A8',
    isDark: true,
    frame: '#3B0764',
    light: '#4C1D95',
    dark: '#1E1B4B',
    p1: 'linear-gradient(135deg, #F9A8D4, #DB2777 55%, #831843)',
    p1Border: '#FCE7F3',
    p1Crown: '#FDE047',
    p1Dot: '#DB2777',
    p2: 'linear-gradient(135deg, #A5F3FC, #06B6D4 55%, #0E7490)',
    p2Border: '#ECFEFF',
    p2Crown: '#083344',
    p2Dot: '#06B6D4',
  },
  ocean: {
    label: 'Ocean',
    swatch: '#0284C7',
    isDark: false,
    frame: '#0C4A6E',
    light: '#E0F2FE',
    dark: '#0369A1',
    p1: 'linear-gradient(135deg, #FDA4AF, #E11D48 55%, #881337)',
    p1Border: '#FFFFFF',
    p1Crown: '#FDE047',
    p1Dot: '#E11D48',
    p2: 'linear-gradient(135deg, #FDE68A, #F59E0B 55%, #92400E)',
    p2Border: '#FFFBEB',
    p2Crown: '#451A03',
    p2Dot: '#F59E0B',
  },
  blocks: {
    label: 'Blocks', swatch: '#5DAE38', isDark: false, frame: '#6E4522', light: '#BFE58F', dark: '#5B9A38',
    p1: 'linear-gradient(135deg, #FF9C8C, #D8402B 55%, #84200F)', p1Border: '#FFD9CF', p1Crown: '#FFE14A', p1Dot: '#D8402B',
    p2: 'linear-gradient(135deg, #C79A6B, #7A4C27 55%, #3E230E)', p2Border: '#F0D9BE', p2Crown: '#FFE14A', p2Dot: '#7A4C27',
  },
  cabinet: {
    label: 'Arcade', swatch: '#7B2CFF', isDark: true, frame: '#0B0720', light: '#43317F', dark: '#1D1442',
    p1: 'linear-gradient(135deg, #FF9CCB, #FF2E88 55%, #8C0A48)', p1Border: '#FFD6EA', p1Crown: '#FFE14A', p1Dot: '#FF2E88',
    p2: 'linear-gradient(135deg, #A6F4FF, #17C3E8 55%, #07647C)', p2Border: '#DFFBFF', p2Crown: '#241600', p2Dot: '#17C3E8',
  },
};

export const CHECKERS_THEME_IDS = Object.keys(CHECKERS_THEMES) as CheckersThemeId[];
export const CHECKERS_THEME_OPTIONS = CHECKERS_THEME_IDS.map((id) => ({
  id,
  label: CHECKERS_THEMES[id].label,
  swatch: CHECKERS_THEMES[id].swatch,
  isDark: CHECKERS_THEMES[id].isDark,
}));
