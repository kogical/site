# Branding & Logo Assets

## Source of Truth

- Transparent square mark (background stripped): `public/brand/logo.svg`
- Rounded-badge app icon: `public/brand/kogical-icon.svg`
- Logotype for dark backgrounds (used in the site header): `public/brand/kogical-logotype-dark-bg.svg`
- Logotype for light backgrounds: `public/brand/kogical-logotype-light-bg.svg`
- Browser favicons: `public/favicon.svg` and `public/favicon.ico`

## Optional PNG / WebP Export

When you need raster assets (Open Graph images, app icons, README badges), run:

```sh
npm run brand:export
```

This runs `scripts/export-logo.mjs` and writes PNG (`64`, `192`, `512`) and WebP (`256`, `512`) variants to `public/brand/generated/`.

It uses `sharp` if installed (`npm i -D sharp`), and otherwise falls back to system CLI tools (`magick`, or `rsvg-convert` + `cwebp`).
