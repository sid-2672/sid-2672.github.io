/**
 * YOLO11 pre/post-processing — pure functions, no DOM, unit-tested in tests/vision.unit.ts.
 * Model I/O (verified): input "images" [1,3,640,640], output "output0" [1,84,8400]
 * = 4 box coords (cx, cy, w, h in 640-space) + 80 COCO class scores, for 8400 candidates.
 * Thresholds match Ultralytics' predict() defaults (conf 0.25, NMS IoU 0.7).
 */

export const INPUT = 640;
export const CONF = 0.25;
export const IOU = 0.7;

export const COCO = [
  'person', 'bicycle', 'car', 'motorcycle', 'airplane', 'bus', 'train', 'truck', 'boat', 'traffic light',
  'fire hydrant', 'stop sign', 'parking meter', 'bench', 'bird', 'cat', 'dog', 'horse', 'sheep', 'cow',
  'elephant', 'bear', 'zebra', 'giraffe', 'backpack', 'umbrella', 'handbag', 'tie', 'suitcase', 'frisbee',
  'skis', 'snowboard', 'sports ball', 'kite', 'baseball bat', 'baseball glove', 'skateboard', 'surfboard', 'tennis racket', 'bottle',
  'wine glass', 'cup', 'fork', 'knife', 'spoon', 'bowl', 'banana', 'apple', 'sandwich', 'orange',
  'broccoli', 'carrot', 'hot dog', 'pizza', 'donut', 'cake', 'chair', 'couch', 'potted plant', 'bed',
  'dining table', 'toilet', 'tv', 'laptop', 'mouse', 'remote', 'keyboard', 'cell phone', 'microwave', 'oven',
  'toaster', 'sink', 'refrigerator', 'book', 'clock', 'vase', 'scissors', 'teddy bear', 'hair drier', 'toothbrush',
];

export interface Box { x1: number; y1: number; x2: number; y2: number; score: number; cls: number }

/** Ultralytics-style letterbox: scale to fit, centre, pad with grey 114. */
export function letterbox(w: number, h: number, size = INPUT) {
  const scale = Math.min(size / w, size / h);
  const nw = Math.round(w * scale), nh = Math.round(h * scale);
  return { scale, nw, nh, padX: (size - nw) / 2, padY: (size - nh) / 2 };
}

/** RGBA pixels of a size×size canvas → CHW float32 in [0,1]. */
export function toCHW(rgba: Uint8ClampedArray, size = INPUT) {
  const n = size * size;
  const out = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    out[i] = rgba[i * 4] / 255;
    out[n + i] = rgba[i * 4 + 1] / 255;
    out[2 * n + i] = rgba[i * 4 + 2] / 255;
  }
  return out;
}

/* ---------- float16 (IEEE 754 half) — the fp16 model's input/output ---------- */
const f32 = new Float32Array(1);
const u32 = new Uint32Array(f32.buffer);
export function toHalf(v: number) {
  f32[0] = v;
  const x = u32[0];
  const sign = (x >>> 16) & 0x8000;
  let exp = ((x >>> 23) & 0xff) - 127 + 15;
  let mant = x & 0x7fffff;
  if (exp <= 0) {
    if (exp < -10) return sign;
    mant = (mant | 0x800000) >> (1 - exp);
    return sign | ((mant + 0x1000) >> 13);
  }
  if (exp >= 31) return sign | 0x7c00;
  const h = sign | (exp << 10) | (mant >> 13);
  return mant & 0x1000 ? h + 1 : h; // round to nearest
}
export function fromHalf(h: number) {
  const s = h & 0x8000 ? -1 : 1;
  const e = (h >> 10) & 0x1f;
  const m = h & 0x3ff;
  if (e === 0) return s * m * 2 ** -24;
  if (e === 31) return m ? NaN : s * Infinity;
  return s * (1 + m / 1024) * 2 ** (e - 15);
}
export function toHalfArray(a: Float32Array) {
  const out = new Uint16Array(a.length);
  for (let i = 0; i < a.length; i++) out[i] = toHalf(a[i]);
  return out;
}

/**
 * Decode [84, N] output (any indexable, values already float) into boxes in ORIGINAL image
 * coordinates. Returns the candidate count above the confidence threshold too (for the pipeline view).
 */
export function decode(out: ArrayLike<number>, lb: ReturnType<typeof letterbox>, imgW: number, imgH: number, n = 8400, conf = CONF) {
  const boxes: Box[] = [];
  for (let i = 0; i < n; i++) {
    let best = 0, cls = -1;
    for (let c = 0; c < 80; c++) {
      const s = out[(4 + c) * n + i];
      if (s > best) { best = s; cls = c; }
    }
    if (best < conf) continue;
    const cx = out[i], cy = out[n + i], w = out[2 * n + i], h = out[3 * n + i];
    const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
    boxes.push({
      x1: clamp((cx - w / 2 - lb.padX) / lb.scale, imgW),
      y1: clamp((cy - h / 2 - lb.padY) / lb.scale, imgH),
      x2: clamp((cx + w / 2 - lb.padX) / lb.scale, imgW),
      y2: clamp((cy + h / 2 - lb.padY) / lb.scale, imgH),
      score: best,
      cls,
    });
  }
  return boxes;
}

export function iou(a: Box, b: Box) {
  const ix = Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1));
  const iy = Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1));
  const inter = ix * iy;
  const ua = (a.x2 - a.x1) * (a.y2 - a.y1) + (b.x2 - b.x1) * (b.y2 - b.y1) - inter;
  return ua > 0 ? inter / ua : 0;
}

/** Class-aware greedy NMS. */
export function nms(boxes: Box[], thr = IOU) {
  const sorted = [...boxes].sort((a, b) => b.score - a.score);
  const keep: Box[] = [];
  for (const b of sorted) if (!keep.some((k) => k.cls === b.cls && iou(k, b) > thr)) keep.push(b);
  return keep;
}
