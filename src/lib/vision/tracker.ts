/**
 * Minimal IoU tracker + line-crossing gate — a browser re-implementation of the
 * *idea* behind Siddharth's people counter (directional counts from persistent
 * track identities, not per-frame detections). Not his production code, and far
 * simpler than BoT-SORT: no motion model, no appearance features.
 */
import { iou, type Box } from './yolo.ts';

export interface Track { id: number; box: Box; hits: number; missed: number; cx: number; cy: number; side: number }
export type Pt = { x: number; y: number };

const MATCH_IOU = 0.3;
const MAX_MISSED = 12;

export class IouTracker {
  tracks: Track[] = [];
  private next = 1;

  update(dets: Box[]) {
    const unmatched = new Set(dets.map((_, i) => i));
    // greedy: highest-IoU pairs first, same class only
    const pairs: [number, number, number][] = [];
    this.tracks.forEach((t, ti) => dets.forEach((d, di) => {
      if (t.box.cls !== d.cls) return;
      const v = iou(t.box, d);
      if (v >= MATCH_IOU) pairs.push([v, ti, di]);
    }));
    pairs.sort((a, b) => b[0] - a[0]);
    const usedT = new Set<number>();
    for (const [, ti, di] of pairs) {
      if (usedT.has(ti) || !unmatched.has(di)) continue;
      usedT.add(ti); unmatched.delete(di);
      const t = this.tracks[ti];
      t.box = dets[di]; t.hits++; t.missed = 0;
      t.cx = (dets[di].x1 + dets[di].x2) / 2; t.cy = (dets[di].y1 + dets[di].y2) / 2;
    }
    this.tracks.forEach((t, ti) => { if (!usedT.has(ti)) t.missed++; });
    this.tracks = this.tracks.filter((t) => t.missed <= MAX_MISSED);
    for (const di of unmatched) {
      const d = dets[di];
      this.tracks.push({ id: this.next++, box: d, hits: 1, missed: 0, cx: (d.x1 + d.x2) / 2, cy: (d.y1 + d.y2) / 2, side: 0 });
    }
    return this.tracks.filter((t) => t.missed === 0);
  }

  reset() { this.tracks = []; this.next = 1; }
}

/** Which side of the directed line p1→p2 a point is on: +1, -1, or 0 (on the line). */
export function sideOf(p1: Pt, p2: Pt, x: number, y: number) {
  const v = (p2.x - p1.x) * (y - p1.y) - (p2.y - p1.y) * (x - p1.x);
  return v > 0 ? 1 : v < 0 ? -1 : 0;
}

/** Is the projection of (x,y) onto the line within the segment (so passing *beside* it doesn't count)? */
function withinSegment(p1: Pt, p2: Pt, x: number, y: number) {
  const dx = p2.x - p1.x, dy = p2.y - p1.y;
  const t = ((x - p1.x) * dx + (y - p1.y) * dy) / (dx * dx + dy * dy || 1);
  return t >= 0 && t <= 1;
}

/** Updates each track's side; returns crossings this frame as +1 ("in") / -1 ("out") per track id. */
export function gate(tracks: Track[], p1: Pt, p2: Pt, cls?: number) {
  const events: { id: number; dir: 1 | -1 }[] = [];
  for (const t of tracks) {
    if (cls !== undefined && t.box.cls !== cls) continue;
    const s = sideOf(p1, p2, t.cx, t.cy);
    if (s === 0) continue;
    if (t.side !== 0 && s !== t.side && withinSegment(p1, p2, t.cx, t.cy)) events.push({ id: t.id, dir: s > 0 ? 1 : -1 });
    t.side = s;
  }
  return events;
}
