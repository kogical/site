// Dedicated Web Worker hosting WebGPU Liquid Glass rendering on an OffscreenCanvas,
// keeping adapter/device init, WGSL compilation, Dual-Kawase blur, and frame submission
// completely off the main UI thread.

import { LiquidGlassWebGPU, type LgShape } from './liquidglass-wgpu';

type WorkerMsg =
  | { type: 'init'; canvas: OffscreenCanvas; width: number; height: number }
  | { type: 'backdrop'; bitmap: ImageBitmap; width: number; height: number; shape?: LgShape }
  | { type: 'render'; shape: LgShape }
  | { type: 'destroy' };

let canvasRef: OffscreenCanvas | null = null;
let renderer: LiquidGlassWebGPU | null = null;
let pendingBackdrop: { bitmap: ImageBitmap; width: number; height: number; shape?: LgShape } | null = null;
let pendingShape: LgShape | null = null;

function applyBackdrop(bitmap: ImageBitmap, width: number, height: number, shape?: LgShape): void {
  if (!renderer || !canvasRef) return;
  if (canvasRef.width !== width || canvasRef.height !== height) {
    canvasRef.width = width;
    canvasRef.height = height;
  }
  renderer.uploadBackdrop(bitmap);
  bitmap.close();
  const s = shape ?? pendingShape;
  if (s) {
    renderer.render(s);
    pendingShape = null;
  }
}

self.onmessage = async (event: MessageEvent<WorkerMsg>) => {
  const msg = event.data;

  if (msg.type === 'init') {
    canvasRef = msg.canvas;
    canvasRef.width = Math.max(1, msg.width);
    canvasRef.height = Math.max(1, msg.height);

    const gpu = await LiquidGlassWebGPU.create(canvasRef, () => {
      renderer = null;
      self.postMessage({ type: 'lost' });
    });

    if (!gpu) {
      self.postMessage({ type: 'unsupported' });
      return;
    }

    renderer = gpu;
    if (pendingBackdrop) {
      const pb = pendingBackdrop;
      pendingBackdrop = null;
      applyBackdrop(pb.bitmap, pb.width, pb.height, pb.shape);
    }
    self.postMessage({ type: 'ready' });
    return;
  }

  if (msg.type === 'backdrop') {
    if (!renderer) {
      pendingBackdrop?.bitmap.close();
      pendingBackdrop = {
        bitmap: msg.bitmap,
        width: msg.width,
        height: msg.height,
        shape: msg.shape,
      };
      return;
    }
    applyBackdrop(msg.bitmap, msg.width, msg.height, msg.shape);
    return;
  }

  if (msg.type === 'render') {
    if (!renderer) {
      pendingShape = msg.shape;
      return;
    }
    renderer.render(msg.shape);
    return;
  }

  if (msg.type === 'destroy') {
    pendingBackdrop?.bitmap.close();
    pendingBackdrop = null;
    renderer?.destroy();
    renderer = null;
    self.close();
  }
};
