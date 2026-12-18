// Renders every raster brand asset from brand/mark.svg.
// Run with `pnpm brand` after changing the mark or the palette.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BG = '#080A09';
const TEXT = '#E8EEE9';
const MUTED = '#858F88';

const markSvg = readFileSync(resolve(root, 'brand/mark.svg'), 'utf8');
const inner = markSvg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title>.*?<\/title>/, '');

/** The mark placed on a square canvas; `scale` is the fraction of the canvas it fills. */
const square = ({ size, scale, background, mono = false }) => {
  const s = (size * scale) / 48;
  const offset = (size - 48 * s) / 2;
  const body = mono ? inner.replaceAll('#72E69A', '#FFFFFF').replaceAll(TEXT, '#FFFFFF') : inner;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    ${background ? `<rect width="${size}" height="${size}" fill="${background}"/>` : ''}
    <g transform="translate(${offset} ${offset}) scale(${s})">${body}</g></svg>`;
};

const wordmark = ({ width, height, tagline }) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="${width}" height="${height}" fill="${BG}"/>
  <g transform="translate(${width * 0.075} ${height / 2 - 150}) scale(2.2)">${inner}</g>
  <text x="${width * 0.075 + 4}" y="${height / 2 + 62}" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-weight="700" font-size="92" letter-spacing="-2" fill="${TEXT}">OFFGRID</text>
  <text x="${width * 0.075 + 6}" y="${height / 2 + 118}" font-family="Helvetica Neue, Helvetica, Arial, sans-serif" font-size="34" fill="${MUTED}">${tagline}</text>
</svg>`;

const out = async (file, svg) => {
  const path = resolve(root, file);
  mkdirSync(dirname(path), { recursive: true });
  if (file.endsWith('.svg')) writeFileSync(path, svg);
  else await sharp(Buffer.from(svg)).png().toFile(path);
  console.log(file);
};

const mobile = 'apps/mobile/assets';
const web = 'apps/website';
await out(`${mobile}/icon.png`, square({ size: 1024, scale: 0.6, background: BG }));
await out(`${mobile}/splash-icon.png`, square({ size: 512, scale: 0.7 }));
// Android adaptive icons crop to the centre 66%; keep the mark inside it.
await out(`${mobile}/android-icon-foreground.png`, square({ size: 1024, scale: 0.42 }));
await out(`${mobile}/android-icon-monochrome.png`, square({ size: 1024, scale: 0.42, mono: true }));
await out(`${mobile}/android-icon-background.png`, `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="${BG}"/></svg>`);
await out(`${mobile}/favicon.png`, square({ size: 96, scale: 0.8, background: BG }));
await out(`${web}/app/icon.svg`, square({ size: 64, scale: 0.8, background: BG }));
await out(`${web}/app/apple-icon.png`, square({ size: 180, scale: 0.6, background: BG }));
await out(`${web}/app/opengraph-image.png`, wordmark({ width: 1200, height: 630, tagline: 'Intelligence without connectivity.' }));
await out('brand/readme-banner.png', wordmark({ width: 1280, height: 640, tagline: 'Intelligence without connectivity.' }));
