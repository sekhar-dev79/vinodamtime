export type SudokuThemeId = 'classic' | 'parchment' | 'midnight' | 'sage' | 'sky';

export const SUDOKU_THEMES: Record<
  SudokuThemeId,
  {
    label: string;
    swatch: string;
    isDark: boolean;
    outerBorder: string;
    cellBg: string;
    cellLine: string;
    boxLine: string;
    peerBg: string;
    sameBg: string;
    selBg: string;
    selRing: string;
    givenText: string;
    inputText: string;
    conflictBg: string;
    conflictText: string;
    noteText: string;
    /** Wash over windows, diagonals and every other jigsaw region */
    specialTint: string;
    hintBg: string;
  }
> = {
  classic: {
    label: 'Paper',
    swatch: '#FFFFFF',
    isDark: false,
    outerBorder: '#0F172A',
    cellBg: '#FFFFFF',
    cellLine: '#CBD5E1',
    boxLine: '#1E293B',
    peerBg: '#EEF2FF',
    sameBg: '#BAE6FD',
    selBg: '#C7D2FE',
    selRing: '#4F46E5',
    givenText: '#0F172A',
    inputText: '#4338CA',
    conflictBg: '#FEE2E2',
    conflictText: '#B91C1C',
    noteText: '#64748B',
    specialTint: 'rgba(99, 102, 241, 0.16)',
    hintBg: '#FFF3C4',
  },
  parchment: {
    label: 'Warm',
    swatch: '#FDE68A',
    isDark: false,
    outerBorder: '#78350F',
    cellBg: '#FFFBEB',
    cellLine: '#E7D5B4',
    boxLine: '#92400E',
    peerBg: '#FEF3C7',
    sameBg: '#FDE68A',
    selBg: '#FCD34D',
    selRing: '#B45309',
    givenText: '#451A03',
    inputText: '#B45309',
    conflictBg: '#FEE2E2',
    conflictText: '#991B1B',
    noteText: '#92400E',
    specialTint: 'rgba(180, 83, 9, 0.16)',
    hintBg: '#FFE9A8',
  },
  midnight: {
    label: 'Midnight',
    swatch: '#0F172A',
    isDark: true,
    outerBorder: '#38BDF8',
    cellBg: '#0F172A',
    cellLine: '#334155',
    boxLine: '#94A3B8',
    peerBg: '#1E293B',
    sameBg: '#0C4A6E',
    selBg: '#1D4ED8',
    selRing: '#38BDF8',
    givenText: '#F8FAFC',
    inputText: '#7DD3FC',
    conflictBg: '#450A0A',
    conflictText: '#FCA5A5',
    noteText: '#94A3B8',
    specialTint: 'rgba(125, 211, 252, 0.17)',
    hintBg: '#4A3F0C',
  },
  sage: {
    label: 'Sage',
    swatch: '#166534',
    isDark: false,
    outerBorder: '#14532D',
    cellBg: '#F0FDF4',
    cellLine: '#BBF7D0',
    boxLine: '#166534',
    peerBg: '#DCFCE7',
    sameBg: '#A7F3D0',
    selBg: '#6EE7B7',
    selRing: '#047857',
    givenText: '#052E16',
    inputText: '#047857',
    conflictBg: '#FEE2E2',
    conflictText: '#B91C1C',
    noteText: '#15803D',
    specialTint: 'rgba(4, 120, 87, 0.16)',
    hintBg: '#FFF3C4',
  },
  sky: {
    label: 'Sky',
    swatch: '#0284C7',
    isDark: false,
    outerBorder: '#075985',
    cellBg: '#F0F9FF',
    cellLine: '#BAE6FD',
    boxLine: '#0369A1',
    peerBg: '#E0F2FE',
    sameBg: '#7DD3FC',
    selBg: '#38BDF8',
    selRing: '#0369A1',
    givenText: '#082F49',
    inputText: '#0284C7',
    conflictBg: '#FEE2E2',
    conflictText: '#B91C1C',
    noteText: '#0369A1',
    specialTint: 'rgba(3, 105, 161, 0.17)',
    hintBg: '#FFF3C4',
  },
};

export const SUDOKU_THEME_IDS = Object.keys(SUDOKU_THEMES) as SudokuThemeId[];
export const SUDOKU_THEME_OPTIONS = SUDOKU_THEME_IDS.map((id) => ({
  id,
  label: SUDOKU_THEMES[id].label,
  swatch: SUDOKU_THEMES[id].swatch,
  isDark: SUDOKU_THEMES[id].isDark,
}));
