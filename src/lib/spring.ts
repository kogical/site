import { createSignal } from 'solid-js';

interface SpringOptions {
  stiffness: number;
  damping: number;
  /** Settle threshold in value units. */
  precision?: number;
  /** Guarantee monotonic approach to target with zero overshoot. */
  noOvershoot?: boolean;
}

/**
 * Minimal rAF-driven damped spring. Motion stays continuous when the target changes
 * mid-flight (no restarting CSS transitions), and velocity can be injected so a
 * released drag carries its momentum into the settle.
 *
 * `value` is a Solid accessor for rendering; `get()` reads the live internal state
 * synchronously (Solid signal reads lag until the next flush).
 */
export function createSpring(initial: number, opts: SpringOptions) {
  const precision = opts.precision ?? 0.0005;
  const noOvershoot = opts.noOvershoot ?? false;
  const omega = Math.sqrt(opts.stiffness);
  const [value, setValue] = createSignal(initial, { ownedWrite: true });
  let pos = initial;
  let vel = 0;
  let target = initial;
  let raf = 0;
  let last = 0;

  const reduced = () =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const tick = (now: number) => {
    // Clamp dt so a backgrounded tab doesn't explode the integration
    let dt = Math.min(0.064, (now - last) / 1000);
    last = now;
    // Fixed small substeps keep stiff springs stable on low frame rates
    while (dt > 0) {
      const h = Math.min(dt, 1 / 240);
      const prevDist = pos - target;
      const accel = -opts.stiffness * prevDist - opts.damping * vel;
      vel += accel * h;
      pos += vel * h;
      if (noOvershoot && prevDist !== 0 && (pos - target) * prevDist <= 0) {
        pos = target;
        vel = 0;
        break;
      }
      dt -= h;
    }
    if (Math.abs(pos - target) < precision && Math.abs(vel) < precision * 10) {
      pos = target;
      vel = 0;
      raf = 0;
    } else {
      raf = requestAnimationFrame(tick);
    }
    setValue(pos);
  };

  const start = () => {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };

  return {
    value,
    get: () => pos,
    getVelocity: () => vel,
    setTarget(next: number) {
      target = next;
      if (reduced()) {
        this.jump(next);
        return;
      }
      if (noOvershoot) {
        const dist = target - pos;
        if (dist === 0) {
          vel = 0;
        } else if (vel * dist < 0) {
          // Never coast backwards away from the new target
          vel = 0;
        } else {
          // Cap speed below omega * |dist| so critically damped motion never overshoots
          const maxSpeed = omega * Math.abs(dist) * 0.92;
          if (Math.abs(vel) > maxSpeed) {
            vel = Math.sign(dist) * maxSpeed;
          }
        }
      }
      if (next !== pos || vel !== 0) start();
    },
    setVelocity(v: number) {
      if (noOvershoot) {
        const dist = target - pos;
        if (dist === 0 || v * dist <= 0) {
          vel = 0;
        } else {
          const maxSpeed = omega * Math.abs(dist) * 0.92;
          vel = Math.sign(dist) * Math.min(Math.abs(v), maxSpeed);
        }
      } else {
        vel = v;
      }
      start();
    },
    /** Move immediately with no animation (drag following, initial sync). */
    jump(next: number) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      pos = next;
      target = next;
      vel = 0;
      setValue(next);
    },
    stop() {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    },
  };
}

/** iOS-style overscroll resistance: linear-ish at first, asymptotically capped at `limit`. */
export function rubberBand(over: number, limit = 0.35): number {
  return limit * (1 - 1 / ((over * 0.55) / limit + 1));
}
