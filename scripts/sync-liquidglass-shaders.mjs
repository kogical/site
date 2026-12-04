#!/usr/bin/env bun
/**
 * Syncs the unmodified Liquid Glass WGSL shaders from Fluctus into src/shaders/liquidglass/.
 *
 * Usage:
 *   bun run glass:sync                         # tries ../fluctus locally, otherwise fetches from GitHub
 *   bun run glass:sync --from /path/to/fluctus # copies from a specific local Fluctus checkout
 *   bun run glass:sync --remote                # always fetches from github.com/kogical/fluctus (main)
 */

import { existsSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const SHADERS = [
  'kawase_common.wgsl',
  'kawase_down.wgsl',
  'kawase_up.wgsl',
  'liquidglass.wgsl',
  'optics.wgsl',
];

const RAW_BASE =
  'https://raw.githubusercontent.com/kogical/fluctus/main/crates/liquidglass/shaders';

const destDir = resolve(import.meta.dir, '../src/shaders/liquidglass');
mkdirSync(destDir, { recursive: true });

const args = process.argv.slice(2);
const forceRemote = args.includes('--remote');
const fromIdx = args.indexOf('--from');
const explicitFrom = fromIdx !== -1 ? args[fromIdx + 1] : null;

const candidateLocalDirs = [
  explicitFrom ? resolve(explicitFrom, 'crates/liquidglass/shaders') : null,
  resolve(import.meta.dir, '../../fluctus/crates/liquidglass/shaders'),
].filter(Boolean);

const localDir = forceRemote
  ? null
  : candidateLocalDirs.find((dir) => existsSync(join(dir, 'optics.wgsl')));

if (localDir) {
  for (const name of SHADERS) {
    copyFileSync(join(localDir, name), join(destDir, name));
  }
  console.log(`Synced ${SHADERS.length} WGSL shaders from local checkout: ${localDir}`);
} else {
  for (const name of SHADERS) {
    const url = `${RAW_BASE}/${name}`;
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Failed to fetch ${url}: ${res.status} ${res.statusText}`);
    }
    const text = await res.text();
    writeFileSync(join(destDir, name), text, 'utf8');
  }
  console.log(`Synced ${SHADERS.length} WGSL shaders from ${RAW_BASE}`);
}
