// @ts-check
import { mkdirSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, sessionDrivers } from 'astro/config';
import node from '@astrojs/node';
import react from '@astrojs/react';
import solidJs from '@astrojs/solid-js';
import tailwindcss from '@tailwindcss/vite';
import { access } from '@emdash-cms/cloudflare';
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

// EmDash opens ./data/emdash.db but doesn't create the folder (in the container it's a volume).
mkdirSync('data', { recursive: true });

// `astro build` loads this config with NODE_ENV=production; `astro dev` doesn't.
const isProductionBuild = process.env.NODE_ENV === 'production';

// https://astro.build/config
export default defineConfig({
  site: 'https://kogical.com',
  // Server output for the EmDash blog; the landing page opts back into prerendering.
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  // Login sessions (EmDash's admin). The adapter's default is node_modules/.astro/sessions, which
  // is read-only in the container; ./data is the volume, so sessions also survive restarts.
  session: { driver: sessionDrivers.fsLite({ base: './data/sessions' }) },
  compressHTML: true,
  integrations: [
    // Two JSX frameworks: Solid owns the site's components, React only EmDash's admin.
    solidJs({ include: ['**/src/components/**'] }),
    react({ include: ['**/node_modules/emdash/**', '**/node_modules/@emdash-cms/**'] }),
    // Paths are relative to the working directory: /app/data in the container (a volume).
    emdash({
      database: sqlite({ url: 'file:./data/emdash.db' }),
      storage: local({ directory: './data/uploads', baseUrl: '/_emdash/api/media/file' }),
      // Production login is Cloudflare Access (email code); passkeys are off. Access only lets the
      // admin email through /_emdash, so the users it creates are admins. The audience is the
      // Access app's AUD tag, CF_ACCESS_AUDIENCE at runtime. Local dev keeps passkeys.
      ...(isProductionBuild
        ? { auth: access({ teamDomain: 'muddy-union-e80d.cloudflareaccess.com', defaultRole: 50 }) }
        : {}),
    }),
    stripAuthorHtmlComments(),
  ],
  build: {
    inlineStylesheets: 'always',
  },
  vite: {
    plugins: [tailwindcss()],
    // Production builds bundle every server dependency into dist/server, so the runtime image needs
    // no node_modules. Dev must not: Vite's dev SSR can't transform CommonJS packages.
    ssr: { noExternal: isProductionBuild ? true : undefined },
    build: {
      minify: true,
      cssMinify: 'lightningcss',
      sourcemap: false,
      target: 'es2022',
      assetsInlineLimit: 4096,
    },
  },
});
