import { color, motion, radius, space, syntax, type } from './index';

const kebab = (s: string) => s.replace(/[A-Z0-9]+/g, (m) => `-${m.toLowerCase()}`).replace(/^-/, '');
const em = (px: number, size: number) => `${+(px / size).toFixed(4)}em`;

/**
 * Renders the tokens as a Tailwind 4 `@theme` block. Tailwind turns each
 * variable into both a CSS custom property and the matching utilities
 * (`bg-surface`, `text-accent`, `rounded-md`, `text-title1`, ...).
 */
export function renderCss(): string {
  const lines: string[] = [];
  for (const [name, value] of Object.entries(color)) lines.push(`--color-${kebab(name)}: ${value};`);
  for (const [name, value] of Object.entries(syntax)) lines.push(`--color-syntax-${kebab(name)}: ${value};`);
  for (const [name, t] of Object.entries(type)) {
    lines.push(`--text-${name}: ${t.size / 16}rem;`);
    lines.push(`--text-${name}--line-height: ${+(t.lineHeight / t.size).toFixed(4)};`);
    lines.push(`--text-${name}--font-weight: ${t.weight};`);
    lines.push(`--text-${name}--letter-spacing: ${em(t.letterSpacing, t.size)};`);
  }
  lines.push(`--spacing: ${space[1] / 16}rem;`);
  for (const [name, value] of Object.entries(radius)) lines.push(`--radius-${name}: ${value === 999 ? '999px' : `${value / 16}rem`};`);
  lines.push(`--ease-standard: cubic-bezier(${motion.easing.standard.join(', ')});`);
  lines.push(`--ease-exit: cubic-bezier(${motion.easing.exit.join(', ')});`);
  for (const key of ['fast', 'base', 'slow', 'pulse'] as const) lines.push(`--duration-${key}: ${motion[key]}ms;`);

  return [
    '/* GENERATED from src/index.ts by `pnpm tokens`. Do not edit by hand. */',
    '@theme {',
    '  --color-*: initial;',
    '  --radius-*: initial;',
    ...lines.map((l) => `  ${l}`),
    '}',
    '',
  ].join('\n');
}
