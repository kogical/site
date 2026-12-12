#!/usr/bin/env bun
/**
 * Raster icons and the default share image, rendered from the brand SVGs with sharp (already a
 * dependency through Astro's image service). Re-run after changing the logo:
 *
 *   bun run icons:export
 *
 * Writes to public/:
 *   apple-touch-icon.png  180x180, from the square app icon (iOS rounds the corners itself)
 *   icon-192.png          192x192  web manifest
 *   icon-512.png          512x512  web manifest, also the JSON-LD publisher logo
 *   og.png                1200x630 default Open Graph / social card
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = (...p) => path.join(root, 'public', ...p);

const squareIcon = readFileSync(pub('brand', 'kogical-app-icon-square.svg'));
const logotype = readFileSync(pub('brand', 'kogical-logotype-on-dark.svg'), 'utf8');

for (const [file, size] of [
  ['apple-touch-icon.png', 180],
  ['icon-192.png', 192],
  ['icon-512.png', 512],
]) {
  await sharp(squareIcon, { density: 600 }).resize(size, size).png({ compressionLevel: 9 }).toFile(pub(file));
  console.log(`wrote public/${file}`);
}

// Share card: the site's canvas, its drafting grid, and the logotype centred.
// Colors are the hex equivalents of --color-canvas and the grid line in global.css
// (raster tools here don't read oklab).
const W = 1200;
const H = 630;
const viewBox = logotype.match(/viewBox="([^"]+)"/)?.[1].split(/\s+/).map(Number) ?? [0, 0, 332.81, 102.1];
const logoW = 560;
const logoH = (logoW * viewBox[3]) / viewBox[2];
const logoInner = logotype.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title>.*?<\/title>/, '');
const grid = [];
for (let x = 0; x <= W; x += 40) grid.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}"/>`);
for (let y = 0; y <= H; y += 40) grid.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}"/>`);

const card = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="glow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="#010102"/>
  <g stroke="#8fa3c4" stroke-opacity="0.05" stroke-width="1">${grid.join('')}</g>
  <ellipse cx="${W / 2}" cy="${H / 2}" rx="420" ry="260" fill="url(#glow)"/>
  <svg x="${(W - logoW) / 2}" y="${(H - logoH) / 2}" width="${logoW}" height="${logoH}" viewBox="${viewBox.join(' ')}">${logoInner}</svg>
</svg>`;

await sharp(Buffer.from(card)).png({ compressionLevel: 9 }).toFile(pub('og.png'));
console.log('wrote public/og.png');
