/// <reference lib="webworker" />
/**
 * Vision inference worker. Everything happens on the visitor's device:
 * frames arrive as ImageBitmaps, are letterboxed on an OffscreenCanvas,
 * run through YOLO11n with ONNX Runtime Web (WebGPU if available, else WASM),
 * and only box coordinates go back to the page. Nothing is sent over the network.
 */
import * as ort from 'onnxruntime-web/webgpu';
declare const ORT_VERSION: string;
import { INPUT, letterbox, toCHW, toHalfArray, fromHalf, decode, nms, type Box } from './yolo.ts';

// Runtime (~30 MB raw, ~7 MB compressed) from jsDelivr, which serves it compressed and cached;
// version pinned to the installed package. Falls back to the self-hosted copy in /ort/ if the CDN fails.
const CDN = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;
ort.env.wasm.wasmPaths = CDN;
// GitHub Pages can't send COOP/COEP headers, so no SharedArrayBuffer → single-threaded WASM.
ort.env.wasm.numThreads = 1;

type Variant = 'fp32' | 'fp16';
const FILES: Record<Variant, string> = { fp32: '/models/yolo11n.onnx', fp16: '/models/yolo11n_fp16.onnx' };
const sessions: Partial<Record<Variant, ort.InferenceSession>> = {};
let backend: 'webgpu' | 'wasm' = 'wasm';

const canvas = new OffscreenCanvas(INPUT, INPUT);
const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

async function load(v: Variant) {
  if (sessions[v]) return { backend, ms: 0, cached: true };
  const t0 = performance.now();
  const hasGPU = 'gpu' in navigator && !!(await (navigator as any).gpu?.requestAdapter?.().catch(() => null));
  const create = (ep: 'webgpu' | 'wasm') => ort.InferenceSession.create(FILES[v], { executionProviders: [ep], graphOptimizationLevel: 'all' });
  const tryEP = async (ep: 'webgpu' | 'wasm') => {
    try { return await create(ep); }
    catch (e) {
      if (ort.env.wasm.wasmPaths !== CDN) throw e;
      ort.env.wasm.wasmPaths = '/ort/'; // CDN unreachable → self-hosted runtime
      return create(ep);
    }
  };
  if (hasGPU) {
    try { sessions[v] = await tryEP('webgpu'); backend = 'webgpu'; }
    catch { sessions[v] = await tryEP('wasm'); backend = 'wasm'; }
  } else {
    sessions[v] = await tryEP('wasm'); backend = 'wasm';
  }
  return { backend, ms: performance.now() - t0, cached: false };
}

function preprocess(img: ImageBitmap) {
  const lb = letterbox(img.width, img.height);
  ctx.fillStyle = 'rgb(114,114,114)';
  ctx.fillRect(0, 0, INPUT, INPUT);
  ctx.drawImage(img, lb.padX, lb.padY, lb.nw, lb.nh);
  return { lb, chw: toCHW(ctx.getImageData(0, 0, INPUT, INPUT).data) };
}

function tensorFor(v: Variant, chw: Float32Array) {
  return v === 'fp16'
    ? new ort.Tensor('float16', toHalfArray(chw), [1, 3, INPUT, INPUT])
    : new ort.Tensor('float32', chw, [1, 3, INPUT, INPUT]);
}

/** Output as plain numbers regardless of precision. */
function outputValues(t: ort.Tensor): ArrayLike<number> {
  if (t.type !== 'float16') return t.data as Float32Array;
  const raw = t.data as Uint16Array | Float32Array;
  if (raw instanceof Float32Array) return raw; // runtimes that already expose Float16Array-like floats
  const out = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = fromHalf(raw[i]);
  return out;
}

async function detect(v: Variant, img: ImageBitmap) {
  const s = sessions[v];
  if (!s) throw new Error('model not loaded');
  const t0 = performance.now();
  const { lb, chw } = preprocess(img);
  const t1 = performance.now();
  const res = await s.run({ images: tensorFor(v, chw) });
  const t2 = performance.now();
  const raw = decode(outputValues(res.output0), lb, img.width, img.height);
  const boxes = nms(raw);
  const t3 = performance.now();
  const size = { w: img.width, h: img.height };
  img.close();
  return { boxes, candidates: raw.length, size, scale: lb.scale, timings: { pre: t1 - t0, infer: t2 - t1, post: t3 - t2 }, backend, variant: v };
}

/** Inference-only timing on one already-preprocessed frame: median of `runs` after warm-up. */
async function bench(img: ImageBitmap, runs = 10) {
  const { chw } = preprocess(img);
  img.close();
  const result: Partial<Record<Variant, { median: number; runs: number[] } | { error: string }>> = {};
  for (const v of ['fp32', 'fp16'] as Variant[]) {
    try {
      await load(v);
      const s = sessions[v]!;
      const feed = { images: tensorFor(v, chw) };
      for (let i = 0; i < 2; i++) await s.run(feed); // warm-up (shader compile / JIT)
      const times: number[] = [];
      for (let i = 0; i < runs; i++) { const t = performance.now(); await s.run(feed); times.push(performance.now() - t); }
      const sorted = [...times].sort((a, b) => a - b);
      result[v] = { median: sorted[Math.floor(sorted.length / 2)], runs: times };
    } catch (e) {
      result[v] = { error: (e as Error).message?.slice(0, 160) ?? 'failed' };
    }
  }
  return { result, backend };
}

self.onmessage = async (e: MessageEvent) => {
  const { id, type } = e.data;
  try {
    let payload: unknown;
    if (type === 'load') payload = await load(e.data.variant ?? 'fp32');
    else if (type === 'detect') payload = await detect(e.data.variant ?? 'fp32', e.data.image);
    else if (type === 'bench') payload = await bench(e.data.image);
    (self as any).postMessage({ id, ok: true, payload });
  } catch (err) {
    (self as any).postMessage({ id, ok: false, error: (err as Error).message ?? String(err) });
  }
};

export type DetectResult = Awaited<ReturnType<typeof detect>>;
export type BenchResult = Awaited<ReturnType<typeof bench>>;
export type { Box };
