import { createEffect, createSignal, onSettled } from 'solid-js';
import { LiquidGlassWebGPU, MATERIAL_LIQUID_GLASS, type LgMaterial, type LgShape } from '../lib/liquidglass-wgpu';
import { drawFluctusBackdrop, FLUCTUS_WASH, type FluctusBackdropLayout, type GlassRect } from '../lib/fluctus-backdrop';

type RenderMode = 'init' | 'webgpu' | 'fallback';

/**
 * Liquid Glass tuned for a wide slab carrying body text. Darker body (brightness + tint) and a
 * heavier frost keep every line of header copy above WCAG AA, while the clear rim, dispersion
 * and pointer bulge stay at full Fluctus strength. The WGSL itself is untouched.
 */
const HEADER_GLASS: LgMaterial = {
  ...MATERIAL_LIQUID_GLASS,
  tint: [0.012, 0.018, 0.032, 0.26],
  bezel: 58,
  refraction: 58,
  magnify: 0.18,
  dispersion: 0.78,
  frost: 0.26,
  saturation: 1.34,
  brightness: 0.92,
  highlight: 0.96,
  highlightWidth: 2.0,
  shadowColor: [0, 0, 0, 0.52],
  shadowBlur: 40,
  shadowOffsetY: 10,
  pointerLight: 1.0,
  pointerBulge: 20,
  pointerRadius: 76,
};

const HOST_SELECTOR = '[data-fluctus-glass-host]';
const HIDDEN_QUERY = '(prefers-contrast: more), (forced-colors: active)';

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function mod(v: number, m: number): number {
  return ((v % m) + m) % m;
}

function cssPx(style: CSSStyleDeclaration, name: string, fallback: number): number {
  const v = parseFloat(style.getPropertyValue(name));
  return Number.isFinite(v) ? v : fallback;
}

/**
 * Real Fluctus Liquid Glass rendered directly behind the Fluctus section header.
 * Decorative only: the header content stays plain, static, accessible HTML on top.
 */
export default function FluctusGlassHeader() {
  const [mode, setMode] = createSignal<RenderMode>('init');
  const [painted, setPainted] = createSignal(false);
  const [slab, setSlab] = createSignal<GlassRect | null>(null);

  let stageEl: HTMLDivElement | undefined;
  let gpuCanvasEl: HTMLCanvasElement | undefined;
  let fallbackCanvasEl: HTMLCanvasElement | undefined;
  let fallbackSlabEl: HTMLDivElement | undefined;

  let worker: Worker | null = null;
  let mainRenderer: LiquidGlassWebGPU | null = null;
  let plateCanvas: HTMLCanvasElement | null = null;
  let layout: FluctusBackdropLayout | null = null;
  let dpr = 1;

  let pointerX = 0;
  let pointerY = 0;
  let pointerStrength = 0;
  let pointerTarget = 0;
  let reducedMotion = false;
  let lastFrameTs = 0;
  let rafId = 0;

  function buildShape(): LgShape | null {
    if (!layout) return null;
    const s = layout.slab;
    return {
      x: s.x * dpr,
      y: s.y * dpr,
      width: s.w * dpr,
      height: s.h * dpr,
      radius: s.r * dpr,
      opacity: 1,
      scale: dpr,
      material: HEADER_GLASS,
      pointerX: pointerX * dpr,
      pointerY: pointerY * dpr,
      pointerStrength,
    };
  }

  function renderGlass(): void {
    const shape = buildShape();
    if (!shape) return;
    if (worker) worker.postMessage({ type: 'render', shape });
    else mainRenderer?.render(shape);
  }

  function scheduleRender(): void {
    if (rafId || mode() !== 'webgpu') return;
    lastFrameTs = performance.now();
    rafId = requestAnimationFrame(tick);
  }

  // Frames only while the pointer moves or its presence fades; nothing runs at rest.
  function tick(now: number): void {
    rafId = 0;
    const dt = Math.min(0.1, Math.max(0, (now - lastFrameTs) / 1000));
    lastFrameTs = now;
    let more = false;
    if (pointerStrength !== pointerTarget) {
      if (reducedMotion) {
        pointerStrength = pointerTarget;
      } else {
        const step = dt / 0.18;
        pointerStrength =
          pointerStrength < pointerTarget
            ? Math.min(pointerTarget, pointerStrength + step)
            : Math.max(pointerTarget, pointerStrength - step);
        more = pointerStrength !== pointerTarget;
      }
    }
    renderGlass();
    if (more) rafId = requestAnimationFrame(tick);
  }

  function measure(host: HTMLElement): boolean {
    if (!stageEl) return false;
    const stage = stageEl.getBoundingClientRect();
    if (stage.width < 1 || stage.height < 1) return false;
    const header = host.getBoundingClientRect();
    const style = getComputedStyle(stageEl);
    const padX = cssPx(style, '--glass-pad-x', 16);
    const padY = cssPx(style, '--glass-pad-y', 20);
    const radius = cssPx(style, '--glass-radius', 28);

    const slabRect: GlassRect = {
      x: header.left - stage.left - padX,
      y: header.top - stage.top - padY,
      w: header.width + padX * 2,
      h: header.height + padY * 2,
      r: radius,
    };

    const body = document.body.getBoundingClientRect();
    const section = host.closest('section')?.getBoundingClientRect();
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

    layout = {
      w: Math.round(stage.width),
      h: Math.round(stage.height),
      slab: slabRect,
      // body grid: background-position `top center` with 32px tiles
      gridX: mod(body.left + (body.width - 32) / 2 - stage.left, 32),
      gridY: mod(body.top - stage.top, 32),
      canvasColor: getComputedStyle(document.body).backgroundColor || 'oklab(0.04 0.001 -0.004)',
      wash: section
        ? {
            cx: section.left + section.width * 0.5 - stage.left,
            cy: section.top + FLUCTUS_WASH.cyRem * rem - stage.top,
            rx: section.width * FLUCTUS_WASH.rxSection,
            ry: FLUCTUS_WASH.ryRem * rem,
          }
        : null,
    };
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    setSlab(slabRect);
    return true;
  }

  function sizeCanvas(c: HTMLCanvasElement, w: number, h: number): void {
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
  }

  function paint(activeMode: RenderMode = mode()): void {
    if (!layout) return;
    const pxW = Math.max(1, Math.round(layout.w * dpr));
    const pxH = Math.max(1, Math.round(layout.h * dpr));

    // Paint (and dither) the plate once per layout change, then share it.
    if (!plateCanvas) plateCanvas = document.createElement('canvas');
    sizeCanvas(plateCanvas, pxW, pxH);
    drawFluctusBackdrop(plateCanvas, dpr, layout);

    // The 2D plate stays on screen while WebGPU boots off-thread and in fallback mode.
    if (fallbackCanvasEl && activeMode !== 'webgpu') {
      sizeCanvas(fallbackCanvasEl, pxW, pxH);
      const fctx = fallbackCanvasEl.getContext('2d');
      fctx?.clearRect(0, 0, pxW, pxH);
      fctx?.drawImage(plateCanvas, 0, 0);
      setPainted(true);
    }

    if (!worker && !mainRenderer) return;
    const shape = buildShape();

    if (worker) {
      const w = worker;
      createImageBitmap(plateCanvas).then((bitmap) => {
        if (worker === w) w.postMessage({ type: 'backdrop', bitmap, width: pxW, height: pxH, shape }, [bitmap]);
        else bitmap.close();
      });
    } else if (mainRenderer && gpuCanvasEl) {
      sizeCanvas(gpuCanvasEl, pxW, pxH);
      mainRenderer.uploadBackdrop(plateCanvas);
      renderGlass();
    }
  }

  function goFallback(): void {
    worker?.terminate();
    worker = null;
    mainRenderer = null;
    setMode('fallback');
    paint('fallback');
  }

  onSettled(() => {
    const host = stageEl?.closest<HTMLElement>(HOST_SELECTOR);
    if (!stageEl || !host) return;
    let disposed = false;
    let booted = false;
    let resizeRaf = 0;

    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotion = motionMq.matches;
    const onMotion = () => {
      reducedMotion = motionMq.matches;
    };
    motionMq.addEventListener('change', onMotion);

    const relayout = () => {
      resizeRaf = 0;
      if (!disposed && host && measure(host)) paint();
    };
    const queueRelayout = () => {
      if (!resizeRaf) resizeRaf = requestAnimationFrame(relayout);
    };

    const ro = new ResizeObserver(queueRelayout);
    ro.observe(stageEl);
    ro.observe(host);
    window.addEventListener('resize', queueRelayout);
    document.fonts?.ready.then(() => {
      if (!disposed) queueRelayout();
    });

    // Pointer over the header drives pointer_light + pointer_bulge in optics.wgsl.
    const updatePointer = (e: PointerEvent) => {
      if (!layout || !stageEl) return;
      const stage = stageEl.getBoundingClientRect();
      const s = layout.slab;
      const lx = e.clientX - stage.left - s.x;
      const ly = e.clientY - stage.top - s.y;
      const inside = lx >= -24 && lx <= s.w + 24 && ly >= -24 && ly <= s.h + 24;
      pointerX = clamp(lx, 0, s.w);
      pointerY = clamp(ly, 0, s.h);
      pointerTarget = inside ? 1 : 0;
      if (fallbackSlabEl) {
        fallbackSlabEl.style.setProperty('--lx', `${pointerX.toFixed(1)}px`);
        fallbackSlabEl.style.setProperty('--ly', `${pointerY.toFixed(1)}px`);
        fallbackSlabEl.style.setProperty('--lp', inside ? '1' : '0');
      }
      scheduleRender();
    };
    const releasePointer = (e: PointerEvent) => {
      if (e.type !== 'pointerleave' && e.pointerType === 'mouse') return;
      pointerTarget = 0;
      fallbackSlabEl?.style.setProperty('--lp', '0');
      scheduleRender();
    };
    host.addEventListener('pointermove', updatePointer, { passive: true });
    host.addEventListener('pointerdown', updatePointer, { passive: true });
    host.addEventListener('pointerleave', releasePointer, { passive: true });
    host.addEventListener('pointerup', releasePointer, { passive: true });
    host.addEventListener('pointercancel', releasePointer, { passive: true });

    const bootWebGpu = async () => {
      if (disposed || booted || !gpuCanvasEl) return;
      booted = true;
      if (!(navigator as unknown as { gpu?: unknown }).gpu) {
        goFallback();
        return;
      }

      // Fast path: dedicated worker + OffscreenCanvas, so WGSL compile and every frame stay off
      // the main thread.
      const canUseWorker =
        typeof Worker !== 'undefined' &&
        typeof gpuCanvasEl.transferControlToOffscreen === 'function' &&
        typeof createImageBitmap === 'function';

      if (canUseWorker) {
        try {
          const w = new Worker(new URL('../lib/liquidglass.worker.ts', import.meta.url), { type: 'module' });
          worker = w;
          const offscreen = gpuCanvasEl.transferControlToOffscreen();
          w.onmessage = (ev: MessageEvent<{ type: string }>) => {
            if (disposed || worker !== w) return;
            if (ev.data.type === 'ready') {
              setMode('webgpu');
              paint('webgpu');
            } else if (ev.data.type === 'unsupported' || ev.data.type === 'lost') {
              goFallback();
            }
          };
          w.onerror = () => {
            if (!disposed && worker === w) goFallback();
          };
          const pxW = Math.max(1, Math.round((layout?.w ?? 1) * dpr));
          const pxH = Math.max(1, Math.round((layout?.h ?? 1) * dpr));
          w.postMessage({ type: 'init', canvas: offscreen, width: pxW, height: pxH }, [offscreen]);
          paint('init');
          return;
        } catch {
          worker?.terminate();
          worker = null;
        }
      }

      // Main-thread WebGPU (pipelines still compiled with createRenderPipelineAsync).
      const gpu = await LiquidGlassWebGPU.create(gpuCanvasEl, () => {
        if (!disposed) requestAnimationFrame(goFallback);
      });
      if (disposed) {
        gpu?.destroy();
        return;
      }
      if (!gpu) {
        goFallback();
        return;
      }
      mainRenderer = gpu;
      setMode('webgpu');
      paint('webgpu');
    };

    // Boot in an idle slot so arriving at the section never stutters. Skip entirely while the
    // stage is hidden for prefers-contrast: more / forced-colors.
    const ric = (window as unknown as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number })
      .requestIdleCallback;
    const cancelRic = (window as unknown as { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback;
    let idleHandle = 0;
    let timeoutHandle = 0;
    const start = () => {
      if (disposed || booted) return;
      if (measure(host)) paint('init');
      if (ric) idleHandle = ric(() => void bootWebGpu(), { timeout: 300 });
      else timeoutHandle = window.setTimeout(() => void bootWebGpu(), 32);
    };

    const hiddenMq = window.matchMedia(HIDDEN_QUERY);
    const onHidden = () => {
      if (!hiddenMq.matches) start();
    };
    if (hiddenMq.matches) hiddenMq.addEventListener('change', onHidden);
    else start();

    return () => {
      disposed = true;
      if (idleHandle && cancelRic) cancelRic(idleHandle);
      if (timeoutHandle) clearTimeout(timeoutHandle);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      if (rafId) cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('resize', queueRelayout);
      motionMq.removeEventListener('change', onMotion);
      hiddenMq.removeEventListener('change', onHidden);
      host.removeEventListener('pointermove', updatePointer);
      host.removeEventListener('pointerdown', updatePointer);
      host.removeEventListener('pointerleave', releasePointer);
      host.removeEventListener('pointerup', releasePointer);
      host.removeEventListener('pointercancel', releasePointer);
      if (worker) {
        worker.postMessage({ type: 'destroy' });
        worker.terminate();
        worker = null;
      }
      mainRenderer?.destroy();
      mainRenderer = null;
    };
  });

  createEffect(
    () => mode(),
    (m) => {
      if (m === 'webgpu') scheduleRender();
    },
  );

  const fallbackSlabStyle = () => {
    const s = slab();
    if (!s) return { display: 'none' };
    return {
      left: `${s.x}px`,
      top: `${s.y}px`,
      width: `${s.w}px`,
      height: `${s.h}px`,
      'border-radius': `${s.r}px`,
    };
  };

  return (
    <div
      ref={stageEl}
      aria-hidden="true"
      class={['fluctus-glass-stage', { 'is-painted': painted(), 'is-live': mode() === 'webgpu' }]}
    >
      <canvas ref={fallbackCanvasEl} class="fluctus-glass-canvas fluctus-glass-plate" />
      <div ref={fallbackSlabEl} style={fallbackSlabStyle()} class="fluctus-glass-fallback" />
      <canvas ref={gpuCanvasEl} class="fluctus-glass-canvas fluctus-glass-gpu" />
    </div>
  );
}
