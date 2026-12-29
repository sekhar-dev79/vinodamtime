/** Board, striker and coin finishes. Pure data. */
export type BoardSkinId =
  | 'classic-teak'
  | 'walnut'
  | 'royal-rosewood'
  | 'emerald-club'
  | 'cyber-slate'
  | 'midnight-neon'
  | 'marble-gold'
  | 'sandstone-ivory'
  | 'bamboo-zen'
  | 'sunset-mahogany'
  | 'lotus-mandala'
  | 'jaipur-heritage'
  | 'carbon-pro'
  | 'galaxy-nebula'
  | 'artdeco-gold'
  | 'royal-peacock';
export type StrikerSkinId = 'ocean-pearl' | 'ivory-gold' | 'ruby-star' | 'jade-disc' | 'obsidian-pro';
export type CoinSkinId = 'turned-wood' | 'royal-engraved' | 'festival' | 'cyan-frost' | 'gold-pearl';

export interface BoardSkin {
  id: BoardSkinId;
  label: string;
  isDark?: boolean;
  backdrop: string;
  frameOuter: string;
  frameInner: string;
  cornerCap: string;
  cornerCapHighlight: string;
  surface: string;
  surfaceInner: string;
  grainColor: string;
  lineColor: string;
  accentColor: string;
  pocketBg: string;
  baselineCircle: string;
  marble?: boolean;
  pattern?: 'lotus' | 'jaipur' | 'carbon' | 'galaxy' | 'artdeco' | 'peacock';
}

export const BOARD_SKINS: ReadonlyArray<BoardSkin> = [
  {
    id: 'classic-teak',
    label: 'Classic Teak',
    backdrop: 'radial-gradient(circle at 50% 35%, #0F766E 0%, #064E3B 75%, #042F2E 100%)',
    frameOuter: '#4A2511',
    frameInner: '#854D27',
    cornerCap: '#CA8A04',
    cornerCapHighlight: '#FEF08A',
    surface: '#E6BD80',
    surfaceInner: '#F6DCA9',
    grainColor: 'rgba(130, 74, 24, 0.085)',
    lineColor: '#5C2610',
    accentColor: '#DC2626',
    pocketBg: '#090D16',
    baselineCircle: '#16A34A',
  },
  {
    id: 'walnut',
    label: 'Tournament Walnut',
    backdrop: 'radial-gradient(circle at 50% 35%, #7F1D1D 0%, #450A0A 75%, #2B0606 100%)',
    frameOuter: '#26140D',
    frameInner: '#593322',
    cornerCap: '#D97706',
    cornerCapHighlight: '#FDE68A',
    surface: '#D9A773',
    surfaceInner: '#EBC89E',
    grainColor: 'rgba(72, 36, 18, 0.085)',
    lineColor: '#3B1C0E',
    accentColor: '#B91C1C',
    pocketBg: '#070709',
    baselineCircle: '#B45309',
  },
  {
    id: 'royal-rosewood',
    label: 'Royal Rosewood',
    backdrop: 'radial-gradient(circle at 50% 35%, #581C87 0%, #3B0764 78%, #1E0533 100%)',
    frameOuter: '#3B0F1A',
    frameInner: '#781D32',
    cornerCap: '#D4AF37',
    cornerCapHighlight: '#FEF9C3',
    surface: '#EFD8B1',
    surfaceInner: '#FAF0DA',
    grainColor: 'rgba(109, 26, 43, 0.065)',
    lineColor: '#4A121F',
    accentColor: '#B45309',
    pocketBg: '#0F070A',
    baselineCircle: '#B91C1C',
  },
  {
    id: 'emerald-club',
    label: 'Emerald Club',
    backdrop: 'radial-gradient(circle at 50% 35%, #1E3A8A 0%, #0F172A 80%, #020617 100%)',
    frameOuter: '#0E3325',
    frameInner: '#1B6648',
    cornerCap: '#EAB308',
    cornerCapHighlight: '#FEF08A',
    surface: '#EFE3CA',
    surfaceInner: '#FAF3E3',
    grainColor: 'rgba(20, 83, 45, 0.055)',
    lineColor: '#14532D',
    accentColor: '#DC2626',
    pocketBg: '#04120D',
    baselineCircle: '#DC2626',
  },
  {
    id: 'marble-gold',
    label: 'Marble Gold',
    backdrop: 'radial-gradient(circle at 50% 35%, #334155 0%, #0F172A 80%, #020617 100%)',
    frameOuter: '#713F12',
    frameInner: '#CA8A04',
    cornerCap: '#FACC15',
    cornerCapHighlight: '#FEFCE8',
    surface: '#E2E8F0',
    surfaceInner: '#FFFFFF',
    grainColor: 'rgba(100, 116, 139, 0.11)',
    lineColor: '#92400E',
    accentColor: '#B45309',
    pocketBg: '#020617',
    baselineCircle: '#D97706',
    marble: true,
  },
  {
    id: 'bamboo-zen',
    label: 'Bamboo Zen',
    backdrop: 'radial-gradient(circle at 50% 35%, #3F6212 0%, #1A2E05 80%, #0D1903 100%)',
    frameOuter: '#14532D',
    frameInner: '#16A34A',
    cornerCap: '#B45309',
    cornerCapHighlight: '#FDE68A',
    surface: '#E3D598',
    surfaceInner: '#F4ECC2',
    grainColor: 'rgba(77, 124, 15, 0.08)',
    lineColor: '#365314',
    accentColor: '#C2410C',
    pocketBg: '#0A1A0F',
    baselineCircle: '#EA580C',
  },
  {
    id: 'sunset-mahogany',
    label: 'Sunset Mahogany',
    backdrop: 'radial-gradient(circle at 50% 35%, #9A3412 0%, #431407 80%, #1C0702 100%)',
    frameOuter: '#431407',
    frameInner: '#9A3412',
    cornerCap: '#EA580C',
    cornerCapHighlight: '#FED7AA',
    surface: '#EBC3A4',
    surfaceInner: '#FCE1CC',
    grainColor: 'rgba(154, 52, 18, 0.075)',
    lineColor: '#7C2D12',
    accentColor: '#BE123C',
    pocketBg: '#120704',
    baselineCircle: '#BE123C',
  },
  {
    id: 'cyber-slate',
    label: 'Cyber Slate',
    isDark: true,
    backdrop: 'radial-gradient(circle at 50% 35%, #1E293B 0%, #090D16 80%, #020617 100%)',
    frameOuter: '#0F172A',
    frameInner: '#334155',
    cornerCap: '#0EA5E9',
    cornerCapHighlight: '#BAE6FD',
    surface: '#1F2C40',
    surfaceInner: '#2C3D57',
    grainColor: 'rgba(56, 189, 248, 0.06)',
    lineColor: '#38BDF8',
    accentColor: '#F59E0B',
    pocketBg: '#020617',
    baselineCircle: '#F43F5E',
  },
  {
    id: 'midnight-neon',
    label: 'Midnight Neon',
    isDark: true,
    backdrop: 'radial-gradient(circle at 50% 35%, #312E81 0%, #0F0A24 78%, #020617 100%)',
    frameOuter: '#1E1B4B',
    frameInner: '#4338CA',
    cornerCap: '#EC4899',
    cornerCapHighlight: '#FBCFE8',
    surface: '#13162D',
    surfaceInner: '#1E2245',
    grainColor: 'rgba(167, 139, 250, 0.08)',
    lineColor: '#A78BFA',
    accentColor: '#22D3EE',
    pocketBg: '#020617',
    baselineCircle: '#EC4899',
  },
  {
    id: 'sandstone-ivory',
    label: 'Sandstone Ivory',
    backdrop: 'radial-gradient(circle at 50% 35%, #78716C 0%, #292524 80%, #1C1917 100%)',
    frameOuter: '#57534E',
    frameInner: '#A8A29E',
    cornerCap: '#D97706',
    cornerCapHighlight: '#FEF3C7',
    surface: '#EFE9DD',
    surfaceInner: '#FFFDF8',
    grainColor: 'rgba(120, 113, 108, 0.09)',
    lineColor: '#57534E',
    accentColor: '#B45309',
    pocketBg: '#1C1917',
    baselineCircle: '#0F766E',
    marble: true,
  },
  {
    id: 'lotus-mandala',
    label: 'Lotus Mandala',
    backdrop: 'radial-gradient(circle at 50% 35%, #065F46 0%, #022C22 80%, #011913 100%)',
    frameOuter: '#064E3B',
    frameInner: '#B45309',
    cornerCap: '#FACC15',
    cornerCapHighlight: '#FEF9C3',
    surface: '#F6E8CC',
    surfaceInner: '#FFF8E7',
    grainColor: 'rgba(180, 83, 9, 0.07)',
    lineColor: '#0F766E',
    accentColor: '#BE185D',
    pocketBg: '#041E17',
    baselineCircle: '#D97706',
    pattern: 'lotus',
  },
  {
    id: 'jaipur-heritage',
    label: 'Jaipur Heritage',
    backdrop: 'radial-gradient(circle at 50% 35%, #9A3412 0%, #431407 80%, #200902 100%)',
    frameOuter: '#7C2D12',
    frameInner: '#D97706',
    cornerCap: '#F59E0B',
    cornerCapHighlight: '#FEF3C7',
    surface: '#FDE8CD',
    surfaceInner: '#FFF5E6',
    grainColor: 'rgba(194, 65, 12, 0.07)',
    lineColor: '#9A3412',
    accentColor: '#0F766E',
    pocketBg: '#270A03',
    baselineCircle: '#BE185D',
    pattern: 'jaipur',
  },
  {
    id: 'carbon-pro',
    label: 'Carbon Pro',
    isDark: true,
    backdrop: 'radial-gradient(circle at 50% 35%, #27272A 0%, #09090B 82%, #000000 100%)',
    frameOuter: '#09090B',
    frameInner: '#3F3F46',
    cornerCap: '#F97316',
    cornerCapHighlight: '#FED7AA',
    surface: '#18181B',
    surfaceInner: '#27272A',
    grainColor: 'rgba(255, 255, 255, 0.055)',
    lineColor: '#FB923C',
    accentColor: '#22D3EE',
    pocketBg: '#000000',
    baselineCircle: '#F97316',
    pattern: 'carbon',
  },
  {
    id: 'galaxy-nebula',
    label: 'Galaxy Nebula',
    isDark: true,
    backdrop: 'radial-gradient(circle at 50% 35%, #4C1D95 0%, #0F0A24 78%, #020617 100%)',
    frameOuter: '#1E1B4B',
    frameInner: '#6D28D9',
    cornerCap: '#38BDF8',
    cornerCapHighlight: '#E0F2FE',
    surface: '#121033',
    surfaceInner: '#261854',
    grainColor: 'rgba(196, 181, 253, 0.14)',
    lineColor: '#67E8F9',
    accentColor: '#F472B6',
    pocketBg: '#020617',
    baselineCircle: '#C084FC',
    pattern: 'galaxy',
  },
  {
    id: 'artdeco-gold',
    label: 'Art Deco Gold',
    isDark: true,
    backdrop: 'radial-gradient(circle at 50% 35%, #292524 0%, #0C0A09 82%, #000000 100%)',
    frameOuter: '#1C1917',
    frameInner: '#CA8A04',
    cornerCap: '#FACC15',
    cornerCapHighlight: '#FEF9C3',
    surface: '#141416',
    surfaceInner: '#232328',
    grainColor: 'rgba(250, 204, 21, 0.09)',
    lineColor: '#EAB308',
    accentColor: '#38BDF8',
    pocketBg: '#000000',
    baselineCircle: '#FACC15',
    pattern: 'artdeco',
  },
  {
    id: 'royal-peacock',
    label: 'Royal Peacock',
    isDark: true,
    backdrop: 'radial-gradient(circle at 50% 35%, #115E59 0%, #042F2E 80%, #021C1B 100%)',
    frameOuter: '#042F2E',
    frameInner: '#D4AF37',
    cornerCap: '#2DD4BF',
    cornerCapHighlight: '#CCFBF1',
    surface: '#0B3B3A',
    surfaceInner: '#135756',
    grainColor: 'rgba(94, 234, 212, 0.08)',
    lineColor: '#FDE047',
    accentColor: '#2DD4BF',
    pocketBg: '#021514',
    baselineCircle: '#F59E0B',
    pattern: 'peacock',
  },
];

export const STRIKER_SKINS: ReadonlyArray<{
  id: StrikerSkinId;
  label: string;
  outer: string;
  mid: string;
  core: string;
  ring: string;
  emblem: string;
  /** Colour of the streak it leaves, as red, green, blue */
  trail: string;
}> = [
  { id: 'ocean-pearl', label: 'Ocean Pearl', outer: '#075985', mid: '#0284C7', core: '#E0F2FE', ring: '#FFFFFF', emblem: '#0369A1', trail: '56, 189, 248' },
  { id: 'ivory-gold', label: 'Ivory Gold', outer: '#B45309', mid: '#FDE68A', core: '#FFFBEB', ring: '#D97706', emblem: '#92400E', trail: '251, 191, 36' },
  { id: 'ruby-star', label: 'Ruby Star', outer: '#7F1D1D', mid: '#DC2626', core: '#FEE2E2', ring: '#FDE047', emblem: '#991B1B', trail: '248, 82, 62' },
  { id: 'jade-disc', label: 'Jade Disc', outer: '#064E3B', mid: '#10B981', core: '#D1FAE5', ring: '#F0FDF4', emblem: '#065F46', trail: '52, 211, 153' },
  { id: 'obsidian-pro', label: 'Obsidian Pro', outer: '#020617', mid: '#334155', core: '#0F172A', ring: '#22D3EE', emblem: '#67E8F9', trail: '34, 211, 238' },
];

export const COIN_SKINS: ReadonlyArray<{
  id: CoinSkinId;
  label: string;
  white: [string, string, string, string];
  black: [string, string, string, string];
  queen: [string, string, string, string];
}> = [
  {
    id: 'turned-wood',
    label: 'Turned Wood',
    white: ['#FFFDF5', '#EAD6B5', '#A9845B', '#7C5D3A'],
    black: ['#4B5563', '#1E293B', '#0B0F19', '#020617'],
    queen: ['#FB7185', '#DC2626', '#991B1B', '#450A0A'],
  },
  {
    id: 'royal-engraved',
    label: 'Royal Ivory',
    white: ['#FFFFFF', '#FDE68A', '#B45309', '#78350F'],
    black: ['#334155', '#0F172A', '#CA8A04', '#020617'],
    queen: ['#F43F5E', '#BE123C', '#FACC15', '#4C0519'],
  },
  {
    id: 'festival',
    label: 'Festival',
    white: ['#FEF9C3', '#F59E0B', '#B45309', '#78350F'],
    black: ['#818CF8', '#312E81', '#1E1B4B', '#0F0D29'],
    queen: ['#F472B6', '#DB2777', '#FDE047', '#500724'],
  },
  {
    id: 'cyan-frost',
    label: 'Cyan Frost',
    white: ['#FFFFFF', '#E0F2FE', '#38BDF8', '#0284C7'],
    black: ['#94A3B8', '#334155', '#22D3EE', '#0F172A'],
    queen: ['#FDA4AF', '#F43F5E', '#FFE4E6', '#881337'],
  },
  {
    id: 'gold-pearl',
    label: 'Gold Pearl',
    white: ['#FFFBEB', '#FEF08A', '#D97706', '#92400E'],
    black: ['#9CA3AF', '#374151', '#FACC15', '#111827'],
    queen: ['#FDBA74', '#EA580C', '#FEF08A', '#7C2D12'],
  },
];
