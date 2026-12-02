# Dependency patches

Patches live in `patches/` and are applied by Bun on install (`patchedDependencies` in `package.json`).

## `@astrojs/solid-js-renderer@0.2.0`

**Problem:** every build and dev render of `src/pages/index.astro` logged
"`Astro.request.headers` was used when rendering the route…". The page code never touches headers.
The Solid renderer passes Astro's request into Solid's request event, and `@solidjs/web`
reads `traceparent`/`tracestate`/`baggage` from it for trace context. On prerendered pages
Astro wraps `request.headers` in a getter that warns and returns empty headers.

**Fix:** in `dist/server.js`, prerendered pages get `new Request(request.url)` (no headers)
instead of Astro's request. Behaviour is unchanged: the headers were empty anyway.

**On upgrade:** bump the package, then delete the patch and check whether the warning comes back.
If it does, re-create it with `bun patch @astrojs/solid-js-renderer@<version>` and
`bun patch --commit 'node_modules/@astrojs/solid-js-renderer'`.
