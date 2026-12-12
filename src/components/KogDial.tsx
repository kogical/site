import { createSignal, For, onSettled } from 'solid-js';
import Lenis from 'lenis';
import { createSpring, rubberBand } from '../lib/spring';
import { initTermLinks } from '../lib/term-links';
import type { NavSection } from '../data/sections';
import { fluidGearPath } from '../lib/gear-path';
import { DETENT_STEP, KOG_LAYOUTS, type KogLayoutName } from '../lib/kog-layout';

interface KogDialProps {
  sections: NavSection[];
  /**
   * Where pills and pins go (src/lib/kog-layout.ts). `fixed`: the landing page's three detent
   * slots. `ride`: any number of sections (a post's headings) riding the gear's left arc.
   */
  layout?: KogLayoutName;
}

// Shared module for stylized 20T main gear + 10T counter-rotating pinion (echoes the 20T hero cog)
const MODULE = 8.6;
const Z_MAIN = 20;
const Z_PINION = 10;
const R_PITCH_MAIN = (MODULE * Z_MAIN) / 2; // 86.0
const R_PITCH_PINION = (MODULE * Z_PINION) / 2; // 43.0
const CENTER_DIST = R_PITCH_MAIN + R_PITCH_PINION; // 129.0

// Shared SVG coordinate space: viewBox="85 0 135 340"
// CONTACT_ANGLE_DEG (-108 deg = -6 * 18 deg) is an exact multiple of the 20T pitch angle,
// so at every section and half-section a tooth nests symmetrically between a pair of pinion teeth.
const CX1 = 220;
const CY1 = 204;
const CONTACT_ANGLE_DEG = -108;
const CONTACT_ANGLE_RAD = (CONTACT_ANGLE_DEG * Math.PI) / 180;
const CX2 = CX1 + CENTER_DIST * Math.cos(CONTACT_ANGLE_RAD); // ~180.14
const CY2 = CY1 + CENTER_DIST * Math.sin(CONTACT_ANGLE_RAD); // ~81.31

const MAIN_GEAR_PATH = fluidGearPath(Z_MAIN, MODULE);
const PINION_GEAR_PATH = fluidGearPath(Z_PINION, MODULE);

// Mobile header breadcrumb: a small smooth-lobed gear beside the current section name.
// Same lobe profile as the desktop gears, sized for the top bar.
const CRUMB_TEETH = 8;
const CRUMB_GEAR_PATH = fluidGearPath(CRUMB_TEETH, 1.6);
// Four teeth of turn per section: enough to read as a gear turning, slow enough to stay ambient
const CRUMB_DEG_PER_SECTION = (360 / CRUMB_TEETH) * 4;

/**
 * Strictly monotonic periodic warp that gently biases scroll progress toward
 * clean tooth-pair alignment (every 0.5 section = 1 tooth pitch) and section
 * detents (every 1.0 section = 2 teeth).
 *
 * Derivative: 1 - TOOTH_BIAS * cos(4πp) - SECTION_BIAS * cos(2πp)
 * Since TOOTH_BIAS + SECTION_BIAS = 0.44 < 1, w'(p) >= 0.56 > 0 everywhere:
 * the cog never reverses direction and never overshoots.
 */
const TOOTH_BIAS = 0.32;
const SECTION_BIAS = 0.12;

function warpScrollProgress(p: number): number {
  return (
    p -
    (TOOTH_BIAS / (4 * Math.PI)) * Math.sin(4 * Math.PI * p) -
    (SECTION_BIAS / (2 * Math.PI)) * Math.sin(2 * Math.PI * p)
  );
}

export default function KogDial(props: KogDialProps) {
  const layout = () => KOG_LAYOUTS[props.layout ?? 'fixed'];
  const [activeIndex, setActiveIndex] = createSignal(0);
  // Desktop gear follows scroll/drag through a non-overshooting critically damped spring.
  const deskSpring = createSpring(0, { stiffness: 140, damping: 24.5, noOvershoot: true });
  const displayAngle = () => layout().gearAngle(deskSpring.value());
  // 0 when resting on a section, 1 halfway between; drives color & emphasis continuously
  const deskTravel = () => Math.min(1, Math.abs(deskSpring.value() - Math.round(deskSpring.value())) * 2);
  const [isDragging, setIsDragging] = createSignal(false);

  // Mobile header breadcrumb menu
  const [crumbOpen, setCrumbOpen] = createSignal(false);
  let crumbRef: HTMLDivElement | undefined;
  let crumbBtnRef: HTMLButtonElement | undefined;

  let lenis: Lenis | undefined;
  let wheelBtnRef: HTMLButtonElement | undefined;
  let wheelLockUntil = 0;

  // Desktop continuous drag state
  let deskPointerId = -1;
  let deskDragActive = false;
  let deskDragMoved = false;
  let deskLastAngle = 0;
  let deskLastTime = 0;
  let deskTotalDeg = 0;
  let deskRawPos = 0;
  let deskVelocity = 0; // progress units per second
  let deskHoldTarget: number | null = null;
  let deskHoldUntil = 0;

  // Exact gear-meshing kinematic equation:
  // theta2 = 3 * phi + (180 - 180/z2) - (z1/z2) * theta1
  const pinionAngle = () =>
    3 * CONTACT_ANGLE_DEG + (180 - 180 / Z_PINION) - (Z_MAIN / Z_PINION) * displayAngle();

  // Breadcrumb gear shares the desktop spring, so it eases and detents the same way
  const crumbAngle = () => deskSpring.value() * CRUMB_DEG_PER_SECTION;

  // Document position, not offsetTop: list entries sit inside positioned containers, where
  // offsetTop counts from the container instead of the page
  const pageTop = (el: HTMLElement) => el.getBoundingClientRect().top + window.scrollY;

  function getAnchors(): number[] {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return props.sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => el !== null)
      .map((el, i) => (i === 0 ? 0 : Math.min(pageTop(el) - 84, maxScroll)));
  }

  function scrollYForProgress(progress: number): number {
    const anchors = getAnchors();
    if (!anchors.length) return 0;
    const maxIdx = anchors.length - 1;
    const p = Math.max(0, Math.min(maxIdx, progress));
    const lower = Math.floor(p);
    const upper = Math.min(maxIdx, lower + 1);
    const frac = p - lower;
    return anchors[lower] + (anchors[upper] - anchors[lower]) * frac;
  }

  function scrollImmediateToProgress(progress: number) {
    const y = scrollYForProgress(progress);
    if (lenis) {
      lenis.scrollTo(y, { immediate: true });
    } else {
      window.scrollTo(0, y);
    }
  }

  function syncUrlHash(idx: number) {
    const section = props.sections[idx];
    if (!section) return;
    const nextHash = `#${section.id}`;
    if (window.location.hash !== nextHash) {
      history.replaceState(null, '', nextHash);
    }
  }

  function jumpToIndex(nextIdx: number, focusTarget = false) {
    const list = props.sections;
    if (!list.length) return;
    const clamped = ((nextIdx % list.length) + list.length) % list.length;
    const targetSection = list[clamped];
    const now = performance.now();

    setCrumbOpen(false);

    deskHoldTarget = clamped;
    deskHoldUntil = now + 950;
    deskSpring.setTarget(clamped);
    setActiveIndex(clamped);

    const el = document.getElementById(targetSection.id);
    if (el) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (lenis && !reduced) {
        lenis.scrollTo(clamped === 0 ? 0 : el, { offset: clamped === 0 ? 0 : -84, duration: 0.72 });
      } else if (clamped === 0) {
        // scroll-padding would otherwise stop the top section short of y = 0
        window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      } else {
        el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      }
      if (focusTarget) {
        el.focus({ preventScroll: true });
      }
      if (window.location.hash !== `#${targetSection.id}`) {
        history.replaceState(null, '', `#${targetSection.id}`);
      }
    }
  }

  function stepBy(delta: number) {
    jumpToIndex(activeIndex() + delta, false);
  }

  function pointerAngle(e: PointerEvent): number {
    if (!wheelBtnRef) return 0;
    const rect = wheelBtnRef.getBoundingClientRect();
    const cx = rect.left + rect.width; // Center is on the right edge
    const cy = rect.top + (CY1 / 340) * rect.height;
    return (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
  }

  function onDesktopPointerDown(e: PointerEvent) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (deskPointerId !== -1) return;
    deskPointerId = e.pointerId;
    try {
      wheelBtnRef?.setPointerCapture(e.pointerId);
    } catch {
      // Pointer already gone; dragging still works uncaptured
    }
    setIsDragging(true);
    deskDragActive = true;
    deskDragMoved = false;
    deskTotalDeg = 0;
    deskLastAngle = pointerAngle(e);
    deskLastTime = e.timeStamp;
    deskVelocity = 0;
    // Pick up seamlessly from wherever the cog currently is, including mid-flight
    deskRawPos = deskSpring.get();
    deskHoldTarget = null;
  }

  function onDesktopPointerMove(e: PointerEvent) {
    if (e.pointerId !== deskPointerId || !deskDragActive) return;
    const angle = pointerAngle(e);
    let deltaDeg = angle - deskLastAngle;
    if (deltaDeg > 180) deltaDeg -= 360;
    if (deltaDeg < -180) deltaDeg += 360;

    deskTotalDeg += Math.abs(deltaDeg);
    if (deskTotalDeg > 3.5) {
      deskDragMoved = true;
    }

    const deltaProgress = -deltaDeg / DETENT_STEP;
    deskRawPos += deltaProgress;

    const max = Math.max(0, props.sections.length - 1);
    const clamped =
      deskRawPos < 0
        ? -rubberBand(-deskRawPos, 0.26)
        : deskRawPos > max
          ? max + rubberBand(deskRawPos - max, 0.26)
          : deskRawPos;

    deskSpring.jump(clamped);
    const nextIdx = Math.max(0, Math.min(max, Math.round(clamped)));
    setActiveIndex(nextIdx);
    if (nextIdx > 0 || window.location.hash) {
      syncUrlHash(nextIdx);
    }
    scrollImmediateToProgress(clamped);

    const dt = Math.max(1, e.timeStamp - deskLastTime);
    const instantVel = (deltaProgress / dt) * 1000;
    deskVelocity = deskVelocity * 0.55 + instantVel * 0.45;
    deskLastAngle = angle;
    deskLastTime = e.timeStamp;
  }

  function onDesktopPointerUp(e: PointerEvent) {
    if (e.pointerId !== deskPointerId) return;
    deskPointerId = -1;
    if (wheelBtnRef?.hasPointerCapture(e.pointerId)) {
      wheelBtnRef.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
    deskDragActive = false;

    if (!deskDragMoved) {
      stepBy(1);
      return;
    }

    const max = Math.max(0, props.sections.length - 1);
    const current = deskSpring.get();
    // Stale velocity (pointer paused before releasing) should not fling
    const v = e.timeStamp - deskLastTime > 80 ? 0 : deskVelocity;

    let target: number;
    if (current <= 0) {
      target = 0;
    } else if (current >= max) {
      target = max;
    } else {
      const projected = Math.max(0, Math.min(max, current + v * 0.16));
      // Settle onto a clean tooth-pair (0.5 section = 1 tooth pitch; integer = 2 teeth / section)
      // without ever reversing against the user's fling direction.
      if (v > 0.25) {
        target = Math.min(max, Math.ceil(projected * 2) / 2);
      } else if (v < -0.25) {
        target = Math.max(0, Math.floor(projected * 2) / 2);
      } else {
        target = Math.round(projected * 2) / 2;
      }
    }

    const now = performance.now();
    deskHoldTarget = target;
    deskHoldUntil = now + 850;
    deskSpring.setTarget(target);
    deskSpring.setVelocity(v * 0.75);

    const nearestIdx = Math.max(0, Math.min(max, Math.round(target)));
    setActiveIndex(nearestIdx);

    const targetY = scrollYForProgress(target);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (lenis && !reduced) {
      lenis.scrollTo(targetY, { duration: 0.52 });
    } else {
      window.scrollTo({ top: targetY, behavior: reduced ? 'auto' : 'smooth' });
    }

    if (Number.isInteger(target)) {
      const targetSection = props.sections[nearestIdx];
      if (targetSection && window.location.hash !== `#${targetSection.id}`) {
        history.replaceState(null, '', `#${targetSection.id}`);
      }
    }
  }

  function onWheel(e: WheelEvent) {
    e.preventDefault();
    const now = performance.now();
    if (now < wheelLockUntil) return;
    wheelLockUntil = now + 260;
    if (e.deltaY > 0 || e.deltaX > 0) {
      stepBy(1);
    } else if (e.deltaY < 0 || e.deltaX < 0) {
      stepBy(-1);
    }
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      stepBy(1);
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      stepBy(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      jumpToIndex(0, true);
    } else if (e.key === 'End') {
      e.preventDefault();
      jumpToIndex(props.sections.length - 1, true);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      stepBy(1);
    }
  }

  function closeCrumb(returnFocus: boolean) {
    if (!crumbOpen()) return;
    setCrumbOpen(false);
    if (returnFocus) crumbBtnRef?.focus();
  }

  onSettled(() => {
    // Initialize Lenis smooth scroll on fine-pointer, non-reduced-motion devices
    let lenisRafId = 0;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(pointer: fine)').matches;

    if (!reducedMotion && finePointer) {
      lenis = new Lenis({
        lerp: 0.14,
        smoothWheel: true,
        syncTouch: false,
      });
      const lenisRaf = (time: number) => {
        lenis?.raf(time);
        lenisRafId = requestAnimationFrame(lenisRaf);
      };
      lenisRafId = requestAnimationFrame(lenisRaf);
    }

    const ids = props.sections.map((s) => s.id);
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    let rafId = 0;

    const computeScrollProgress = (syncHash = true): number => {
      rafId = 0;
      if (!elements.length) return 0;
      const now = performance.now();
      const scrollY = window.scrollY;

      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

      const anchors = elements.map((el, i) => {
        if (i === 0) return 0;
        return Math.min(pageTop(el) - 84, maxScroll);
      });

      let progress = 0;
      // At the bottom the last section is current, but only if the page scrolls at all: a short
      // list that fits the window should stay on its first entry
      const scrolls = document.documentElement.scrollHeight - window.innerHeight > 4;
      if (scrolls && scrollY >= maxScroll - 4) {
        progress = elements.length - 1;
      } else {
        for (let i = 0; i < anchors.length - 1; i++) {
          const start = anchors[i];
          const end = Math.max(start + 1, anchors[i + 1]);
          if (scrollY >= start && scrollY <= end) {
            progress = i + (scrollY - start) / (end - start);
            break;
          }
          if (scrollY > end) {
            progress = i + 1;
          }
        }
      }

      const warped = warpScrollProgress(progress);

      if (!deskDragActive) {
        if (deskHoldTarget !== null && (now > deskHoldUntil || Math.abs(progress - deskHoldTarget) < 0.025)) {
          deskHoldTarget = null;
        }
        if (deskHoldTarget === null) {
          const nextIdx = Math.round(progress);
          setActiveIndex(nextIdx);
          deskSpring.setTarget(warped);
          if (syncHash && (nextIdx > 0 || window.location.hash)) {
            syncUrlHash(nextIdx);
          }
        }
      }

      return warped;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(() => computeScrollProgress(true));
      }
    };

    const initialProgress = computeScrollProgress(false);
    deskSpring.jump(initialProgress);

    // Breadcrumb menu: light-dismiss on outside press, Escape returns focus to the button
    const onDocPointerDown = (e: PointerEvent) => {
      if (crumbOpen() && crumbRef && !crumbRef.contains(e.target as Node)) closeCrumb(false);
    };
    const onDocKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && crumbOpen()) closeCrumb(true);
    };
    const desktopMq = window.matchMedia('(min-width: 64rem)');
    const onBreakpoint = () => closeCrumb(false);
    document.addEventListener('pointerdown', onDocPointerDown);
    document.addEventListener('keydown', onDocKeyDown);
    desktopMq.addEventListener('change', onBreakpoint);

    const wheelBtn = wheelBtnRef;
    wheelBtn?.addEventListener('wheel', onWheel, { passive: false });

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    const cleanupTermLinks = initTermLinks();

    return () => {
      cleanupTermLinks();
      if (rafId) cancelAnimationFrame(rafId);
      if (lenisRafId) cancelAnimationFrame(lenisRafId);
      lenis?.destroy();
      lenis = undefined;
      deskSpring.stop();
      document.removeEventListener('pointerdown', onDocPointerDown);
      document.removeEventListener('keydown', onDocKeyDown);
      desktopMq.removeEventListener('change', onBreakpoint);
      wheelBtn?.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  });

  const activeSection = () => props.sections[activeIndex()] ?? props.sections[0];
  // Exact world coordinates (in 220x340 desktop container space) of the gear's index pin
  // and the active pill's status dot, so a crisp hairline connects them.
  const connector = () => {
    const maxIdx = Math.max(0, layout().slotCount(props.sections.length) - 1);
    const idx = Math.max(0, Math.min(maxIdx, Math.round(deskSpring.value())));
    const slot = layout().pill(idx, deskSpring.value());

    const rad = ((displayAngle() + layout().pinAngle(layout().pinFor(idx))) * Math.PI) / 180;
    const pinX = CX1 - 65 * Math.cos(rad);
    const pinY = CY1 - 65 * Math.sin(rad);

    const near = Math.max(0, 1 - Math.abs(deskSpring.value() - idx));

    const dotX = 220 - slot.rightPx - near * 5 - 16;
    const dotY = slot.topPx + 13;

    // Trim a few px off each end so the line meets the dots cleanly without overlapping them
    const dx = pinX - dotX;
    const dy = pinY - dotY;
    const dist = Math.hypot(dx, dy) || 1;
    const trimStart = 7;
    const trimEnd = 8;

    return {
      x1: dotX + (dx / dist) * trimStart,
      y1: dotY + (dy / dist) * trimStart,
      x2: pinX - (dx / dist) * trimEnd,
      y2: pinY - (dy / dist) * trimEnd,
      opacity: 0.08 + near * near * 0.36,
    };
  };

  return (
    <>
    <nav aria-label={`${layout().label} dial`} class="pointer-events-none fixed z-40 hidden lg:block">
      {/* Desktop: middle-right stylized fluid gear train (20T main + 10T counter-rotating pinion) */}
      <div class="pointer-events-none fixed top-1/2 right-0 hidden h-[340px] w-[220px] -translate-y-1/2 lg:block">
        {/* Crisp white hairline connecting the active pill's status dot to the gear's index pin */}
        <svg
          viewBox="0 0 220 340"
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
        >
          <line
            x1={connector().x1.toFixed(2)}
            y1={connector().y1.toFixed(2)}
            x2={connector().x2.toFixed(2)}
            y2={connector().y2.toFixed(2)}
            stroke="oklab(0.959 -0.003 -0.0051)"
            stroke-width="1"
            stroke-linecap="round"
            style={{ opacity: connector().opacity.toFixed(3) }}
          />
        </svg>

        <ul class="pointer-events-none absolute inset-0 m-0 list-none p-0">
          <For each={props.sections}>
            {(section, idx) => {
              const slot = () => layout().pill(idx(), deskSpring.value());
              const isActive = () => idx() === activeIndex();
              // Continuous proximity instead of binary lock/unlock snapping
              const nearness = () => Math.max(0, 1 - Math.abs(deskSpring.value() - idx()));
              return (
                <li
                  class="pointer-events-auto absolute"
                  style={{
                    top: `${slot().topPx.toFixed(2)}px`,
                    right: `${slot().rightPx.toFixed(2)}px`,
                    opacity: slot().opacity < 1 ? slot().opacity.toFixed(3) : undefined,
                    // Fully faded pills leave the tab order and the accessibility tree; the dial's
                    // arrow keys and the page's own headings still reach them.
                    visibility: slot().opacity <= 0 ? 'hidden' : undefined,
                  }}
                >
                  <a
                    href={`#${section.id}`}
                    aria-current={isActive() ? 'location' : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      jumpToIndex(idx(), true);
                    }}
                    class="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors duration-150 ease-out motion-reduce:transition-none [@media(hover:hover)_and_(pointer:fine)]:hover:border-line-strong [@media(hover:hover)_and_(pointer:fine)]:hover:text-ink"
                    style={{
                      transform: `translateX(${(-nearness() * 5).toFixed(2)}px)`,
                      color: `color-mix(in oklab, var(--color-ink) ${(nearness() * 100).toFixed(1)}%, var(--color-ink-muted))`,
                      'border-color': `color-mix(in oklab, var(--color-line-strong) ${(nearness() * 100).toFixed(1)}%, var(--color-line))`,
                      'background-color': `color-mix(in oklab, var(--color-surface) ${(nearness() * 100).toFixed(1)}%, color-mix(in oklab, var(--color-canvas) 85%, transparent))`,
                    }}
                  >
                    <span
                      class={layout().truncateLabels ? 'block max-w-44 truncate' : undefined}
                      title={layout().truncateLabels ? section.label : undefined}
                    >
                      {section.label}
                    </span>
                    <span
                      aria-hidden="true"
                      class="h-1.5 w-1.5 rounded-full"
                      style={{
                        transform: `scale(${(0.95 + nearness() * 0.2).toFixed(3)})`,
                        'background-color': `color-mix(in oklab, oklab(1 0 0) ${(nearness() * 100).toFixed(1)}%, var(--color-line-strong))`,
                        'box-shadow': `0 0 0 2px oklab(0.959 -0.003 -0.0051 / ${(nearness() * 0.14).toFixed(3)})`,
                      }}
                    />
                  </a>
                </li>
              );
            }}
          </For>
        </ul>

        <button
          ref={wheelBtnRef}
          type="button"
          class="group pointer-events-auto absolute inset-y-0 right-0 h-[340px] w-[135px] cursor-grab touch-none border-0 bg-transparent p-0 select-none active:cursor-grabbing"
          aria-label={`${layout().label} cog dial. Current: ${activeSection()?.label ?? ''}. Scroll page, drag, click, or use arrow keys.`}
          onPointerDown={onDesktopPointerDown}
          onPointerMove={onDesktopPointerMove}
          onPointerUp={onDesktopPointerUp}
          onPointerCancel={onDesktopPointerUp}
          onKeyDown={onKeyDown}
        >
          <svg
            viewBox="85 0 135 340"
            aria-hidden="true"
            focusable="false"
            class="block h-full w-full overflow-visible"
          >
            <defs>
              <radialGradient id="cog-main-fill" cx="50%" cy="50%" r="55%">
                <stop offset="0%" stop-color="oklab(0.1265 -0.0031 -0.0062)" />
                <stop offset="62%" stop-color="oklab(0.1619 -0.0034 -0.012)" />
                <stop offset="100%" stop-color="oklab(0.2117 -0.0041 -0.0197)" />
              </radialGradient>
              <radialGradient id="cog-pinion-fill" cx="50%" cy="50%" r="58%">
                <stop offset="0%" stop-color="oklab(0.1265 -0.0031 -0.0062)" />
                <stop offset="65%" stop-color="oklab(0.1572 -0.0035 -0.0121)" />
                <stop offset="100%" stop-color="oklab(0.2029 -0.0041 -0.0199)" />
              </radialGradient>
              <radialGradient id="cog-pin-halo" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="oklab(1 0 0)" stop-opacity="0.22" />
                <stop offset="55%" stop-color="oklab(1 0 0)" stop-opacity="0.06" />
                <stop offset="100%" stop-color="oklab(1 0 0)" stop-opacity="0" />
              </radialGradient>
            </defs>

            {/* Upper meshing 10-tooth fluid pinion gear */}
            <g transform={`translate(${CX2.toFixed(2)}, ${CY2.toFixed(2)})`}>
              <g
                class="motion-reduce:transition-none"
                style={{
                  transform: `rotate(${pinionAngle()}deg)`,
                }}
              >
                <path
                  d={PINION_GEAR_PATH}
                  fill="url(#cog-pinion-fill)"
                  stroke={isDragging() ? 'oklab(0.4529 -0.0131 -0.0361)' : 'oklab(0.3693 -0.0106 -0.0299)'}
                  stroke-width="1.2"
                  class="transition-[stroke] duration-200 ease-out [@media(hover:hover)_and_(pointer:fine)]:group-hover:stroke-[oklab(0.4315_-0.0125_-0.0346)]"
                />
                <circle
                  cx="0"
                  cy="0"
                  r="22"
                  fill="none"
                  stroke="oklab(0.959 -0.003 -0.0051)"
                  stroke-opacity="0.055"
                  stroke-width="0.9"
                />
                <circle
                  cx="0"
                  cy="0"
                  r="9.5"
                  fill="oklab(0.1061 -0.0014 -0.0078)"
                  stroke="oklab(0.3203 -0.0089 -0.0285)"
                  stroke-width="1.05"
                />
              </g>
            </g>

            {/* Main 20-tooth fluid drive gear */}
            <g transform={`translate(${CX1}, ${CY1})`}>
              <g
                class="motion-reduce:transition-none"
                style={{
                  transform: `rotate(${displayAngle()}deg)`,
                }}
              >
                <path
                  d={MAIN_GEAR_PATH}
                  fill="url(#cog-main-fill)"
                  stroke={isDragging() ? 'oklab(0.5057 -0.0145 -0.0422)' : 'oklab(0.4069 -0.0108 -0.0328)'}
                  stroke-width="1.4"
                  class="transition-[stroke] duration-200 ease-out [@media(hover:hover)_and_(pointer:fine)]:group-hover:stroke-[oklab(0.4745_-0.0133_-0.0391)]"
                />
                <circle
                  cx="0"
                  cy="0"
                  r="50"
                  fill="none"
                  stroke="oklab(0.959 -0.003 -0.0051)"
                  stroke-opacity="0.06"
                  stroke-width="1"
                />
                <circle
                  cx="0"
                  cy="0"
                  r="20"
                  fill="oklab(0.1061 -0.0014 -0.0078)"
                  stroke="oklab(0.3398 -0.0088 -0.0281)"
                  stroke-width="1.2"
                />

                {/* Index pins on the 9-o'clock rim: soft radial halo + precision ring + crisp white core.
                    One pin on the landing page; one per section when the layout rides. */}
                <For each={Array.from({ length: layout().pinCount(props.sections.length) })}>
                  {(_, pin) => {
                    const rad = () => (layout().pinAngle(pin()) * Math.PI) / 180;
                    const px = () => (-65 * Math.cos(rad())).toFixed(2);
                    const py = () => (-65 * Math.sin(rad())).toFixed(2);
                    const lit = () => layout().pinLit(pin(), deskSpring.value());
                    const visibility = () => layout().pinOpacity(pin(), deskSpring.value());
                    return (
                      <g style={{ opacity: visibility() < 1 ? visibility().toFixed(3) : undefined }}>
                        <circle
                          cx={px()}
                          cy={py()}
                          r={isDragging() ? '11' : '9.5'}
                          fill="url(#cog-pin-halo)"
                          style={{ opacity: (0.45 + lit() * 0.55).toFixed(3) }}
                        />
                        <circle
                          cx={px()}
                          cy={py()}
                          r="5.6"
                          fill="none"
                          stroke="oklab(0.959 -0.003 -0.0051)"
                          stroke-width="0.9"
                          style={{ opacity: (0.14 + lit() * 0.24).toFixed(3) }}
                        />
                        {/* Crisp white status tone: full white when seated, softer cool white in motion */}
                        <circle
                          cx={px()}
                          cy={py()}
                          r="2.6"
                          style={{
                            fill: `color-mix(in oklab, oklab(1 0 0) ${(lit() * 100).toFixed(1)}%, oklab(0.7258 -0.0088 -0.0267))`,
                          }}
                        />
                      </g>
                    );
                  }}
                </For>
              </g>
            </g>
          </svg>
        </button>
      </div>

    </nav>

    {/* Mobile: header breadcrumb ("Kogical / ⚙ Charon"). Lives in the header's flow, next to
        the logo. The gear turns with scroll; tapping opens a short section menu. */}
    <nav
      ref={crumbRef}
      aria-label={layout().label === 'Section' ? 'Sections' : 'Contents'}
      class="crumb pointer-events-auto relative flex min-w-0 items-center lg:hidden"
    >
      <span aria-hidden="true" class="crumb-sep mr-1.5 ml-2.5 h-4 w-px shrink-0" />
      <button
        ref={crumbBtnRef}
        type="button"
        aria-expanded={crumbOpen() ? 'true' : 'false'}
        aria-controls="crumb-menu"
        aria-label={`Current section: ${activeSection()?.label ?? ''}. Show sections`}
        onClick={() => setCrumbOpen((v) => !v)}
        class="crumb-btn flex h-11 min-w-0 items-center gap-2 rounded-full pr-2.5 pl-2 text-[14px] font-medium text-ink"
      >
        <svg aria-hidden="true" viewBox="-9 -9 18 18" class="h-[18px] w-[18px] shrink-0 overflow-visible">
          <g style={{ transform: `rotate(${crumbAngle().toFixed(2)}deg)` }}>
            <path
              d={CRUMB_GEAR_PATH}
              fill="oklab(0.2029 -0.0041 -0.0199)"
              stroke={`color-mix(in oklab, oklab(0.959 -0.003 -0.0051) ${((1 - deskTravel() * 0.6) * 100).toFixed(1)}%, oklab(0.6 -0.012 -0.034))`}
              stroke-width="1.1"
              stroke-linejoin="round"
            />
            <circle cx="0" cy="0" r="2" fill="oklab(0.04 0.001 -0.004)" />
          </g>
        </svg>
        {/* All labels share one grid cell, so the width never jumps; the current one fades in */}
        <span class="grid min-w-0">
          <For each={props.sections}>
            {(section, idx) => (
              <span
                aria-hidden="true"
                class="crumb-label col-start-1 row-start-1 truncate"
                data-active={idx() === activeIndex() ? '' : undefined}
                data-dir={idx() < activeIndex() ? 'up' : 'down'}
              >
                {section.label}
              </span>
            )}
          </For>
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 12 12"
          class="crumb-chevron h-3 w-3 shrink-0 text-ink-muted"
          fill="none"
        >
          <path d="M3 4.5 6 7.5 9 4.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      </button>

      <div id="crumb-menu" class="crumb-menu" data-open={crumbOpen() ? '' : undefined} inert={!crumbOpen()}>
        <ul class="m-0 list-none p-1">
          <For each={props.sections}>
            {(section, idx) => (
              <li>
                <a
                  href={`#${section.id}`}
                  aria-current={idx() === activeIndex() ? 'location' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    jumpToIndex(idx(), true);
                  }}
                  class="crumb-item flex min-h-11 items-center justify-between gap-4 rounded-[10px] px-3 text-[14px]"
                >
                  <span class="flex min-w-0 flex-col">
                    <span class="font-medium">{section.label}</span>
                    {section.shortTitle && <span class="text-xs text-ink-muted">{section.shortTitle}</span>}
                  </span>
                  <span aria-hidden="true" class="crumb-dot h-1.5 w-1.5 shrink-0 rounded-full" />
                </a>
              </li>
            )}
          </For>
        </ul>
      </div>
    </nav>
    </>
  );
}
