import { createSignal, onSettled } from 'solid-js';

/**
 * Technical drafted hero gear diagram.
 * Shows the faint guide path, crisp white drafted 18-tooth technical cog outline
 * (flat-crested involute-style teeth with subtle fillets), circular lightening holes,
 * keyed center bore, and translucent blue drafting radius arm/stylus.
 */
const CX = 180;
const CY = 180;
const TEETH = 18;
const R_PITCH = 116;
const R_OUTER = 128;
const R_ROOT = 103;

const PITCH_ANGLE = (Math.PI * 2) / TEETH;
const START_OFFSET = -4.5; // -90 deg (12-o'clock)

const LIGHTENING_HOLES = Array.from({ length: 6 }, (_, i) => {
  const a = (i * Math.PI * 2) / 6 - Math.PI / 2;
  return {
    cx: (CX + 62 * Math.cos(a)).toFixed(2),
    cy: (CY + 62 * Math.sin(a)).toFixed(2),
  };
});

function xy(r: number, a: number) {
  return {
    x: CX + r * Math.cos(a),
    y: CY + r * Math.sin(a),
  };
}

function fmt(p: { x: number; y: number }) {
  return `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
}

function buildTechnicalGearPath(): string {
  const parts: string[] = [];
  for (let k = 0; k < TEETH; k++) {
    const c = (START_OFFSET + k) * PITCH_ANGLE;
    const pValleyStart = xy(R_ROOT, c - PITCH_ANGLE * 0.5);
    const pRootCornerL = xy(R_ROOT, c - PITCH_ANGLE * 0.29);
    const pFlankBotL = xy(R_ROOT + 3.2, c - PITCH_ANGLE * 0.25);
    const pFlankTopL = xy(R_OUTER - 2.6, c - PITCH_ANGLE * 0.165);
    const pTipCornerL = xy(R_OUTER, c - PITCH_ANGLE * 0.145);
    const pCrestL = xy(R_OUTER, c - PITCH_ANGLE * 0.115);
    const pCrestR = xy(R_OUTER, c + PITCH_ANGLE * 0.115);
    const pTipCornerR = xy(R_OUTER, c + PITCH_ANGLE * 0.145);
    const pFlankTopR = xy(R_OUTER - 2.6, c + PITCH_ANGLE * 0.165);
    const pFlankBotR = xy(R_ROOT + 3.2, c + PITCH_ANGLE * 0.25);
    const pRootCornerR = xy(R_ROOT, c + PITCH_ANGLE * 0.29);
    const pValleyEnd = xy(R_ROOT, c + PITCH_ANGLE * 0.5);

    if (k === 0) {
      parts.push(`M ${fmt(pValleyStart)}`);
    }
    // Root valley arc into small fillet, angled flank, filleted flat tooth crest, symmetrical return
    parts.push(`L ${fmt(xy(R_ROOT, c - PITCH_ANGLE * 0.34))}`);
    parts.push(`Q ${fmt(pRootCornerL)} ${fmt(pFlankBotL)}`);
    parts.push(`L ${fmt(pFlankTopL)}`);
    parts.push(`Q ${fmt(pTipCornerL)} ${fmt(pCrestL)}`);
    parts.push(`L ${fmt(pCrestR)}`);
    parts.push(`Q ${fmt(pTipCornerR)} ${fmt(pFlankTopR)}`);
    parts.push(`L ${fmt(pFlankBotR)}`);
    parts.push(`Q ${fmt(pRootCornerR)} ${fmt(xy(R_ROOT, c + PITCH_ANGLE * 0.34))}`);
    parts.push(`L ${fmt(pValleyEnd)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

const FULL_GEAR_PATH = buildTechnicalGearPath();

export default function MathGearDiagram() {
  const [glowLoaded, setGlowLoaded] = createSignal(false);
  let glowImgRef: HTMLImageElement | undefined;
  let spinGroupRef: SVGGElement | undefined;
  let traceRef: SVGPathElement | undefined;
  let armGroupRef: SVGGElement | undefined;
  let radiusLineRef: SVGLineElement | undefined;
  let stylusRef: SVGCircleElement | undefined;

  onSettled(() => {
    if (glowImgRef?.complete && glowImgRef.naturalWidth > 0) {
      setGlowLoaded(true);
    }
    const spinGroup = spinGroupRef;
    const trace = traceRef;
    const armGroup = armGroupRef;
    const radiusLine = radiusLineRef;
    const stylus = stylusRef;
    if (!spinGroup || !trace || !armGroup || !radiusLine || !stylus) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const totalLen = trace.getTotalLength();

    if (reducedMotion || totalLen <= 0) {
      trace.style.opacity = '1';
      trace.style.strokeDasharray = 'none';
      trace.style.strokeDashoffset = '0';
      armGroup.style.opacity = '0';
      return;
    }

    const START_FRAC = 0.25;
    const initialLen = totalLen * START_FRAC;
    trace.style.strokeDasharray = String(totalLen);
    trace.style.strokeDashoffset = String(totalLen - initialLen);

    const startPt = trace.getPointAtLength(initialLen);
    let smoothX = startPt.x;
    let smoothY = startPt.y;
    radiusLine.setAttribute('x2', smoothX.toFixed(2));
    radiusLine.setAttribute('y2', smoothY.toFixed(2));
    stylus.setAttribute('cx', smoothX.toFixed(2));
    stylus.setAttribute('cy', smoothY.toFixed(2));

    const FADE_MS = 3600;
    const fadeCurve = (u: number) => u * u * (3 - 2 * u);

    const DURATION_MS = 38000;
    const DECEL_MS = 3200;
    const DECEL_FRAC = DECEL_MS / DURATION_MS;
    const INITIAL_BOOST = 4.2;
    const DELAY_MS = 160;
    const HOLD_MS = 2500;
    const FADEOUT_MS = 3200;
    const CYCLE_MS = DURATION_MS + HOLD_MS + FADEOUT_MS;

    let clock = -DELAY_MS;
    let lastNow = 0;
    let spinAngle = 0;
    let rafId = 0;

    const decelThenLinear = (u: number) => {
      const extra = INITIAL_BOOST - 1;
      const totalArea = 1 + (extra * DECEL_FRAC) / 3;
      if (u < DECEL_FRAC) {
        const k = 1 - u / DECEL_FRAC;
        return (u + (extra * DECEL_FRAC * (1 - k * k * k)) / 3) / totalArea;
      }
      return (u + (extra * DECEL_FRAC) / 3) / totalArea;
    };

    const resetArm = () => {
      smoothX = startPt.x;
      smoothY = startPt.y;
    };

    const step = (now: number) => {
      rafId = requestAnimationFrame(step);
      const dt = lastNow ? Math.min(50, now - lastNow) : 16;
      lastNow = now;
      clock += dt;

      // Slow clockwise rotation, one revolution per 120s, paused automatically when tab is hidden
      spinAngle = (spinAngle + (dt / 120000) * 360) % 360;
      spinGroup.style.transform = `rotate(${spinAngle.toFixed(3)}deg)`;

      if (clock < 0) return;

      if (clock >= CYCLE_MS) {
        clock -= CYCLE_MS;
        resetArm();
      }
      const elapsed = clock;

      if (elapsed > DURATION_MS) {
        trace.style.strokeDashoffset = '0';
        armGroup.style.opacity = '0';
        const out = Math.min(1, Math.max(0, (elapsed - DURATION_MS - HOLD_MS) / FADEOUT_MS));
        trace.style.opacity = (1 - fadeCurve(out)).toFixed(3);
        return;
      }

      const raw = elapsed / DURATION_MS;
      const fade = fadeCurve(Math.min(1, elapsed / FADE_MS));
      trace.style.opacity = fade.toFixed(3);

      const t = START_FRAC + (1 - START_FRAC) * decelThenLinear(raw);
      const len = t * totalLen;
      trace.style.strokeDashoffset = String(totalLen - len);

      const p = trace.getPointAtLength(len);
      smoothX += (p.x - smoothX) * 0.35;
      smoothY += (p.y - smoothY) * 0.35;

      radiusLine.setAttribute('x2', smoothX.toFixed(2));
      radiusLine.setAttribute('y2', smoothY.toFixed(2));
      stylus.setAttribute('cx', smoothX.toFixed(2));
      stylus.setAttribute('cy', smoothY.toFixed(2));

      const fadeOut = raw <= 0.8 ? 1 : raw >= 0.9 ? 0 : 1 - (raw - 0.8) / 0.1;
      armGroup.style.opacity = (fade * fadeOut).toFixed(3);
    };

    rafId = requestAnimationFrame(step);

    return () => {
      cancelAnimationFrame(rafId);
    };
  });

  return (
    <div class="relative isolate flex items-center justify-center select-none" aria-hidden="true">
      {/* CSS OKLab fallback visible only before hero-glow.webp finishes loading */}
      <span
        class="pointer-events-none absolute top-1/2 left-1/2 -z-10 aspect-square w-[300%] -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-200"
        style={{
          opacity: glowLoaded() ? 0 : 1,
          background:
            'radial-gradient(closest-side in oklab, oklab(1 0 0 / 0.023) 0%, oklab(1 0 0 / 0.015) 22%, oklab(1 0 0 / 0.007) 44%, oklab(1 0 0 / 0.0025) 66%, oklab(1 0 0 / 0) 100%)',
        }}
      />
      {/* Pre-dithered (serpentine Floyd-Steinberg) lossless WebP glow: eliminates 8-bit onion-ring banding */}
      <img
        ref={glowImgRef}
        src="/hero-glow.webp"
        alt=""
        width="768"
        height="768"
        decoding="async"
        onLoad={() => setGlowLoaded(true)}
        class="pointer-events-none absolute top-1/2 left-1/2 -z-10 aspect-square w-[300%] max-w-none -translate-x-1/2 -translate-y-1/2 transition-opacity duration-200 select-none"
        style={{ opacity: glowLoaded() ? 1 : 0 }}
      />
      <svg
        viewBox="0 0 360 360"
        class="h-auto w-full max-w-[min(64vw,240px)] sm:max-w-[340px] lg:max-w-[380px]"
        fill="none"
        focusable="false"
      >
        <g ref={spinGroupRef} style={{ 'transform-origin': '180px 180px' }}>
          {/* Subtle technical pitch circle */}
          <circle
            cx="180"
            cy="180"
            r={R_PITCH}
            stroke="oklab(0.959 -0.003 -0.0051)"
            stroke-opacity="0.08"
            stroke-width="0.9"
            stroke-dasharray="2 5"
          />

          {/* Inner rim ring + 6 circular lightening holes */}
          <circle
            cx="180"
            cy="180"
            r="88"
            stroke="oklab(0.959 -0.003 -0.0051)"
            stroke-opacity="0.14"
            stroke-width="1"
          />
          {LIGHTENING_HOLES.map((hole) => (
            <circle
              cx={hole.cx}
              cy={hole.cy}
              r="14.5"
              stroke="oklab(0.959 -0.003 -0.0051)"
              stroke-opacity="0.14"
              stroke-width="1"
            />
          ))}

          {/* Center hub collar + shaft bore */}
          <circle
            cx="180"
            cy="180"
            r="34"
            fill="oklab(0.0962 -0.0018 -0.0092)"
            fill-opacity="0.55"
            stroke="oklab(0.959 -0.003 -0.0051)"
            stroke-opacity="0.24"
            stroke-width="1.15"
          />
          <circle
            cx="180"
            cy="180"
            r="16"
            stroke="oklab(0.959 -0.003 -0.0051)"
            stroke-opacity="0.34"
            stroke-width="1.1"
          />

          {/* Faint guide path for the full cog (future drawing track) */}
          <path d={FULL_GEAR_PATH} stroke="oklab(0.959 -0.003 -0.0051)" stroke-opacity="0.09" stroke-width="1" />

          {/* Crisp white drafted cog outline */}
          <path
            ref={traceRef}
            d={FULL_GEAR_PATH}
            style={{ opacity: 0 }}
            stroke="oklab(1 0 0)"
            stroke-opacity="0.92"
            stroke-width="1.25"
            stroke-linecap="round"
          />

          {/* Translucent blue drafting radius arm and stylus */}
          <g ref={armGroupRef} style={{ opacity: 0 }}>
            <line
              ref={radiusLineRef}
              x1="180"
              y1="180"
              x2="180"
              y2="72"
              stroke="oklab(0.6902 -0.0338 -0.1453)"
              stroke-opacity="0.32"
              stroke-width="0.95"
            />
            <circle cx="180" cy="180" r="2" fill="oklab(0.6902 -0.0338 -0.1453)" fill-opacity="0.48" />
            <circle ref={stylusRef} cx="180" cy="72" r="2.1" fill="oklab(0.7926 -0.0159 -0.0829)" fill-opacity="0.7" />
          </g>
        </g>
      </svg>
    </div>
  );
}
