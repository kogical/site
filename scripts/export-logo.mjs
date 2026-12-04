#!/usr/bin/env node
/**
 * Optional raster exporter for public/brand/logo.svg.
 *
 * Generates PNG and WebP variants under public/brand/generated/ whenever
 * the placeholder SVG logo is swapped or updated.
 *
 * Supports `sharp` (if installed locally) or falls back to system CLI tools
 * (`magick` / `rsvg-convert` + `cwebp`).
 */

import { existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceSvg = path.join(rootDir, 'public', 'brand', 'kogical-mark-on-dark.svg');
const outDir = path.join(rootDir, 'public', 'brand', 'generated');

const pngSizes = [64, 192, 512];
const webpSizes = [256, 512];

if (!existsSync(sourceSvg)) {
  console.error(`Source SVG not found at ${sourceSvg}`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });

function hasCommand(cmd) {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

async function runWithSharp() {
  const { default: sharp } = await import('sharp');
  for (const size of pngSizes) {
    const dest = path.join(outDir, `logo-${size}.png`);
    await sharp(sourceSvg).resize(size, size).png().toFile(dest);
    console.log(`wrote ${path.relative(rootDir, dest)}`);
  }
  for (const size of webpSizes) {
    const dest = path.join(outDir, `logo-${size}.webp`);
    await sharp(sourceSvg).resize(size, size).webp({ quality: 92 }).toFile(dest);
    console.log(`wrote ${path.relative(rootDir, dest)}`);
  }
}

function runWithCli() {
  const useMagick = hasCommand('magick');
  const useRsvg = hasCommand('rsvg-convert');
  const useCwebp = hasCommand('cwebp');

  if (!useMagick && !useRsvg) {
    console.error(
      [
        'No SVG rasterizer found.',
        'Install one of:',
        '  - npm install --save-dev sharp',
        '  - ImageMagick (`magick`)',
        '  - librsvg (`rsvg-convert`) + `cwebp` for WebP output',
      ].join('\n'),
    );
    process.exit(1);
  }

  for (const size of pngSizes) {
    const dest = path.join(outDir, `logo-${size}.png`);
    if (useMagick) {
      execFileSync('magick', ['-background', 'none', sourceSvg, '-resize', `${size}x${size}`, dest]);
    } else {
      execFileSync('rsvg-convert', ['-w', String(size), '-h', String(size), '-o', dest, sourceSvg]);
    }
    console.log(`wrote ${path.relative(rootDir, dest)}`);
  }

  for (const size of webpSizes) {
    const dest = path.join(outDir, `logo-${size}.webp`);
    if (useMagick) {
      execFileSync('magick', ['-background', 'none', sourceSvg, '-resize', `${size}x${size}`, dest]);
      console.log(`wrote ${path.relative(rootDir, dest)}`);
    } else if (useRsvg && useCwebp) {
      const tmpPng = path.join(outDir, `.tmp-${size}.png`);
      execFileSync('rsvg-convert', ['-w', String(size), '-h', String(size), '-o', tmpPng, sourceSvg]);
      execFileSync('cwebp', ['-q', '92', tmpPng, '-o', dest], { stdio: 'ignore' });
      execFileSync('rm', ['-f', tmpPng]);
      console.log(`wrote ${path.relative(rootDir, dest)}`);
    } else {
      console.warn(`skipped ${path.relative(rootDir, dest)} (install sharp, magick, or cwebp for WebP)`);
    }
  }
}

try {
  await runWithSharp();
} catch (err) {
  if (err && (err.code === 'ERR_MODULE_NOT_FOUND' || String(err).includes('Cannot find package'))) {
    runWithCli();
  } else {
    throw err;
  }
}
