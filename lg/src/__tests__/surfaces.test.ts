import { expect, it } from 'vitest';
import { themeForHour } from '../../../client/src/utils';
import { surfaceOf } from '../surfaces';

const NAMES = ['morning', 'day', 'evening', 'night'] as const;
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const light = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };

it('looks different for every choice of colors', () => {
  const all = NAMES.map((n) => surfaceOf(themeForHour(12, n)));
  for (const part of ['card', 'panel', 'overlay', 'accent'] as const) expect(new Set(all.map((s) => s[part])).size).toBe(NAMES.length);
});

it('stays readable on its panel', () => {
  for (const n of NAMES) {
    const theme = themeForHour(12, n), { panel, accent } = surfaceOf(theme);
    expect(contrast(theme.text, panel)).toBeGreaterThan(7);
    expect(contrast(accent, panel)).toBeGreaterThan(4.5);
  }
});
