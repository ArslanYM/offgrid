import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { renderCss } from './css';
import { color } from './index';

const hexToRgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const luminance = (hex: string) => {
  const [r, g, b] = hexToRgb(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

describe('design tokens', () => {
  it('tokens.css is in sync with the TypeScript source', () => {
    const css = readFileSync(fileURLToPath(new URL('../tokens.css', import.meta.url)), 'utf8');
    expect(css).toBe(renderCss());
  });

  it('every colour is a 6-digit hex value', () => {
    for (const value of Object.values(color)) expect(value).toMatch(/^#[0-9A-F]{6}$/);
  });

  it('text colours meet WCAG contrast on every surface', () => {
    for (const bg of [color.background, color.surface, color.surfaceElevated]) {
      expect(contrast(color.textPrimary, bg)).toBeGreaterThanOrEqual(7);
      expect(contrast(color.textSecondary, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(color.accent, bg)).toBeGreaterThanOrEqual(7);
    }
    expect(contrast(color.onAccent, color.accent)).toBeGreaterThanOrEqual(7);
  });
});
