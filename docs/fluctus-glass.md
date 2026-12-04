# Fluctus Glass behind the Fluctus header

`src/components/FluctusGlassHeader.tsx` renders Fluctus's real Liquid Glass behind the `#fluctus` section `<header>`. The header markup stays static, accessible HTML; the island is a decorative, `aria-hidden` stage behind it.

## Pieces

- **Host**: the header carries `data-fluctus-glass-host` plus `relative isolate`. The island finds it with `closest()`, measures it, and listens for pointer events on it, so the header itself drives `pointer_light` and `pointer_bulge`.
- **Stage**: `.fluctus-glass-stage` in `global.css`. It bleeds past the header (`--glass-bleed-x/y`) and dissolves into the page with a smoothstep mask on all sides. The glass slab is the header plus `--glass-pad-x/y`, so it always sits inside the fully opaque part of the mask.
- **Plate**: `src/lib/fluctus-backdrop.ts` paints the backdrop the glass refracts. It uses the computed `<body>` background color, a 32px grid aligned to the body grid, the same Breeze wash as `.project-section-fluctus::before` (`FLUCTUS_WASH` mirrors the CSS geometry, so keep them in sync), and one wave that crests just above the slab's top rim. A ±1 LSB dither runs only on pixels brighter than the bare canvas.
- **GPU**: `src/lib/liquidglass-wgpu.ts` hosts the unmodified WGSL in `src/shaders/liquidglass/` (sync with `bun run glass:sync`). It normally runs inside `liquidglass.worker.ts` on an `OffscreenCanvas`. If no worker is available, it runs on the main thread, and pipelines are still built with `createRenderPipelineAsync`.

## Invariants

- Frames are rendered only on pointer movement, while pointer presence fades, or after a layout change. Nothing runs at rest.
- Boot happens after `client:visible` (120px margin) and then `requestIdleCallback`.
- When WebGPU is missing or its device is lost, the 2D plate stays visible with a CSS `backdrop-filter` slab (`.fluctus-glass-fallback`). The stage's mask makes it a backdrop root, so that blur only sees the plate.
- `prefers-contrast: more` and `forced-colors: active` hide the stage, and the island does not boot WebGPU while either applies. `prefers-reduced-motion` turns off the stage's fades and snaps the pointer fade instead of animating it.
- Text contrast is held by the material (`HEADER_GLASS`): it uses a dark tint, `brightness < 1`, and heavier frost. The wave crests above the slab so it never sits at full brightness behind body copy. If you brighten the plate, re-check WCAG AA for `text-ink-soft` over the slab.
