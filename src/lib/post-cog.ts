/**
 * Every blog post gets its own gear, generated from its slug: tooth count, tooth profile, holes
 * or spokes, and the bore all come from a seeded random stream, so a post always draws the same
 * gear and no two posts are likely to share one. Drawn by `components/blog/PostCog.astro`.
 *
 * When the post has 2 to 16 sections (h2s), the gear has one window per section, in reading order
 * clockwise from 12 o'clock, so its shape is the post's outline: `PostCog.astro` turns each
 * window into a link to its section. Otherwise the cut-outs are free (slug only) and `windows` is
 * false.
 *
 * Geometry is centred at (0, 0) with the outer radius at 100.
 */
import { annularSectorPath, fluidGearPath, technicalGearPath } from './gear-path';

export interface PostCog {
  teeth: number;
  profile: 'fluid' | 'technical';
  /** Main outline: the toothed rim */
  rim: string;
  /** Cut-outs inside the rim: round holes or spoke windows */
  cutouts: Array<{ kind: 'circle'; cx: number; cy: number; r: number } | { kind: 'path'; d: string }>;
  /** True when cutouts[i] stands for the post's section i */
  windows: boolean;
  boreR: number;
  /** Keyway notch on the bore, as a path, or null */
  key: string | null;
  /** Radius of the drafting pitch circle (dashed guide) */
  pitchR: number;
  /** Rotation that puts a tooth crest at 12 o'clock, for a tidy resting pose */
  restDeg: number;
}

/** FNV-1a: stable 32-bit hash of the slug */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: small seeded PRNG, returns [0, 1) */
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** Section counts a gear can show one window each for */
export const MIN_WINDOWS = 2;
export const MAX_WINDOWS = 16;

export function postCog(slug: string, sections = 0): PostCog {
  const rand = rng(hash(slug));
  const pick = <T>(items: readonly T[]): T => items[Math.floor(rand() * items.length)];

  const teeth = 10 + Math.floor(rand() * 13); // 10..22
  const profile = rand() < 0.5 ? 'fluid' : 'technical';

  let rim: string;
  let rootR: number;
  if (profile === 'fluid') {
    const module = 100 / (teeth / 2 + 0.56);
    rim = fluidGearPath(teeth, module);
    rootR = (module * teeth) / 2 - 0.72 * module;
  } else {
    // Deeper teeth on small gears, shallower on large ones
    const depth = 26 - teeth * 0.55;
    rootR = 100 - depth;
    rim = technicalGearPath(teeth, 100, rootR);
  }
  const pitchR = r2((100 + rootR) / 2);

  const boreR = r2(12 + rand() * 8);
  const hubR = boreR + 12;
  const webOut = rootR - 12;

  const cutouts: PostCog['cutouts'] = [];
  const windows = sections >= MIN_WINDOWS && sections <= MAX_WINDOWS;
  const freeStyle = pick(['holes', 'spokes', 'solid'] as const);
  // Spoke windows read well up to 6; more sections become a ring of holes
  const style = windows ? (sections <= 6 && rand() < 0.6 ? 'spokes' : 'holes') : freeStyle;
  // Window i starts at 12 o'clock and runs clockwise (the group is turned by restDeg = -90),
  // leaving a spoke under the drafting arm. Free gears keep a random phase.
  const phase = windows ? 0 : rand() * Math.PI * 2;

  if (style === 'holes') {
    const n = windows ? sections : 3 + Math.floor(rand() * 4); // 3..6 when free
    const ringR = (hubR + webOut) / 2;
    const holeR = Math.max(3, Math.min((webOut - hubR) / 2 - 3, ringR * Math.sin(Math.PI / n) - 5));
    for (let i = 0; i < n; i++) {
      const a = phase + ((i + 0.5) * Math.PI * 2) / n;
      cutouts.push({ kind: 'circle', cx: r2(ringR * Math.cos(a)), cy: r2(ringR * Math.sin(a)), r: r2(holeR) });
    }
  } else if (style === 'spokes') {
    const n = windows ? sections : pick([3, 4, 5, 6] as const);
    const spokeHalf = (0.16 + rand() * 0.1) * ((Math.PI * 2) / n) * 0.5;
    for (let i = 0; i < n; i++) {
      const a = phase + (i * Math.PI * 2) / n;
      const next = a + (Math.PI * 2) / n;
      cutouts.push({ kind: 'path', d: annularSectorPath(hubR, webOut, a + spokeHalf * 2, next - spokeHalf * 2) });
    }
  } else {
    // Solid web: a single contour ring, like the dial's gears
    cutouts.push({ kind: 'circle', cx: 0, cy: 0, r: r2(webOut) });
  }

  const key =
    rand() < 0.55
      ? `M ${r2(-4)},${r2(-boreR + 0.8)} L ${r2(-4)},${r2(-boreR - 5)} L ${r2(4)},${r2(-boreR - 5)} L ${r2(4)},${r2(-boreR + 0.8)}`
      : null;

  return { teeth, profile, rim, cutouts, windows, boreR, key, pitchR, restDeg: r2(-90) };
}
