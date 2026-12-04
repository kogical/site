// Backdrop painted behind the Fluctus section header's glass slab.
//
// The plate is the page itself: the same canvas color, the same 32px drafting grid (aligned to
// the body grid), the same Breeze wash as `.project-section-fluctus::before`, plus one luminous
// wave that arcs over the slab like the wave over the dock in public/projects/fluctus.svg.
// The host element dissolves the plate into the page with a CSS mask, so nothing here draws a
// frame or a box.

export interface GlassRect {
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}

export interface FluctusBackdropLayout {
  /** Stage size in CSS px. */
  w: number;
  h: number;
  /** Glass slab, stage-local CSS px. */
  slab: GlassRect;
  /** Offset of the first body grid line inside the stage (CSS px, 0..32). */
  gridX: number;
  gridY: number;
  /** Resolved page canvas color (computed `background-color` of <body>). */
  canvasColor: string;
  /** Section wash ellipse, stage-local CSS px (mirrors the CSS `::before`). */
  wash: { cx: number; cy: number; rx: number; ry: number } | null;
}

/** Keep in sync with `.project-section::before` / `.project-section-fluctus` in global.css. */
export const FLUCTUS_WASH = {
  /** Ellipse vertical centre relative to the section's top edge, in rem (`-3rem + 11rem`). */
  cyRem: 8,
  /** Horizontal radius as a fraction of section width (`closest-side` = 50%). */
  rxSection: 0.5,
  /** Vertical radius (`closest-side` of `22rem`), in rem. */
  ryRem: 11,
  peak: 0.095,
};

/** Gaussian-like falloff that reaches exactly zero at t = 1 (same stops as the CSS wash). */
const WASH_STOPS: Array<[number, number]> = [
  [0, 1],
  [0.15, 0.904],
  [0.3, 0.665],
  [0.45, 0.399],
  [0.6, 0.195],
  [0.75, 0.072],
  [0.9, 0.017],
  [1, 0],
];

const BREEZE = '0.7453 -0.0706 -0.1059';
const BREEZE_BRIGHT = '0.8716 -0.0545 -0.0602';
const CYAN_ACCENT = '0.82 -0.095 -0.055';
const VIOLET_ACCENT = '0.68 0.065 -0.135';
const WARM_ACCENT = '0.78 0.085 0.085';
const GRID_INK = '0.86 -0.015 -0.045';

function breeze(alpha: number, comps = BREEZE): string {
  return `oklab(${comps} / ${alpha.toFixed(4)})`;
}

function fillEllipseGlow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  peak: number,
  comps = BREEZE,
): void {
  if (rx <= 0 || ry <= 0 || peak <= 0) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [t, a] of WASH_STOPS) g.addColorStop(t, breeze(peak * a, comps));
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function wavePath(ctx: CanvasRenderingContext2D, layout: FluctusBackdropLayout, lift: number): void {
  const { w, slab } = layout;
  // Rises from the icon side, crests just above the slab's top rim (so the outer lip of the
  // bezel catches it), and settles back down through the far side.
  const yL = slab.y + slab.h * 0.4 + lift;
  const yR = slab.y + slab.h * 0.52 + lift;
  const yC = slab.y - 9 - lift * 0.35;
  const cx = slab.x + slab.w * 0.56;
  ctx.beginPath();
  ctx.moveTo(-8, yL);
  ctx.bezierCurveTo(cx * 0.42, yL, cx * 0.64, yC, cx, yC);
  ctx.bezierCurveTo(cx + (w - cx) * 0.36, yC, cx + (w - cx) * 0.6, yR, w + 8, yR);
}

let noiseSeed = 0x2f6e2b1;
function rand(): number {
  // xorshift32: fast, deterministic enough for dithering.
  noiseSeed ^= noiseSeed << 13;
  noiseSeed ^= noiseSeed >>> 17;
  noiseSeed ^= noiseSeed << 5;
  return (noiseSeed >>> 0) / 4294967296;
}

/**
 * Triangular +/-1 LSB dither on every pixel brighter than the bare canvas. Breaks the 8-bit
 * onion rings of the dark glows without adding a haze over the plain canvas (which would show
 * as a seam where the plate dissolves into the page).
 */
function dither(ctx: CanvasRenderingContext2D, pxW: number, pxH: number): void {
  let img: ImageData;
  try {
    img = ctx.getImageData(0, 0, pxW, pxH);
  } catch {
    return;
  }
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    if (r < 4 && g < 4 && b < 6) continue;
    const n = rand() - rand();
    d[i] = Math.min(255, Math.max(0, Math.round(r + n)));
    d[i + 1] = Math.min(255, Math.max(0, Math.round(g + n)));
    d[i + 2] = Math.min(255, Math.max(0, Math.round(b + n)));
  }
  ctx.putImageData(img, 0, 0);
}

/** Paints the plate onto `canvas`, which must already be sized in device pixels. */
export function drawFluctusBackdrop(
  canvas: HTMLCanvasElement,
  dpr: number,
  layout: FluctusBackdropLayout,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { w, h, slab } = layout;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // 1. Exact page canvas, so the dissolved edges have nothing to seam against.
  ctx.fillStyle = layout.canvasColor;
  ctx.fillRect(0, 0, w, h);

  // 2. The section's own Breeze wash, at the same place the CSS draws it.
  if (layout.wash) {
    const { cx, cy, rx, ry } = layout.wash;
    fillEllipseGlow(ctx, cx, cy, rx, ry, FLUCTUS_WASH.peak);
  }

  // 3. Soft localized sky glows pooled along the slab edges so refraction catches rich color.
  const crestX = slab.x + slab.w * 0.56;
  fillEllipseGlow(
    ctx,
    crestX,
    slab.y + slab.h * 0.12,
    Math.max(240, slab.w * 0.48),
    Math.max(85, Math.min(135, slab.h * 0.65)),
    0.22,
  );
  fillEllipseGlow(
    ctx,
    slab.x + slab.w * 0.84,
    slab.y + slab.h * 0.72,
    Math.max(150, slab.w * 0.24),
    Math.max(70, slab.h * 0.55),
    0.18,
    VIOLET_ACCENT,
  );

  // 4. Drafting grid, aligned to the body grid and smoothly faded toward the stage perimeter
  // so it dissolves naturally into the page grid without a rectangular cutoff halo.
  const hair = 0.5 / dpr;
  ctx.lineWidth = 1 / dpr;
  for (let x = layout.gridX; x <= w; x += 32) {
    const edgeX = Math.sin(Math.max(0, Math.min(1, x / w)) * Math.PI);
    const g = ctx.createLinearGradient(x, 0, x, h);
    g.addColorStop(0, `oklab(${GRID_INK} / 0)`);
    g.addColorStop(0.28, `oklab(${GRID_INK} / ${(0.1 * edgeX).toFixed(4)})`);
    g.addColorStop(0.72, `oklab(${GRID_INK} / ${(0.1 * edgeX).toFixed(4)})`);
    g.addColorStop(1, `oklab(${GRID_INK} / 0)`);
    ctx.strokeStyle = g;
    ctx.beginPath();
    ctx.moveTo(x + hair, 0);
    ctx.lineTo(x + hair, h);
    ctx.stroke();
  }
  for (let y = layout.gridY; y <= h; y += 32) {
    const edgeY = Math.sin(Math.max(0, Math.min(1, y / h)) * Math.PI);
    const g = ctx.createLinearGradient(0, y, w, y);
    g.addColorStop(0, `oklab(${GRID_INK} / 0)`);
    g.addColorStop(0.22, `oklab(${GRID_INK} / ${(0.1 * edgeY).toFixed(4)})`);
    g.addColorStop(0.78, `oklab(${GRID_INK} / ${(0.1 * edgeY).toFixed(4)})`);
    g.addColorStop(1, `oklab(${GRID_INK} / 0)`);
    ctx.strokeStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, y + hair);
    ctx.lineTo(w, y + hair);
    ctx.stroke();
  }

  // Subtle crosshairs on every 2nd grid intersection, faded smoothly near the outer edges.
  for (let x = layout.gridX; x <= w; x += 64) {
    const edgeX = Math.sin(Math.max(0, Math.min(1, x / w)) * Math.PI);
    for (let y = layout.gridY; y <= h; y += 64) {
      const edgeY = Math.sin(Math.max(0, Math.min(1, y / h)) * Math.PI);
      const a = 0.26 * edgeX * edgeY;
      if (a < 0.02) continue;
      ctx.fillStyle = `oklab(${BREEZE_BRIGHT} / ${a.toFixed(4)})`;
      ctx.fillRect(x - 1.5, y - 0.5, 3, 1);
      ctx.fillRect(x - 0.5, y - 1.5, 1, 3);
    }
  }

  // 5. Luminous rounded dock-tile silhouettes crossing the lower/right bezel (echoing fluctus.svg)
  // so the curved glass rim has crisp high-contrast edges to refract and disperse.
  const tileBaseY = slab.y + slab.h - 14;
  const tileAnchorX = slab.x + slab.w * 0.66;
  const tiles: Array<{ dx: number; dy: number; size: number; c0: string; c1: string; alpha: number }> = [
    { dx: -76, dy: 6, size: 32, c0: BREEZE_BRIGHT, c1: BREEZE, alpha: 0.42 },
    { dx: -32, dy: -4, size: 42, c0: CYAN_ACCENT, c1: BREEZE, alpha: 0.52 },
    { dx: 22, dy: -12, size: 52, c0: BREEZE_BRIGHT, c1: VIOLET_ACCENT, alpha: 0.58 },
    { dx: 86, dy: -2, size: 40, c0: WARM_ACCENT, c1: VIOLET_ACCENT, alpha: 0.48 },
    { dx: 138, dy: 8, size: 30, c0: BREEZE_BRIGHT, c1: BREEZE, alpha: 0.38 },
  ];
  for (const t of tiles) {
    const tx = tileAnchorX + t.dx;
    const ty = tileBaseY + t.dy - t.size * 0.5;
    if (tx + t.size < 0 || tx > w) continue;
    const tg = ctx.createLinearGradient(tx, ty, tx, ty + t.size);
    tg.addColorStop(0, breeze(t.alpha, t.c0));
    tg.addColorStop(1, breeze(t.alpha * 0.45, t.c1));
    ctx.beginPath();
    ctx.roundRect(tx, ty, t.size, t.size, t.size * 0.28);
    ctx.fillStyle = tg;
    ctx.fill();
    ctx.strokeStyle = breeze(t.alpha * 0.9, BREEZE_BRIGHT);
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 6. Luminous Fluctus waves sweeping directly across the slab's top & bottom bezels
  // so the bezel refraction kink and Cauchy dispersion are immediately legible.
  const along = ctx.createLinearGradient(0, 0, w, 0);
  along.addColorStop(0, breeze(0));
  along.addColorStop(0.14, breeze(0.55));
  along.addColorStop(Math.min(0.8, Math.max(0.3, crestX / w)), breeze(0.98, BREEZE_BRIGHT));
  along.addColorStop(0.86, breeze(0.55));
  along.addColorStop(1, breeze(0));

  ctx.save();
  ctx.lineCap = 'round';
  ctx.shadowColor = breeze(0.75);
  ctx.shadowBlur = 18 * dpr;
  wavePath(ctx, layout, 4);
  ctx.strokeStyle = along;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();

  // Second crisp ribbon cutting across the middle-lower bezel for strong optical parallax.
  const ribbon2 = ctx.createLinearGradient(0, 0, w, 0);
  ribbon2.addColorStop(0, breeze(0, CYAN_ACCENT));
  ribbon2.addColorStop(0.22, breeze(0.42, CYAN_ACCENT));
  ribbon2.addColorStop(0.58, breeze(0.68, BREEZE_BRIGHT));
  ribbon2.addColorStop(0.84, breeze(0.45, VIOLET_ACCENT));
  ribbon2.addColorStop(1, breeze(0, VIOLET_ACCENT));
  ctx.save();
  ctx.lineCap = 'round';
  wavePath(ctx, layout, 28);
  ctx.strokeStyle = ribbon2;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  // Third subtle hair-thin harmonic wave lower inside the slab.
  const phase = ctx.createLinearGradient(0, 0, w, 0);
  phase.addColorStop(0, breeze(0, BREEZE_BRIGHT));
  phase.addColorStop(0.28, breeze(0.22, BREEZE_BRIGHT));
  phase.addColorStop(0.62, breeze(0.34, BREEZE_BRIGHT));
  phase.addColorStop(1, breeze(0, BREEZE_BRIGHT));
  wavePath(ctx, layout, 54);
  ctx.strokeStyle = phase;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore();

  dither(ctx, canvas.width, canvas.height);
}
