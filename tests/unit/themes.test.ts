import { describe, expect, it } from 'vitest';
import {
  buildThemeCssVars,
  DEFAULT_USER_PREFERENCES,
  normalizeThemeId,
  resolveThemeDefinition,
  THEME_DEFINITIONS,
} from '../../packages/config/src/index.js';
import { userPreferencesSchema } from '../../packages/validation/src/index.js';

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

describe('Themes', () => {
  it('keeps every text colour readable in every theme, light and dark', () => {
    const problems: string[] = [];
    for (const def of THEME_DEFINITIONS) {
      for (const look of ['light', 'dark'] as const) {
        const p = def[look];
        const need = (what: string, a: string, b: string, min: number) => {
          const c = contrast(a, b);
          if (c < min) problems.push(`${def.id} ${look} ${what} ${c.toFixed(2)} < ${min}`);
        };
        for (const back of ['bg', 'surface', 'surfaceMuted'] as const) {
          need(`fg on ${back}`, p.fg, p[back], 7);
          need(`fgMuted on ${back}`, p.fgMuted, p[back], 4.5);
          need(`primary on ${back}`, p.primary, p[back], back === 'surface' ? 4.5 : 3.5);
          need(`accent on ${back}`, p.accent, p[back], back === 'surface' ? 4.5 : 3);
        }
        need('primaryFg on primary', p.primaryFg, p.primary, 4.5);
        need('accentFg on accent', p.accentFg, p.accent, 4.5);
        need('secondaryFg on secondary', p.secondaryFg, p.secondary, 4.5);
        const fill = def.btnGradient?.match(/#[0-9A-Fa-f]{6}/g) ?? [p.primary];
        for (const stop of fill) need(`button ink on ${stop}`, def.btnFg ?? p.primaryFg, stop, 4.5);
      }
    }
    expect(problems).toEqual([]);
  });

  it('gives every theme its own light and dark look', () => {
    expect(new Set(THEME_DEFINITIONS.map((t) => t.id)).size).toBe(THEME_DEFINITIONS.length);
    for (const def of THEME_DEFINITIONS) {
      expect(buildThemeCssVars(def.id, 'light')['--vt-bg']).not.toBe(buildThemeCssVars(def.id, 'dark')['--vt-bg']);
    }
    expect(resolveThemeDefinition(DEFAULT_USER_PREFERENCES.theme).id).toBe('comic-pop');
  });

  it('turns a retired theme into one that still exists', () => {
    expect(normalizeThemeId('cyberpunk')).toBe('neon-arcade');
    expect(normalizeThemeId('indian-traditional')).toBe('festive-india');
    expect(normalizeThemeId('royal-kingdom')).toBe('royal-kingdom');
    expect(normalizeThemeId('high-contrast')).toBe('high-contrast');
    expect(normalizeThemeId(undefined)).toBe('comic-pop');
    const saved = { ...DEFAULT_USER_PREFERENCES, theme: 'pixar-3d' };
    expect(userPreferencesSchema.parse(saved).theme).toBe('candy-pop');
    expect(userPreferencesSchema.safeParse({ ...saved, theme: 'nope' }).success).toBe(false);
  });
});
