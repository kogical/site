# Motion

## The rule

The pesky human said:

> we want the website's motion and stuff to be subtle and not a showoff and shitstorm of animations

and, earlier:

> make it like a thing that doesnt really try to take your attention just some motion so the site isnt dead

In practice:

- Motion is ambient. It should be noticed on the second look, not the first.
- Slow and steady beats fast and flashy. No showy bounces, pops, pulsing glows, or attention-grabbing loops.
- Nothing should snap. Hide every reset (for example, fade to transparent first, then reset).
- Only the hero gear moves on its own. Everything else (the cog dial, disclosures, hovers) moves only in response to the user scrolling, dragging, or clicking.
- If a new animation would be the first thing someone notices on the page, drop it.
- Always honor `prefers-reduced-motion`.

## Page arrival

`src/styles/global.css` (`page-arrive`): header, each `main > *` and the footer fade in over ~560ms
with 6px of upward travel. Keep it that small. Do not put this animation on the `CogDial` or any
ancestor of it: a transformed ancestor breaks `position: fixed`. The header, which contains
`CogDial`, uses the opacity-only `page-arrive-fade` keyframes instead. It also clips sideways overflow (`overflow-x: clip`), so an open breadcrumb menu can never widen the page.

## Hero gear outline (`MathGearDiagram.tsx`)

- The diagram is kept minimal: only the faint ghost guide path of the full cog, the white drafted outline, and the translucent blue radius arm/stylus.
- The white outline and the blue radius arm fade in separately over 3.6s (smoothstep), starting
  practically invisible.
- Drawing starts at 4.2x speed and decelerates (speed falls quadratically, C1-smooth) into a constant
  pace over the first 3.2s, then stays constant. Do not swap in a symmetric ease-in-out over the whole
  run: users notice it speeding up mid-draw.
- It loops: once the outline closes, it rests for 2.5s and dissolves over 3.2s. The dash resets only
  once the outline is fully transparent, then the next pass fades in exactly like the first.
- The glow behind the gear is neutral white and sits inside the figure, so it stays centered at every
  width. A blue glow was tried and rejected. Do not put the glow on `body`, where a percentage
  position only lines up at one width.

## Desktop cog dial

The desktop dial is a stylized, fluid-lobed 20-tooth main gear meshing with a 10-tooth pinion (`CogDial.tsx`). Both gears use continuous quadratic Bezier profiles (echoing the 20-tooth hero cog) with soft radial tonal depth and a quiet inner contour ring—graphic and non-realistic, with no spokes, bolts, or crosshairs.

- **Scroll math**: Raw scroll progress passes through a strictly monotonic periodic warp (`warpScrollProgress`, `TOOTH_BIAS = 0.32`, `SECTION_BIAS = 0.12`) before feeding a non-overshooting critically damped spring (`src/lib/spring.ts`, stiffness 140, damping 24.5, `noOvershoot: true`). Because the warp's derivative stays strictly positive (`>= 0.56`) everywhere and the contact angle (`-108°`) is an exact pitch-angle multiple, normal scrolling subtly favors landing on clean tooth-pair alignment while never reversing direction or overshooting.
- **Dragging**: Dragging the cog scrubs both the gear train and the page scroll 1:1 with `rubberBand()` resistance at the top/bottom ends—no offset cap and no mid-drag snap. Releasing carries capped momentum cleanly onto the nearest tooth-pair alignment without overshooting or reversing against the flick.
- **Detent pills & index pin**: Section pill lift, border, dot scale, and the index pin's halo/core color (cobalt in motion, teal when seated) all respond continuously to spring proximity instead of flipping on/off.

## Hero gear clock

The hero gear (drawing, plus a slow clockwise turn of the whole cog, one revolution per 120s) runs on its own clock built from capped frame
deltas, not wall time. When the tab is hidden, the animation pauses, and when you come back it resumes
where it was. Do not move the turn to a CSS animation: CSS timelines keep running in hidden
tabs, so the cog jumps when you return.

## Mobile section breadcrumb

`CogDial.tsx`, below `lg`. There is no bottom bar on mobile. The header reads
`Kogical / ⚙ Colecto`: a small 8-tooth gear and the current section name, next to the logo.
Styles are the `.crumb*` rules in `global.css`.

- The gear's rotation comes from the same spring as the desktop dial (scroll warp, detents,
  no overshoot), at four teeth per section. It turns only while the page scrolls.
- All section names share one grid cell, so the button never changes width. The current one fades
  in, and the old one drifts out in the direction the page moved.
- Tapping opens a short menu (name plus `shortTitle`). It closes on a pick, a tap outside, Escape
  (focus returns to the button), or crossing the `lg` breakpoint. It is `inert` while closed.
- The menu is opaque on purpose. The header's arrival animation makes it a backdrop root, so a
  `backdrop-filter` there would blur only the header veil, not the page.
- Rejected before this: a floating bottom pill with a sliding thumb, and before that a
  rack-and-pinion dock. Both were bulky, and the bottom edge belongs to the system gestures.
  An edge-peeking dial (fights the scroll bar and back swipe) and a bottom "horizon" dial (too tall)
  were also considered.

`CogDial` is rendered inside the header (`BaseLayout.astro`) so the breadcrumb sits in the header's
flow. The desktop dial inside it is `position: fixed`, so the header must never get a `transform`,
`filter`, or `backdrop-filter`: any of those would trap the dial inside the header box.

## Mobile layout

- Nothing may make the document wider than the viewport. Phones let you pan or zoom out into the
  extra width, and the sticky header and fixed dock then look like they stop following the page.
  The hero glow (300% wide) and the hidden glossary cards used to do this (720px document on a
  390px phone). `main` has `overflow-x: clip` below `lg` to contain them; check
  `document.documentElement.scrollWidth === innerWidth` after adding anything that bleeds.
- The header respects `env(safe-area-inset-*)` (the viewport uses `viewport-fit=cover`).

## Disclosures

Use native `<details>`/`<summary>`. The open/close animation is pure CSS in `global.css`
(`::details-content` with `interpolate-size: allow-keywords`), so no JS and no custom accordion.
Browsers without support simply open instantly.
