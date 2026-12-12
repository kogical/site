# Branding & Logo Assets

## Source of Truth

- Logotype for dark backgrounds (used in the site header): `public/brand/kogical-logotype-on-dark.svg`
- Logotype for light backgrounds: `public/brand/kogical-logotype-on-light.svg`
- Mark for dark backgrounds (used in the site footer): `public/brand/kogical-mark-on-dark.svg`
- Mark for light backgrounds: `public/brand/kogical-mark-on-light.svg`
- Rounded app icon (also copied to `public/favicon.svg`): `public/brand/kogical-app-icon-rounded.svg`
- Square app icon: `public/brand/kogical-app-icon-square.svg`
- Browser favicons: `public/favicon.svg` and `public/favicon.ico`

## Favicons, app icons and the share image

`bun run icons:export` (`scripts/export-icons.mjs`, uses the `sharp` Astro already depends on) renders from the brand SVGs into `public/`: `apple-touch-icon.png` (180), `icon-192.png` and `icon-512.png` (web manifest, and the publisher logo in post JSON-LD), and `og.png` (1200x630 share card: canvas, drafting grid, logotype). `public/site.webmanifest` lists them. `BaseLayout.astro` links the favicons, manifest, canonical URL and Open Graph tags on every page. Re-run the script after changing the logo.

EmDash's Site Identity settings (logo, favicon) are for EmDash's admin and plugins; this site's pages don't read them and use the files above. A default OG image set there would only be a fallback in `getSeoMeta()`.

## Optional PNG / WebP Export

When you need raster assets (Open Graph images, app icons, README badges), run:

```sh
bun run brand:export
```

This runs `scripts/export-logo.mjs` and writes PNG (`64`, `192`, `512`) and WebP (`256`, `512`) variants to `public/brand/generated/`.

It uses `sharp` if installed (`bun add -d sharp`), and otherwise falls back to system CLI tools (`magick`, or `rsvg-convert` + `cwebp`).
