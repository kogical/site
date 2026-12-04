import { createSignal, For, onSettled } from 'solid-js';
import Lenis from 'lenis';
import { createSpring, rubberBand } from '../lib/spring';
import { initTermLinks } from '../lib/term-links';
import type { NavSection } from '../data/sections';

interface CogDialProps {
  sections: NavSection[];
}

/**
 * Generates a stylized, fluid Bezier-curved gear centered at (0, 0) where:
 * - Tooth #0 crest is centered at angle 0 deg (3-o'clock)
 * - Valley #0 is centered at angle (180 / teeth) deg
 * Continuous quadratic curves give soft sculptural lobes instead of sharp machined teeth,
 * while preserving shared-module pitch-circle clearance so two gears mesh cleanly.
 */
function buildFluidGearPath(teeth: number, modulePx: number): string {
  const rPitch = (modulePx * teeth) / 2;
  const rOuter = rPitch + 0.56 * modulePx;
  const rRoot = rPitch - 0.72 * modulePx;
  const pitchAngle = (Math.PI * 2) / teeth;

  const pt = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`;
  const parts: string[] = [];

  for (let i = 0; i < teeth; i++) {
    const c = i * pitchAngle;
    const pValleyStart = pt(rRoot, c - pitchAngle * 0.5);
    const pRootL = pt(rRoot, c - pitchAngle * 0.27);
    const pMidL = pt(rPitch, c - pitchAngle * 0.2);
    const pTipL = pt(rOuter, c - pitchAngle * 0.13);
    const pCrest = pt(rOuter, c);
    const pTipR = pt(rOuter, c + pitchAngle * 0.13);
    const pMidR = pt(rPitch, c + pitchAngle * 0.2);
    const pRootR = pt(rRoot, c + pitchAngle * 0.27);
    const pValleyEnd = pt(rRoot, c + pitchAngle * 0.5);

    if (i === 0) {
      parts.push(`M ${pValleyStart}`);
    }
    parts.push(`Q ${pRootL} ${pMidL}`);
    parts.push(`Q ${pTipL} ${pCrest}`);
    parts.push(`Q ${pTipR} ${pMidR}`);
    parts.push(`Q ${pRootR} ${pValleyEnd}`);
  }
  parts.push('Z');
  return parts.join(' ');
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

const MAIN_GEAR_PATH = buildFluidGearPath(Z_MAIN, MODULE);
const PINION_GEAR_PATH = buildFluidGearPath(Z_PINION, MODULE);

// Mobile rack-and-pinion: a smooth-lobed pinion rolls (without slipping) along a curved wave rack.
const M_PINION_Z = 10;
const M_MODULE = 2.4;
const M_R = (M_MODULE * M_PINION_Z) / 2; // pitch radius, 12px
const M_PITCH = Math.PI * M_MODULE; // circular pitch along the rack
const MOBILE_PINION_PATH = buildFluidGearPath(M_PINION_Z, M_MODULE);
const M_TRACK_H = 34;
const PINION_CY = 15;
const RACK_PITCH_Y = PINION_CY + M_R; // rack pitch line tangent to the pinion pitch circle

function buildFluidRackPath(width: number): string {
  const add = 0.56 * M_MODULE;
  const ded = 0.72 * M_MODULE;
  const tipY = RACK_PITCH_Y - add;
  const rootY = RACK_PITCH_Y + ded;
  const midY = RACK_PITCH_Y;

  const startX = -M_PITCH;
  const parts = [`M ${(startX - M_PITCH * 0.5).toFixed(2)} ${rootY.toFixed(2)}`];

  for (let x = startX; x <= width + M_PITCH; x += M_PITCH) {
    const xRootL = x - M_PITCH * 0.27;
    const xMidL = x - M_PITCH * 0.2;
    const xTipL = x - M_PITCH * 0.13;
    const xTipR = x + M_PITCH * 0.13;
    const xMidR = x + M_PITCH * 0.2;
    const xRootR = x + M_PITCH * 0.27;
    const xValleyEnd = x + M_PITCH * 0.5;

    parts.push(
      `Q ${xRootL.toFixed(2)} ${rootY.toFixed(2)} ${xMidL.toFixed(2)} ${midY.toFixed(2)}`,
      `Q ${xTipL.toFixed(2)} ${tipY.toFixed(2)} ${x.toFixed(2)} ${tipY.toFixed(2)}`,
      `Q ${xTipR.toFixed(2)} ${tipY.toFixed(2)} ${xMidR.toFixed(2)} ${midY.toFixed(2)}`,
      `Q ${xRootR.toFixed(2)} ${rootY.toFixed(2)} ${xValleyEnd.toFixed(2)} ${rootY.toFixed(2)}`,
    );
  }

  parts.push(
    `L ${(width + M_PITCH * 1.5).toFixed(2)} ${M_TRACK_H}`,
    `L ${(startX - M_PITCH * 0.5).toFixed(2)} ${M_TRACK_H}`,
    'Z',
  );
  return parts.join(' ');
}

/**
 * 4 detent pills fanned cleanly along the left arc of the main gear centered at (220, 204).
 */
const ARC_SLOTS = [
  { angleDeg: 54, topPx: 88, rightPx: 92 },
  { angleDeg: 18, topPx: 152, rightPx: 118 },
  { angleDeg: -18, topPx: 220, rightPx: 118 },
  { angleDeg: -54, topPx: 284, rightPx: 92 },
];

// 2 teeth (36 deg) per section on the 20-tooth main gear
const DETENT_STEP = 36;
const START_ANGLE = 54;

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

export default function CogDial(props: CogDialProps) {
  const [activeIndex, setActiveIndex] = createSignal(0);
  // Desktop gear follows scroll/drag through a non-overshooting critically damped spring.
  const deskSpring = createSpring(0, { stiffness: 140, damping: 24.5, noOvershoot: true });
  const displayAngle = () => START_ANGLE - deskSpring.value() * DETENT_STEP;
  // 0 when resting on a section, 1 halfway between; drives color & emphasis continuously
  const deskTravel = () => Math.min(1, Math.abs(deskSpring.value() - Math.round(deskSpring.value())) * 2);
  const [isDragging, setIsDragging] = createSignal(false);

  // Mobile rack-and-pinion state
  const [trackWidth, setTrackWidth] = createSignal(0);
  let mobileDragActive = false;
  const mobileSpring = createSpring(0, { stiffness: 190, damping: 28, noOvershoot: true });
  const mobilePos = mobileSpring.value;

  let lenis: Lenis | undefined;
  let wheelBtnRef: HTMLButtonElement | undefined;
  let mobileDockRef: HTMLDivElement | undefined;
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

  // Mobile continuous drag state
  let mobileTrackRef: HTMLUListElement | undefined;
  let mobilePointerId = -1;
  let mobileStartX = 0;
  let mobileStartPos = 0;
  let mobileMoved = false;
  let suppressNextClick = false;
  let lastMoveX = 0;
  let lastMoveT = 0;
  let mobileVelocity = 0; // progress units per second
  // While a tap/drag-initiated scroll is in flight, the pinion holds its chosen section
  // instead of retracing the scroll back through intermediate positions.
  let holdIndex: number | null = null;
  let holdUntil = 0;

  // Exact gear-meshing kinematic equation:
  // theta2 = 3 * phi + (180 - 180/z2) - (z1/z2) * theta1
  const pinionAngle = () =>
    3 * CONTACT_ANGLE_DEG + (180 - 180 / Z_PINION) - (Z_MAIN / Z_PINION) * displayAngle();

  const itemWidth = () => trackWidth() / Math.max(1, props.sections.length);
  const pinionX = () => (mobilePos() + 0.5) * itemWidth();
  const pinionAngle_m = () => (pinionX() / M_R) * (180 / Math.PI);
  // 0 when resting exactly on a section, 1 halfway between: drives color/emphasis continuously
  const mobileTravel = () => Math.min(1, Math.abs(mobilePos() - Math.round(mobilePos())) * 2);

  function getAnchors(): number[] {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return props.sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => el !== null)
      .map((el, i) => (i === 0 ? 0 : Math.min(el.offsetTop - 84, maxScroll)));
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

    holdIndex = clamped;
    holdUntil = now + 1100;
    mobileSpring.setTarget(clamped);

    deskHoldTarget = clamped;
    deskHoldUntil = now + 950;
    deskSpring.setTarget(clamped);
    setActiveIndex(clamped);

    const el = document.getElementById(targetSection.id);
    if (el) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (lenis && !reduced) {
        lenis.scrollTo(clamped === 0 ? 0 : el, { offset: clamped === 0 ? 0 : -84, duration: 0.72 });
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

  // Mobile rack-and-pinion handlers. Pointer capture is taken only once the finger
  // actually travels, so a plain tap still lands on the label link underneath.
  function onMobilePointerDown(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (mobilePointerId !== -1) return;
    mobilePointerId = e.pointerId;
    mobileStartX = e.clientX;
    mobileStartPos = mobileSpring.get();
    mobileMoved = false;
    lastMoveX = e.clientX;
    lastMoveT = e.timeStamp;
    mobileVelocity = 0;
  }

  function onMobilePointerMove(e: PointerEvent) {
    if (e.pointerId !== mobilePointerId) return;
    const dx = e.clientX - mobileStartX;
    if (!mobileMoved) {
      if (Math.abs(dx) < 8) return;
      mobileMoved = true;
      mobileDragActive = true;
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // Pointer already gone (e.g. cancelled by the browser); dragging still works uncaptured
      }
      // Pick up from wherever the pinion visually is, including mid-flight
      mobileStartPos = mobileSpring.get();
      mobileStartX = e.clientX;
      holdIndex = null;
    }

    const w = itemWidth() || 1;
    const max = props.sections.length - 1;
    const raw = mobileStartPos + (e.clientX - mobileStartX) / w;
    const clamped = raw < 0 ? -rubberBand(-raw) : raw > max ? max + rubberBand(raw - max) : raw;
    mobileSpring.jump(clamped);

    const dt = Math.max(1, e.timeStamp - lastMoveT);
    const instant = ((e.clientX - lastMoveX) / w / dt) * 1000;
    mobileVelocity = mobileVelocity * 0.6 + instant * 0.4;
    lastMoveX = e.clientX;
    lastMoveT = e.timeStamp;
  }

  function onMobilePointerUp(e: PointerEvent) {
    if (e.pointerId !== mobilePointerId) return;
    mobilePointerId = -1;
    const el = e.currentTarget as HTMLElement;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    if (!mobileMoved) return;

    suppressNextClick = true;
    mobileDragActive = false;
    // Stale velocity (finger paused before lifting) should not fling
    const v = e.timeStamp - lastMoveT > 80 ? 0 : mobileVelocity;
    const projected = mobileSpring.get() + v * 0.16;
    const max = props.sections.length - 1;
    const target = Math.max(0, Math.min(max, Math.round(projected)));
    jumpToIndex(target, false);
    mobileSpring.setVelocity(v * 0.6);
  }

  function onMobileClickCapture(e: MouseEvent) {
    if (suppressNextClick) {
      suppressNextClick = false;
      e.preventDefault();
      e.stopPropagation();
    }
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
        return Math.min(el.offsetTop - 84, maxScroll);
      });

      let progress = 0;
      if (scrollY >= maxScroll - 4) {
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

      if (holdIndex !== null && (now > holdUntil || Math.abs(progress - holdIndex) < 0.02)) {
        holdIndex = null;
      }
      if (holdIndex === null && !mobileDragActive) {
        mobileSpring.setTarget(progress);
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
    mobileSpring.jump(initialProgress);

    const ro = new ResizeObserver(() => {
      if (mobileTrackRef) setTrackWidth(mobileTrackRef.clientWidth);
    });
    if (mobileTrackRef) ro.observe(mobileTrackRef);

    const wheelBtn = wheelBtnRef;
    wheelBtn?.addEventListener('wheel', onWheel, { passive: false });

    const mobileDock = mobileDockRef;
    mobileDock?.addEventListener('click', onMobileClickCapture, { capture: true });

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
      ro.disconnect();
      mobileSpring.stop();
      wheelBtn?.removeEventListener('wheel', onWheel);
      mobileDock?.removeEventListener('click', onMobileClickCapture, { capture: true });
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  });

  const activeSection = () => props.sections[activeIndex()] ?? props.sections[0];
  // Crisp white status tone: full white when seated, softer cool white in motion
  const pinColor = () =>
    `color-mix(in oklab, oklab(1 0 0) ${((1 - deskTravel()) * 100).toFixed(1)}%, oklab(0.7258 -0.0088 -0.0267))`;

  // Exact world coordinates (in 220x340 desktop container space) of the gear's index pin
  // and the active pill's status dot, so a crisp hairline connects them.
  const connector = () => {
    const rad = (displayAngle() * Math.PI) / 180;
    const pinX = CX1 - 65 * Math.cos(rad);
    const pinY = CY1 - 65 * Math.sin(rad);

    const maxIdx = Math.max(0, Math.min(ARC_SLOTS.length - 1, props.sections.length - 1));
    const idx = Math.max(0, Math.min(maxIdx, Math.round(deskSpring.value())));
    const slot = ARC_SLOTS[idx] ?? ARC_SLOTS[0];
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
    <nav aria-label="Section dial" class="pointer-events-none fixed z-40">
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
              const slot = () => ARC_SLOTS[idx()] ?? ARC_SLOTS[0];
              const isActive = () => idx() === activeIndex();
              // Continuous proximity instead of binary lock/unlock snapping
              const nearness = () => Math.max(0, 1 - Math.abs(deskSpring.value() - idx()));
              return (
                <li
                  class="pointer-events-auto absolute"
                  style={{ top: `${slot().topPx}px`, right: `${slot().rightPx}px` }}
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
                    <span>{section.label}</span>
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
          aria-label={`Section cog dial. Current: ${activeSection()?.label ?? ''}. Scroll page, drag, click, or use arrow keys.`}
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

                {/* Crisp white index pin on the 9-o'clock rim: soft radial halo + precision ring + core */}
                <circle
                  cx="-65"
                  cy="0"
                  r={isDragging() ? '11' : '9.5'}
                  fill="url(#cog-pin-halo)"
                  style={{
                    opacity: (0.45 + (1 - deskTravel()) * 0.55).toFixed(3),
                  }}
                />
                <circle
                  cx="-65"
                  cy="0"
                  r="5.6"
                  fill="none"
                  stroke="oklab(0.959 -0.003 -0.0051)"
                  stroke-width="0.9"
                  style={{
                    opacity: (0.14 + (1 - deskTravel()) * 0.24).toFixed(3),
                  }}
                />
                <circle
                  cx="-65"
                  cy="0"
                  r="2.6"
                  style={{
                    fill: pinColor(),
                  }}
                />
              </g>
            </g>
          </svg>
        </button>
      </div>

      {/* Mobile: bottom dock. A smooth-lobed pinion rolls along the wave rack under the labels.
          Drag it or tap a label. */}
      <div
        ref={mobileDockRef}
        onPointerDown={onMobilePointerDown}
        onPointerMove={onMobilePointerMove}
        onPointerUp={onMobilePointerUp}
        onPointerCancel={onMobilePointerUp}
        class="page-arrive-fade pointer-events-auto fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] left-1/2 w-[min(calc(100vw-2rem),380px)] -translate-x-1/2 touch-pan-y overflow-hidden rounded-[18px] border border-line-strong/60 bg-[oklab(0.1326_-0.0028_-0.0057/0.94)] px-3 pt-1 shadow-[inset_0_1px_0_oklab(0.959_-0.003_-0.0051/0.045),0_18px_40px_-18px_oklab(0_0_0/0.95)] backdrop-blur-md select-none lg:hidden"
      >
        <ul ref={mobileTrackRef} class="relative m-0 flex w-full list-none p-0">
          <For each={props.sections}>
            {(section, idx) => {
              const isActive = () => idx() === activeIndex();
              // Brightness and lift follow the pinion's distance instead of flipping on/off
              const nearness = () => Math.max(0, 1 - Math.abs(mobilePos() - idx()));
              return (
                <li class="flex-1">
                  <a
                    href={`#${section.id}`}
                    aria-current={isActive() ? 'location' : undefined}
                    draggable={false}
                    onClick={(e) => {
                      e.preventDefault();
                      jumpToIndex(idx(), true);
                    }}
                    class="flex min-h-11 items-center justify-center font-display text-[13.5px] tracking-[-0.01em] whitespace-nowrap"
                    style={{
                      color: `color-mix(in oklab, var(--color-ink) ${(nearness() * 100).toFixed(1)}%, var(--color-ink-muted))`,
                      transform: `translateY(${(-nearness() * 1.5).toFixed(2)}px)`,
                      'font-variation-settings': `'wght' ${Math.round(400 + nearness() * 120)}`,
                    }}
                  >
                    {section.label}
                  </a>
                </li>
              );
            }}
          </For>
        </ul>

        <svg
          aria-hidden="true"
          focusable="false"
          class="block w-full overflow-visible"
          height={M_TRACK_H}
          viewBox={`0 0 ${Math.max(1, trackWidth())} ${M_TRACK_H}`}
          preserveAspectRatio="none"
        >
          <path
            d={buildFluidRackPath(trackWidth())}
            fill="oklab(0.1624 -0.0024 -0.0095)"
            stroke="oklab(0.3926 -0.0093 -0.0291)"
            stroke-width="1"
          />

          <g transform={`translate(${pinionX().toFixed(2)} ${PINION_CY.toFixed(2)})`}>
            <g transform={`rotate(${pinionAngle_m().toFixed(2)})`}>
              <path
                d={MOBILE_PINION_PATH}
                fill="oklab(0.1717 -0.0028 -0.0138)"
                stroke="oklab(0.4348 -0.0132 -0.0364)"
                stroke-width="1.1"
              />
              <circle
                cx="0"
                cy="0"
                r="4.2"
                fill="oklab(0.1052 -0.0022 -0.0045)"
                stroke="oklab(0.3358 -0.0085 -0.0245)"
                stroke-width="0.9"
              />
              {/* Index pin on the rim: crisp white when seated, softer cool white in motion */}
              <circle
                cx="0"
                cy="-7.8"
                r="1.6"
                style={{
                  fill: `color-mix(in oklab, oklab(1 0 0) ${((1 - mobileTravel()) * 100).toFixed(1)}%, oklab(0.7258 -0.0088 -0.0267))`,
                }}
              />
            </g>
          </g>
        </svg>
      </div>
    </nav>
  );
}
