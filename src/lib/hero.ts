/**
 * Hero: real CC0 street footage + the detection track YOLO11n produced for it (scripts/make-hero.ts).
 * Desktop: plays until the first mouse move, then horizontal mouse movement scrubs the timeline
 * (delta-based, seeks chained on `seeked` so frames aren't dropped). Touch: loops.
 * The overlay draws the precomputed tracks for whichever frame is on screen; the watermark
 * morphs across the four disciplines as the timeline advances.
 */
import { scrambleTo } from './fx/scramble';

interface Track { fps: number; width: number; height: number; frames: number[][][]; tally: [number, number][]; classes: string[]; line: { x: number; y: number }[] }

const WORDS = ['PERCEPTION', 'RETRIEVAL', 'INFERENCE', 'PRODUCTION'];
const SENSITIVITY = 0.8;

export function mountHero(root: HTMLElement) {
  const video = root.querySelector<HTMLVideoElement>('video')!;
  const canvas = root.querySelector<HTMLCanvasElement>('canvas.hero-overlay')!;
  const mark = root.querySelector<HTMLElement>('[data-watermark]')!;
  const hud = {
    people: root.querySelector<HTMLElement>('[data-hud="people"]'),
    tracks: root.querySelector<HTMLElement>('[data-hud="tracks"]'),
    inn: root.querySelector<HTMLElement>('[data-hud="in"]'),
    out: root.querySelector<HTMLElement>('[data-hud="out"]'),
    time: root.querySelector<HTMLElement>('[data-hud="time"]'),
    mode: root.querySelector<HTMLElement>('[data-hud="mode"]'),
  };
  const ctx = canvas.getContext('2d')!;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const small = matchMedia('(max-width: 760px)').matches;

  video.src = small ? video.dataset.sd! : video.dataset.hd!;
  video.muted = true; video.playsInline = true; video.loop = true;

  let track: Track | null = null;
  let wordIdx = 0;
  fetch('/hero/detections.json').then((r) => r.json()).then((d) => { track = d; draw(); }).catch(() => {});

  /* ---------- overlay ---------- */
  function draw() {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(cw * dpr)) { canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cw, ch);
    if (!track) return;
    // object-fit: cover mapping from video pixels → screen
    const s = Math.max(cw / track.width, ch / track.height);
    const ox = (cw - track.width * s) / 2, oy = (ch - track.height * s) / 2;
    const dur = video.duration || track.frames.length / track.fps;
    const fi = Math.min(track.frames.length - 1, Math.max(0, Math.floor((video.currentTime || 0) * track.fps)));
    const boxes = track.frames[fi];

    ctx.lineWidth = 1.25;
    ctx.font = '9.5px "Space Mono", monospace';
    let people = 0;
    for (const [x1, y1, x2, y2, cls, score, id] of boxes) {
      if (![0, 1, 2, 3, 5, 7].includes(cls)) continue; // people + vehicles; skip bags etc. on the overlay
      if (cls === 0) people++;
      const X = ox + x1 * s, Y = oy + y1 * s, W = (x2 - x1) * s, H = (y2 - y1) * s;
      const k = Math.min(10, W / 3, H / 3);
      ctx.strokeStyle = cls === 0 ? '#c8f135' : 'rgba(255,255,255,0.55)';
      ctx.beginPath(); // corner brackets, not full rectangles
      ctx.moveTo(X, Y + k); ctx.lineTo(X, Y); ctx.lineTo(X + k, Y);
      ctx.moveTo(X + W - k, Y); ctx.lineTo(X + W, Y); ctx.lineTo(X + W, Y + k);
      ctx.moveTo(X + W, Y + H - k); ctx.lineTo(X + W, Y + H); ctx.lineTo(X + W - k, Y + H);
      ctx.moveTo(X + k, Y + H); ctx.lineTo(X, Y + H); ctx.lineTo(X, Y + H - k);
      ctx.stroke();
      if (W > 58) {
        ctx.fillStyle = cls === 0 ? '#c8f135' : 'rgba(255,255,255,0.7)';
        ctx.fillText(`${track.classes[cls]} ${score} #${id}`, X + 2, Y - 4);
      }
    }
    const [a, b] = track.line;
    ctx.setLineDash([6, 6]); ctx.strokeStyle = 'rgba(200,241,53,0.7)';
    ctx.beginPath(); ctx.moveTo(ox + a.x * s, oy + a.y * s); ctx.lineTo(ox + b.x * s, oy + b.y * s); ctx.stroke();
    ctx.setLineDash([]);

    const [inn, out] = track.tally[fi];
    if (hud.people) hud.people.textContent = String(people);
    if (hud.tracks) hud.tracks.textContent = String(boxes.length);
    if (hud.inn) hud.inn.textContent = String(inn);
    if (hud.out) hud.out.textContent = String(out);
    if (hud.time) hud.time.textContent = `${(video.currentTime || 0).toFixed(2)}s / ${dur.toFixed(1)}s · frame ${fi + 1}/${track.frames.length}`;

    const w = Math.min(WORDS.length - 1, Math.floor(((video.currentTime || 0) / dur) * WORDS.length));
    if (w !== wordIdx) { wordIdx = w; scrambleTo(mark, WORDS[w]); }
  }

  let raf = 0;
  const loop = () => { draw(); raf = requestAnimationFrame(loop); };
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); if (!scrubbing && !reduce) video.play().catch(() => {}); }
    else { cancelAnimationFrame(raf); video.pause(); }
  });
  io.observe(root);
  addEventListener('resize', draw);

  /* ---------- scrub ---------- */
  let scrubbing = false, lastX: number | null = null, target = 0, seeking = false;
  const seek = () => {
    if (seeking) return;
    const t = Math.min(Math.max(target, 0), (video.duration || 0) - 0.04);
    if (Math.abs(video.currentTime - t) < 0.01) return;
    seeking = true;
    video.currentTime = t;
  };
  video.addEventListener('seeked', () => { seeking = false; seek(); draw(); });

  if (reduce) {
    video.preload = 'metadata';
    if (hud.mode) hud.mode.textContent = 'paused · reduced motion';
  } else if (fine) {
    root.addEventListener('pointermove', (e) => {
      if (!video.duration) return;
      if (!scrubbing) {
        scrubbing = true; video.pause(); target = video.currentTime;
        if (hud.mode) hud.mode.textContent = 'scrubbing · move the mouse ⟷';
      }
      if (lastX !== null) {
        target += ((e.clientX - lastX) / innerWidth) * video.duration * SENSITIVITY;
        target = Math.min(Math.max(target, 0), video.duration - 0.04);
        seek();
      }
      lastX = e.clientX;
    });
    root.addEventListener('pointerleave', () => { lastX = null; });
    video.play().catch(() => {});
  } else {
    video.play().catch(() => {});
    if (hud.mode) hud.mode.textContent = 'playing · loop';
  }
}
