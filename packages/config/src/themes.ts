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
}

export interface ThemeDefinition {
  id: GlobalTheme;
  name: string;
  tagline: string;
  category: 'playful' | 'retro' | 'futuristic' | 'cultural' | 'tactile' | 'clean' | 'premium';
  defaultAppearance: 'light' | 'dark';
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
  btnGradient?: string;
  textGradient?: string;
  ballStyle: 'orb-3d' | 'pixel' | 'neon' | 'gold' | 'comic' | 'glass' | 'wood' | 'clay' | 'paper' | 'sharp' | 'clean';
  surfacePattern: 'none' | 'grain' | 'halftone' | 'scanline' | 'grid' | 'wood';
  transitionMs: string;
  transitionEasing: string;
}

const INDIC_FALLBACK = '"Noto Sans Telugu", "Noto Sans Devanagari", "Noto Sans Tamil", "Noto Sans Kannada", "Noto Sans Malayalam", "Noto Sans Bengali", "Noto Sans Gujarati", "Noto Sans Gurmukhi", "Noto Sans Oriya", system-ui, sans-serif';

export const THEME_DEFINITIONS: ReadonlyArray<ThemeDefinition> = [
  {
    id: 'festive-india',
    name: 'Festive India',
    tagline: 'Saffron, marigold & joyful glow',
    category: 'cultural',
    defaultAppearance: 'light',
    previewSwatches: ['#FFF4E6', '#C2410C', '#BE185D', '#EAB308'],
    light: {
      bg: '#FFF4E6', surface: '#FFFBF3', surfaceMuted: '#FDE8D0', fg: '#4F1E0E', fgMuted: '#8B5E42',
      border: '#F1CFA8', borderStrong: '#DCAA74', primary: '#C2410C', primaryFg: '#FFFBF3',
      secondary: '#BE185D', secondaryFg: '#FFF1F2', accent: '#B45309', accentFg: '#FFFBEB',
      success: '#15803D', warning: '#B45309', danger: '#B91C1C', ring: '#C2410C',
    },
    dark: {
      bg: '#23110A', surface: '#341B11', surfaceMuted: '#462417', fg: '#FFF4E6', fgMuted: '#E5BEA3',
      border: '#5E3220', borderStrong: '#8C4E30', primary: '#FB923C', primaryFg: '#FFFFFF',
      secondary: '#F472B6', secondaryFg: '#2D0A1A', accent: '#FACC15', accentFg: '#23110A',
      success: '#4ADE80', warning: '#FBBF24', danger: '#F87171', ring: '#FACC15',
    },
    fonts: { heading: `"Baloo 2", ${INDIC_FALLBACK}`, body: `"Nunito", ${INDIC_FALLBACK}`, number: `"Baloo 2", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Baloo+2:wght@600;700;800&family=Nunito:wght@500;600;700;800' },
    radius: '1.125rem', radiusBtn: '0.9rem', borderWidth: '1.5px',
    shadowCard: '0 8px 24px -6px rgba(194,65,12,0.14)', shadowBtn: '0 4px 0 #9A3412, 0 8px 16px -4px rgba(194,65,12,0.28)', shadowBtnActive: '0 1px 0 #9A3412',
    innerShadow: 'inset 0 1px 0 rgba(255,255,255,0.65)', headingTransform: 'none', headingTracking: '-0.02em',
    btnGradient: 'linear-gradient(135deg, #EA580C 0%, #BE185D 100%)', ballStyle: 'gold', surfacePattern: 'grain', transitionMs: '200ms', transitionEasing: 'cubic-bezier(0.34,1.56,0.64,1)',
  },
  {
    id: 'pixar-3d',
    name: 'Pixar-Inspired 3D',
    tagline: 'Inflated 3D buttons & glossy orbs',
    category: 'playful',
    defaultAppearance: 'light',
    previewSwatches: ['#E4EFFF', '#7658E9', '#65BFFF', '#FFCC45'],
    light: {
      bg: '#E4EFFF', surface: '#F8FAFF', surfaceMuted: '#DCE8FC', fg: '#29385D', fgMuted: '#56698F',
      border: '#C7DAFA', borderStrong: '#9AB8EC', primary: '#694AE0', primaryFg: '#FFFFFF',
      secondary: '#0284C7', secondaryFg: '#FFFFFF', accent: '#EAB308', accentFg: '#1E293B',
      success: '#16A34A', warning: '#D97706', danger: '#DC2626', ring: '#694AE0',
    },
    dark: {
      bg: '#131A33', surface: '#1E284B', surfaceMuted: '#283563', fg: '#F0F5FF', fgMuted: '#AFC0E4',
      border: '#36467A', borderStrong: '#5268AD', primary: '#7658E9', primaryFg: '#FFFFFF',
      secondary: '#65BFFF', secondaryFg: '#0B1A2E', accent: '#FFCC45', accentFg: '#1E2438',
      success: '#4ADE80', warning: '#FBBF24', danger: '#F87171', ring: '#FFCC45',
    },
    fonts: { heading: `"Fredoka", ${INDIC_FALLBACK}`, body: `"Nunito", ${INDIC_FALLBACK}`, number: `"Fredoka", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Fredoka:wght@500;600;700&family=Nunito:wght@500;600;700;800' },
    radius: '1.5rem', radiusBtn: '1.25rem', borderWidth: '2px',
    shadowCard: '0 12px 26px -8px rgba(41,56,93,0.18), inset 0 2px 0 rgba(255,255,255,0.85)',
    shadowBtn: '0 5px 0 rgba(67,46,158,0.65), 0 10px 18px -4px rgba(105,74,224,0.35), inset 0 2px 2px rgba(255,255,255,0.45)',
    shadowBtnActive: '0 1px 0 rgba(67,46,158,0.65)', innerShadow: 'inset 0 2px 4px rgba(255,255,255,0.55)',
    headingTransform: 'none', headingTracking: '-0.015em',
    btnGradient: 'linear-gradient(180deg, #8A6FF5 0%, #6545D8 100%)', ballStyle: 'orb-3d', surfacePattern: 'none', transitionMs: '240ms', transitionEasing: 'cubic-bezier(0.34,1.56,0.64,1)',
  },
  {
    id: 'retro-arcade',
    name: 'Retro Arcade (8-Bit)',
    tagline: 'Pixel fonts & hard arcade shadows',
    category: 'retro',
    defaultAppearance: 'dark',
    previewSwatches: ['#191426', '#FFCC00', '#FF414D', '#36D399'],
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
    fonts: { heading: `"Press Start 2P", ${INDIC_FALLBACK}`, body: `"VT323", ${INDIC_FALLBACK}`, number: `"Press Start 2P", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Press+Start+2P&family=VT323' },
    radius: '0.2rem', radiusBtn: '0.2rem', borderWidth: '2px',
    shadowCard: '4px 4px 0 rgba(0,0,0,0.45)', shadowBtn: '3px 3px 0 rgba(0,0,0,0.7)', shadowBtnActive: '0 0 0 rgba(0,0,0,0.7)',
    innerShadow: 'inset 0 2px 0 rgba(255,255,255,0.2)', headingTransform: 'uppercase', headingTracking: '0.01em',
    ballStyle: 'pixel', surfacePattern: 'scanline', transitionMs: '90ms', transitionEasing: 'steps(2, end)',
  },
  {
    id: 'retro-vintage',
    name: 'Retro Vintage',
    tagline: 'Warm nostalgic tones & paper grain',
    category: 'retro',
    defaultAppearance: 'light',
    previewSwatches: ['#EFE3CD', '#B54A32', '#2E6660', '#D0942F'],
    light: {
      bg: '#EFE3CD', surface: '#FAF3E6', surfaceMuted: '#E5D5B8', fg: '#2C221A', fgMuted: '#655140',
      border: '#C5AF8B', borderStrong: '#8C7250', primary: '#B54A32', primaryFg: '#FAF3E6',
      secondary: '#2E6660', secondaryFg: '#F2FAF8', accent: '#9B6B16', accentFg: '#FAF3E6',
      success: '#2E6660', warning: '#9B6B16', danger: '#9F2D20', ring: '#B54A32',
    },
    dark: {
      bg: '#231C16', surface: '#32271F', surfaceMuted: '#423328', fg: '#F4E8D4', fgMuted: '#C7B398',
      border: '#634E3C', borderStrong: '#9A7959', primary: '#E07A5F', primaryFg: '#1D140E',
      secondary: '#81B29A', secondaryFg: '#11221B', accent: '#F2CC8F', accentFg: '#231C16',
      success: '#81B29A', warning: '#F2CC8F', danger: '#E07A5F', ring: '#F2CC8F',
    },
    fonts: { heading: `"Fraunces", Georgia, ${INDIC_FALLBACK}`, body: `"DM Sans", ${INDIC_FALLBACK}`, number: `"Fraunces", Georgia, ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Fraunces:wght@600;700;800&family=DM+Sans:wght@400;500;700' },
    radius: '0.625rem', radiusBtn: '0.5rem', borderWidth: '2px',
    shadowCard: '3px 4px 0 rgba(44,34,26,0.16)', shadowBtn: '2px 3px 0 rgba(44,34,26,0.38)', shadowBtnActive: '0 1px 0 rgba(44,34,26,0.38)',
    innerShadow: 'inset 0 1px 0 rgba(255,255,255,0.4)', headingTransform: 'none', headingTracking: '-0.02em',
    ballStyle: 'paper', surfacePattern: 'grain', transitionMs: '180ms', transitionEasing: 'ease-out',
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk',
    tagline: 'Electric neon & sharp edges',
    category: 'futuristic',
    defaultAppearance: 'dark',
    previewSwatches: ['#090B18', '#00F5FF', '#FF007F', '#8B5CF6'],
    light: {
      bg: '#EEF7FF', surface: '#FFFFFF', surfaceMuted: '#D8ECFF', fg: '#0A1024', fgMuted: '#3E4C6E',
      border: '#67E8F9', borderStrong: '#0284C7', primary: '#0369A1', primaryFg: '#FFFFFF',
      secondary: '#BE185D', secondaryFg: '#FFFFFF', accent: '#6D28D9', accentFg: '#FFFFFF',
      success: '#047857', warning: '#B45309', danger: '#BE123C', ring: '#0284C7',
    },
    dark: {
      bg: '#090B18', surface: '#151B30', surfaceMuted: '#1E2745', fg: '#E2F8FF', fgMuted: '#9FB3CC',
      border: '#254266', borderStrong: '#00F5FF', primary: '#00F5FF', primaryFg: '#06111D',
      secondary: '#FF007F', secondaryFg: '#FFFFFF', accent: '#A78BFA', accentFg: '#0D0824',
      success: '#2DD4BF', warning: '#FACC15', danger: '#FF4081', ring: '#00F5FF',
    },
    fonts: { heading: `"Orbitron", ${INDIC_FALLBACK}`, body: `"Rajdhani", ${INDIC_FALLBACK}`, number: `"Orbitron", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Orbitron:wght@600;700;800&family=Rajdhani:wght@500;600;700' },
    radius: '0.35rem', radiusBtn: '0.25rem', borderWidth: '1.5px',
    shadowCard: '0 0 0 1px rgba(0,245,255,0.22), 0 8px 28px -8px rgba(0,245,255,0.18)',
    shadowBtn: '0 0 16px rgba(0,245,255,0.35)', shadowBtnActive: '0 0 6px rgba(0,245,255,0.45)',
    innerShadow: 'inset 0 0 12px rgba(0,245,255,0.08)', headingTransform: 'uppercase', headingTracking: '0.04em',
    btnGradient: 'linear-gradient(135deg, #00F5FF 0%, #8B5CF6 100%)', ballStyle: 'neon', surfacePattern: 'grid', transitionMs: '160ms', transitionEasing: 'ease-out',
  },
  {
    id: 'royal-kingdom',
    name: 'Royal Kingdom',
    tagline: 'Emerald velvet & metallic gold',
    category: 'premium',
    defaultAppearance: 'dark',
    previewSwatches: ['#102D25', '#D4AF37', '#641E32', '#F2D18B'],
    light: {
      bg: '#F4EFE4', surface: '#FFFCF5', surfaceMuted: '#E6DEC8', fg: '#163028', fgMuted: '#51635B',
      border: '#D4B97A', borderStrong: '#A6832D', primary: '#184A3B', primaryFg: '#FFF8E1',
      secondary: '#641E32', secondaryFg: '#FFF1F2', accent: '#9A6F10', accentFg: '#FFFDF5',
      success: '#15803D', warning: '#9A6F10', danger: '#881337', ring: '#A6832D',
    },
    dark: {
      bg: '#102D25', surface: '#1B4035', surfaceMuted: '#245244', fg: '#FFF0CE', fgMuted: '#C5C6AE',
      border: '#4E6B52', borderStrong: '#D4AF37', primary: '#D4AF37', primaryFg: '#102D25',
      secondary: '#8F2D49', secondaryFg: '#FFF1F2', accent: '#F2D18B', accentFg: '#102D25',
      success: '#4ADE80', warning: '#F2D18B', danger: '#FB7185', ring: '#F2D18B',
    },
    fonts: { heading: `"Cinzel", ${INDIC_FALLBACK}`, body: `"Playfair Display", Georgia, ${INDIC_FALLBACK}`, number: `"Cinzel", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Cinzel:wght@600;700;800&family=Playfair+Display:wght@500;600;700' },
    radius: '0.85rem', radiusBtn: '0.7rem', borderWidth: '1.5px',
    shadowCard: '0 10px 28px -8px rgba(0,0,0,0.28), inset 0 1px 0 rgba(242,209,139,0.28)',
    shadowBtn: '0 4px 14px rgba(212,175,55,0.25), inset 0 1px 0 rgba(255,255,255,0.35)', shadowBtnActive: '0 2px 6px rgba(0,0,0,0.35)',
    innerShadow: 'inset 0 1px 0 rgba(242,209,139,0.25)', headingTransform: 'none', headingTracking: '0.02em',
    btnGradient: 'linear-gradient(135deg, #D4AF37 0%, #B8860B 100%)', ballStyle: 'gold', surfacePattern: 'grain', transitionMs: '220ms', transitionEasing: 'ease-out',
  },
  {
    id: 'esports-pro',
    name: 'Esports Pro',
    tagline: 'Sharp high-contrast arena UI',
    category: 'futuristic',
    defaultAppearance: 'dark',
    previewSwatches: ['#101014', '#FF3434', '#34343E', '#FFBF40'],
    light: {
      bg: '#F2F3F5', surface: '#FFFFFF', surfaceMuted: '#E4E6EB', fg: '#111114', fgMuted: '#52525B',
      border: '#D4D4D8', borderStrong: '#18181B', primary: '#DC2626', primaryFg: '#FFFFFF',
      secondary: '#27272A', secondaryFg: '#FFFFFF', accent: '#B45309', accentFg: '#FFFFFF',
      success: '#15803D', warning: '#B45309', danger: '#DC2626', ring: '#DC2626',
    },
    dark: {
      bg: '#101014', surface: '#202028', surfaceMuted: '#2E2E38', fg: '#F5F5F5', fgMuted: '#B0B0BA',
      border: '#383844', borderStrong: '#FF3434', primary: '#FF3434', primaryFg: '#FFFFFF',
      secondary: '#3B3B48', secondaryFg: '#FFFFFF', accent: '#FFBF40', accentFg: '#101014',
      success: '#22C55E', warning: '#FFBF40', danger: '#FF4D4D', ring: '#FFBF40',
    },
    fonts: { heading: `"Teko", ${INDIC_FALLBACK}`, body: `"Inter", ${INDIC_FALLBACK}`, number: `"Rajdhani", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Teko:wght@600;700&family=Rajdhani:wght@600;700&family=Inter:wght@400;500;600;700' },
    radius: '0.3rem', radiusBtn: '0.25rem', borderWidth: '1.5px',
    shadowCard: '0 8px 20px rgba(0,0,0,0.22)', shadowBtn: '0 4px 12px rgba(255,52,52,0.25)', shadowBtnActive: '0 1px 4px rgba(0,0,0,0.35)',
    innerShadow: 'none', headingTransform: 'uppercase', headingTracking: '0.03em',
    ballStyle: 'sharp', surfacePattern: 'none', transitionMs: '130ms', transitionEasing: 'ease-out',
  },
  {
    id: 'candy-pop',
    name: 'Candy Pop',
    tagline: 'Jelly buttons & bubblegum cheer',
    category: 'playful',
    defaultAppearance: 'light',
    previewSwatches: ['#FFF0F8', '#D946A8', '#9B72FF', '#FFD65C'],
    light: {
      bg: '#FFF0F8', surface: '#FFFFFF', surfaceMuted: '#FCE1F0', fg: '#4B1F68', fgMuted: '#78568C',
      border: '#F5C4E0', borderStrong: '#E28DC2', primary: '#C02691', primaryFg: '#FFFFFF',
      secondary: '#7C3AED', secondaryFg: '#FFFFFF', accent: '#D97706', accentFg: '#FFFFFF',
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
    btnGradient: 'linear-gradient(135deg, #EC4899 0%, #8B5CF6 100%)', ballStyle: 'orb-3d', surfacePattern: 'none', transitionMs: '240ms', transitionEasing: 'cubic-bezier(0.34,1.56,0.64,1)',
  },
  {
    id: 'scifi-galaxy',
    name: 'Sci-Fi Galaxy',
    tagline: 'Deep cosmos & orbital glow',
    category: 'futuristic',
    defaultAppearance: 'dark',
    previewSwatches: ['#070D24', '#39D5FF', '#1649A8', '#A855F7'],
    light: {
      bg: '#ECF5FF', surface: '#FFFFFF', surfaceMuted: '#D6E8FF', fg: '#0B1736', fgMuted: '#3E5682',
      border: '#B3D1F7', borderStrong: '#2563EB', primary: '#1D4ED8', primaryFg: '#FFFFFF',
      secondary: '#0284C7', secondaryFg: '#FFFFFF', accent: '#7E22CE', accentFg: '#FFFFFF',
      success: '#047857', warning: '#B45309', danger: '#BE123C', ring: '#0284C7',
    },
    dark: {
      bg: '#070D24', surface: '#111D3D', surfaceMuted: '#192A57', fg: '#E0F2FE', fgMuted: '#98B1D6',
      border: '#253D73', borderStrong: '#39D5FF', primary: '#39D5FF', primaryFg: '#051026',
      secondary: '#3B82F6', secondaryFg: '#FFFFFF', accent: '#C084FC', accentFg: '#140829',
      success: '#34D399', warning: '#FBBF24', danger: '#FB7185', ring: '#39D5FF',
    },
    fonts: { heading: `"Exo 2", ${INDIC_FALLBACK}`, body: `"Inter", ${INDIC_FALLBACK}`, number: `"Orbitron", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Exo+2:wght@600;700;800&family=Orbitron:wght@600;700&family=Inter:wght@400;500;600;700' },
    radius: '1rem', radiusBtn: '0.75rem', borderWidth: '1.5px',
    shadowCard: '0 10px 30px -10px rgba(57,213,255,0.2)', shadowBtn: '0 0 18px rgba(57,213,255,0.28)', shadowBtnActive: '0 0 8px rgba(57,213,255,0.4)',
    innerShadow: 'inset 0 1px 0 rgba(57,213,255,0.2)', headingTransform: 'none', headingTracking: '0.01em',
    btnGradient: 'linear-gradient(135deg, #0EA5E9 0%, #7C3AED 100%)', ballStyle: 'glass', surfacePattern: 'grid', transitionMs: '200ms', transitionEasing: 'ease-out',
  },
  {
    id: 'indian-traditional',
    name: 'Indian Traditional',
    tagline: 'Maroon silk, saffron & gold',
    category: 'cultural',
    defaultAppearance: 'light',
    previewSwatches: ['#FFF3D6', '#800020', '#FF9933', '#D4AF37'],
    light: {
      bg: '#FFF3D6', surface: '#FFFAED', surfaceMuted: '#F5E4BE', fg: '#461810', fgMuted: '#7E5A3E',
      border: '#E2C98E', borderStrong: '#C49A38', primary: '#800020', primaryFg: '#FFF8EB',
      secondary: '#C2410C', secondaryFg: '#FFF7ED', accent: '#9A6B10', accentFg: '#FFFAED',
      success: '#166534', warning: '#9A6B10', danger: '#991B1B', ring: '#800020',
    },
    dark: {
      bg: '#230D10', surface: '#36161B', surfaceMuted: '#4A1F26', fg: '#FFF3D6', fgMuted: '#DFC39F',
      border: '#69343A', borderStrong: '#D4AF37', primary: '#F59E0B', primaryFg: '#230D10',
      secondary: '#FB7185', secondaryFg: '#230D10', accent: '#F2D18B', accentFg: '#230D10',
      success: '#4ADE80', warning: '#F2D18B', danger: '#FB7185', ring: '#F2D18B',
    },
    fonts: { heading: `"Playfair Display", ${INDIC_FALLBACK}`, body: `"Nunito", ${INDIC_FALLBACK}`, number: `"Playfair Display", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Playfair+Display:wght@600;700;800&family=Nunito:wght@500;600;700' },
    radius: '0.9rem', radiusBtn: '0.65rem', borderWidth: '1.5px',
    shadowCard: '0 8px 22px -6px rgba(128,0,32,0.16)', shadowBtn: '0 4px 0 #4F0014', shadowBtnActive: '0 1px 0 #4F0014',
    innerShadow: 'inset 0 1px 0 rgba(212,175,55,0.35)', headingTransform: 'none', headingTracking: '-0.01em',
    ballStyle: 'gold', surfacePattern: 'grain', transitionMs: '200ms', transitionEasing: 'ease-out',
  },
  {
    id: 'comic-universe',
    name: 'Comic Book / Pop Art',
    tagline: 'Halftones, ink outlines & POW!',
    category: 'playful',
    defaultAppearance: 'light',
    previewSwatches: ['#FFF3B0', '#FF3838', '#246BFE', '#FFDD00'],
    light: {
      bg: '#FFF3B0', surface: '#FFFFFF', surfaceMuted: '#FFE97F', fg: '#141414', fgMuted: '#4A4A4A',
      border: '#141414', borderStrong: '#141414', primary: '#E11D48', primaryFg: '#FFFFFF',
      secondary: '#1D4ED8', secondaryFg: '#FFFFFF', accent: '#CA8A04', accentFg: '#FFFFFF',
      success: '#15803D', warning: '#B45309', danger: '#DC2626', ring: '#1D4ED8',
    },
    dark: {
      bg: '#161622', surface: '#232336', surfaceMuted: '#30304A', fg: '#FFFBEB', fgMuted: '#D4D4E0',
      border: '#FFDD00', borderStrong: '#FFDD00', primary: '#FF4757', primaryFg: '#FFFFFF',
      secondary: '#3B82F6', secondaryFg: '#FFFFFF', accent: '#FFDD00', accentFg: '#141414',
      success: '#4ADE80', warning: '#FFDD00', danger: '#FF4757', ring: '#FFDD00',
    },
    fonts: { heading: `"Bangers", ${INDIC_FALLBACK}`, body: `"Nunito", ${INDIC_FALLBACK}`, number: `"Luckiest Guy", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Bangers&family=Luckiest+Guy&family=Nunito:wght@600;700;800' },
    radius: '0.6rem', radiusBtn: '0.5rem', borderWidth: '3px',
    shadowCard: '5px 5px 0 #141414', shadowBtn: '4px 4px 0 #141414', shadowBtnActive: '0 0 0 #141414',
    innerShadow: 'none', headingTransform: 'uppercase', headingTracking: '0.04em',
    ballStyle: 'comic', surfacePattern: 'halftone', transitionMs: '120ms', transitionEasing: 'cubic-bezier(0.34,1.56,0.64,1)',
  },
  {
    id: 'liquid-glass',
    name: 'Liquid Glass',
    tagline: 'Frosted depth & crisp reflections',
    category: 'premium',
    defaultAppearance: 'dark',
    previewSwatches: ['#17223B', '#6389D4', '#A5B4FC', '#67E8F9'],
    light: {
      bg: '#E8F0FC', surface: 'rgba(255,255,255,0.78)', surfaceMuted: 'rgba(219,234,254,0.65)', fg: '#162544', fgMuted: '#475F86',
      border: 'rgba(255,255,255,0.9)', borderStrong: '#6389D4', primary: '#2563EB', primaryFg: '#FFFFFF',
      secondary: '#4F46E5', secondaryFg: '#FFFFFF', accent: '#0891B2', accentFg: '#FFFFFF',
      success: '#059669', warning: '#D97706', danger: '#DC2626', ring: '#2563EB',
    },
    dark: {
      bg: '#141F36', surface: 'rgba(38,55,84,0.78)', surfaceMuted: 'rgba(51,73,110,0.7)', fg: '#F1F5F9', fgMuted: '#B7C6DC',
      border: 'rgba(165,180,252,0.3)', borderStrong: '#67E8F9', primary: '#6389D4', primaryFg: '#FFFFFF',
      secondary: '#A5B4FC', secondaryFg: '#141F36', accent: '#67E8F9', accentFg: '#0C2430',
      success: '#34D399', warning: '#FBBF24', danger: '#FB7185', ring: '#67E8F9',
    },
    fonts: { heading: `"Manrope", ${INDIC_FALLBACK}`, body: `"Inter", ${INDIC_FALLBACK}`, number: `"Manrope", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Manrope:wght@600;700;800&family=Inter:wght@400;500;600;700' },
    radius: '1.25rem', radiusBtn: '0.9rem', borderWidth: '1px',
    shadowCard: '0 12px 32px -12px rgba(15,23,42,0.35), inset 0 1px 0 rgba(255,255,255,0.22)',
    shadowBtn: '0 6px 18px -6px rgba(99,137,212,0.45), inset 0 1px 0 rgba(255,255,255,0.35)', shadowBtnActive: '0 2px 6px rgba(15,23,42,0.2)',
    innerShadow: 'inset 0 1px 0 rgba(255,255,255,0.25)', headingTransform: 'none', headingTracking: '-0.02em',
    ballStyle: 'glass', surfacePattern: 'none', transitionMs: '220ms', transitionEasing: 'ease-out',
  },
  {
    id: 'neon-arcade',
    name: 'Neon Arcade',
    tagline: 'Acid green, magenta & glow',
    category: 'futuristic',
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
    id: 'anime-gaming',
    name: 'Anime Aesthetic',
    tagline: 'Pastel gradients & cel-shaded pop',
    category: 'playful',
    defaultAppearance: 'light',
    previewSwatches: ['#F5EFFF', '#8B5CF6', '#F472B6', '#38BDF8'],
    light: {
      bg: '#F5EFFF', surface: '#FFFFFF', surfaceMuted: '#ECE1FF', fg: '#321E4F', fgMuted: '#6D5A88',
      border: '#35244F', borderStrong: '#35244F', primary: '#7C3AED', primaryFg: '#FFFFFF',
      secondary: '#DB2777', secondaryFg: '#FFFFFF', accent: '#0284C7', accentFg: '#FFFFFF',
      success: '#059669', warning: '#D97706', danger: '#E11D48', ring: '#7C3AED',
    },
    dark: {
      bg: '#1A1229', surface: '#281C3E', surfaceMuted: '#362754', fg: '#F7F2FF', fgMuted: '#CDBCE6',
      border: '#8B5CF6', borderStrong: '#F472B6', primary: '#A78BFA', primaryFg: '#1A1229',
      secondary: '#F472B6', secondaryFg: '#1A1229', accent: '#38BDF8', accentFg: '#0C2033',
      success: '#34D399', warning: '#FBBF24', danger: '#FB7185', ring: '#38BDF8',
    },
    fonts: { heading: `"M PLUS Rounded 1c", ${INDIC_FALLBACK}`, body: `"Nunito", ${INDIC_FALLBACK}`, number: `"M PLUS Rounded 1c", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=M+PLUS+Rounded+1c:wght@700;800&family=Nunito:wght@500;600;700' },
    radius: '1.1rem', radiusBtn: '0.85rem', borderWidth: '2px',
    shadowCard: '4px 4px 0 rgba(53,36,79,0.2)', shadowBtn: '3px 3px 0 #35244F', shadowBtnActive: '0 0 0 #35244F',
    innerShadow: 'inset 0 2px 0 rgba(255,255,255,0.45)', headingTransform: 'none', headingTracking: '-0.015em',
    btnGradient: 'linear-gradient(135deg, #8B5CF6 0%, #F472B6 100%)', ballStyle: 'orb-3d', surfacePattern: 'halftone', transitionMs: '200ms', transitionEasing: 'cubic-bezier(0.34,1.56,0.64,1)',
  },
  {
    id: 'dark-fantasy',
    name: 'Dark Fantasy',
    tagline: 'Crimson banners & antique gold',
    category: 'premium',
    defaultAppearance: 'dark',
    previewSwatches: ['#100C16', '#9F1239', '#6B21A8', '#C9A86A'],
    light: {
      bg: '#F3ECE6', surface: '#FCF8F4', surfaceMuted: '#E6D9CE', fg: '#23161E', fgMuted: '#634D59',
      border: '#CBB8A6', borderStrong: '#8A1C3A', primary: '#881337', primaryFg: '#FDF2F4',
      secondary: '#581C87', secondaryFg: '#FAF5FF', accent: '#8F6B29', accentFg: '#FCF8F4',
      success: '#166534', warning: '#8F6B29', danger: '#9F1239', ring: '#8F6B29',
    },
    dark: {
      bg: '#100C16', surface: '#211827', surfaceMuted: '#2E2236', fg: '#EDE2D3', fgMuted: '#B8AAC2',
      border: '#4A3652', borderStrong: '#C9A86A', primary: '#BE123C', primaryFg: '#FFF1F2',
      secondary: '#7E22CE', secondaryFg: '#FAF5FF', accent: '#C9A86A', accentFg: '#100C16',
      success: '#4ADE80', warning: '#C9A86A', danger: '#FB7185', ring: '#C9A86A',
    },
    fonts: { heading: `"Cinzel", ${INDIC_FALLBACK}`, body: `"Cormorant Garamond", Georgia, ${INDIC_FALLBACK}`, number: `"Cinzel", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Cinzel:wght@600;700;800&family=Cormorant+Garamond:wght@500;600;700' },
    radius: '0.6rem', radiusBtn: '0.45rem', borderWidth: '1.5px',
    shadowCard: '0 12px 32px rgba(0,0,0,0.45)', shadowBtn: '0 4px 16px rgba(159,18,57,0.35)', shadowBtnActive: '0 1px 4px rgba(0,0,0,0.5)',
    innerShadow: 'inset 0 1px 0 rgba(201,168,106,0.2)', headingTransform: 'none', headingTracking: '0.03em',
    ballStyle: 'gold', surfacePattern: 'grain', transitionMs: '260ms', transitionEasing: 'ease-out',
  },
  {
    id: 'synthwave',
    name: 'Synthwave',
    tagline: '80s sunset neon & chrome horizon',
    category: 'retro',
    defaultAppearance: 'dark',
    previewSwatches: ['#160B2D', '#FF2DAA', '#7C3AED', '#00D9FF'],
    light: {
      bg: '#FCEEFF', surface: '#FFFFFF', surfaceMuted: '#F3D8FF', fg: '#260E45', fgMuted: '#63438A',
      border: '#E9A8FF', borderStrong: '#C026D3', primary: '#C026D3', primaryFg: '#FFFFFF',
      secondary: '#6D28D9', secondaryFg: '#FFFFFF', accent: '#0284C7', accentFg: '#FFFFFF',
      success: '#047857', warning: '#B45309', danger: '#BE123C', ring: '#C026D3',
    },
    dark: {
      bg: '#160B2D', surface: '#291747', surfaceMuted: '#392061', fg: '#FFE9FF', fgMuted: '#C7B2E3',
      border: '#5C388C', borderStrong: '#FF2DAA', primary: '#FF2DAA', primaryFg: '#160B2D',
      secondary: '#8B5CF6', secondaryFg: '#FFFFFF', accent: '#00D9FF', accentFg: '#081F29',
      success: '#2DD4BF', warning: '#FACC15', danger: '#FF5C8A', ring: '#00D9FF',
    },
    fonts: { heading: `"Orbitron", ${INDIC_FALLBACK}`, body: `"Rajdhani", ${INDIC_FALLBACK}`, number: `"Audiowide", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Orbitron:wght@600;700;800&family=Audiowide&family=Rajdhani:wght@500;600;700' },
    radius: '0.75rem', radiusBtn: '0.6rem', borderWidth: '1.5px',
    shadowCard: '0 0 26px -8px rgba(255,45,170,0.3)', shadowBtn: '0 0 18px rgba(255,45,170,0.35)', shadowBtnActive: '0 0 6px rgba(255,45,170,0.5)',
    innerShadow: 'none', headingTransform: 'uppercase', headingTracking: '0.03em',
    btnGradient: 'linear-gradient(135deg, #FF2DAA 0%, #7C3AED 55%, #00D9FF 100%)', ballStyle: 'neon', surfacePattern: 'grid', transitionMs: '180ms', transitionEasing: 'ease-out',
  },
  {
    id: 'wooden-classic',
    name: 'Wooden Classic',
    tagline: 'Carved heirloom board-game feel',
    category: 'tactile',
    defaultAppearance: 'light',
    previewSwatches: ['#E8D5B7', '#795132', '#A67C52', '#C49A52'],
    light: {
      bg: '#E8D5B7', surface: '#FFF4DF', surfaceMuted: '#DEC7A2', fg: '#3E2715', fgMuted: '#6F543D',
      border: '#B8986E', borderStrong: '#795132', primary: '#6E4627', primaryFg: '#FFF8EB',
      secondary: '#8C6239', secondaryFg: '#FFF8EB', accent: '#9A6D1F', accentFg: '#FFF8EB',
      success: '#2E6630', warning: '#9A6D1F', danger: '#8C2D19', ring: '#6E4627',
    },
    dark: {
      bg: '#23170E', surface: '#352316', surfaceMuted: '#47301F', fg: '#F4E4C8', fgMuted: '#C9AE8B',
      border: '#664830', borderStrong: '#C49A52', primary: '#C49A52', primaryFg: '#1F130B',
      secondary: '#A67C52', secondaryFg: '#1F130B', accent: '#E6C27A', accentFg: '#1F130B',
      success: '#86EFAC', warning: '#FCD34D', danger: '#FCA5A5', ring: '#C49A52',
    },
    fonts: { heading: `"Lora", Georgia, ${INDIC_FALLBACK}`, body: `"Merriweather", Georgia, ${INDIC_FALLBACK}`, number: `"Lora", Georgia, ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Lora:wght@600;700&family=Merriweather:wght@400;700' },
    radius: '0.75rem', radiusBtn: '0.6rem', borderWidth: '2px',
    shadowCard: '0 6px 16px rgba(62,39,21,0.18), inset 0 1px 0 rgba(255,255,255,0.45)',
    shadowBtn: '0 4px 0 #472D18, inset 0 1px 0 rgba(255,255,255,0.28)', shadowBtnActive: '0 1px 0 #472D18',
    innerShadow: 'inset 0 2px 4px rgba(62,39,21,0.14)', headingTransform: 'none', headingTracking: '-0.01em',
    ballStyle: 'wood', surfacePattern: 'wood', transitionMs: '180ms', transitionEasing: 'ease-out',
  },
  {
    id: 'clay-3d',
    name: 'Claymorphism 3D',
    tagline: 'Soft matte pastel sculpted UI',
    category: 'tactile',
    defaultAppearance: 'light',
    previewSwatches: ['#E9E5FF', '#7C6AE6', '#FF9EBC', '#6EDCC4'],
    light: {
      bg: '#E9E5FF', surface: '#F8F6FF', surfaceMuted: '#DDD7FF', fg: '#392F5A', fgMuted: '#685D88',
      border: '#D5CEFA', borderStrong: '#9F91EE', primary: '#6B58DB', primaryFg: '#FFFFFF',
      secondary: '#DB5B85', secondaryFg: '#FFFFFF', accent: '#0D9488', accentFg: '#FFFFFF',
      success: '#0D9488', warning: '#D97706', danger: '#E11D48', ring: '#6B58DB',
    },
    dark: {
      bg: '#1E1A33', surface: '#2D274B', surfaceMuted: '#3B3461', fg: '#F3F0FF', fgMuted: '#C5BDE0',
      border: '#4D447A', borderStrong: '#9D8EF2', primary: '#9D8EF2', primaryFg: '#1B1630',
      secondary: '#FF9EBC', secondaryFg: '#2E111C', accent: '#6EDCC4', accentFg: '#0D2B24',
      success: '#6EDCC4', warning: '#FCD34D', danger: '#FDA4AF', ring: '#6EDCC4',
    },
    fonts: { heading: `"Fredoka", ${INDIC_FALLBACK}`, body: `"Quicksand", ${INDIC_FALLBACK}`, number: `"Fredoka", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Fredoka:wght@500;600;700&family=Quicksand:wght@500;600;700' },
    radius: '1.65rem', radiusBtn: '1.2rem', borderWidth: '0px',
    shadowCard: '10px 10px 22px rgba(66,55,101,0.14), -6px -6px 16px rgba(255,255,255,0.65), inset 0 2px 6px rgba(255,255,255,0.55)',
    shadowBtn: '6px 6px 14px rgba(66,55,101,0.22), inset -3px -3px 6px rgba(0,0,0,0.12), inset 3px 3px 6px rgba(255,255,255,0.35)',
    shadowBtnActive: 'inset 3px 3px 8px rgba(0,0,0,0.2)', innerShadow: 'inset 0 2px 6px rgba(255,255,255,0.5)',
    headingTransform: 'none', headingTracking: '-0.015em',
    ballStyle: 'clay', surfacePattern: 'none', transitionMs: '240ms', transitionEasing: 'cubic-bezier(0.34,1.56,0.64,1)',
  },
  {
    id: 'steampunk',
    name: 'Steampunk',
    tagline: 'Copper, brass & Victorian gears',
    category: 'retro',
    defaultAppearance: 'dark',
    previewSwatches: ['#241A14', '#B87333', '#8B5A2B', '#D4AF37'],
    light: {
      bg: '#EDE1D0', surface: '#FBF5EC', surfaceMuted: '#DFCEB6', fg: '#2C1E14', fgMuted: '#634E3C',
      border: '#B89772', borderStrong: '#8B5A2B', primary: '#8C4F1F', primaryFg: '#FFF8EB',
      secondary: '#6B4423', secondaryFg: '#FFF8EB', accent: '#9A6F10', accentFg: '#FFF8EB',
      success: '#3F6212', warning: '#9A6F10', danger: '#9A3412', ring: '#8C4F1F',
    },
    dark: {
      bg: '#241A14', surface: '#3D2B20', surfaceMuted: '#4F392A', fg: '#F3E2C7', fgMuted: '#C7B29B',
      border: '#78573B', borderStrong: '#D4AF37', primary: '#D98A3C', primaryFg: '#1E130C',
      secondary: '#A66F3B', secondaryFg: '#FFF8EB', accent: '#E0B948', accentFg: '#1E130C',
      success: '#84CC16', warning: '#E0B948', danger: '#F87171', ring: '#E0B948',
    },
    fonts: { heading: `"Cinzel", ${INDIC_FALLBACK}`, body: `"Roboto Slab", Georgia, ${INDIC_FALLBACK}`, number: `"Roboto Slab", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Cinzel:wght@600;700;800&family=Roboto+Slab:wght@400;600;700' },
    radius: '0.5rem', radiusBtn: '0.4rem', borderWidth: '2px',
    shadowCard: '0 8px 20px rgba(0,0,0,0.32), inset 0 1px 0 rgba(212,175,55,0.2)',
    shadowBtn: '0 3px 0 #5C3A1B', shadowBtnActive: '0 1px 0 #5C3A1B',
    innerShadow: 'inset 0 1px 0 rgba(255,255,255,0.2)', headingTransform: 'none', headingTracking: '0.02em',
    ballStyle: 'gold', surfacePattern: 'grain', transitionMs: '190ms', transitionEasing: 'ease-out',
  },
  {
    id: 'neon-sports',
    name: 'Neon Sports',
    tagline: 'Stadium lime & bold athletics',
    category: 'futuristic',
    defaultAppearance: 'dark',
    previewSwatches: ['#101810', '#B6FF00', '#16A34A', '#FFFFFF'],
    light: {
      bg: '#F0F7ED', surface: '#FFFFFF', surfaceMuted: '#DCF0D5', fg: '#112214', fgMuted: '#3E5E42',
      border: '#86EFAC', borderStrong: '#15803D', primary: '#15803D', primaryFg: '#FFFFFF',
      secondary: '#111827', secondaryFg: '#B6FF00', accent: '#047857', accentFg: '#FFFFFF',
      success: '#15803D', warning: '#B45309', danger: '#DC2626', ring: '#15803D',
    },
    dark: {
      bg: '#101810', surface: '#1C281E', surfaceMuted: '#27382A', fg: '#F1F5F0', fgMuted: '#AFC0AF',
      border: '#324A36', borderStrong: '#B6FF00', primary: '#B6FF00', primaryFg: '#0B1709',
      secondary: '#22C55E', secondaryFg: '#061A0C', accent: '#FFFFFF', accentFg: '#101810',
      success: '#4ADE80', warning: '#FACC15', danger: '#F87171', ring: '#B6FF00',
    },
    fonts: { heading: `"Anton", ${INDIC_FALLBACK}`, body: `"Barlow Condensed", ${INDIC_FALLBACK}`, number: `"Anton", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Anton&family=Barlow+Condensed:wght@500;600;700' },
    radius: '0.35rem', radiusBtn: '0.3rem', borderWidth: '2px',
    shadowCard: '0 8px 22px rgba(0,0,0,0.28)', shadowBtn: '0 4px 12px rgba(182,255,0,0.2)', shadowBtnActive: '0 1px 4px rgba(0,0,0,0.3)',
    innerShadow: 'none', headingTransform: 'uppercase', headingTracking: '0.025em',
    ballStyle: 'sharp', surfacePattern: 'none', transitionMs: '140ms', transitionEasing: 'ease-out',
  },
  {
    id: 'ocean-world',
    name: 'Ocean World',
    tagline: 'Calm aqua waves & glossy drops',
    category: 'clean',
    defaultAppearance: 'light',
    previewSwatches: ['#E0F7FA', '#0891B2', '#14B8A6', '#67E8F9'],
    light: {
      bg: '#E0F7FA', surface: '#F5FEFF', surfaceMuted: '#C9EFF5', fg: '#103E50', fgMuted: '#3E6E7D',
      border: '#99DDE8', borderStrong: '#0891B2', primary: '#0E7490', primaryFg: '#FFFFFF',
      secondary: '#0F766E', secondaryFg: '#FFFFFF', accent: '#0284C7', accentFg: '#FFFFFF',
      success: '#047857', warning: '#B45309', danger: '#DC2626', ring: '#0E7490',
    },
    dark: {
      bg: '#082029', surface: '#10303D', surfaceMuted: '#174354', fg: '#E6FAFF', fgMuted: '#99CAD6',
      border: '#255B6E', borderStrong: '#67E8F9', primary: '#22D3EE', primaryFg: '#06202B',
      secondary: '#2DD4BF', secondaryFg: '#042622', accent: '#67E8F9', accentFg: '#06202B',
      success: '#34D399', warning: '#FBBF24', danger: '#FB7185', ring: '#67E8F9',
    },
    fonts: { heading: `"Nunito", ${INDIC_FALLBACK}`, body: `"Quicksand", ${INDIC_FALLBACK}`, number: `"Nunito", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Nunito:wght@600;700;800&family=Quicksand:wght@500;600;700' },
    radius: '1.35rem', radiusBtn: '9999px', borderWidth: '1.5px',
    shadowCard: '0 10px 24px -8px rgba(8,145,178,0.18)', shadowBtn: '0 5px 14px -4px rgba(8,145,178,0.35)', shadowBtnActive: '0 2px 6px rgba(8,145,178,0.25)',
    innerShadow: 'inset 0 2px 4px rgba(255,255,255,0.45)', headingTransform: 'none', headingTracking: '-0.01em',
    btnGradient: 'linear-gradient(135deg, #0891B2 0%, #14B8A6 100%)', ballStyle: 'glass', surfacePattern: 'none', transitionMs: '220ms', transitionEasing: 'ease-out',
  },
  {
    id: 'jungle-adventure',
    name: 'Jungle Adventure',
    tagline: 'Lush canopy, amber & stone tiles',
    category: 'cultural',
    defaultAppearance: 'light',
    previewSwatches: ['#E6EEDB', '#3F6212', '#A16207', '#FACC15'],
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
  {
    id: 'neo-brutalism',
    name: 'Neo-Brutalism',
    tagline: 'Bold black outlines & graphic pop',
    category: 'playful',
    defaultAppearance: 'light',
    previewSwatches: ['#F5E86B', '#A78BFA', '#FF6B6B', '#4ADE80'],
    light: {
      bg: '#F5E86B', surface: '#FFFFFF', surfaceMuted: '#EDE9FE', fg: '#111111', fgMuted: '#3F3F46',
      border: '#111111', borderStrong: '#111111', primary: '#7C3AED', primaryFg: '#FFFFFF',
      secondary: '#E11D48', secondaryFg: '#FFFFFF', accent: '#15803D', accentFg: '#FFFFFF',
      success: '#15803D', warning: '#B45309', danger: '#DC2626', ring: '#111111',
    },
    dark: {
      bg: '#161616', surface: '#242424', surfaceMuted: '#333333', fg: '#FFFFFF', fgMuted: '#E4E4E7',
      border: '#F5E86B', borderStrong: '#FFFFFF', primary: '#A78BFA', primaryFg: '#111111',
      secondary: '#FF6B6B', secondaryFg: '#111111', accent: '#4ADE80', accentFg: '#111111',
      success: '#4ADE80', warning: '#F5E86B', danger: '#FF6B6B', ring: '#F5E86B',
    },
    fonts: { heading: `"Archivo Black", ${INDIC_FALLBACK}`, body: `"Space Grotesk", ${INDIC_FALLBACK}`, number: `"Space Grotesk", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Archivo+Black&family=Space+Grotesk:wght@500;600;700' },
    radius: '0.5rem', radiusBtn: '0.4rem', borderWidth: '3px',
    shadowCard: '6px 6px 0 #111111', shadowBtn: '4px 4px 0 #111111', shadowBtnActive: '0 0 0 #111111',
    innerShadow: 'none', headingTransform: 'none', headingTracking: '-0.02em',
    ballStyle: 'comic', surfacePattern: 'none', transitionMs: '110ms', transitionEasing: 'ease-out',
  },
  {
    id: 'minimal-gaming',
    name: 'Minimal Gaming',
    tagline: 'Clean, calm & distraction-free',
    category: 'clean',
    defaultAppearance: 'light',
    previewSwatches: ['#F5F6F8', '#2563EB', '#64748B', '#16A34A'],
    light: {
      bg: '#F5F6F8', surface: '#FFFFFF', surfaceMuted: '#EAECF0', fg: '#111827', fgMuted: '#4B5563',
      border: '#E2E6EC', borderStrong: '#98A2B3', primary: '#2563EB', primaryFg: '#FFFFFF',
      secondary: '#475569', secondaryFg: '#FFFFFF', accent: '#15803D', accentFg: '#FFFFFF',
      success: '#15803D', warning: '#B45309', danger: '#DC2626', ring: '#2563EB',
    },
    dark: {
      bg: '#0F172A', surface: '#1E293B', surfaceMuted: '#2B3A52', fg: '#F8FAFC', fgMuted: '#B0BDD1',
      border: '#334155', borderStrong: '#64748B', primary: '#60A5FA', primaryFg: '#0F172A',
      secondary: '#94A3B8', secondaryFg: '#0F172A', accent: '#4ADE80', accentFg: '#062614',
      success: '#4ADE80', warning: '#FBBF24', danger: '#F87171', ring: '#60A5FA',
    },
    fonts: { heading: `"DM Sans", ${INDIC_FALLBACK}`, body: `"Inter", ${INDIC_FALLBACK}`, number: `"Inter", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=DM+Sans:wght@600;700&family=Inter:wght@400;500;600;700' },
    radius: '0.85rem', radiusBtn: '0.65rem', borderWidth: '1px',
    shadowCard: '0 2px 10px rgba(15,23,42,0.06)', shadowBtn: '0 1px 3px rgba(15,23,42,0.12)', shadowBtnActive: 'none',
    innerShadow: 'none', headingTransform: 'none', headingTracking: '-0.02em',
    ballStyle: 'clean', surfacePattern: 'none', transitionMs: '150ms', transitionEasing: 'ease-out',
  },
  {
    id: 'paper-craft',
    name: 'Hand-Drawn / Paper',
    tagline: 'Sketchbook lines & cut-paper layers',
    category: 'tactile',
    defaultAppearance: 'light',
    previewSwatches: ['#F4EBDD', '#D97757', '#749C78', '#EABF65'],
    light: {
      bg: '#F4EBDD', surface: '#FFFDF6', surfaceMuted: '#EAE0CE', fg: '#3B3027', fgMuted: '#6F6152',
      border: '#6E5F50', borderStrong: '#3B3027', primary: '#B85433', primaryFg: '#FFFDF6',
      secondary: '#4C7A50', secondaryFg: '#F4FAF5', accent: '#A17118', accentFg: '#FFFDF6',
      success: '#4C7A50', warning: '#A17118', danger: '#B91C1C', ring: '#B85433',
    },
    dark: {
      bg: '#231E1A', surface: '#312A24', surfaceMuted: '#40362E', fg: '#F5EDE0', fgMuted: '#C7B8A5',
      border: '#7A6B5C', borderStrong: '#EABF65', primary: '#E89272', primaryFg: '#231E1A',
      secondary: '#93C497', secondaryFg: '#132415', accent: '#EABF65', accentFg: '#231E1A',
      success: '#93C497', warning: '#EABF65', danger: '#FCA5A5', ring: '#EABF65',
    },
    fonts: { heading: `"Patrick Hand", ${INDIC_FALLBACK}`, body: `"Nunito", ${INDIC_FALLBACK}`, number: `"Patrick Hand", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Patrick+Hand&family=Nunito:wght@500;600;700' },
    radius: '1.1rem', radiusBtn: '0.8rem', borderWidth: '2px',
    shadowCard: '3px 4px 0 rgba(73,61,50,0.2)', shadowBtn: '2px 3px 0 rgba(73,61,50,0.45)', shadowBtnActive: '0 0 0 rgba(73,61,50,0.45)',
    innerShadow: 'none', headingTransform: 'none', headingTracking: '0.01em',
    ballStyle: 'paper', surfacePattern: 'grain', transitionMs: '180ms', transitionEasing: 'ease-out',
  },
  {
    id: 'holographic',
    name: 'Holographic',
    tagline: 'Iridescent shimmer & sleek chrome',
    category: 'premium',
    defaultAppearance: 'dark',
    previewSwatches: ['#111426', '#A78BFA', '#67E8F9', '#F9A8D4'],
    light: {
      bg: '#F3F1FF', surface: '#FFFFFF', surfaceMuted: '#E6E1FF', fg: '#1D1E3B', fgMuted: '#53557A',
      border: '#C4B5FD', borderStrong: '#7C3AED', primary: '#6D28D9', primaryFg: '#FFFFFF',
      secondary: '#0891B2', secondaryFg: '#FFFFFF', accent: '#BE185D', accentFg: '#FFFFFF',
      success: '#047857', warning: '#B45309', danger: '#BE123C', ring: '#6D28D9',
    },
    dark: {
      bg: '#111426', surface: '#20263D', surfaceMuted: '#2B3352', fg: '#F1F5FF', fgMuted: '#B3BCD8',
      border: '#444F7A', borderStrong: '#A78BFA', primary: '#A78BFA', primaryFg: '#111426',
      secondary: '#67E8F9', secondaryFg: '#0A2229', accent: '#F9A8D4', accentFg: '#2B0D1F',
      success: '#67E8F9', warning: '#FCD34D', danger: '#F9A8D4', ring: '#67E8F9',
    },
    fonts: { heading: `"Space Grotesk", ${INDIC_FALLBACK}`, body: `"Exo 2", ${INDIC_FALLBACK}`, number: `"Space Grotesk", ${INDIC_FALLBACK}`, googleFontsQuery: 'family=Space+Grotesk:wght@600;700&family=Exo+2:wght@500;600;700' },
    radius: '1.15rem', radiusBtn: '0.85rem', borderWidth: '1.5px',
    shadowCard: '0 10px 30px -10px rgba(167,139,250,0.28), inset 0 1px 0 rgba(255,255,255,0.25)',
    shadowBtn: '0 6px 20px -6px rgba(103,232,249,0.45)', shadowBtnActive: '0 2px 6px rgba(0,0,0,0.25)',
    innerShadow: 'inset 0 1px 0 rgba(255,255,255,0.3)', headingTransform: 'none', headingTracking: '-0.02em',
    btnGradient: 'linear-gradient(125deg, #A78BFA 0%, #67E8F9 52%, #F9A8D4 100%)', ballStyle: 'glass', surfacePattern: 'none', transitionMs: '210ms', transitionEasing: 'ease-out',
  },
];

/** Map legacy theme IDs smoothly onto their upgraded counterparts */
export function resolveThemeDefinition(themeId: GlobalTheme): ThemeDefinition {
  const alias: Partial<Record<GlobalTheme, GlobalTheme>> = {
    light: 'festive-india',
    dark: 'festive-india',
    system: 'festive-india',
    classic: 'wooden-classic',
    traditional: 'indian-traditional',
    playful: 'pixar-3d',
    minimal: 'minimal-gaming',
    'high-contrast': 'minimal-gaming',
  };
  const targetId = alias[themeId] ?? themeId;
  return THEME_DEFINITIONS.find((t) => t.id === targetId) ?? THEME_DEFINITIONS[0]!;
}

export function resolveEffectiveAppearance(
  themeId: GlobalTheme,
  appearance: AppearanceMode,
  prefersDark: boolean,
): 'light' | 'dark' {
  if (themeId === 'dark') return 'dark';
  if (themeId === 'light') return 'light';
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

  return {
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
