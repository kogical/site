# Branding & Logo Assets

The current Kogical mark is an intentional placeholder (`K`) designed to be swapped cleanly when the final logo is ready.

## Source of Truth

- Primary vector logo: `public/brand/logo.svg`
- Browser favicon: `public/favicon.svg`

To replace the logo site-wide, overwrite `public/brand/logo.svg` (keeping a square `viewBox`, e.g., `0 0 120 120`) and update `public/favicon.svg` if desired.

## Optional PNG / WebP Export

When you need raster assets (Open Graph images, app icons, README badges), run:

```sh
npm run brand:export
```

This runs `scripts/export-logo.mjs` and writes PNG (`64`, `192`, `512`) and WebP (`256`, `512`) variants to `public/brand/generated/`.

It uses `sharp` if installed (`npm i -D sharp`), and otherwise falls back to system CLI tools (`magick`, or `rsvg-convert` + `cwebp`).
