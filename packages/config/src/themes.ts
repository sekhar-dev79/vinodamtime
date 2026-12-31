import type { AppearanceMode, FontOverride, GlobalTheme, Locale } from '@vinodam/shared-types';

export interface ThemeFontConfig {
  heading: string;
  body: string;
  number: string;
  googleFontsQuery?: string;
}

export interface ThemePalette {
  bg: string;
  surface: string;
  surfaceMuted: string;
  fg: string;
  fgMuted: string;
  border: string;
  borderStrong: string;
  primary: string;
  primaryFg: string;
  secondary: string;
  secondaryFg: string;
  accent: string;
  accentFg: string;
  success: string;
  warning: string;
  danger: string;
  ring: string;
  /** Outline and hard-shadow colour. Defaults to the text colour, or near black in the dark palette. */
  ink?: string;
}

export type ThemeCategory = 'party' | 'arcade' | 'board' | 'adventure';

export interface ThemeDefinition {
  id: GlobalTheme;
  name: string;
  tagline: string;
  category: ThemeCategory;
  defaultAppearance: 'light' | 'dark';
  /** Page, then the three colours the logo and artwork are painted with */
  previewSwatches: [string, string, string, string];
  light: ThemePalette;
  dark: ThemePalette;
  fonts: ThemeFontConfig;
  radius: string;
  radiusBtn: string;
  borderWidth: string;
  shadowCard: string;
  shadowBtn: string;
  shadowBtnActive: string;
  innerShadow: string;
  headingTransform: 'none' | 'uppercase';
  headingTracking: string;
  /** What the main button is filled with, and its ink. Both default to the primary colour. */
  btnGradient?: string;
  btnFg?: string;
  textGradient?: string;
  ballStyle: 'orb-3d' | 'pixel' | 'neon' | 'gold' | 'comic' | 'glass' | 'wood' | 'clay' | 'paper' | 'sharp' | 'clean';
  surfacePattern: 'none' | 'grain' | 'halftone' | 'scanline' | 'grid' | 'wood' | 'stars' | 'blocks' | 'checker' | 'dotmatrix' | 'ludo' | 'studs' | 'ore' | 'field' | 'tumble' | 'maze' | 'crt';
  transitionMs: string;
  transitionEasing: string;
}

const INDIC_FALLBACK = '"Noto Sans Telugu", "Noto Sans Devanagari", "Noto Sans Tamil", "Noto Sans Kannada", "Noto Sans Malayalam", "Noto Sans Bengali", "Noto Sans Gujarati", "Noto Sans Gurmukhi", "Noto Sans Oriya", system-ui, sans-serif';

export const THEME_DEFINITIONS: ReadonlyArray<ThemeDefinition> = [
  {
    id: 'comic-pop',
    name: 'Comic Pop',
    tagline: 'Sky blue, cream clouds, coral and lemon ink',
    category: 'party',
    defaultAppearance: 'light',
    previewSwatches: ['#16CDF7', '#F26A50', '#FFD91F', '#F0609F'],
    light: {
      bg: '#1CCEF6', surface: '#FFF6DF', surfaceMuted: '#FFE9B8', fg: '#0B1030', fgMuted: '#3A4166',
      border: '#0B1030', borderStrong: '#0B1030', primary: '#4326A8', primaryFg: '#FFF6DF',
      secondary: '#B81A64', secondaryFg: '#FFF6DF', accent: '#BC2D17', accentFg: '#FFF6DF',
      success: '#0B6B3B', warning: '#8A5100', danger: '#BC2D17', ring: '#4326A8', ink: '#0B1030',
    },
    dark: {
      bg: '#161C4A', surface: '#2A2164', surfaceMuted: '#3A2F82', fg: '#FFF6DF', fgMuted: '#C6BFF0',
      border: '#070A22', borderStrong: '#8F78DE', primary: '#2AD4FA', primaryFg: '#0B1030',
      secondary: '#FF8CC0', secondaryFg: '#0B1030', accent: '#FF8F78', accentFg: '#0B1030',
      success: '#5BE49B', warning: '#FFD91F', danger: '#FF9A88', ring: '#FFD91F', ink: '#070A22',
    },
    fonts: { heading: `"Bangers", ${INDIC_FALLBACK}`, body: `"Nunito", ${INDIC_FALLBACK}`, number: `"Bangers", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Bangers&family=Nunito:wght@500;600;700;800' },
    radius: '1.1rem', radiusBtn: '0.85rem', borderWidth: '3px',
    shadowCard: '5px 6px 0 var(--vt-ink)', shadowBtn: '3px 4px 0 var(--vt-ink)', shadowBtnActive: '1px 1px 0 var(--vt-ink)',
    innerShadow: 'none', headingTransform: 'none', headingTracking: '0.03em',
    btnGradient: 'linear-gradient(#FFD91F, #FFD91F)', btnFg: '#0B1030',
    ballStyle: 'comic', surfacePattern: 'halftone', transitionMs: '140ms', transitionEasing: 'cubic-bezier(0.34,1.56,0.64,1)',
  },
  {
    id: 'ludo-party',
    name: 'Ludo Party',
    tagline: 'Four bright armies on a white board',
    category: 'board',
    defaultAppearance: 'light',
    previewSwatches: ['#FFD95A', '#E02B3A', '#FFD23F', '#2563EB'],
    light: {
      bg: '#FFD95A', surface: '#FFFFFF', surfaceMuted: '#FFF1BF', fg: '#1B1B3A', fgMuted: '#4C4C68',
      border: '#1B1B3A', borderStrong: '#1B1B3A', primary: '#1D45C4', primaryFg: '#FFFFFF',
      secondary: '#14713C', secondaryFg: '#FFFFFF', accent: '#BE1D2C', accentFg: '#FFFFFF',
      success: '#14713C', warning: '#8A5100', danger: '#BE1D2C', ring: '#1D45C4',
    },
    dark: {
      bg: '#141833', surface: '#1F2552', surfaceMuted: '#2C346F', fg: '#FFFDF2', fgMuted: '#BCC3EC',
      border: '#3D478F', borderStrong: '#FFD23F', primary: '#FFD23F', primaryFg: '#1B1B3A',
      secondary: '#5BE08E', secondaryFg: '#0C2A17', accent: '#FF8A8A', accentFg: '#33060A',
      success: '#5BE08E', warning: '#FFD23F', danger: '#FF8A8A', ring: '#FFD23F', ink: '#0A0D20',
    },
    fonts: { heading: `"Fredoka", ${INDIC_FALLBACK}`, body: `"Nunito", ${INDIC_FALLBACK}`, number: `"Fredoka", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Fredoka:wght@500;600;700&family=Nunito:wght@500;600;700;800' },
    radius: '1.25rem', radiusBtn: '9999px', borderWidth: '2.5px',
    shadowCard: '0 6px 0 var(--vt-ink)', shadowBtn: '0 4px 0 #7D101B', shadowBtnActive: '0 1px 0 #7D101B',
    innerShadow: 'none', headingTransform: 'none', headingTracking: '-0.01em',
    btnGradient: 'linear-gradient(180deg, #D92B3A 0%, #BE1D2C 100%)', btnFg: '#FFFFFF',
    ballStyle: 'orb-3d', surfacePattern: 'ludo', transitionMs: '200ms', transitionEasing: 'cubic-bezier(0.34,1.56,0.64,1)',
  },
  {
    id: 'festive-india',
    name: 'Tambola Night',
    tagline: 'Marigolds, string lights and lucky tickets',
    category: 'party',
    defaultAppearance: 'light',
    previewSwatches: ['#FFF4E6', '#E8590C', '#F2B705', '#D6246E'],
    light: {
      bg: '#FFF4E6', surface: '#FFFBF3', surfaceMuted: '#FDE8D0', fg: '#4F1E0E', fgMuted: '#8B5E42',
      border: '#F1CFA8', borderStrong: '#DCAA74', primary: '#C2410C', primaryFg: '#FFFBF3',
      secondary: '#BE185D', secondaryFg: '#FFF1F2', accent: '#B45309', accentFg: '#FFFBEB',
      success: '#15803D', warning: '#B45309', danger: '#B91C1C', ring: '#C2410C',
    },
    dark: {
      bg: '#23110A', surface: '#341B11', surfaceMuted: '#462417', fg: '#FFF4E6', fgMuted: '#E5BEA3',
      border: '#5E3220', borderStrong: '#8C4E30', primary: '#FB923C', primaryFg: '#23110A',
      secondary: '#F472B6', secondaryFg: '#2D0A1A', accent: '#FACC15', accentFg: '#23110A',
      success: '#4ADE80', warning: '#FBBF24', danger: '#F87171', ring: '#FACC15',
    },
    fonts: { heading: `"Baloo 2", ${INDIC_FALLBACK}`, body: `"Nunito", ${INDIC_FALLBACK}`, number: `"Baloo 2", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Baloo+2:wght@600;700;800&family=Nunito:wght@500;600;700;800' },
    radius: '1.125rem', radiusBtn: '0.9rem', borderWidth: '1.5px',
    shadowCard: '0 8px 24px -6px rgba(194,65,12,0.14)', shadowBtn: '0 4px 0 #9A3412, 0 8px 16px -4px rgba(194,65,12,0.28)', shadowBtnActive: '0 1px 0 #9A3412',
    innerShadow: 'inset 0 1px 0 rgba(255,255,255,0.65)', headingTransform: 'none', headingTracking: '-0.02em',
    btnGradient: 'linear-gradient(135deg, #C2410C 0%, #BE185D 100%)', btnFg: '#FFFBF3', ballStyle: 'gold', surfacePattern: 'grain', transitionMs: '200ms', transitionEasing: 'cubic-bezier(0.34,1.56,0.64,1)',
  },
  {
    id: 'candy-pop',
    name: 'Candy Puzzle',
    tagline: 'Jelly buttons and bubblegum',
    category: 'party',
    defaultAppearance: 'light',
    previewSwatches: ['#FFF0F8', '#EC4FB4', '#FFC93C', '#9B72FF'],
    light: {
      bg: '#FFF0F8', surface: '#FFFFFF', surfaceMuted: '#FCE1F0', fg: '#4B1F68', fgMuted: '#78568C',
      border: '#F5C4E0', borderStrong: '#E28DC2', primary: '#C02691', primaryFg: '#FFFFFF',
      secondary: '#7C3AED', secondaryFg: '#FFFFFF', accent: '#B45309', accentFg: '#FFFFFF',
      success: '#059669', warning: '#D97706', danger: '#E11D48', ring: '#C02691',
    },
    dark: {
      bg: '#231029', surface: '#34193D', surfaceMuted: '#462252', fg: '#FFF0F8', fgMuted: '#DFBFE5',
      border: '#5E2F6B', borderStrong: '#F472B6', primary: '#F472B6', primaryFg: '#231029',
      secondary: '#C4B5FD', secondaryFg: '#231029', accent: '#FFD65C', accentFg: '#231029',
      success: '#34D399', warning: '#FFD65C', danger: '#FB7185', ring: '#FFD65C',
    },
    fonts: { heading: `"Baloo 2", ${INDIC_FALLBACK}`, body: `"Fredoka", ${INDIC_FALLBACK}`, number: `"Baloo 2", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Baloo+2:wght@600;700;800&family=Fredoka:wght@400;500;600;700' },
    radius: '1.6rem', radiusBtn: '9999px', borderWidth: '2px',
    shadowCard: '0 10px 24px -8px rgba(192,38,145,0.18)', shadowBtn: '0 5px 0 #9D174D, inset 0 2px 2px rgba(255,255,255,0.5)', shadowBtnActive: '0 1px 0 #9D174D',
    innerShadow: 'inset 0 2px 4px rgba(255,255,255,0.6)', headingTransform: 'none', headingTracking: '-0.015em',
    btnGradient: 'linear-gradient(135deg, #C02691 0%, #7C3AED 100%)', btnFg: '#FFFFFF', ballStyle: 'orb-3d', surfacePattern: 'none', transitionMs: '240ms', transitionEasing: 'cubic-bezier(0.34,1.56,0.64,1)',
  },
  {
    id: 'retro-arcade',
    name: 'Retro Arcade',
    tagline: '8-bit cabinet, coins and hard pixels',
    category: 'arcade',
    defaultAppearance: 'dark',
    previewSwatches: ['#191426', '#FF414D', '#FFCC00', '#36D399'],
    light: {
      bg: '#F4F0E1', surface: '#FFFDF5', surfaceMuted: '#E6DEC4', fg: '#1F182E', fgMuted: '#574B6E',
      border: '#1F182E', borderStrong: '#1F182E', primary: '#B45309', primaryFg: '#FFFDF5',
      secondary: '#DC2626', secondaryFg: '#FFFFFF', accent: '#047857', accentFg: '#FFFFFF',
      success: '#047857', warning: '#B45309', danger: '#DC2626', ring: '#B45309',
    },
    dark: {
      bg: '#191426', surface: '#30243F', surfaceMuted: '#3E2E52', fg: '#FFF4D6', fgMuted: '#C5B6D9',
      border: '#6D548E', borderStrong: '#FFCC00', primary: '#FFCC00', primaryFg: '#191426',
      secondary: '#FF6B78', secondaryFg: '#191426', accent: '#36D399', accentFg: '#0B2B1F',
      success: '#36D399', warning: '#FFCC00', danger: '#FF6B78', ring: '#36D399',
    },
    fonts: { heading: `"Press Start 2P", ${INDIC_FALLBACK}`, body: `"Rubik", ${INDIC_FALLBACK}`, number: `"Press Start 2P", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Press+Start+2P&family=Rubik:wght@400;500;600;700' },
    radius: '0.2rem', radiusBtn: '0.2rem', borderWidth: '2px',
    shadowCard: '4px 4px 0 rgba(0,0,0,0.45)', shadowBtn: '3px 3px 0 rgba(0,0,0,0.7)', shadowBtnActive: '0 0 0 rgba(0,0,0,0.7)',
    innerShadow: 'inset 0 2px 0 rgba(255,255,255,0.2)', headingTransform: 'uppercase', headingTracking: '0.01em',
    ballStyle: 'pixel', surfacePattern: 'scanline', transitionMs: '90ms', transitionEasing: 'steps(2, end)',
  },
  {
    id: 'pocket-handheld',
    name: 'Pocket Handheld',
    tagline: 'Four greens on a little LCD screen',
    category: 'arcade',
    defaultAppearance: 'light',
    previewSwatches: ['#C6D69B', '#7FA03A', '#B9DC4F', '#D05A9C'],
    light: {
      bg: '#C6D69B', surface: '#E0EBC3', surfaceMuted: '#B8CB8B', fg: '#0F380F', fgMuted: '#2C512B',
      border: '#0F380F', borderStrong: '#0F380F', primary: '#1F4D1F', primaryFg: '#E8F2CF',
      secondary: '#8B1D5B', secondaryFg: '#FBEAF3', accent: '#8B1D5B', accentFg: '#FBEAF3',
      success: '#1F4D1F', warning: '#6B4A00', danger: '#8F1D1D', ring: '#8B1D5B',
    },
    dark: {
      bg: '#0C2410', surface: '#163619', surfaceMuted: '#214A23', fg: '#D9EAA9', fgMuted: '#A6C379',
      border: '#3B6B35', borderStrong: '#9BBC0F', primary: '#B9DC4F', primaryFg: '#0C2410',
      secondary: '#F29AC8', secondaryFg: '#32081F', accent: '#F29AC8', accentFg: '#32081F',
      success: '#B9DC4F', warning: '#E6D85A', danger: '#FF9C9C', ring: '#F29AC8', ink: '#05140A',
    },
    fonts: { heading: `"Silkscreen", ${INDIC_FALLBACK}`, body: `"Share Tech Mono", ${INDIC_FALLBACK}`, number: `"Silkscreen", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Silkscreen:wght@400;700&family=Share+Tech+Mono' },
    radius: '0.25rem', radiusBtn: '0.25rem', borderWidth: '3px',
    shadowCard: '4px 4px 0 color-mix(in srgb, var(--vt-ink) 45%, transparent)', shadowBtn: '3px 3px 0 color-mix(in srgb, var(--vt-ink) 45%, transparent)', shadowBtnActive: '0 0 0 transparent',
    innerShadow: 'none', headingTransform: 'none', headingTracking: '-0.03em',
    ballStyle: 'pixel', surfacePattern: 'dotmatrix', transitionMs: '80ms', transitionEasing: 'steps(2, end)',
  },
  {
    id: 'neon-arcade',
    name: 'Neon Arcade',
    tagline: 'Midnight arcade under neon tubes',
    category: 'arcade',
    defaultAppearance: 'dark',
    previewSwatches: ['#080810', '#39FF14', '#FF10F0', '#00E5FF'],
    light: {
      bg: '#F2FFF2', surface: '#FFFFFF', surfaceMuted: '#DCFCE7', fg: '#0A1A0A', fgMuted: '#3B5C3B',
      border: '#4ADE80', borderStrong: '#15803D', primary: '#15803D', primaryFg: '#FFFFFF',
      secondary: '#A21CAF', secondaryFg: '#FFFFFF', accent: '#0369A1', accentFg: '#FFFFFF',
      success: '#15803D', warning: '#B45309', danger: '#BE123C', ring: '#15803D',
    },
    dark: {
      bg: '#080810', surface: '#171725', surfaceMuted: '#222238', fg: '#F8FAFC', fgMuted: '#A7A7C2',
      border: '#323254', borderStrong: '#39FF14', primary: '#39FF14', primaryFg: '#061404',
      secondary: '#FF10F0', secondaryFg: '#140014', accent: '#00E5FF', accentFg: '#041B21',
      success: '#39FF14', warning: '#FFE600', danger: '#FF477E', ring: '#00E5FF',
    },
    fonts: { heading: `"Audiowide", ${INDIC_FALLBACK}`, body: `"Rajdhani", ${INDIC_FALLBACK}`, number: `"Audiowide", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Audiowide&family=Rajdhani:wght@500;600;700' },
    radius: '0.6rem', radiusBtn: '0.5rem', borderWidth: '1.5px',
    shadowCard: '0 0 22px -6px rgba(57,255,20,0.22)', shadowBtn: '0 0 18px rgba(57,255,20,0.35)', shadowBtnActive: '0 0 6px rgba(57,255,20,0.5)',
    innerShadow: 'none', headingTransform: 'uppercase', headingTracking: '0.03em',
    ballStyle: 'neon', surfacePattern: 'scanline', transitionMs: '150ms', transitionEasing: 'ease-out',
  },
  {
    id: 'turbo-racer',
    name: 'Turbo Racer',
    tagline: 'Asphalt, chequered flags and hot orange',
    category: 'arcade',
    defaultAppearance: 'dark',
    previewSwatches: ['#171B22', '#FF6A2B', '#FFC400', '#3B9BFF'],
    light: {
      bg: '#E3E8EF', surface: '#FFFFFF', surfaceMuted: '#D3DAE4', fg: '#10141B', fgMuted: '#4A5464',
      border: '#B4BECC', borderStrong: '#10141B', primary: '#0B47C2', primaryFg: '#FFFFFF',
      secondary: '#10141B', secondaryFg: '#FFFFFF', accent: '#B02E00', accentFg: '#FFFFFF',
      success: '#0B6B3B', warning: '#8A5100', danger: '#B3161B', ring: '#0B47C2',
    },
    dark: {
      bg: '#14171D', surface: '#20252E', surfaceMuted: '#2D3440', fg: '#F4F6FA', fgMuted: '#AFB9C9',
      border: '#3A4352', borderStrong: '#FFC400', primary: '#FFC400', primaryFg: '#161200',
      secondary: '#6FB6FF', secondaryFg: '#04182E', accent: '#FF8653', accentFg: '#260B00',
      success: '#4ADE80', warning: '#FFC400', danger: '#FF8080', ring: '#FFC400', ink: '#06080B',
    },
    fonts: { heading: `"Racing Sans One", ${INDIC_FALLBACK}`, body: `"Barlow", ${INDIC_FALLBACK}`, number: `"Racing Sans One", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Racing+Sans+One&family=Barlow:wght@500;600;700;800' },
    radius: '0.6rem', radiusBtn: '0.5rem', borderWidth: '2px',
    shadowCard: '0 10px 22px -10px rgba(0,0,0,0.5)', shadowBtn: '0 4px 0 #9A3300', shadowBtnActive: '0 1px 0 #9A3300',
    innerShadow: 'none', headingTransform: 'none', headingTracking: '0.01em',
    btnGradient: 'linear-gradient(90deg, #FF6A2B 0%, #FF9A1F 100%)', btnFg: '#1C0A00',
    ballStyle: 'sharp', surfacePattern: 'checker', transitionMs: '130ms', transitionEasing: 'ease-out',
  },
  {
    id: 'esports-pro',
    name: 'Esports Arena',
    tagline: 'Sharp tournament black and red',
    category: 'arcade',
    defaultAppearance: 'dark',
    previewSwatches: ['#101014', '#FF3434', '#FFBF40', '#F5F5F5'],
    light: {
      bg: '#F2F3F5', surface: '#FFFFFF', surfaceMuted: '#E4E6EB', fg: '#111114', fgMuted: '#52525B',
      border: '#D4D4D8', borderStrong: '#18181B', primary: '#DC2626', primaryFg: '#FFFFFF',
      secondary: '#27272A', secondaryFg: '#FFFFFF', accent: '#B45309', accentFg: '#FFFFFF',
      success: '#15803D', warning: '#B45309', danger: '#DC2626', ring: '#DC2626',
    },
    dark: {
      bg: '#101014', surface: '#202028', surfaceMuted: '#2E2E38', fg: '#F5F5F5', fgMuted: '#B0B0BA',
      border: '#383844', borderStrong: '#FF3434', primary: '#FF5A5A', primaryFg: '#1A0404',
      secondary: '#3B3B48', secondaryFg: '#FFFFFF', accent: '#FFBF40', accentFg: '#101014',
      success: '#22C55E', warning: '#FFBF40', danger: '#FF4D4D', ring: '#FFBF40',
    },
    fonts: { heading: `"Teko", ${INDIC_FALLBACK}`, body: `"Inter", ${INDIC_FALLBACK}`, number: `"Rajdhani", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Teko:wght@600;700&family=Rajdhani:wght@600;700&family=Inter:wght@400;500;600;700' },
    radius: '0.3rem', radiusBtn: '0.25rem', borderWidth: '1.5px',
    shadowCard: '0 8px 20px rgba(0,0,0,0.22)', shadowBtn: '0 4px 12px rgba(255,52,52,0.25)', shadowBtnActive: '0 1px 4px rgba(0,0,0,0.35)',
    innerShadow: 'none', headingTransform: 'uppercase', headingTracking: '0.03em',
    btnGradient: 'linear-gradient(180deg, #D91F26 0%, #B3131A 100%)', btnFg: '#FFFFFF', ballStyle: 'sharp', surfacePattern: 'none', transitionMs: '130ms', transitionEasing: 'ease-out',
  },
  {
    id: 'wooden-classic',
    name: 'Carrom Club',
    tagline: 'Polished wood and brass',
    category: 'board',
    defaultAppearance: 'light',
    previewSwatches: ['#E8D5B7', '#B5652B', '#D9A441', '#8C3F1C'],
    light: {
      bg: '#E8D5B7', surface: '#FFF4DF', surfaceMuted: '#DEC7A2', fg: '#3E2715', fgMuted: '#614831',
      border: '#B8986E', borderStrong: '#795132', primary: '#6E4627', primaryFg: '#FFF8EB',
      secondary: '#8C6239', secondaryFg: '#FFF8EB', accent: '#7F5612', accentFg: '#FFF8EB',
      success: '#2E6630', warning: '#9A6D1F', danger: '#8C2D19', ring: '#6E4627',
    },
    dark: {
      bg: '#23170E', surface: '#352316', surfaceMuted: '#47301F', fg: '#F4E4C8', fgMuted: '#C9AE8B',
      border: '#664830', borderStrong: '#C49A52', primary: '#C49A52', primaryFg: '#1F130B',
      secondary: '#A67C52', secondaryFg: '#1F130B', accent: '#E6C27A', accentFg: '#1F130B',
      success: '#86EFAC', warning: '#FCD34D', danger: '#FCA5A5', ring: '#C49A52',
    },
    fonts: { heading: `"Lora", Georgia, ${INDIC_FALLBACK}`, body: `"Nunito Sans", ${INDIC_FALLBACK}`, number: `"Lora", Georgia, ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Lora:wght@600;700&family=Nunito+Sans:wght@400;600;700;800' },
    radius: '0.75rem', radiusBtn: '0.6rem', borderWidth: '2px',
    shadowCard: '0 6px 16px rgba(62,39,21,0.18), inset 0 1px 0 rgba(255,255,255,0.45)',
    shadowBtn: '0 4px 0 #472D18, inset 0 1px 0 rgba(255,255,255,0.28)', shadowBtnActive: '0 1px 0 #472D18',
    innerShadow: 'inset 0 2px 4px rgba(62,39,21,0.14)', headingTransform: 'none', headingTracking: '-0.01em',
    ballStyle: 'wood', surfacePattern: 'wood', transitionMs: '180ms', transitionEasing: 'ease-out',
  },
  {
    id: 'royal-kingdom',
    name: 'Royal Chess',
    tagline: 'Emerald velvet and gold crowns',
    category: 'board',
    defaultAppearance: 'dark',
    previewSwatches: ['#102D25', '#D4AF37', '#F2D18B', '#A8324F'],
    light: {
      bg: '#F4EFE4', surface: '#FFFCF5', surfaceMuted: '#E6DEC8', fg: '#163028', fgMuted: '#51635B',
      border: '#D4B97A', borderStrong: '#A6832D', primary: '#184A3B', primaryFg: '#FFF8E1',
      secondary: '#641E32', secondaryFg: '#FFF1F2', accent: '#86600B', accentFg: '#FFFDF5',
      success: '#15803D', warning: '#9A6F10', danger: '#881337', ring: '#A6832D',
    },
    dark: {
      bg: '#102D25', surface: '#1B4035', surfaceMuted: '#245244', fg: '#FFF0CE', fgMuted: '#C5C6AE',
      border: '#4E6B52', borderStrong: '#D4AF37', primary: '#D4AF37', primaryFg: '#102D25',
      secondary: '#8F2D49', secondaryFg: '#FFF1F2', accent: '#F2D18B', accentFg: '#102D25',
      success: '#4ADE80', warning: '#F2D18B', danger: '#FB7185', ring: '#F2D18B',
    },
    fonts: { heading: `"Cinzel", ${INDIC_FALLBACK}`, body: `"Nunito Sans", ${INDIC_FALLBACK}`, number: `"Cinzel", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Cinzel:wght@600;700;800&family=Nunito+Sans:wght@400;600;700;800' },
    radius: '0.85rem', radiusBtn: '0.7rem', borderWidth: '1.5px',
    shadowCard: '0 10px 28px -8px rgba(0,0,0,0.28), inset 0 1px 0 rgba(242,209,139,0.28)',
    shadowBtn: '0 4px 14px rgba(212,175,55,0.25), inset 0 1px 0 rgba(255,255,255,0.35)', shadowBtnActive: '0 2px 6px rgba(0,0,0,0.35)',
    innerShadow: 'inset 0 1px 0 rgba(242,209,139,0.25)', headingTransform: 'none', headingTracking: '0.02em',
    btnGradient: 'linear-gradient(135deg, #E3C25A 0%, #C6982A 100%)', btnFg: '#102D25', ballStyle: 'gold', surfacePattern: 'grain', transitionMs: '220ms', transitionEasing: 'ease-out',
  },
  {
    id: 'block-world',
    name: 'Block Builder',
    tagline: 'Chunky grass, dirt and open sky',
    category: 'adventure',
    defaultAppearance: 'light',
    previewSwatches: ['#93CCFF', '#5DAE38', '#8C5A2E', '#FFC83D'],
    light: {
      bg: '#9AD0FF', surface: '#F6EEDC', surfaceMuted: '#E3D5B8', fg: '#2A1D12', fgMuted: '#57452F',
      border: '#3B2A1A', borderStrong: '#3B2A1A', primary: '#27601A', primaryFg: '#F4FFE9',
      secondary: '#164F8C', secondaryFg: '#FFFFFF', accent: '#7E430F', accentFg: '#FFF6E6',
      success: '#27601A', warning: '#7E4F00', danger: '#A1251B', ring: '#164F8C',
    },
    dark: {
      bg: '#151A22', surface: '#272D38', surfaceMuted: '#363E4C', fg: '#F2EDE0', fgMuted: '#B9BFC9',
      border: '#0A0D12', borderStrong: '#7BD84F', primary: '#86E05B', primaryFg: '#0E240A',
      secondary: '#7CC0FF', secondaryFg: '#06213A', accent: '#F5B050', accentFg: '#2B1700',
      success: '#86E05B', warning: '#FFC83D', danger: '#FF9384', ring: '#FFC83D', ink: '#0A0D12',
    },
    fonts: { heading: `"Pixelify Sans", ${INDIC_FALLBACK}`, body: `"Nunito", ${INDIC_FALLBACK}`, number: `"Pixelify Sans", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Pixelify+Sans:wght@500;600;700&family=Nunito:wght@500;600;700;800' },
    radius: '0', radiusBtn: '0', borderWidth: '3px',
    shadowCard: 'inset 0 4px 0 rgba(255,255,255,0.35), inset 0 -4px 0 rgba(0,0,0,0.12), 0 5px 0 rgba(0,0,0,0.28)',
    shadowBtn: 'inset 0 3px 0 rgba(255,255,255,0.42), inset 0 -5px 0 rgba(0,0,0,0.22)', shadowBtnActive: 'inset 0 4px 0 rgba(0,0,0,0.25)',
    innerShadow: 'none', headingTransform: 'none', headingTracking: '0',
    btnGradient: 'linear-gradient(#6CC043, #6CC043)', btnFg: '#0E240A',
    ballStyle: 'pixel', surfacePattern: 'blocks', transitionMs: '90ms', transitionEasing: 'ease-out',
  },
  {
    id: 'brick-box',
    name: 'Brick Box',
    tagline: 'Toy bricks, round studs and bright plastic',
    category: 'party',
    defaultAppearance: 'light',
    previewSwatches: ['#FFD21F', '#E3262E', '#1C6FE0', '#22A447'],
    light: {
      bg: '#FFD21F', surface: '#FFFFFF', surfaceMuted: '#FFF0B0', fg: '#1C1608', fgMuted: '#50451D',
      border: '#1C1608', borderStrong: '#1C1608', primary: '#1450B4', primaryFg: '#FFFFFF',
      secondary: '#0E6B2C', secondaryFg: '#FFFFFF', accent: '#B0141C', accentFg: '#FFFFFF',
      success: '#0E6B2C', warning: '#7E4F00', danger: '#B0141C', ring: '#1450B4',
    },
    dark: {
      bg: '#10264F', surface: '#1B3A75', surfaceMuted: '#274C93', fg: '#FFFDF2', fgMuted: '#C9D8F7',
      border: '#071530', borderStrong: '#FFD21F', primary: '#FFD21F', primaryFg: '#1C1608',
      secondary: '#74E08F', secondaryFg: '#062410', accent: '#FFA59E', accentFg: '#3A0508',
      success: '#74E08F', warning: '#FFD21F', danger: '#FFA59E', ring: '#FFD21F', ink: '#071530',
    },
    fonts: { heading: `"Bungee", ${INDIC_FALLBACK}`, body: `"Nunito", ${INDIC_FALLBACK}`, number: `"Bungee", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Bungee&family=Nunito:wght@500;600;700;800' },
    radius: '0.7rem', radiusBtn: '0.55rem', borderWidth: '2px',
    shadowCard: 'inset 0 3px 0 rgba(255,255,255,0.5), 0 6px 0 var(--vt-ink)', shadowBtn: 'inset 0 3px 0 rgba(255,255,255,0.4), 0 5px 0 #7D0D13', shadowBtnActive: 'inset 0 2px 0 rgba(255,255,255,0.3), 0 1px 0 #7D0D13',
    innerShadow: 'none', headingTransform: 'none', headingTracking: '0',
    btnGradient: 'linear-gradient(#D11C25, #D11C25)', btnFg: '#FFFFFF',
    ballStyle: 'orb-3d', surfacePattern: 'studs', transitionMs: '110ms', transitionEasing: 'cubic-bezier(0.34,1.56,0.64,1)',
  },
  {
    id: 'crystal-cave',
    name: 'Crystal Cave',
    tagline: 'Dark stone blocks, torchlight and glowing gems',
    category: 'adventure',
    defaultAppearance: 'dark',
    previewSwatches: ['#1C2029', '#35D6E6', '#F4B740', '#B26BFF'],
    light: {
      bg: '#C9CED6', surface: '#F4F5F7', surfaceMuted: '#DEE2E8', fg: '#14181F', fgMuted: '#404A58',
      border: '#2A313C', borderStrong: '#14181F', primary: '#0B5A68', primaryFg: '#FFFFFF',
      secondary: '#6323A8', secondaryFg: '#FFFFFF', accent: '#824600', accentFg: '#FFFFFF',
      success: '#17603A', warning: '#824600', danger: '#A1231C', ring: '#0B5A68',
    },
    dark: {
      bg: '#14171E', surface: '#242A35', surfaceMuted: '#333B49', fg: '#EEF3F8', fgMuted: '#B4BFCC',
      border: '#07090D', borderStrong: '#35D6E6', primary: '#4BE1EF', primaryFg: '#04262B',
      secondary: '#CB9BFF', secondaryFg: '#260A47', accent: '#FFC45C', accentFg: '#321D00',
      success: '#6DE39A', warning: '#FFC45C', danger: '#FF9A8E', ring: '#4BE1EF', ink: '#07090D',
    },
    fonts: { heading: `"Pixelify Sans", ${INDIC_FALLBACK}`, body: `"Rubik", ${INDIC_FALLBACK}`, number: `"Pixelify Sans", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Pixelify+Sans:wght@500;600;700&family=Rubik:wght@400;500;600;700' },
    radius: '0', radiusBtn: '0', borderWidth: '3px',
    shadowCard: 'inset 0 4px 0 rgba(255,255,255,0.13), inset 0 -4px 0 rgba(0,0,0,0.25), 0 5px 0 rgba(0,0,0,0.35)',
    shadowBtn: 'inset 0 3px 0 rgba(255,255,255,0.55), inset 0 -5px 0 rgba(0,0,0,0.25), 0 0 18px rgba(75,225,239,0.35)', shadowBtnActive: 'inset 0 4px 0 rgba(0,0,0,0.28)',
    innerShadow: 'none', headingTransform: 'none', headingTracking: '0',
    btnGradient: 'linear-gradient(#4BE1EF, #4BE1EF)', btnFg: '#04262B',
    ballStyle: 'pixel', surfacePattern: 'ore', transitionMs: '90ms', transitionEasing: 'ease-out',
  },
  {
    id: 'pixel-farm',
    name: 'Pixel Farm',
    tagline: 'Warm fields, a wooden fence and little flowers',
    category: 'adventure',
    defaultAppearance: 'light',
    previewSwatches: ['#A8DB6A', '#E2682B', '#F6D34A', '#4E8FD9'],
    light: {
      bg: '#B4E07A', surface: '#FFF6DD', surfaceMuted: '#F5E1B2', fg: '#2B1C0B', fgMuted: '#574122',
      border: '#6B4420', borderStrong: '#4A2D12', primary: '#8A3208', primaryFg: '#FFF6DD',
      secondary: '#1B4E8E', secondaryFg: '#FFFFFF', accent: '#255A16', accentFg: '#F6FFE9',
      success: '#255A16', warning: '#7E4F00', danger: '#A1251B', ring: '#8A3208',
    },
    dark: {
      bg: '#16241C', surface: '#33291B', surfaceMuted: '#463925', fg: '#FFF3D6', fgMuted: '#D9C49B',
      border: '#0C140F', borderStrong: '#E8B34C', primary: '#FFC45A', primaryFg: '#2B1600',
      secondary: '#8CC4FF', secondaryFg: '#06213A', accent: '#A4E07A', accentFg: '#12290A',
      success: '#A4E07A', warning: '#FFC45A', danger: '#FF9F8C', ring: '#FFC45A', ink: '#0C140F',
    },
    fonts: { heading: `"Jersey 10", "Pixelify Sans", ${INDIC_FALLBACK}`, body: `"Nunito", ${INDIC_FALLBACK}`, number: `"Jersey 10", "Pixelify Sans", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Jersey+10&family=Nunito:wght@500;600;700;800' },
    radius: '0.35rem', radiusBtn: '0.35rem', borderWidth: '3px',
    shadowCard: 'inset 0 0 0 3px rgba(255,255,255,0.4), 0 5px 0 rgba(74,45,18,0.4)',
    shadowBtn: 'inset 0 3px 0 rgba(255,255,255,0.4), inset 0 -4px 0 rgba(0,0,0,0.2)', shadowBtnActive: 'inset 0 4px 0 rgba(0,0,0,0.22)',
    innerShadow: 'none', headingTransform: 'none', headingTracking: '0.02em',
    btnGradient: 'linear-gradient(#F6C63C, #F6C63C)', btnFg: '#2B1C0B',
    ballStyle: 'pixel', surfacePattern: 'field', transitionMs: '110ms', transitionEasing: 'ease-out',
  },
  {
    id: 'block-drop',
    name: 'Block Drop',
    tagline: 'Falling shapes in seven glossy colours',
    category: 'arcade',
    defaultAppearance: 'dark',
    previewSwatches: ['#151B3B', '#FF8A1F', '#2FD0F2', '#9BE22D'],
    light: {
      bg: '#DDE6FF', surface: '#FFFFFF', surfaceMuted: '#EAF0FF', fg: '#111738', fgMuted: '#464F7A',
      border: '#111738', borderStrong: '#111738', primary: '#3437B5', primaryFg: '#FFFFFF',
      secondary: '#0C6A3B', secondaryFg: '#FFFFFF', accent: '#A8320A', accentFg: '#FFFFFF',
      success: '#0C6A3B', warning: '#7E4F00', danger: '#B3182E', ring: '#3437B5',
    },
    dark: {
      bg: '#11162F', surface: '#1E2650', surfaceMuted: '#2B356B', fg: '#F6F8FF', fgMuted: '#BCC6F0',
      border: '#39458A', borderStrong: '#2FD0F2', primary: '#45D8F6', primaryFg: '#03222B',
      secondary: '#B1EE52', secondaryFg: '#152600', accent: '#FFAC5E', accentFg: '#311500',
      success: '#7BE59A', warning: '#FFD54A', danger: '#FF97A3', ring: '#FFD54A', ink: '#070A1A',
    },
    fonts: { heading: `"Bungee", ${INDIC_FALLBACK}`, body: `"Rubik", ${INDIC_FALLBACK}`, number: `"Bungee", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Bungee&family=Rubik:wght@400;500;600;700' },
    radius: '0.3rem', radiusBtn: '0.3rem', borderWidth: '2px',
    shadowCard: 'inset 0 3px 0 rgba(255,255,255,0.16), inset 0 -3px 0 rgba(0,0,0,0.18), 0 8px 18px -6px rgba(5,8,28,0.5)',
    shadowBtn: 'inset 3px 3px 0 rgba(255,255,255,0.5), inset -3px -4px 0 rgba(0,0,0,0.24)', shadowBtnActive: 'inset 3px 4px 0 rgba(0,0,0,0.26)',
    innerShadow: 'none', headingTransform: 'none', headingTracking: '0',
    btnGradient: 'linear-gradient(#FF9A33, #FF9A33)', btnFg: '#291200',
    ballStyle: 'pixel', surfacePattern: 'tumble', transitionMs: '100ms', transitionEasing: 'ease-out',
  },
  {
    id: 'dot-maze',
    name: 'Dot Maze',
    tagline: 'Glowing walls, a trail of dots and one more go',
    category: 'arcade',
    defaultAppearance: 'dark',
    previewSwatches: ['#05060F', '#FFE14A', '#3F63FF', '#FF6FB5'],
    light: {
      bg: '#E3E8FF', surface: '#FFFFFF', surfaceMuted: '#EEF1FF', fg: '#0C1033', fgMuted: '#454C7A',
      border: '#2A3BC4', borderStrong: '#0C1033', primary: '#2B3CC9', primaryFg: '#FFFFFF',
      secondary: '#A3185F', secondaryFg: '#FFFFFF', accent: '#7E4F00', accentFg: '#FFFFFF',
      success: '#0C6A3B', warning: '#7E4F00', danger: '#B3182E', ring: '#A3185F',
    },
    dark: {
      bg: '#05060F', surface: '#0F1330', surfaceMuted: '#1B2150', fg: '#FFFDE8', fgMuted: '#B9C1F2',
      border: '#3F63FF', borderStrong: '#6F8BFF', primary: '#FFE14A', primaryFg: '#1C1600',
      secondary: '#FF8CC4', secondaryFg: '#33051D', accent: '#6FE3FF', accentFg: '#02232C',
      success: '#7BE59A', warning: '#FFE14A', danger: '#FF8E8E', ring: '#FFE14A', ink: '#02030A',
    },
    fonts: { heading: `"Silkscreen", ${INDIC_FALLBACK}`, body: `"Rubik", ${INDIC_FALLBACK}`, number: `"Silkscreen", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Silkscreen:wght@400;700&family=Rubik:wght@400;500;600;700' },
    radius: '0.9rem', radiusBtn: '9999px', borderWidth: '2.5px',
    shadowCard: '0 0 0 3px rgba(63,99,255,0.16), 0 10px 26px -12px rgba(63,99,255,0.6)', shadowBtn: '0 4px 0 #A98B00', shadowBtnActive: '0 1px 0 #A98B00',
    innerShadow: 'none', headingTransform: 'none', headingTracking: '-0.02em',
    btnGradient: 'linear-gradient(#FFE14A, #FFE14A)', btnFg: '#1C1600',
    ballStyle: 'neon', surfacePattern: 'maze', transitionMs: '110ms', transitionEasing: 'ease-out',
  },
  {
    id: 'star-blaster',
    name: 'Star Blaster',
    tagline: 'Marching pixel ships on a green phosphor screen',
    category: 'arcade',
    defaultAppearance: 'dark',
    previewSwatches: ['#03110A', '#4BFF8B', '#FF5C5C', '#FFE066'],
    light: {
      bg: '#D9F2E1', surface: '#F8FFFA', surfaceMuted: '#E5F7EB', fg: '#06210F', fgMuted: '#335743',
      border: '#0B5A2B', borderStrong: '#06210F', primary: '#0B5A2B', primaryFg: '#FFFFFF',
      secondary: '#A3201F', secondaryFg: '#FFFFFF', accent: '#7A4B00', accentFg: '#FFFFFF',
      success: '#0B5A2B', warning: '#7A4B00', danger: '#A3201F', ring: '#0B5A2B',
    },
    dark: {
      bg: '#03110A', surface: '#0A2316', surfaceMuted: '#123523', fg: '#DEFFE9', fgMuted: '#97D8AF',
      border: '#1F7A47', borderStrong: '#4BFF8B', primary: '#4BFF8B', primaryFg: '#032111',
      secondary: '#FF8A80', secondaryFg: '#390705', accent: '#FFE066', accentFg: '#2B2100',
      success: '#4BFF8B', warning: '#FFE066', danger: '#FF8A80', ring: '#FFE066', ink: '#010805',
    },
    fonts: { heading: `"VT323", ${INDIC_FALLBACK}`, body: `"Rubik", ${INDIC_FALLBACK}`, number: `"VT323", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=VT323&family=Rubik:wght@400;500;600;700' },
    radius: '0.25rem', radiusBtn: '0.25rem', borderWidth: '2px',
    shadowCard: '0 0 18px -6px rgba(75,255,139,0.45), inset 0 0 24px rgba(75,255,139,0.05)', shadowBtn: '0 0 16px rgba(75,255,139,0.45), 0 4px 0 #138443', shadowBtnActive: '0 0 10px rgba(75,255,139,0.5), 0 1px 0 #138443',
    innerShadow: 'none', headingTransform: 'none', headingTracking: '0.03em',
    btnGradient: 'linear-gradient(#4BFF8B, #4BFF8B)', btnFg: '#032111',
    ballStyle: 'neon', surfacePattern: 'crt', transitionMs: '80ms', transitionEasing: 'steps(3, end)',
  },
  {
    id: 'scifi-galaxy',
    name: 'Galaxy Quest',
    tagline: 'Deep space, stars and laser blue',
    category: 'adventure',
    defaultAppearance: 'dark',
    previewSwatches: ['#070D24', '#39D5FF', '#FFD166', '#A855F7'],
    light: {
      bg: '#ECF5FF', surface: '#FFFFFF', surfaceMuted: '#D6E8FF', fg: '#0B1736', fgMuted: '#3E5682',
      border: '#B3D1F7', borderStrong: '#2563EB', primary: '#1D4ED8', primaryFg: '#FFFFFF',
      secondary: '#0369A1', secondaryFg: '#FFFFFF', accent: '#7E22CE', accentFg: '#FFFFFF',
      success: '#047857', warning: '#B45309', danger: '#BE123C', ring: '#0284C7',
    },
    dark: {
      bg: '#070D24', surface: '#111D3D', surfaceMuted: '#192A57', fg: '#E0F2FE', fgMuted: '#98B1D6',
      border: '#253D73', borderStrong: '#39D5FF', primary: '#39D5FF', primaryFg: '#051026',
      secondary: '#2563EB', secondaryFg: '#FFFFFF', accent: '#C084FC', accentFg: '#140829',
      success: '#34D399', warning: '#FBBF24', danger: '#FB7185', ring: '#39D5FF',
    },
    fonts: { heading: `"Exo 2", ${INDIC_FALLBACK}`, body: `"Inter", ${INDIC_FALLBACK}`, number: `"Orbitron", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Exo+2:wght@600;700;800&family=Orbitron:wght@600;700&family=Inter:wght@400;500;600;700' },
    radius: '1rem', radiusBtn: '0.75rem', borderWidth: '1.5px',
    shadowCard: '0 10px 30px -10px rgba(57,213,255,0.2)', shadowBtn: '0 0 18px rgba(57,213,255,0.28)', shadowBtnActive: '0 0 8px rgba(57,213,255,0.4)',
    innerShadow: 'inset 0 1px 0 rgba(57,213,255,0.2)', headingTransform: 'none', headingTracking: '0.01em',
    btnGradient: 'linear-gradient(135deg, #0369A1 0%, #7C3AED 100%)', btnFg: '#FFFFFF', ballStyle: 'glass', surfacePattern: 'stars', transitionMs: '200ms', transitionEasing: 'ease-out',
  },
  {
    id: 'dark-fantasy',
    name: 'Dungeon Quest',
    tagline: 'Torchlight, crimson banners, old gold',
    category: 'adventure',
    defaultAppearance: 'dark',
    previewSwatches: ['#100C16', '#C9A86A', '#E0355F', '#8B45C9'],
    light: {
      bg: '#F3ECE6', surface: '#FCF8F4', surfaceMuted: '#E6D9CE', fg: '#23161E', fgMuted: '#634D59',
      border: '#CBB8A6', borderStrong: '#8A1C3A', primary: '#881337', primaryFg: '#FDF2F4',
      secondary: '#581C87', secondaryFg: '#FAF5FF', accent: '#8F6B29', accentFg: '#FCF8F4',
      success: '#166534', warning: '#8F6B29', danger: '#9F1239', ring: '#8F6B29',
    },
    dark: {
      bg: '#100C16', surface: '#211827', surfaceMuted: '#2E2236', fg: '#EDE2D3', fgMuted: '#B8AAC2',
      border: '#4A3652', borderStrong: '#C9A86A', primary: '#FF7A93', primaryFg: '#2A0510',
      secondary: '#7E22CE', secondaryFg: '#FAF5FF', accent: '#C9A86A', accentFg: '#100C16',
      success: '#4ADE80', warning: '#C9A86A', danger: '#FB7185', ring: '#C9A86A',
    },
    fonts: { heading: `"Cinzel", ${INDIC_FALLBACK}`, body: `"Alegreya Sans", ${INDIC_FALLBACK}`, number: `"Cinzel", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Cinzel:wght@600;700;800&family=Alegreya+Sans:wght@400;500;700;800' },
    radius: '0.6rem', radiusBtn: '0.45rem', borderWidth: '1.5px',
    shadowCard: '0 12px 32px rgba(0,0,0,0.45)', shadowBtn: '0 4px 16px rgba(159,18,57,0.35)', shadowBtnActive: '0 1px 4px rgba(0,0,0,0.5)',
    innerShadow: 'inset 0 1px 0 rgba(201,168,106,0.2)', headingTransform: 'none', headingTracking: '0.03em',
    btnGradient: 'linear-gradient(180deg, #B01238 0%, #7F0D2A 100%)', btnFg: '#FFF1F2', ballStyle: 'gold', surfacePattern: 'grain', transitionMs: '260ms', transitionEasing: 'ease-out',
  },
  {
    id: 'jungle-adventure',
    name: 'Jungle Adventure',
    tagline: 'Leafy canopy, amber and stone',
    category: 'adventure',
    defaultAppearance: 'light',
    previewSwatches: ['#E6EEDB', '#5E9A1F', '#FACC15', '#C2631A'],
    light: {
      bg: '#E6EEDB', surface: '#F5F8EB', surfaceMuted: '#D6E2C4', fg: '#23351A', fgMuted: '#536646',
      border: '#B8C99F', borderStrong: '#4D7C0F', primary: '#3F6212', primaryFg: '#F7FEE7',
      secondary: '#92400E', secondaryFg: '#FFFBEB', accent: '#A16207', accentFg: '#FFFFFF',
      success: '#166534', warning: '#A16207', danger: '#B91C1C', ring: '#3F6212',
    },
    dark: {
      bg: '#162111', surface: '#22331B', surfaceMuted: '#2F4626', fg: '#ECF4E1', fgMuted: '#B2C49F',
      border: '#446336', borderStrong: '#FACC15', primary: '#A3E635', primaryFg: '#162111',
      secondary: '#FBBF24', secondaryFg: '#241803', accent: '#FACC15', accentFg: '#162111',
      success: '#86EFAC', warning: '#FACC15', danger: '#F87171', ring: '#FACC15',
    },
    fonts: { heading: `"Lilita One", ${INDIC_FALLBACK}`, body: `"Nunito", ${INDIC_FALLBACK}`, number: `"Lilita One", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Lilita+One&family=Nunito:wght@500;600;700' },
    radius: '1rem', radiusBtn: '0.75rem', borderWidth: '2px',
    shadowCard: '0 6px 0 rgba(41,61,32,0.16)', shadowBtn: '0 4px 0 #263E0A', shadowBtnActive: '0 1px 0 #263E0A',
    innerShadow: 'inset 0 2px 0 rgba(255,255,255,0.25)', headingTransform: 'none', headingTracking: '0.01em',
    ballStyle: 'wood', surfacePattern: 'grain', transitionMs: '180ms', transitionEasing: 'cubic-bezier(0.34,1.56,0.64,1)',
  },
];

/**
 * Looks that were retired, and the closest one that is still here.
 * Saved settings and older app versions keep sending these, so they must always resolve.
 */
const RETIRED_THEMES: Record<string, GlobalTheme> = {
  light: 'comic-pop', dark: 'comic-pop', system: 'comic-pop', playful: 'comic-pop',
  classic: 'wooden-classic', traditional: 'festive-india', minimal: 'esports-pro',
  'pixar-3d': 'candy-pop', 'retro-vintage': 'wooden-classic', cyberpunk: 'neon-arcade',
  'indian-traditional': 'festive-india', 'comic-universe': 'comic-pop', 'liquid-glass': 'scifi-galaxy',
  'anime-gaming': 'candy-pop', synthwave: 'neon-arcade', 'clay-3d': 'candy-pop', steampunk: 'dark-fantasy',
  'neon-sports': 'esports-pro', 'ocean-world': 'comic-pop', 'neo-brutalism': 'comic-pop',
  'minimal-gaming': 'esports-pro', 'paper-craft': 'wooden-classic', holographic: 'scifi-galaxy',
};

/** Any stored or received theme id, as one that exists today */
export function normalizeThemeId(id: unknown): GlobalTheme {
  if (typeof id !== 'string') return 'comic-pop';
  if (id === 'high-contrast' || THEME_DEFINITIONS.some((t) => t.id === id)) return id as GlobalTheme;
  return RETIRED_THEMES[id] ?? 'comic-pop';
}

export const isKnownThemeId = (id: string): boolean =>
  id === 'high-contrast' || id in RETIRED_THEMES || THEME_DEFINITIONS.some((t) => t.id === id);

export function resolveThemeDefinition(themeId: GlobalTheme): ThemeDefinition {
  const id = themeId === 'high-contrast' ? 'esports-pro' : normalizeThemeId(themeId);
  return THEME_DEFINITIONS.find((t) => t.id === id) ?? THEME_DEFINITIONS[0]!;
}

export function resolveEffectiveAppearance(
  themeId: GlobalTheme,
  appearance: AppearanceMode,
  prefersDark: boolean,
): 'light' | 'dark' {
  if (themeId === 'high-contrast') return 'dark';
  if (appearance === 'light' || appearance === 'dark') return appearance;
  return prefersDark ? 'dark' : 'light';
}

export function getFontOverrideStack(override: FontOverride, themeFonts: ThemeFontConfig): ThemeFontConfig {
  if (override === 'sans') return { heading: `"Inter", ${INDIC_FALLBACK}`, body: `"Inter", ${INDIC_FALLBACK}`, number: `"Inter", ${INDIC_FALLBACK}` };
  if (override === 'rounded') return { heading: `"Fredoka", ${INDIC_FALLBACK}`, body: `"Nunito", ${INDIC_FALLBACK}`, number: `"Fredoka", ${INDIC_FALLBACK}` };
  if (override === 'classic') return { heading: `"Playfair Display", Georgia, ${INDIC_FALLBACK}`, body: `"Lora", Georgia, ${INDIC_FALLBACK}`, number: `"Lora", ${INDIC_FALLBACK}` };
  if (override === 'mono') return { heading: `"Space Grotesk", monospace`, body: `ui-monospace, Menlo, monospace`, number: `ui-monospace, Menlo, monospace` };
  return themeFonts;
}

/** Accessible foreground color (#111827 or #FFFFFF) for user-customized brand swatches */
export function readableForeground(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const lum = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return lum > 0.42 ? '#111827' : '#FFFFFF';
}

export function buildThemeCssVars(
  themeId: GlobalTheme,
  appearance: 'light' | 'dark',
  opts?: { customPrimary?: string | null; customAccent?: string | null; fontOverride?: FontOverride },
): Record<string, string> {
  const def = resolveThemeDefinition(themeId);
  const isHC = themeId === 'high-contrast';
  const pal: ThemePalette = isHC
    ? {
        bg: '#000000', surface: '#0A0A0A', surfaceMuted: '#1F1F1F', fg: '#FFFFFF', fgMuted: '#FACC15',
        border: '#FFFFFF', borderStrong: '#FACC15', primary: '#FACC15', primaryFg: '#000000',
        secondary: '#38BDF8', secondaryFg: '#000000', accent: '#FACC15', accentFg: '#000000',
        success: '#4ADE80', warning: '#FACC15', danger: '#FF6B6B', ring: '#FACC15',
      }
    : appearance === 'dark'
      ? def.dark
      : def.light;

  const fonts = getFontOverrideStack(opts?.fontOverride ?? 'theme', def.fonts);
  const primary = opts?.customPrimary || pal.primary;
  const primaryFg = opts?.customPrimary ? readableForeground(opts.customPrimary) : pal.primaryFg;
  const accent = opts?.customAccent || pal.accent;
  const accentFg = opts?.customAccent ? readableForeground(opts.customAccent) : pal.accentFg;

  // Decorative colours: the logo and artwork wear the theme too
  const [, pop1, pop2, pop3] = isHC ? ['', '#FACC15', '#38BDF8', '#FFFFFF'] : def.previewSwatches;
  const btnFg = opts?.customPrimary || isHC ? primaryFg : (def.btnFg ?? primaryFg);

  return {
    '--vt-ink': pal.ink ?? (appearance === 'dark' || isHC ? '#05060C' : pal.fg),
    '--vt-pop-1': pop1,
    '--vt-pop-2': pop2,
    '--vt-pop-3': pop3,
    '--vt-btn-fg': btnFg,
    '--vt-bg': pal.bg,
    '--vt-surface': pal.surface,
    '--vt-surface-muted': pal.surfaceMuted,
    '--vt-fg': pal.fg,
    '--vt-fg-muted': pal.fgMuted,
    '--vt-border': pal.border,
    '--vt-border-strong': pal.borderStrong,
    '--vt-primary': primary,
    '--vt-primary-fg': primaryFg,
    '--vt-secondary': pal.secondary,
    '--vt-secondary-fg': pal.secondaryFg,
    '--vt-accent': accent,
    '--vt-accent-fg': accentFg,
    '--vt-gold': accent,
    '--vt-success': pal.success,
    '--vt-warning': pal.warning,
    '--vt-danger': pal.danger,
    '--vt-ring': pal.ring,
    '--vt-font-heading': fonts.heading,
    '--vt-font-body': fonts.body,
    '--vt-font-number': fonts.number,
    '--vt-radius': def.radius,
    '--vt-radius-btn': def.radiusBtn,
    '--vt-border-w': isHC ? '2px' : def.borderWidth,
    '--vt-shadow-card': isHC ? 'none' : def.shadowCard,
    '--vt-shadow-btn': isHC ? 'none' : def.shadowBtn,
    '--vt-shadow-btn-active': def.shadowBtnActive,
    '--vt-inner-shadow': def.innerShadow,
    '--vt-heading-transform': def.headingTransform,
    '--vt-heading-tracking': def.headingTracking,
    '--vt-btn-bg': opts?.customPrimary || isHC ? primary : (def.btnGradient ?? primary),
    '--vt-transition-ms': def.transitionMs,
    '--vt-transition-ease': def.transitionEasing,
  };
}

export const SUPPORTED_LOCALES_META: ReadonlyArray<{
  code: Locale;
  label: string;
  nativeLabel: string;
  brandTitle: string;
  speechTag: string;
}> = [
  { code: 'en', label: 'English', nativeLabel: 'English', brandTitle: 'వినోదం టైమ్', speechTag: 'en-IN' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు', brandTitle: 'వినోదం టైమ్', speechTag: 'te-IN' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', brandTitle: 'विनोदम टाइम', speechTag: 'hi-IN' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்', brandTitle: 'வினோதம் டைம்', speechTag: 'ta-IN' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', brandTitle: 'ವಿನೋದಂ ಟೈಮ್', speechTag: 'kn-IN' },
  { code: 'ml', label: 'Malayalam', nativeLabel: 'മലയാളം', brandTitle: 'വിനോദം ടൈം', speechTag: 'ml-IN' },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা', brandTitle: 'বিনোদন টাইম', speechTag: 'bn-IN' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी', brandTitle: 'विनोदम टाइम', speechTag: 'mr-IN' },
  { code: 'gu', label: 'Gujarati', nativeLabel: 'ગુજરાતી', brandTitle: 'વિનોદમ ટાઈમ', speechTag: 'gu-IN' },
  { code: 'pa', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ', brandTitle: 'ਵਿਨੋਦਮ ਟਾਈਮ', speechTag: 'pa-IN' },
  { code: 'or', label: 'Odia', nativeLabel: 'ଓଡ଼ିଆ', brandTitle: 'ବିନୋଦମ ଟାଇମ୍', speechTag: 'or-IN' },
];
