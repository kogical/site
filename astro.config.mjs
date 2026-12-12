// @ts-check
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import react from '@astrojs/react';
import solidJs from '@astrojs/solid-js';
import tailwindcss from '@tailwindcss/vite';
import emdash, { local } from 'emdash/astro';
import { sqlite } from 'emdash/db';

/**
 * Strips non-hydration HTML comments from built pages while preserving
 * SolidJS (<!--$-->, <!--/-->, <!--xs-->) and Astro (<!--astro:...-->) markers.
 * @returns {import('astro').AstroIntegration}
 */
function stripAuthorHtmlComments() {
  const HYDRATION_MARKER = /^<!--(?:[$#/[\]]|xs|astro:)/;
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else if (entry.name.endsWith('.html')) {
        const html = await readFile(full, 'utf8');
        const cleaned = html.replace(/<!--[\s\S]*?-->/g, (m) => (HYDRATION_MARKER.test(m) ? m : ''));
        if (cleaned !== html) await writeFile(full, cleaned);
      }
    }
  }
  return {
    name: 'strip-author-html-comments',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        await walk(fileURLToPath(dir));
      },
    },
  };
}

// https://astro.build/config
export default defineConfig({
  site: 'https://natix.dev',
  // Server output for the EmDash blog; the landing page opts back into prerendering.
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  compressHTML: true,
  integrations: [
    // Two JSX frameworks: Solid owns the site's components, React only EmDash's admin.
    solidJs({ include: ['**/src/components/**'] }),
    react({ include: ['**/node_modules/emdash/**', '**/node_modules/@emdash-cms/**'] }),
    // Paths are relative to the working directory: /app/data in the container (a volume).
    emdash({
      database: sqlite({ url: 'file:./data/emdash.db' }),
      storage: local({ directory: './data/uploads', baseUrl: '/_emdash/api/media/file' }),
    }),
    stripAuthorHtmlComments(),
  ],
  build: {
    inlineStylesheets: 'always',
  },
  vite: {
    plugins: [tailwindcss()],
    // Bundle server dependencies into dist/server so the runtime image needs no node_modules.
    ssr: { noExternal: true },
    build: {
      minify: true,
      cssMinify: 'lightningcss',
      sourcemap: false,
      target: 'es2022',
      assetsInlineLimit: 4096,
    },
  },
});
