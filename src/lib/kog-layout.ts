/**
 * Kog dial layouts: where the section pills and index pins sit for a given scroll position.
 *
 * `KogDial` owns everything that is the same on every page (the gear train, the spring, scroll
 * and drag physics, keyboard, the mobile breadcrumb). A layout only answers geometry questions,
 * so the landing page and blog posts share one dial and differ in a single prop.
 *
 * Coordinates are the dial's 220x340 desktop box: the main gear is centred at (220, 204), pills
 * are positioned by `top` / `right` in px, and angles are degrees of elevation on the gear's left
 * side (0 = 9 o'clock, positive = up). `s` is the spring's scroll position in sections: 1.5 is
 * halfway between the second and third section.
 */

// 2 teeth (36 deg) of the 20-tooth main gear per section
export const DETENT_STEP = 36;

export interface KogPlacement {
  topPx: number;
  rightPx: number;
  /** 0 hides the pill (and takes it out of the tab order) */
  opacity: number;
}

export interface KogLayout {
  /** How many sections get a pill slot */
  slotCount(sections: number): number;
  /** Main gear rotation, degrees clockwise */
  gearAngle(s: number): number;
  /** Pins on the gear: their count, and each one's angle in the gear's own frame */
  pinCount(sections: number): number;
  pinAngle(pin: number): number;
  /** The pin the active section's hairline connects to */
  pinFor(section: number): number;
  /** 0..1: how "seated" a pin looks (bright core, full halo) */
  pinLit(pin: number, s: number): number;
  /** 0..1: overall pin visibility, for fading distant pins */
  pinOpacity(pin: number, s: number): number;
  pill(section: number, s: number): KogPlacement;
  /** Long labels (post headings) truncate; short fixed labels never need to */
  truncateLabels: boolean;
  /** Accessible names: "Section dial" / "Contents dial" */
  label: 'Section' | 'Contents';
}

const nearness = (i: number, s: number) => Math.max(0, 1 - Math.abs(s - i));
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/**
 * 3 detent pills fanned symmetrically along the left arc of the main gear.
 * The landing page: three short section names, one index pin that turns down the arc.
 */
export const ARC_SLOTS = [
  { topPx: 123, rightPx: 108 },
  { topPx: 191, rightPx: 122 },
  { topPx: 259, rightPx: 108 },
];
const FIXED_START_ANGLE = 36;

export const fixedLayout: KogLayout = {
  slotCount: (n) => Math.min(ARC_SLOTS.length, n),
  gearAngle: (s) => FIXED_START_ANGLE - s * DETENT_STEP,
  pinCount: () => 1,
  pinAngle: () => 0,
  pinFor: () => 0,
  // Seated on any section = lit; halfway between two = dimmest
  pinLit: (_, s) => 1 - Math.min(1, Math.abs(s - Math.round(s)) * 2),
  pinOpacity: () => 1,
  pill: (i) => ({ ...(ARC_SLOTS[i] ?? ARC_SLOTS[0]), opacity: 1 }),
  truncateLabels: false,
  label: 'Section',
};

/**
 * Riding pills, for any number of sections (a post's headings). Every section has its own pin,
 * 36 deg apart, and its pill rides the left arc beside that pin. The gear turns the other way
 * from the fixed layout, so sections arrive from below and leave upwards as you read, and the
 * current one always sits at 9 o'clock with its neighbours above and below.
 *
 * The arc is fitted to ARC_SLOTS, so a riding pill passes exactly through the three fixed
 * slots at +1, 0 and -1 sections from the current one.
 */
const RIDE_ARC_RADIUS = 68 / Math.sin((DETENT_STEP * Math.PI) / 180); // ~115.7
const RIDE_ARC_BOW = 14 / (1 - Math.cos((DETENT_STEP * Math.PI) / 180));
// Pills further than this many sections from the current one are hidden
const RIDE_VISIBLE = 1.75;

export const rideLayout: KogLayout = {
  slotCount: (n) => n,
  gearAngle: (s) => s * DETENT_STEP,
  pinCount: (n) => n,
  // Ten pins fill the circle; an eleventh lands on the first, by then long faded out
  pinAngle: (i) => -i * DETENT_STEP,
  pinFor: (i) => i,
  pinLit: (i, s) => nearness(i, s),
  // Neighbours stay faintly visible as tick marks; distant pins fade out with their pills
  pinOpacity: (i, s) => (0.35 + 0.65 * nearness(i, s)) * clamp01((RIDE_VISIBLE + 0.25 - Math.abs(s - i)) / 0.75),
  pill: (i, s) => {
    // offset > 0: already read, above the pin
    const offset = s - i;
    const rad = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, (offset * DETENT_STEP * Math.PI) / 180));
    return {
      topPx: 191 - RIDE_ARC_RADIUS * Math.sin(rad),
      rightPx: 122 - RIDE_ARC_BOW * (1 - Math.cos(rad)),
      opacity: clamp01((RIDE_VISIBLE - Math.abs(offset)) / 0.75),
    };
  },
  truncateLabels: true,
  label: 'Contents',
};

export const KOG_LAYOUTS = { fixed: fixedLayout, ride: rideLayout } as const;
export type KogLayoutName = keyof typeof KOG_LAYOUTS;
