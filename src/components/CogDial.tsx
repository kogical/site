import { createSignal, For, onSettled } from 'solid-js';
import { createSpring, rubberBand } from '../lib/spring';
import type { NavSection } from '../data/sections';

interface CogDialProps {
  sections: NavSection[];
}

/**
 * Generates a symmetric involute-style gear centered at (0, 0) where:
 * - Tooth #0 is centered at angle 0 deg (3-o'clock)
 * - Valley #0 is centered at angle (180 / teeth) deg
 * Using a shared module `m` guarantees two gears mesh cleanly when
 * center distance = rPitch1 + rPitch2.
 */
function buildMeshingGearPath(teeth: number, modulePx: number): string {
  const rPitch = (modulePx * teeth) / 2;
  const rOuter = rPitch + 0.65 * modulePx;
  const rRoot = rPitch - 0.92 * modulePx;
  const pitchAngle = (Math.PI * 2) / teeth;

  // Sleek machined involute-style tooth with generous flank backlash clearance
  const halfRoot = pitchAngle * 0.23;
  const halfTip = pitchAngle * 0.13;

  const pt = (r: number, a: number) => `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`;
  const parts: string[] = [];

  for (let i = 0; i < teeth; i++) {
    const center = i * pitchAngle;
    const a1 = center - halfRoot;
    const a2 = center - halfTip;
    const a3 = center + halfTip;
    const a4 = center + halfRoot;
    parts.push(`${i === 0 ? 'M' : 'L'} ${pt(rRoot, a1)}`);
    parts.push(`L ${pt(rOuter, a2)}`);
    parts.push(`L ${pt(rOuter, a3)}`);
    parts.push(`L ${pt(rRoot, a4)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

// Shared horological module so 24T main gear and 12T pinion mesh with crisp clearance
const MODULE = 7.2;
const Z_MAIN = 24;
const Z_PINION = 12;
const R_PITCH_MAIN = (MODULE * Z_MAIN) / 2; // 86.4
const R_PITCH_PINION = (MODULE * Z_PINION) / 2; // 43.2
const CENTER_DIST = R_PITCH_MAIN + R_PITCH_PINION; // 129.6

// Shared SVG coordinate space: viewBox="85 0 135 340"
const CX1 = 220;
const CY1 = 204;
const CONTACT_ANGLE_DEG = -100;
const CONTACT_ANGLE_RAD = (CONTACT_ANGLE_DEG * Math.PI) / 180;
const CX2 = CX1 + CENTER_DIST * Math.cos(CONTACT_ANGLE_RAD); // ~197.5
const CY2 = CY1 + CENTER_DIST * Math.sin(CONTACT_ANGLE_RAD); // ~76.4

const MAIN_GEAR_PATH = buildMeshingGearPath(Z_MAIN, MODULE);
const PINION_GEAR_PATH = buildMeshingGearPath(Z_PINION, MODULE);

// Mobile rack-and-pinion: a small pinion rolls (without slipping) along a straight rack.
// Rolling distance x maps to rotation x / r, so the teeth stay meshed at every position.
// Few, chunky teeth: at phone size, fine teeth just read as noise
const M_PINION_Z = 10;
const M_MODULE = 2.4;
const M_R = (M_MODULE * M_PINION_Z) / 2; // pitch radius, 12px
const M_PITCH = Math.PI * M_MODULE; // circular pitch along the rack
const MOBILE_PINION_PATH = buildMeshingGearPath(M_PINION_Z, M_MODULE);
const M_TRACK_H = 34;
const PINION_CY = 15;
const RACK_PITCH_Y = PINION_CY + M_R; // rack pitch line tangent to the pinion pitch circle

function buildRackPath(width: number): string {
  const add = 0.65 * M_MODULE;
  const ded = 0.92 * M_MODULE;
  const tipY = RACK_PITCH_Y - add;
  const rootY = RACK_PITCH_Y + ded;
  const halfTip = M_PITCH * 0.18;
  const halfRoot = M_PITCH * 0.32;
  const parts = [`M -${M_PITCH} ${rootY}`];
  for (let x = -M_PITCH; x <= width + M_PITCH; x += M_PITCH) {
    parts.push(
      `L ${(x - halfRoot).toFixed(2)} ${rootY}`,
      `L ${(x - halfTip).toFixed(2)} ${tipY.toFixed(2)}`,
      `L ${(x + halfTip).toFixed(2)} ${tipY.toFixed(2)}`,
      `L ${(x + halfRoot).toFixed(2)} ${rootY}`,
    );
  }
  // Close the toothed edge into a solid bar so the rack reads as a machined part, not a squiggle
  parts.push(`L ${(width + M_PITCH).toFixed(2)} ${M_TRACK_H}`, `L -${M_PITCH} ${M_TRACK_H}`, 'Z');
  return parts.join(' ');
}

/**
 * 4 detent pills fanned cleanly along the left arc of the main gear centered at (220, 200).
 */
const ARC_SLOTS = [
  { angleDeg: 45, top: '96px', right: '96px' },
  { angleDeg: 15, top: '154px', right: '116px' },
  { angleDeg: -15, top: '216px', right: '116px' },
  { angleDeg: -45, top: '274px', right: '96px' },
];

const DETENT_STEP = 30;
const START_ANGLE = 45;
const LOCK_BAND = 0.22;


interface LenisLike {
  scrollTo: (
    target: HTMLElement | number,
    options?: { offset?: number; duration?: number; immediate?: boolean },
  ) => void;
}

export default function CogDial(props: CogDialProps) {
  const [activeIndex, setActiveIndex] = createSignal(0);
  // Desktop gear follows real scroll progress through a critically damped spring:
  // it eases toward where the page is and stops there, never bending or bouncing.
  const deskSpring = createSpring(0, { stiffness: 120, damping: 22 });
  const scrollAngle = () => START_ANGLE - deskSpring.value() * DETENT_STEP;
  // 0 when resting on a section, 1 halfway between; drives color continuously
  const deskTravel = () => Math.min(1, Math.abs(deskSpring.value() - Math.round(deskSpring.value())) * 2);
  const [isLocked, setIsLocked] = createSignal(true);
  const [dragOffset, setDragOffset] = createSignal(0);
  const [isDragging, setIsDragging] = createSignal(false);

  // Continuous (unbiased) section progress from scroll, 0..N-1
  const [scrollProgress, setScrollProgress] = createSignal(0);

  // Mobile rack-and-pinion state
  const [trackWidth, setTrackWidth] = createSignal(0);
  let mobileDragActive = false;
  const mobileSpring = createSpring(0, { stiffness: 190, damping: 28 });
  const mobilePos = mobileSpring.value;

  let wheelBtnRef: HTMLButtonElement | undefined;
  let dragStartAngle = 0;
  let dragAccumulated = 0;
  let didDragMove = false;
  let wheelLockUntil = 0;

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

  const displayAngle = () => scrollAngle() + dragOffset();

  // Exact gear-meshing kinematic equation:
  // theta2 = 3 * phi + (180 - 180/z2) - (z1/z2) * theta1
  const pinionAngle = () =>
    3 * CONTACT_ANGLE_DEG + (180 - 180 / Z_PINION) - (Z_MAIN / Z_PINION) * displayAngle();

  const itemWidth = () => trackWidth() / Math.max(1, props.sections.length);
  const pinionX = () => (mobilePos() + 0.5) * itemWidth();
  const pinionAngle_m = () => (pinionX() / M_R) * (180 / Math.PI);
  // 0 when resting exactly on a section, 1 halfway between: drives color/emphasis continuously
  const mobileTravel = () => Math.min(1, Math.abs(mobilePos() - Math.round(mobilePos())) * 2);


  function getLenis(): LenisLike | undefined {
    return (window as Window & { __kogicalLenis?: LenisLike }).__kogicalLenis;
  }

  function jumpToIndex(nextIdx: number, focusTarget = false) {
    const list = props.sections;
    if (!list.length) return;
    const clamped = ((nextIdx % list.length) + list.length) % list.length;
    const targetSection = list[clamped];
    holdIndex = clamped;
    holdUntil = performance.now() + 1100;
    mobileSpring.setTarget(clamped);

    const el = document.getElementById(targetSection.id);
    if (el) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const lenis = getLenis();
      if (lenis && !reduced) {
        lenis.scrollTo(clamped === 0 ? 0 : el, { offset: clamped === 0 ? 0 : -24, duration: 0.72 });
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
    wheelBtnRef?.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartAngle = pointerAngle(e);
    dragAccumulated = 0;
    didDragMove = false;
  }

  function onDesktopPointerMove(e: PointerEvent) {
    if (!isDragging()) return;
    let delta = pointerAngle(e) - dragStartAngle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    dragStartAngle = pointerAngle(e);
    dragAccumulated += delta;
    if (Math.abs(dragAccumulated) > 5) {
      didDragMove = true;
    }
    setDragOffset(Math.max(-28, Math.min(28, dragAccumulated)));

    if (dragAccumulated <= -24) {
      dragAccumulated = 0;
      setDragOffset(0);
      stepBy(1);
    } else if (dragAccumulated >= 24) {
      dragAccumulated = 0;
      setDragOffset(0);
      stepBy(-1);
    }
  }

  function onDesktopPointerUp(e: PointerEvent) {
    if (!isDragging()) return;
    if (wheelBtnRef?.hasPointerCapture(e.pointerId)) {
      wheelBtnRef.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
    setDragOffset(0);
    if (!didDragMove) {
      stepBy(1);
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
    // Carry most of the fling into the settle; the full amount overshoots past the end stops
    mobileSpring.setVelocity(v * 0.6);
    jumpToIndex(target, false);
  }

  function onMobileClickCapture(e: MouseEvent) {
    if (suppressNextClick) {
      suppressNextClick = false;
      e.preventDefault();
      e.stopPropagation();
    }
  }

  onSettled(() => {
    const ids = props.sections.map((s) => s.id);
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    if (!elements.length) return;

    let rafId = 0;

    const computeScrollProgress = () => {
      rafId = 0;
      const now = performance.now();
      const scrollY = window.scrollY;

      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

      const anchors = elements.map((el, i) => {
        if (i === 0) return 0;
        return Math.min(el.offsetTop - 24, maxScroll);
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

      const nearest = Math.round(progress);
      setActiveIndex(nearest);
      setIsLocked(Math.abs(progress - nearest) <= LOCK_BAND);
      setScrollProgress(progress);
      deskSpring.setTarget(progress);

      if (holdIndex !== null && (now > holdUntil || Math.abs(progress - holdIndex) < 0.02)) {
        holdIndex = null;
      }
      if (holdIndex === null && !mobileDragActive) {
        mobileSpring.setTarget(progress);
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(() => computeScrollProgress());
      }
    };

    computeScrollProgress();
    deskSpring.jump(scrollProgress());
    mobileSpring.jump(scrollProgress());

    const ro = new ResizeObserver(() => {
      if (mobileTrackRef) setTrackWidth(mobileTrackRef.clientWidth);
    });
    if (mobileTrackRef) ro.observe(mobileTrackRef);

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      deskSpring.stop();
      ro.disconnect();
      mobileSpring.stop();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  });

  const activeSection = () => props.sections[activeIndex()] ?? props.sections[0];

  return (
    <nav aria-label="Section dial" class="pointer-events-none fixed z-40">
      {/* Desktop: middle-right precision meshing gear train (16T main + 8T counter-rotating pinion) */}
      <div class="pointer-events-none fixed top-1/2 right-0 hidden h-[340px] w-[220px] -translate-y-1/2 lg:block">
        <ul class="pointer-events-none absolute inset-0 m-0 list-none p-0">
          <For each={props.sections}>
            {(section, idx) => {
              const slot = () => ARC_SLOTS[idx()] ?? ARC_SLOTS[0];
              const isActive = () => idx() === activeIndex();
              return (
                <li
                  class="pointer-events-auto absolute"
                  style={{ top: slot().top, right: slot().right }}
                >
                  <a
                    href={`#${section.id}`}
                    aria-current={isActive() ? 'location' : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      jumpToIndex(idx(), true);
                    }}
                    class={{
                      'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition-transform duration-200 ease-out motion-reduce:transition-none': true,
                      '-translate-x-1 border-line-strong bg-surface text-ink': isActive() && isLocked(),
                      'border-line-strong/70 bg-surface/90 text-ink': isActive() && !isLocked(),
                      'border-line bg-canvas/85 text-ink-muted hover:border-line-strong hover:text-ink': !isActive(),
                    }}
                  >
                    <span>{section.label}</span>
                    <span
                      aria-hidden="true"
                      class={{
                        'h-1.5 w-1.5 rounded-full transition-transform duration-200': true,
                        'scale-125 bg-detent': isActive() && isLocked(),
                        'bg-cobalt': isActive() && !isLocked(),
                        'bg-line-strong': !isActive(),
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
          class="pointer-events-auto absolute inset-y-0 right-0 h-[340px] w-[135px] cursor-grab touch-none border-0 bg-transparent p-0 select-none active:cursor-grabbing"
          aria-label={`Section cog dial. Current: ${activeSection()?.label ?? ''}. Scroll page, drag, click, or use arrow keys.`}
          title="Scroll or turn cog to switch sections"
          onPointerDown={onDesktopPointerDown}
          onPointerMove={onDesktopPointerMove}
          onPointerUp={onDesktopPointerUp}
          onPointerCancel={onDesktopPointerUp}
          onWheel={onWheel}
          onKeyDown={onKeyDown}
        >
          <svg
            viewBox="85 0 135 340"
            aria-hidden="true"
            focusable="false"
            class="block h-full w-full overflow-visible"
          >
            {/* Upper meshing 8-tooth pinion gear (exact pitch-circle contact at d = 126px) */}
            <g transform={`translate(${CX2.toFixed(2)}, ${CY2.toFixed(2)})`}>
              <g
                class="motion-reduce:transition-none"
                style={{
                  transform: `rotate(${pinionAngle()}deg)`,
                }}
              >
                <path
                  d={PINION_GEAR_PATH}
                  fill="#0c0f12"
                  stroke="#313D4A"
                  stroke-width="1.2"
                  stroke-linejoin="round"
                />
                <circle cx="0" cy="0" r="10" fill="#030404" stroke="#283340" stroke-width="1.1" />
              </g>
            </g>

            {/* Main 16-tooth drive gear */}
            <g transform={`translate(${CX1}, ${CY1})`}>
              <g
                class="motion-reduce:transition-none"
                style={{
                  transform: `rotate(${displayAngle()}deg)`,
                }}
              >
                <path
                  d={MAIN_GEAR_PATH}
                  fill="#0e1115"
                  stroke="#3A4858"
                  stroke-width="1.45"
                  stroke-linejoin="round"
                />
                <circle cx="0" cy="0" r="22" fill="#030404" stroke="#2D3844" stroke-width="1.25" />

                {/* Index pin on the 9-o'clock rim: the only colored detail */}
                <circle
                  cx="-67"
                  cy="0"
                  r="4.2"
                  fill={`color-mix(in oklab, #2DD4BF ${((1 - deskTravel()) * 100).toFixed(1)}%, #5B9CF6)`}
                />
              </g>
            </g>
          </svg>
        </button>
      </div>

      {/* Mobile: bottom dock. A plain pinion rolls along the rack under the labels.
          Drag it or tap a label. */}
      <div
        onPointerDown={onMobilePointerDown}
        onPointerMove={onMobilePointerMove}
        onPointerUp={onMobilePointerUp}
        onPointerCancel={onMobilePointerUp}
        ref={(el: HTMLDivElement) => el.addEventListener('click', onMobileClickCapture, { capture: true })}
        class="page-arrive-fade pointer-events-auto fixed bottom-[calc(0.75rem+env(safe-area-inset-bottom,0px))] left-1/2 w-[min(calc(100vw-2rem),380px)] -translate-x-1/2 touch-pan-y overflow-hidden rounded-[18px] border border-line-strong/60 bg-[#08090b]/92 px-3 pt-1 shadow-[inset_0_1px_0_rgba(238,242,245,0.045),0_18px_40px_-18px_rgba(0,0,0,0.95)] backdrop-blur-md select-none lg:hidden"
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
                    class="block pt-2 pb-2.5 text-center font-display text-[13.5px] tracking-[-0.01em] whitespace-nowrap"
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
            d={buildRackPath(trackWidth())}
            fill="#0e1115"
            stroke="#3A4756"
            stroke-width="1"
            stroke-linejoin="round"
          />

          <g transform={`translate(${pinionX().toFixed(2)} ${PINION_CY.toFixed(2)})`}>
                        <g transform={`rotate(${pinionAngle_m().toFixed(2)})`}>
              <path d={MOBILE_PINION_PATH} fill="#0e1115" stroke="#3E4F61" stroke-width="1.1" stroke-linejoin="round" />
              <circle cx="0" cy="0" r="4.4" fill="#050607" stroke="#2D3844" stroke-width="0.9" />
              {/* Index pin on the rim: cobalt in motion, teal once seated on a section */}
              <circle
                cx="0"
                cy="-8"
                r="1.6"
                fill={`color-mix(in oklab, #2DD4BF ${((1 - mobileTravel()) * 100).toFixed(1)}%, #5B9CF6)`}
              />
            </g>
          </g>
        </svg>
      </div>
    </nav>
  );
}
