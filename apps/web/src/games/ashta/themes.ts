export interface AshtaTheme {
  label: string; swatch: string; isDark: boolean;
  frame: string;
  /** The ground, the squares in the two rings, and the middle */
  ground: string; outer: string; inner: string; middle: string;
  line: string;
  /** The cross on a safe square */
  mark: string;
  /** Rough chalk lines instead of clean ones */
  chalk: boolean;
  pawns: readonly [string, string, string, string];
}
export const ASHTA_THEMES = {
  floor: { label: 'Red floor', swatch: '#A6402B', isDark: true, frame: 'linear-gradient(160deg, #7C2A1B, #571A10)', ground: '#9C3B27', outer: '#A9452F', inner: '#94361F', middle: '#7F2A17', line: '#FFF6E6', mark: '#FFF6E6', chalk: true, pawns: ['#FFD23F', '#3FA7F5', '#5FD16A', '#FF8FB8'] },
  slate: { label: 'Slate', swatch: '#3B4654', isDark: true, frame: 'linear-gradient(160deg, #6B4A2B, #432B16)', ground: '#2E3843', outer: '#36424F', inner: '#2B3540', middle: '#232B35', line: '#F4F7FA', mark: '#FFE08A', chalk: true, pawns: ['#FF6B5E', '#5CB8FF', '#FFD23F', '#7BE08A'] },
  wood: { label: 'Rosewood', swatch: '#8A5630', isDark: false, frame: 'linear-gradient(160deg, #6B3B1A, #3E1F0B)', ground: '#C98F55', outer: '#E3B67E', inner: '#D29C61', middle: '#B0703A', line: '#5A2F10', mark: '#8E2C17', chalk: false, pawns: ['#D42F3F', '#1F6FD6', '#1D8F4B', '#F2B705'] },
  temple: { label: 'Temple', swatch: '#E9C46A', isDark: false, frame: 'linear-gradient(160deg, #C98A1B, #8A5608)', ground: '#F6E3B4', outer: '#FFF4D6', inner: '#FBE0A0', middle: '#F4B942', line: '#8C4A0C', mark: '#B3261E', chalk: false, pawns: ['#C62839', '#1C5FB8', '#177A41', '#7B3FB8'] },
  village: { label: 'Village', swatch: '#6E8F3C', isDark: false, frame: 'linear-gradient(160deg, #7A5A32, #4F381B)', ground: '#B99663', outer: '#D3B27E', inner: '#C09D69', middle: '#A27B47', line: '#FFFFFF', mark: '#C9371E', chalk: true, pawns: ['#D42F3F', '#1762C4', '#1A7D42', '#F0A800'] },
  night: { label: 'Night', swatch: '#1B2350', isDark: true, frame: 'linear-gradient(160deg, #2C3680, #12183F)', ground: '#141A3F', outer: '#1D2556', inner: '#171E48', middle: '#2A2468', line: '#8FA0FF', mark: '#FFD166', chalk: false, pawns: ['#FF5D73', '#38C6FF', '#5DF0A0', '#FFD23F'] },
  blocks: { label: 'Blocks', swatch: '#5DAE38', isDark: false, frame: 'linear-gradient(180deg, #6CC043 0 4%, #8C5A2E 4% 100%)', ground: '#6E4522', outer: '#8FD35F', inner: '#C79A6B', middle: '#F6C63C', line: '#4A2D12', mark: '#A1251B', chalk: false, pawns: ['#D8402B', '#2F6FC2', '#7F57C2', '#F3E9D2'] },
  cabinet: { label: 'Arcade', swatch: '#7B2CFF', isDark: true, frame: 'linear-gradient(145deg, #7B2CFF 0%, #0B0720 50%, #FF2E88 100%)', ground: '#0B0720', outer: '#1E1549', inner: '#2B1C66', middle: '#4B1FB0', line: '#7DE6FF', mark: '#FFE14A', chalk: false, pawns: ['#FFE14A', '#FF5CB0', '#2BE07A', '#22D8D0'] },
} as const satisfies Record<string, AshtaTheme>;
export type AshtaThemeId = keyof typeof ASHTA_THEMES;
export const ASHTA_THEME_IDS = Object.keys(ASHTA_THEMES) as AshtaThemeId[];
export const ASHTA_THEME_OPTIONS = ASHTA_THEME_IDS.map((id) => ({ id, label: ASHTA_THEMES[id].label, swatch: ASHTA_THEMES[id].swatch, isDark: ASHTA_THEMES[id].isDark }));
