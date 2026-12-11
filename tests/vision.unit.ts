/** Unit tests for YOLO post-processing + tracker/gate. Run: node tests/vision.unit.ts */
import assert from 'node:assert/strict';
import { letterbox, decode, nms, iou, toHalf, fromHalf, type Box } from '../src/lib/vision/yolo.ts';
import { IouTracker, gate, sideOf } from '../src/lib/vision/tracker.ts';

let n = 0;
const t = (name: string, fn: () => void) => { fn(); n++; console.log(`PASS  ${name}`); };

t('letterbox: 1280x720 → scale 0.5, pad top/bottom 140', () => {
  const lb = letterbox(1280, 720);
  assert.equal(lb.scale, 0.5); assert.equal(lb.nw, 640); assert.equal(lb.nh, 360);
  assert.equal(lb.padX, 0); assert.equal(lb.padY, 140);
});

t('fp16 round-trip within half precision', () => {
  for (const v of [0, 1, -2.5, 0.25, 0.001, 123.4, 639.9]) {
    const back = fromHalf(toHalf(v));
    assert.ok(Math.abs(back - v) <= Math.max(1e-3, Math.abs(v) * 1e-3), `${v} → ${back}`);
  }
});

t('decode maps 640-space boxes back to original image coords', () => {
  const N = 3, out = new Float32Array(84 * N);
  // candidate 0: centre (320, 320) 100x100 in 640-space, class 5 ("bus") score 0.9
  out[0] = 320; out[N] = 320; out[2 * N] = 100; out[3 * N] = 100; out[(4 + 5) * N] = 0.9;
  // candidate 1: below threshold
  out[1] = 100; out[N + 1] = 100; out[2 * N + 1] = 10; out[3 * N + 1] = 10; out[4 * N + 1] = 0.1;
  const lb = letterbox(1280, 720); // scale .5, padY 140
  const b = decode(out, lb, 1280, 720, N);
  assert.equal(b.length, 1);
  assert.equal(b[0].cls, 5);
  assert.deepEqual([b[0].x1, b[0].y1, b[0].x2, b[0].y2].map(Math.round), [540, 260, 740, 460]);
});

t('NMS keeps best of overlapping same-class boxes, keeps other classes', () => {
  const a: Box = { x1: 0, y1: 0, x2: 10, y2: 10, score: 0.9, cls: 0 };
  const b: Box = { x1: 1, y1: 1, x2: 10, y2: 10, score: 0.8, cls: 0 };
  const c: Box = { x1: 1, y1: 1, x2: 10, y2: 10, score: 0.7, cls: 2 };
  const k = nms([b, a, c]);
  assert.equal(k.length, 2); assert.equal(k[0], a); assert.ok(k.includes(c));
  assert.ok(iou(a, b) > 0.7);
});

t('tracker keeps identity across frames and drops stale tracks', () => {
  const tr = new IouTracker();
  const f = (x: number): Box => ({ x1: x, y1: 0, x2: x + 50, y2: 100, score: 0.9, cls: 0 });
  const id = tr.update([f(0)])[0].id;
  assert.equal(tr.update([f(5)])[0].id, id);
  assert.equal(tr.update([f(10)])[0].id, id);
  for (let i = 0; i < 13; i++) tr.update([]);
  assert.equal(tr.tracks.length, 0);
});

t('gate counts a crossing once, with direction, only within the segment', () => {
  const tr = new IouTracker();
  const p1 = { x: 100, y: 0 }, p2 = { x: 100, y: 200 }; // vertical line x=100
  const at = (x: number, y = 50): Box => ({ x1: x - 10, y1: y - 10, x2: x + 10, y2: y + 10, score: 0.9, cls: 0 });
  const ev: number[] = [];
  for (const x of [60, 80, 95, 105, 120, 140]) ev.push(...gate(tr.update([at(x)]), p1, p2).map((e) => e.dir));
  assert.deepEqual(ev, [sideOf(p1, p2, 140, 50) as 1 | -1]);
  // crossing the infinite line *outside* the segment (y = 400) must not count
  const tr2 = new IouTracker(); const ev2: number[] = [];
  for (const x of [60, 80, 95, 105, 120]) ev2.push(...gate(tr2.update([at(x, 400)]), p1, p2).map((e) => e.dir));
  assert.deepEqual(ev2, []);
});

console.log(`\n${n} vision unit tests passed`);
