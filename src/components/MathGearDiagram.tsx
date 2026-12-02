import { onSettled } from 'solid-js';

/**
 * Simplified hero gear-drawing diagram.
 * Shows only the faint guide path for future drawings, the crisp white drafted
 * 20-tooth cog outline, and the translucent blue radius arm/stylus that traces it.
 */
const CX = 180;
const CY = 180;
const TEETH = 20;
const R_PITCH = 118;
const R_OUTER = 126.5;
const R_ROOT = 107.5;

const PITCH_ANGLE = (Math.PI * 2) / TEETH;
const START_OFFSET = -5; // -90 deg (12-o'clock)

function xy(r: number, a: number) {
  return {
    x: CX + r * Math.cos(a),
    y: CY + r * Math.sin(a),
  };
}

function fmt(p: { x: number; y: number }) {
  return `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
}

function buildSmoothGearPath(): string {
  const parts: string[] = [];
  for (let k = 0; k < TEETH; k++) {
    const c = (START_OFFSET + k) * PITCH_ANGLE;
    const pValleyStart = xy(R_ROOT, c - PITCH_ANGLE * 0.5);
    const pRootL = xy(R_ROOT, c - PITCH_ANGLE * 0.28);
    const pMidL = xy(R_PITCH, c - PITCH_ANGLE * 0.21);
    const pTipL = xy(R_OUTER, c - PITCH_ANGLE * 0.14);
    const pCrest = xy(R_OUTER, c);
    const pTipR = xy(R_OUTER, c + PITCH_ANGLE * 0.14);
    const pMidR = xy(R_PITCH, c + PITCH_ANGLE * 0.21);
    const pRootR = xy(R_ROOT, c + PITCH_ANGLE * 0.28);
    const pValleyEnd = xy(R_ROOT, c + PITCH_ANGLE * 0.5);

    if (k === 0) {
      parts.push(`M ${fmt(pValleyStart)}`);
    }
    parts.push(`Q ${fmt(pRootL)} ${fmt(pMidL)}`);
    parts.push(`Q ${fmt(pTipL)} ${fmt(pCrest)}`);
    parts.push(`Q ${fmt(pTipR)} ${fmt(pMidR)}`);
    parts.push(`Q ${fmt(pRootR)} ${fmt(pValleyEnd)}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

const FULL_GEAR_PATH = buildSmoothGearPath();

export default function MathGearDiagram() {
  let spinGroupRef: SVGGElement | undefined;
  let traceRef: SVGPathElement | undefined;
  let armGroupRef: SVGGElement | undefined;
  let radiusLineRef: SVGLineElement | undefined;
  let stylusRef: SVGCircleElement | undefined;

  onSettled(() => {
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
      {/* Soft neutral-white ambient glow, anchored to the gear */}
      <span
        class="pointer-events-none absolute top-1/2 left-1/2 -z-10 aspect-square w-[140%] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            'radial-gradient(closest-side, rgba(255, 255, 255, 0.018), rgba(255, 255, 255, 0.005) 55%, transparent)',
        }}
      />
      <svg
        viewBox="0 0 360 360"
        class="h-auto w-full max-w-[340px] lg:max-w-[380px]"
        fill="none"
        focusable="false"
      >
        <g ref={spinGroupRef} style={{ 'transform-origin': '180px 180px' }}>
          {/* Faint guide path for the full cog (future drawing track) */}
          <path d={FULL_GEAR_PATH} stroke="#EEF2F5" stroke-opacity="0.09" stroke-width="1" />

          {/* Crisp white drafted cog outline */}
          <path
            ref={traceRef}
            d={FULL_GEAR_PATH}
            style={{ opacity: 0 }}
            stroke="#FFFFFF"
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
              stroke="#5B9CF6"
              stroke-opacity="0.32"
              stroke-width="0.95"
            />
            <circle cx="180" cy="180" r="2" fill="#5B9CF6" fill-opacity="0.48" />
            <circle ref={stylusRef} cx="180" cy="72" r="2.1" fill="#9BBDF2" fill-opacity="0.7" />
          </g>
        </g>
      </svg>
    </div>
  );
}
