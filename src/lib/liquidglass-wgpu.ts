// SPDX-License-Identifier: Apache-2.0
// Thin WebGPU host for Fluctus's unmodified WGSL Liquid Glass shaders (src/shaders/liquidglass/).
// Mirrors crates/liquidglass/src/core.rs and crates/liquidglass/src/wgpu_backend.rs.

import kawaseCommonWgsl from '../shaders/liquidglass/kawase_common.wgsl?raw';
import kawaseDownWgsl from '../shaders/liquidglass/kawase_down.wgsl?raw';
import kawaseUpWgsl from '../shaders/liquidglass/kawase_up.wgsl?raw';
import liquidglassWgsl from '../shaders/liquidglass/liquidglass.wgsl?raw';
import opticsWgsl from '../shaders/liquidglass/optics.wgsl?raw';

const INCLUDES: Record<string, string> = {
  'kawase_common.wgsl': kawaseCommonWgsl,
  'optics.wgsl': opticsWgsl,
};

function assembleWgsl(src: string): string {
  return src.replace(/^\/\/\s*#include\s+"([^"]+)"\s*$/gm, (_, name: string) => {
    const body = INCLUDES[name];
    if (!body) throw new Error(`Unknown WGSL include: ${name}`);
    return `// ---- begin ${name} ----\n${body}\n// ---- end ${name} ----`;
  });
}

const KAWASE_DOWN_SRC = assembleWgsl(kawaseDownWgsl);
const KAWASE_UP_SRC = assembleWgsl(kawaseUpWgsl);
const LIQUIDGLASS_SRC = assembleWgsl(liquidglassWgsl);

const BLIT_SRC = /* wgsl */ `
@group(0) @binding(0) var src_tex: texture_2d<f32>;
@group(0) @binding(1) var src_samp: sampler;

struct VsOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) uv: vec2<f32>,
};

@vertex
fn vs_main(@builtin(vertex_index) vid: u32) -> VsOut {
  var p = vec2<f32>(-1.0, -1.0);
  if (vid == 1u) {
    p = vec2<f32>(3.0, -1.0);
  } else if (vid == 2u) {
    p = vec2<f32>(-1.0, 3.0);
  }
  var out: VsOut;
  out.pos = vec4<f32>(p, 0.0, 1.0);
  let uv = p * 0.5 + vec2<f32>(0.5, 0.5);
  out.uv = vec2<f32>(uv.x, 1.0 - uv.y);
  return out;
}

@fragment
fn fs_main(in: VsOut) -> @location(0) vec4<f32> {
  return textureSample(src_tex, src_samp, in.uv);
}
`;

export type LgColor = [number, number, number, number];

export interface LgMaterial {
  intensity: number;
  tint: LgColor;
  bezel: number;
  refraction: number;
  magnify: number;
  edgeBend: number;
  dispersion: number;
  frost: number;
  saturation: number;
  brightness: number;
  edgeShade: number;
  grain: number;
  highlight: number;
  highlightWidth: number;
  sheen: number;
  lightAngleDeg: number;
  innerBorder: LgColor;
  outerBorder: LgColor;
  borderWidth: number;
  shadowColor: LgColor;
  shadowBlur: number;
  shadowOffsetX: number;
  shadowOffsetY: number;
  pointerLight: number;
  pointerBulge: number;
  pointerRadius: number;
}

export interface LgShape {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
  opacity: number;
  scale: number;
  material: LgMaterial;
  pointerX: number;
  pointerY: number;
  pointerStrength: number;
}

/** Exact Apple / Fluctus Liquid Glass defaults from crates/liquidglass/src/core.rs. */
export const MATERIAL_LIQUID_GLASS: LgMaterial = {
  intensity: 1.0,
  tint: [1.0, 1.0, 1.0, 0.015],
  bezel: 64.0,
  refraction: 60.0,
  magnify: 0.34,
  edgeBend: 0.15,
  dispersion: 0.74,
  frost: 0.24,
  saturation: 1.24,
  brightness: 1.02,
  edgeShade: 0.0,
  grain: 0.0,
  highlight: 0.84,
  highlightWidth: 1.85,
  sheen: 0.0,
  lightAngleDeg: -135.0,
  innerBorder: [0, 0, 0, 0],
  outerBorder: [0, 0, 0, 0],
  borderWidth: 1.0,
  shadowColor: [0.0, 0.0, 0.0, 0.16],
  shadowBlur: 36.0,
  shadowOffsetX: 0.0,
  shadowOffsetY: 8.0,
  pointerLight: 1.0,
  pointerBulge: 6.0,
  pointerRadius: 56.0,
};

/** Exact Crystal preset from crates/liquidglass/src/core.rs. */
export const MATERIAL_CRYSTAL: LgMaterial = {
  ...MATERIAL_LIQUID_GLASS,
  tint: [1.0, 1.0, 1.0, 0.01],
  bezel: 56.0,
  refraction: 54.0,
  magnify: 0.26,
  edgeBend: 0.25,
  dispersion: 0.65,
  frost: 0.0,
  saturation: 1.32,
  highlight: 1.05,
  highlightWidth: 2.2,
};

/** Frosted Plasma panel preset. */
export const MATERIAL_FROSTED: LgMaterial = {
  ...MATERIAL_LIQUID_GLASS,
  tint: [0.85, 0.93, 1.0, 0.08],
  bezel: 48.0,
  refraction: 44.0,
  magnify: 0.22,
  edgeBend: 0.12,
  dispersion: 0.38,
  frost: 0.68,
  saturation: 1.18,
  brightness: 1.04,
  highlight: 0.72,
};

const KAWASE_LEVELS = [
  { minOffset: 1.0, maxOffset: 2.0 },
  { minOffset: 2.0, maxOffset: 3.0 },
  { minOffset: 2.0, maxOffset: 5.0 },
  { minOffset: 3.0, maxOffset: 8.0 },
];

export function strengthForFrost(frost: number): number {
  if (frost < 0.01) return 0;
  const clamped = Math.max(0, Math.min(1, frost));
  const s = Math.round(15 * Math.pow(clamped, 1.5));
  return Math.max(1, Math.min(15, s));
}

export function kawaseForStrength(strength: number, scale: number): { iterations: number; offset: number } {
  if (strength === 0) return { iterations: 0, offset: 0 };
  const STEPS = 15;
  const sum = KAWASE_LEVELS.reduce((acc, l) => acc + (l.maxOffset - l.minOffset), 0);
  const table: Array<{ iterations: number; offset: number }> = [];
  let remaining = STEPS;
  for (let i = 0; i < KAWASE_LEVELS.length; i++) {
    const level = KAWASE_LEVELS[i];
    const span = level.maxOffset - level.minOffset;
    let count = Math.ceil((span / sum) * STEPS);
    remaining -= count;
    if (remaining < 0) count += remaining;
    for (let j = 1; j <= count && table.length < STEPS; j++) {
      table.push({
        iterations: i + 1,
        offset: level.minOffset + (span / count) * j,
      });
    }
  }
  const idx = Math.max(1, Math.min(15, strength)) - 1;
  const step = { ...table[idx] };
  if (scale >= 1.5 && step.iterations < KAWASE_LEVELS.length) {
    step.iterations += 1;
  }
  return step;
}

function drawMargin(m: LgMaterial): number {
  let margin = m.borderWidth + 2.0;
  if (m.shadowColor[3] > 0.001) {
    margin = Math.max(margin, m.shadowBlur + Math.max(Math.abs(m.shadowOffsetX), Math.abs(m.shadowOffsetY)));
  }
  return Math.ceil(margin);
}

function packGlassUniforms(
  out: Float32Array,
  shape: LgShape,
  texW: number,
  texH: number,
  useBlur: boolean,
  blurW: number,
  blurH: number,
  blurOffset: number,
): void {
  const m = shape.material;
  const k = Math.max(0, Math.min(2, m.intensity));
  const refraction = m.refraction * k;
  const magnify = Math.min(0.45, m.magnify * k);
  const dispersion = Math.min(1.0, m.dispersion * k);
  const pointerBulge = m.pointerBulge * k;
  const highlight = m.highlight * Math.sqrt(k);

  const s = Math.max(0.01, shape.scale);
  const tw = Math.max(1, texW);
  const th = Math.max(1, texH);

  // Column-major orthographic projection mapping (0..tw, 0..th) (y down) to NDC
  out[0] = 2 / tw;
  out[1] = 0;
  out[2] = 0;
  out[3] = 0;
  out[4] = 0;
  out[5] = -2 / th;
  out[6] = 0;
  out[7] = 0;
  out[8] = 0;
  out[9] = 0;
  out[10] = 1;
  out[11] = 0;
  out[12] = -1;
  out[13] = 1;
  out[14] = 0;
  out[15] = 1;

  // glass_rect
  out[16] = shape.x;
  out[17] = shape.y;
  out[18] = shape.width;
  out[19] = shape.height;

  // uv_rect
  out[20] = 0;
  out[21] = 0;
  out[22] = 1;
  out[23] = 1;

  // uv_clamp
  const hx = 0.5 / tw;
  const hy = 0.5 / th;
  out[24] = hx;
  out[25] = hy;
  out[26] = 1 - hx;
  out[27] = 1 - hy;

  // tint, inner_border, outer_border, shadow_color
  out.set(m.tint, 28);
  out.set(m.innerBorder, 32);
  out.set(m.outerBorder, 36);
  out.set(m.shadowColor, 40);

  // tex_and_blur
  out[44] = tw;
  out[45] = th;
  out[46] = 0.5 / Math.max(1, blurW);
  out[47] = 0.5 / Math.max(1, blurH);

  // optics_a
  const maxBezel = (Math.min(shape.width, shape.height) / s) * 0.45;
  const clampedBezel = Math.min(m.bezel, maxBezel) * s;
  out[48] = shape.radius;
  out[49] = clampedBezel;
  out[50] = refraction * s;
  out[51] = dispersion;

  // optics_b
  out[52] = magnify;
  out[53] = m.edgeBend;
  out[54] = m.saturation;
  out[55] = m.brightness;

  // rim_params
  const angle = (m.lightAngleDeg * Math.PI) / 180;
  out[56] = highlight;
  out[57] = m.highlightWidth * s;
  out[58] = Math.cos(angle);
  out[59] = Math.sin(angle);

  // surface_a
  out[60] = m.edgeShade;
  out[61] = m.sheen;
  out[62] = m.borderWidth * s;
  out[63] = m.grain;

  // shadow_a
  out[64] = m.shadowBlur * s;
  out[65] = m.shadowOffsetX * s;
  out[66] = m.shadowOffsetY * s;
  out[67] = 1.0;

  // pointer_a
  out[68] = shape.pointerX;
  out[69] = shape.pointerY;
  out[70] = Math.max(0, Math.min(1, shape.pointerStrength));
  out[71] = m.pointerLight;

  // pointer_b
  out[72] = pointerBulge * s;
  out[73] = m.pointerRadius * s;
  out[74] = Math.max(0, Math.min(1, shape.opacity));
  out[75] = useBlur ? 1.0 : 0.0;

  // misc: (blur_offset, y_bottom_up=0, premult_out=1, pad)
  out[76] = blurOffset;
  out[77] = 0.0;
  out[78] = 1.0;
  out[79] = 0.0;

  // white_ref
  out[80] = 1.0;
  out[81] = 1.0;
  out[82] = 1.0;
  out[83] = 0.0;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
interface BlurLevel {
  texture: any;
  view: any;
  width: number;
  height: number;
}

export class LiquidGlassWebGPU {
  private device: any;
  private context: any;
  private canvasFormat: string;
  private sampler: any;

  private blitPipeline: any;
  private blitBgl: any;
  private kawaseBgl: any;
  private kawaseDownPipeline: any;
  private kawaseUpPipeline: any;
  private glassBgl: any;
  private glassPipeline: any;

  private kawaseUniformBuf: any;
  private glassUniformBuf: any;
  private vertexBuf: any;
  private glassUniformData = new Float32Array(84);
  private kawaseUniformData = new Float32Array(4);
  private vertData = new Float32Array(12);

  private backdropTex: any = null;
  private backdropView: any = null;
  private backdropW = 0;
  private backdropH = 0;

  private blurLevels: BlurLevel[] = [];
  private blurFull: BlurLevel | null = null;
  private cachedBlurKey = '';
  private destroyed = false;

  private constructor(
    device: any,
    context: any,
    canvasFormat: string,
    sampler: any,
    blitBgl: any,
    kawaseBgl: any,
    glassBgl: any,
    blitPipeline: any,
    kawaseDownPipeline: any,
    kawaseUpPipeline: any,
    glassPipeline: any,
  ) {
    this.device = device;
    this.context = context;
    this.canvasFormat = canvasFormat;
    this.sampler = sampler;
    this.blitBgl = blitBgl;
    this.kawaseBgl = kawaseBgl;
    this.glassBgl = glassBgl;
    this.blitPipeline = blitPipeline;
    this.kawaseDownPipeline = kawaseDownPipeline;
    this.kawaseUpPipeline = kawaseUpPipeline;
    this.glassPipeline = glassPipeline;

    const GPUBufferUsage = (globalThis as any).GPUBufferUsage;

    this.kawaseUniformBuf = device.createBuffer({
      label: 'lg_kawase_ubo',
      size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    this.glassUniformBuf = device.createBuffer({
      label: 'lg_glass_ubo',
      size: this.glassUniformData.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    this.vertexBuf = device.createBuffer({
      label: 'lg_vbo',
      size: this.vertData.byteLength,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
    });
  }

  static async create(
    canvas: HTMLCanvasElement | OffscreenCanvas,
    onDeviceLost?: () => void,
  ): Promise<LiquidGlassWebGPU | null> {
    const gpu = (globalThis.navigator as any)?.gpu;
    if (!gpu) return null;
    try {
      const adapter = await gpu.requestAdapter({ powerPreference: 'high-performance' });
      if (!adapter) return null;
      const device = await adapter.requestDevice();
      const context = canvas.getContext('webgpu') as any;
      if (!context) {
        device.destroy();
        return null;
      }
      const format = gpu.getPreferredCanvasFormat();
      context.configure({
        device,
        format,
        alphaMode: 'premultiplied',
      });
      if (onDeviceLost) {
        device.lost.then(() => onDeviceLost());
      }

      const GPUShaderStage = (globalThis as any).GPUShaderStage;

      const sampler = device.createSampler({
        label: 'lg_linear_clamp',
        addressModeU: 'clamp-to-edge',
        addressModeV: 'clamp-to-edge',
        magFilter: 'linear',
        minFilter: 'linear',
        mipmapFilter: 'linear',
      });

      const blitBgl = device.createBindGroupLayout({
        label: 'lg_blit_bgl',
        entries: [
          { binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
          { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
        ],
      });

      const kawaseBgl = device.createBindGroupLayout({
        label: 'lg_kawase_bgl',
        entries: [
          {
            binding: 0,
            visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
            buffer: { type: 'uniform' },
          },
          { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
          { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
        ],
      });

      const glassBgl = device.createBindGroupLayout({
        label: 'lg_glass_bgl',
        entries: [
          {
            binding: 0,
            visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
            buffer: { type: 'uniform' },
          },
          { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
          { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
          { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
          { binding: 4, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
        ],
      });

      const blitModule = device.createShaderModule({ label: 'lg_blit', code: BLIT_SRC });
      const downModule = device.createShaderModule({ label: 'lg_kawase_down', code: KAWASE_DOWN_SRC });
      const upModule = device.createShaderModule({ label: 'lg_kawase_up', code: KAWASE_UP_SRC });
      const glassModule = device.createShaderModule({ label: 'lg_liquidglass', code: LIQUIDGLASS_SRC });

      const kawaseLayout = device.createPipelineLayout({ bindGroupLayouts: [kawaseBgl] });

      // Compile all 4 GPU pipelines asynchronously in parallel (zero main-thread jank)
      const [blitPipeline, kawaseDownPipeline, kawaseUpPipeline, glassPipeline] = await Promise.all([
        device.createRenderPipelineAsync({
          label: 'lg_blit_pipe',
          layout: device.createPipelineLayout({ bindGroupLayouts: [blitBgl] }),
          vertex: { module: blitModule, entryPoint: 'vs_main' },
          fragment: {
            module: blitModule,
            entryPoint: 'fs_main',
            targets: [{ format }],
          },
        }),
        device.createRenderPipelineAsync({
          label: 'lg_kawase_down_pipe',
          layout: kawaseLayout,
          vertex: { module: downModule, entryPoint: 'vs_main' },
          fragment: {
            module: downModule,
            entryPoint: 'fs_main',
            targets: [{ format: 'rgba8unorm' }],
          },
        }),
        device.createRenderPipelineAsync({
          label: 'lg_kawase_up_pipe',
          layout: kawaseLayout,
          vertex: { module: upModule, entryPoint: 'vs_main' },
          fragment: {
            module: upModule,
            entryPoint: 'fs_main',
            targets: [{ format: 'rgba8unorm' }],
          },
        }),
        device.createRenderPipelineAsync({
          label: 'lg_glass_pipe',
          layout: device.createPipelineLayout({ bindGroupLayouts: [glassBgl] }),
          vertex: {
            module: glassModule,
            entryPoint: 'vs_main',
            buffers: [
              {
                arrayStride: 8,
                stepMode: 'vertex',
                attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x2' }],
              },
            ],
          },
          fragment: {
            module: glassModule,
            entryPoint: 'fs_main',
            targets: [
              {
                format,
                blend: {
                  color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
                  alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
                },
              },
            ],
          },
        }),
      ]);

      return new LiquidGlassWebGPU(
        device,
        context,
        format,
        sampler,
        blitBgl,
        kawaseBgl,
        glassBgl,
        blitPipeline,
        kawaseDownPipeline,
        kawaseUpPipeline,
        glassPipeline,
      );
    } catch {
      return null;
    }
  }

  uploadBackdrop(source: HTMLCanvasElement | OffscreenCanvas | ImageBitmap): void {
    if (this.destroyed) return;
    const w = source.width;
    const h = source.height;
    if (w <= 0 || h <= 0) return;

    const GPUTextureUsage = (globalThis as any).GPUTextureUsage;
    if (!this.backdropTex || this.backdropW !== w || this.backdropH !== h) {
      this.backdropTex?.destroy();
      this.backdropTex = this.device.createTexture({
        label: 'lg_backdrop',
        size: [w, h],
        format: 'rgba8unorm',
        usage:
          GPUTextureUsage.TEXTURE_BINDING |
          GPUTextureUsage.COPY_DST |
          GPUTextureUsage.RENDER_ATTACHMENT,
      });
      this.backdropView = this.backdropTex.createView();
      this.backdropW = w;
      this.backdropH = h;
      this.destroyBlurPool();
    }

    this.device.queue.copyExternalImageToTexture(
      { source },
      { texture: this.backdropTex },
      [w, h],
    );
    this.cachedBlurKey = '';
  }

  private destroyBlurPool(): void {
    for (const lvl of this.blurLevels) lvl.texture.destroy();
    this.blurLevels = [];
    this.blurFull?.texture.destroy();
    this.blurFull = null;
    this.cachedBlurKey = '';
  }

  private ensureBlurPool(iterations: number): void {
    if (this.blurLevels.length === iterations && (iterations === 0 || this.blurFull !== null)) {
      return;
    }
    this.destroyBlurPool();
    if (iterations === 0) return;

    const GPUTextureUsage = (globalThis as any).GPUTextureUsage;
    const makeLevel = (w: number, h: number): BlurLevel => {
      const texture = this.device.createTexture({
        label: 'lg_kawase_level',
        size: [w, h],
        format: 'rgba8unorm',
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
      });
      return { texture, view: texture.createView(), width: w, height: h };
    };

    for (let i = 1; i <= iterations; i++) {
      this.blurLevels.push(makeLevel(Math.max(1, this.backdropW >> i), Math.max(1, this.backdropH >> i)));
    }
    this.blurFull = makeLevel(Math.max(1, this.backdropW), Math.max(1, this.backdropH));
  }

  private runKawaseStep(
    pipeline: any,
    srcView: any,
    dstView: any,
    srcW: number,
    srcH: number,
    offset: number,
  ): void {
    this.kawaseUniformData[0] = 0.5 / Math.max(1, srcW);
    this.kawaseUniformData[1] = 0.5 / Math.max(1, srcH);
    this.kawaseUniformData[2] = offset;
    this.kawaseUniformData[3] = 1.0; // WebGPU TopLeft origin
    this.device.queue.writeBuffer(this.kawaseUniformBuf, 0, this.kawaseUniformData);

    const bg = this.device.createBindGroup({
      layout: this.kawaseBgl,
      entries: [
        { binding: 0, resource: { buffer: this.kawaseUniformBuf } },
        { binding: 1, resource: srcView },
        { binding: 2, resource: this.sampler },
      ],
    });

    const enc = this.device.createCommandEncoder();
    const pass = enc.beginRenderPass({
      colorAttachments: [
        {
          view: dstView,
          loadOp: 'load',
          storeOp: 'store',
        },
      ],
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bg);
    pass.draw(3, 1, 0, 0);
    pass.end();
    this.device.queue.submit([enc.finish()]);
  }

  render(shape: LgShape): void {
    if (this.destroyed || !this.backdropView || this.backdropW === 0 || this.backdropH === 0) return;

    const strength = strengthForFrost(shape.material.frost);
    const step = kawaseForStrength(strength, shape.scale);
    const useBlur = step.iterations > 0;

    if (useBlur) {
      this.ensureBlurPool(step.iterations);
      const blurKey = `${this.backdropW}x${this.backdropH}:${step.iterations}:${step.offset.toFixed(3)}`;
      if (this.cachedBlurKey !== blurKey) {
        const n = this.blurLevels.length;
        for (let i = 0; i < n; i++) {
          const srcV = i === 0 ? this.backdropView : this.blurLevels[i - 1].view;
          const sw = i === 0 ? this.backdropW : this.blurLevels[i - 1].width;
          const sh = i === 0 ? this.backdropH : this.blurLevels[i - 1].height;
          this.runKawaseStep(this.kawaseDownPipeline, srcV, this.blurLevels[i].view, sw, sh, step.offset);
        }
        for (let i = n - 1; i >= 1; i--) {
          const src = this.blurLevels[i];
          const dst = this.blurLevels[i - 1];
          this.runKawaseStep(this.kawaseUpPipeline, src.view, dst.view, src.width, src.height, step.offset);
        }
        if (this.blurFull) {
          const l0 = this.blurLevels[0];
          this.runKawaseStep(this.kawaseUpPipeline, l0.view, this.blurFull.view, l0.width, l0.height, step.offset);
        }
        this.cachedBlurKey = blurKey;
      }
    }

    const blurView = useBlur && this.blurFull ? this.blurFull.view : this.backdropView;
    const blurW = useBlur && this.blurFull ? this.blurFull.width : this.backdropW;
    const blurH = useBlur && this.blurFull ? this.blurFull.height : this.backdropH;

    // Expanded quad vertices for the glass shape + elevation shadow
    const margin = drawMargin(shape.material) * Math.max(0.01, shape.scale);
    const x0 = Math.max(0, shape.x - margin);
    const y0 = Math.max(0, shape.y - margin);
    const x1 = Math.min(this.backdropW, shape.x + shape.width + margin);
    const y1 = Math.min(this.backdropH, shape.y + shape.height + margin);
    this.vertData[0] = x0;
    this.vertData[1] = y0;
    this.vertData[2] = x1;
    this.vertData[3] = y1;
    this.vertData[4] = x0;
    this.vertData[5] = y1;
    this.vertData[6] = x0;
    this.vertData[7] = y0;
    this.vertData[8] = x1;
    this.vertData[9] = y0;
    this.vertData[10] = x1;
    this.vertData[11] = y1;
    this.device.queue.writeBuffer(this.vertexBuf, 0, this.vertData);

    packGlassUniforms(
      this.glassUniformData,
      shape,
      this.backdropW,
      this.backdropH,
      useBlur,
      blurW,
      blurH,
      step.offset,
    );
    this.device.queue.writeBuffer(this.glassUniformBuf, 0, this.glassUniformData);

    const blitBg = this.device.createBindGroup({
      layout: this.blitBgl,
      entries: [
        { binding: 0, resource: this.backdropView },
        { binding: 1, resource: this.sampler },
      ],
    });

    const glassBg = this.device.createBindGroup({
      layout: this.glassBgl,
      entries: [
        { binding: 0, resource: { buffer: this.glassUniformBuf } },
        { binding: 1, resource: this.backdropView },
        { binding: 2, resource: this.sampler },
        { binding: 3, resource: blurView },
        { binding: 4, resource: this.sampler },
      ],
    });

    const targetView = this.context.getCurrentTexture().createView();
    const enc = this.device.createCommandEncoder();
    const pass = enc.beginRenderPass({
      colorAttachments: [
        {
          view: targetView,
          clearValue: { r: 0.004, g: 0.004, b: 0.008, a: 1 },
          loadOp: 'clear',
          storeOp: 'store',
        },
      ],
    });

    // 1. Blit backdrop
    pass.setPipeline(this.blitPipeline);
    pass.setBindGroup(0, blitBg);
    pass.draw(3, 1, 0, 0);

    // 2. Composite Liquid Glass lens
    pass.setPipeline(this.glassPipeline);
    pass.setBindGroup(0, glassBg);
    pass.setVertexBuffer(0, this.vertexBuf);
    pass.draw(6, 1, 0, 0);

    pass.end();
    this.device.queue.submit([enc.finish()]);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.destroyBlurPool();
    this.backdropTex?.destroy();
    this.kawaseUniformBuf?.destroy();
    this.glassUniformBuf?.destroy();
    this.vertexBuf?.destroy();
    this.device?.destroy();
  }
}
