/**
 * Builds the hero's scrubbable footage + its detection track, with free/open-source tools only:
 * ffmpeg (LGPL/GPL) for cutting, grading and encoding; YOLO11n (AGPL-3.0) via ONNX Runtime (MIT)
 * for detection; the site's own IoU tracker + line-crossing gate for counts.
 *
 *   node scripts/make-hero.ts <source-video> [start=18] [duration=14]
 *
 * Source used on the site: "DiagonalCrosswalkYongeDundas.webm" by Raysonho, CC0 1.0,
 * https://commons.wikimedia.org/wiki/File:DiagonalCrosswalkYongeDundas.webm
 *
 * Outputs (public/hero/): crossing.mp4 (graded, scrub-friendly H.264), poster.jpg, detections.json
 */
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import * as ort from '../node_modules/onnxruntime-web/dist/ort.node.min.mjs';
import { INPUT, letterbox, toCHW, decode, nms, COCO } from '../src/lib/vision/yolo.ts';
import { IouTracker, gate } from '../src/lib/vision/tracker.ts';

const [src, startArg = '18', durArg = '14'] = process.argv.slice(2);
if (!src) { console.error('usage: node scripts/make-hero.ts <source-video> [start] [duration]'); process.exit(1); }
const START = Number(startArg), DUR = Number(durArg);
const W = 1280, H = 720, FPS = 24, DET_FPS = 12;
const OUT = 'public/hero';
mkdirSync(OUT, { recursive: true });

// 1) cut + grade + encode. Monochrome grade so the lime overlay is the only colour on screen.
//    -g 6: a keyframe every quarter second keeps mouse-scrubbing smooth without an all-intra file size.
const grade = `scale=${W}:${H}:flags=lanczos,fps=${FPS},hue=s=0,eq=contrast=1.12:brightness=-0.06:gamma=0.92,vignette=PI/5`;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', String(START), '-t', String(DUR), '-i', src, '-an', '-vf', grade,
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-g', '6', '-keyint_min', '6', '-sc_threshold', '0',
  '-movflags', '+faststart', `${OUT}/crossing.mp4`]);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${OUT}/crossing.mp4`, '-frames:v', '1', '-q:v', '4', `${OUT}/poster.jpg`]);
console.log('✓ crossing.mp4 + poster.jpg');

// 2) detection track: letterboxed 640×640 RGB frames straight out of ffmpeg (same letterbox as the site).
const lb = letterbox(W, H);
const pad = `scale=${lb.nw}:${lb.nh},pad=${INPUT}:${INPUT}:${lb.padX}:${lb.padY}:color=0x727272`;
const ff = spawn('ffmpeg', ['-v', 'error', '-i', `${OUT}/crossing.mp4`, '-vf', `fps=${DET_FPS},${pad}`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', 'pipe:1']);
const session = await ort.InferenceSession.create('public/models/yolo11n.onnx');
const FRAME = INPUT * INPUT * 3;
const tracker = new IouTracker();
const p1 = { x: W * 0.06, y: H * 0.74 }, p2 = { x: W * 0.94, y: H * 0.74 }; // counting line across the crossing
let buf = Buffer.alloc(0), counts = { in: 0, out: 0 };
const frames: number[][][] = [], tally: [number, number][] = [];

async function detectFrame(rgb: Buffer) {
  const rgba = new Uint8ClampedArray(INPUT * INPUT * 4);
  for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) { rgba[j] = rgb[i]; rgba[j + 1] = rgb[i + 1]; rgba[j + 2] = rgb[i + 2]; rgba[j + 3] = 255; }
  const out = await session.run({ images: new ort.Tensor('float32', toCHW(rgba), [1, 3, INPUT, INPUT]) });
  const boxes = nms(decode(out.output0.data as Float32Array, lb, W, H)).filter((b) => ['person', 'car', 'bicycle', 'truck', 'bus', 'handbag', 'backpack'].includes(COCO[b.cls]));
  const live = tracker.update(boxes);
  for (const e of gate(live, p1, p2, 0)) e.dir === 1 ? counts.in++ : counts.out++;
  frames.push(live.map((t) => [Math.round(t.box.x1), Math.round(t.box.y1), Math.round(t.box.x2), Math.round(t.box.y2), t.box.cls, Math.round(t.box.score * 100), t.id]));
  tally.push([counts.in, counts.out]);
}

const queue: Buffer[] = [];
ff.stdout.on('data', (d: Buffer) => {
  buf = Buffer.concat([buf, d]);
  while (buf.length >= FRAME) { queue.push(buf.subarray(0, FRAME)); buf = buf.subarray(FRAME); }
});
await new Promise((r) => ff.on('close', r));
const t0 = performance.now();
for (const f of queue) await detectFrame(Buffer.from(f));
const ms = (performance.now() - t0) / queue.length;

writeFileSync(`${OUT}/detections.json`, JSON.stringify({
  source: { title: 'DiagonalCrosswalkYongeDundas.webm', author: 'Raysonho', license: 'CC0 1.0', url: 'https://commons.wikimedia.org/wiki/File:DiagonalCrosswalkYongeDundas.webm', clip: [START, START + DUR] },
  model: 'YOLO11n (ONNX, fp32) + IoU tracker + line gate', conf: 0.25, iou: 0.7,
  width: W, height: H, fps: DET_FPS, line: [p1, p2], classes: COCO,
  // per frame: [x1, y1, x2, y2, classIndex, score%, trackId]
  frames, tally,
}));
const people = frames.map((f) => f.filter((b) => b[4] === 0).length);
console.log(`✓ detections.json — ${frames.length} frames @ ${DET_FPS}fps, ${ms.toFixed(0)}ms/frame, people per frame max ${Math.max(...people)}, final count in ${counts.in} / out ${counts.out}`);
