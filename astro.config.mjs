// @ts-check
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import solidJs from '@astrojs/solid-js';
import tailwindcss from '@tailwindcss/vite';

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
  output: 'static',
  compressHTML: true,
  integrations: [solidJs(), stripAuthorHtmlComments()],
  build: {
    inlineStylesheets: 'always',
  },
  vite: {
    plugins: [tailwindcss()],
    build: {
      minify: true,
      cssMinify: 'lightningcss',
      sourcemap: false,
      target: 'es2022',
      assetsInlineLimit: 4096,
    },
  },
});
