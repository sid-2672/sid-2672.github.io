import { useCallback, useEffect, useRef, useState } from 'react';
import type { DetectResult, BenchResult } from '../lib/vision/worker';
import { COCO, CONF, IOU } from '../lib/vision/yolo';
import { IouTracker, gate, type Pt, type Track } from '../lib/vision/tracker';

/**
 * Vision Lab — LIVE. YOLO11n runs in a Web Worker on the visitor's device (WebGPU, else WASM).
 * Frames never leave the browser. Model + runtime download only after an explicit click.
 */

type Status = 'idle' | 'loading' | 'ready' | 'error';
type Source = 'sample' | 'upload' | 'webcam';

/* ---- tiny promise wrapper around the worker ---- */
function useWorker() {
  const ref = useRef<Worker | null>(null);
  const pending = useRef(new Map<number, { res: (v: any) => void; rej: (e: Error) => void }>());
  const seq = useRef(0);
  const get = () => {
    if (!ref.current) {
      ref.current = new Worker(new URL('../lib/vision/worker.ts', import.meta.url), { type: 'module' });
      ref.current.onmessage = (e) => {
        const p = pending.current.get(e.data.id);
        if (!p) return;
        pending.current.delete(e.data.id);
        e.data.ok ? p.res(e.data.payload) : p.rej(new Error(e.data.error));
      };
    }
    return ref.current;
  };
  useEffect(() => () => ref.current?.terminate(), []);
  return useCallback(<T,>(msg: Record<string, unknown>, transfer: Transferable[] = []) =>
    new Promise<T>((res, rej) => {
      const id = ++seq.current;
      pending.current.set(id, { res, rej });
      get().postMessage({ ...msg, id }, transfer);
    }), []);
}

const colorFor = (cls: number) => `hsl(${(cls * 47) % 360} 85% 55%)`;
const ms = (v: number) => (v < 10 ? v.toFixed(1) : Math.round(v).toString());

export default function VisionLab() {
  const call = useWorker();
  const [status, setStatus] = useState<Status>('idle');
  const [load, setLoad] = useState<{ backend: string; ms: number } | null>(null);
  const [err, setErr] = useState('');
  const [source, setSource] = useState<Source>('sample');
  const [res, setRes] = useState<DetectResult | null>(null);
  const [tracks, setTracks] = useState<Track[]>([]);
  const [counts, setCounts] = useState({ in: 0, out: 0 });
  const [line, setLine] = useState<{ p1: Pt; p2: Pt } | null>(null);
  const [onlyPeople, setOnlyPeople] = useState(true);
  const [bench, setBench] = useState<BenchResult | null>(null);
  const [benching, setBenching] = useState(false);
  const [camOn, setCamOn] = useState(false);

  const canvas = useRef<HTMLCanvasElement>(null);
  const still = useRef<HTMLImageElement | null>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const tracker = useRef(new IouTracker());
  const busy = useRef(false);
  const raf = useRef(0);
  const lastRes = useRef<DetectResult | null>(null);
  const lineRef = useRef(line);
  const peopleRef = useRef(onlyPeople);
  lineRef.current = line;
  peopleRef.current = onlyPeople;

  /* ---------- drawing ---------- */
  const draw = useCallback((frame: CanvasImageSource | null, r: DetectResult | null, live: Track[] | null) => {
    const c = canvas.current;
    if (!c || !frame) return;
    const w = (frame as HTMLVideoElement).videoWidth || (frame as HTMLImageElement).naturalWidth;
    const h = (frame as HTMLVideoElement).videoHeight || (frame as HTMLImageElement).naturalHeight;
    if (!w || !h) return;
    if (c.width !== w) { c.width = w; c.height = h; }
    const g = c.getContext('2d')!;
    g.drawImage(frame, 0, 0, w, h);
    const lw = Math.max(2, w / 320);
    g.lineWidth = lw;
    g.font = `600 ${Math.max(12, w / 50)}px "Space Mono", monospace`;
    const items = live ? live.map((t) => ({ b: t.box, tag: `#${t.id}` })) : (r?.boxes ?? []).map((b) => ({ b, tag: '' }));
    for (const { b, tag } of items) {
      const col = colorFor(b.cls);
      g.strokeStyle = col;
      g.strokeRect(b.x1, b.y1, b.x2 - b.x1, b.y2 - b.y1);
      const label = `${COCO[b.cls]} ${b.score.toFixed(2)} ${tag}`.trim();
      const tw = g.measureText(label).width + lw * 4;
      const th = Math.max(16, w / 40);
      g.fillStyle = col;
      g.fillRect(b.x1, Math.max(0, b.y1 - th), tw, th);
      g.fillStyle = '#0a0a08';
      g.fillText(label, b.x1 + lw * 2, Math.max(th * 0.78, b.y1 - th * 0.22));
    }
    const L = lineRef.current;
    if (L && live) {
      g.strokeStyle = '#c8f135'; g.lineWidth = lw * 1.5; g.setLineDash([lw * 4, lw * 3]);
      g.beginPath(); g.moveTo(L.p1.x, L.p1.y); g.lineTo(L.p2.x, L.p2.y); g.stroke(); g.setLineDash([]);
    }
  }, []);

  /* ---------- model ---------- */
  const loadModel = async () => {
    setStatus('loading'); setErr('');
    try {
      const r = await call<{ backend: string; ms: number }>({ type: 'load', variant: 'fp32' });
      setLoad(r); setStatus('ready');
    } catch (e) { setErr((e as Error).message); setStatus('error'); }
  };

  const runStill = useCallback(async (img: HTMLImageElement) => {
    still.current = img;
    const bmp = await createImageBitmap(img);
    const r = await call<DetectResult>({ type: 'detect', image: bmp }, [bmp]);
    lastRes.current = r;
    setRes(r);
    draw(img, r, null);
  }, [call, draw]);

  const loadImage = (src: string) => new Promise<HTMLImageElement>((ok, bad) => {
    const img = new Image(); img.onload = () => ok(img); img.onerror = () => bad(new Error('could not read image')); img.src = src;
  });

  /* run on the sample as soon as the model is ready */
  useEffect(() => {
    if (status === 'ready' && source === 'sample') loadImage('/samples/bus.jpg').then(runStill).catch((e) => setErr(e.message));
  }, [status, source, runStill]);

  const onUpload = async (f: File | undefined) => {
    if (!f) return;
    stopCam(); setSource('upload'); setBench(null);
    const url = URL.createObjectURL(f); // local object URL — the file is never uploaded anywhere
    try { await runStill(await loadImage(url)); } catch (e) { setErr((e as Error).message); } finally { URL.revokeObjectURL(url); }
  };

  /* ---------- webcam ---------- */
  const stopCam = () => {
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null; setCamOn(false);
  };
  useEffect(() => () => stopCam(), []);

  const startCam = async () => {
    setErr(''); setBench(null);
    try {
      const coarse = matchMedia('(pointer: coarse)').matches;
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: coarse ? 'environment' : 'user', width: { ideal: 960 } }, audio: false });
      stream.current = s;
      const v = video.current ?? document.createElement('video');
      video.current = v; v.srcObject = s; v.muted = true; v.playsInline = true;
      await v.play();
      tracker.current.reset(); setCounts({ in: 0, out: 0 }); setSource('webcam'); setCamOn(true);
      setLine({ p1: { x: v.videoWidth / 2, y: v.videoHeight * 0.1 }, p2: { x: v.videoWidth / 2, y: v.videoHeight * 0.9 } });
      let live: Track[] = [];
      const tick = () => {
        if (!stream.current) return;
        if (!busy.current && v.readyState >= 2) {
          busy.current = true;
          createImageBitmap(v).then((bmp) => call<DetectResult>({ type: 'detect', image: bmp }, [bmp])).then((r) => {
            lastRes.current = r; setRes(r);
            live = tracker.current.update(r.boxes);
            const L = lineRef.current;
            if (L) {
              const ev = gate(live, L.p1, L.p2, peopleRef.current ? 0 : undefined);
              if (ev.length) setCounts((c) => ({ in: c.in + ev.filter((x) => x.dir === 1).length, out: c.out + ev.filter((x) => x.dir === -1).length }));
            }
            setTracks([...live]);
          }).catch((e) => setErr(e.message)).finally(() => { busy.current = false; });
        }
        draw(v, lastRes.current, live);
        raf.current = requestAnimationFrame(tick);
      };
      tick();
    } catch (e) {
      setErr((e as Error).name === 'NotAllowedError' ? 'Camera permission was declined — upload an image instead.' : (e as Error).message);
      stopCam();
    }
  };

  /* pause the camera loop when the tab is hidden */
  useEffect(() => {
    const on = () => { if (document.hidden && camOn) stopCam(); };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, [camOn]);

  /* ---------- drawing the counting line ---------- */
  const drag = useRef<Pt | null>(null);
  const toImg = (e: React.PointerEvent) => {
    const c = canvas.current!; const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  };
  const onDown = (e: React.PointerEvent) => { if (source !== 'webcam') return; drag.current = toImg(e); (e.target as Element).setPointerCapture(e.pointerId); };
  const onMove = (e: React.PointerEvent) => { if (drag.current) setLine({ p1: drag.current, p2: toImg(e) }); };
  const onUp = () => { if (drag.current) { drag.current = null; tracker.current.tracks.forEach((t) => (t.side = 0)); setCounts({ in: 0, out: 0 }); } };

  /* ---------- benchmark ---------- */
  const runBench = async () => {
    const frame: CanvasImageSource | null = source === 'webcam' ? video.current : still.current;
    if (!frame) return;
    setBenching(true); setBench(null);
    try {
      const bmp = await createImageBitmap(frame as ImageBitmapSource);
      setBench(await call<BenchResult>({ type: 'bench', image: bmp }, [bmp]));
    } catch (e) { setErr((e as Error).message); } finally { setBenching(false); }
  };

  /* ---------- render ---------- */
  const summary = res ? Object.entries(res.boxes.reduce<Record<string, number>>((a, b) => ((a[COCO[b.cls]] = (a[COCO[b.cls]] ?? 0) + 1), a), {}))
    .sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v} ${k}${v > 1 && !k.endsWith('s') ? 's' : ''}`).join(', ') : '';
  const b32 = bench?.result.fp32, b16 = bench?.result.fp16;
  const med = (x: any) => (x && 'median' in x ? x.median as number : null);

  return (
    <div className="vl">
      <div className="lab-head">
        <div className="lab-title" id="vision-h">Vision Lab · YOLO11n in your browser</div>
        <span className="badge live">Live</span>
      </div>

      <div className="lab-body">
        {status !== 'ready' ? (
          <div className="vl-gate">
            <p>This runs a real object detector — <b>YOLO11n</b>, the model family behind his edge pipeline — entirely on <b>your</b> device with ONNX Runtime Web (WebGPU when available, otherwise WebAssembly). Images and camera frames never leave the browser.</p>
            <button className="btn solid" type="button" onClick={loadModel} disabled={status === 'loading'}>
              {status === 'loading' ? 'Loading model…' : 'Load model (~11 MB + ~7 MB runtime)'}
            </button>
            <p className="whatis">Downloaded once, then cached by your browser. Nothing loads until you click.</p>
            {err && <p className="vl-err" role="alert">Couldn't start: {err}</p>}
          </div>
        ) : (
          <>
            <div className="vl-bar">
              <div className="vl-src" role="group" aria-label="Image source">
                <button type="button" aria-pressed={source === 'sample'} onClick={() => { stopCam(); setBench(null); setSource('sample'); }}>Sample image</button>
                <label className="vl-upload" aria-pressed={source === 'upload'}>
                  Upload image<input type="file" accept="image/*" onChange={(e) => onUpload(e.target.files?.[0])} />
                </label>
                <button type="button" aria-pressed={source === 'webcam'} onClick={() => (camOn ? stopCam() : startCam())}>
                  {camOn ? 'Stop camera' : 'Use camera'}
                </button>
              </div>
              <span className="label">backend: <b>{load?.backend}</b> · model loaded in {ms(load?.ms ?? 0)}ms</span>
            </div>

            <div className="vl-stage">
              <canvas ref={canvas} role="img" aria-label={summary ? `Detections: ${summary}` : 'Detection output'}
                onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
                style={{ cursor: source === 'webcam' ? 'crosshair' : 'default', touchAction: source === 'webcam' ? 'none' : 'auto' }} />
              {source === 'webcam' && (
                <div className="vl-counts" aria-live="polite">
                  <span>in <b>{counts.in}</b></span><span>out <b>{counts.out}</b></span><span>tracks <b>{tracks.length}</b></span>
                </div>
              )}
            </div>
            {source === 'webcam' && (
              <div className="vl-gatebar">
                <span className="label">Drag on the video to redraw the counting line.</span>
                <label className="label"><input type="checkbox" checked={onlyPeople} onChange={(e) => setOnlyPeople(e.target.checked)} /> count people only</label>
              </div>
            )}

            {res && (
              <ol className="vl-pipe" aria-label="Pipeline stages with measured timings">
                <li><span className="label">input</span><b>{res.size.w}×{res.size.h}</b></li>
                <li><span className="label">letterbox → tensor</span><b>640×640 · ×{res.scale.toFixed(2)}</b><i>{ms(res.timings.pre)}ms</i></li>
                <li><span className="label">inference · {res.backend} · {res.variant}</span><b>[1,3,640,640] → [1,84,8400]</b><i>{ms(res.timings.infer)}ms</i></li>
                <li><span className="label">decode · conf ≥ {CONF}</span><b>8400 → {res.candidates}</b></li>
                <li><span className="label">NMS · IoU {IOU}</span><b>→ {res.boxes.length} boxes</b><i>{ms(res.timings.post)}ms</i></li>
                {source === 'webcam' && <li><span className="label">IoU tracker → gate</span><b>{tracks.length} tracked</b></li>}
              </ol>
            )}
            <p className="vl-sum" aria-live="polite">{res ? (summary ? `Detected: ${summary}.` : 'Nothing detected above the 0.25 confidence threshold.') : 'Running…'}</p>

            <div className="vl-bench">
              <button type="button" className="btn ghost" onClick={runBench} disabled={benching}>{benching ? 'Benchmarking…' : 'Benchmark fp32 vs fp16 on this frame'}</button>
              {bench && (
                <div className="vl-bres">
                  <span>fp32 <b>{med(b32) !== null ? `${ms(med(b32)!)}ms` : 'failed'}</b></span>
                  <span>fp16 <b>{med(b16) !== null ? `${ms(med(b16)!)}ms` : 'unsupported here'}</b></span>
                  {med(b32) && med(b16) && <span>{med(b16)! < med(b32)! ? `fp16 is ${(med(b32)! / med(b16)!).toFixed(2)}× faster` : `fp16 is ${(med(b16)! / med(b32)!).toFixed(2)}× slower`} on {bench.backend}</span>}
                  <p className="whatis">Inference only, median of 10 runs after 2 warm-ups, measured on your device. Half precision usually pays off on GPUs and often doesn't on CPU/WASM — the point is to measure, not assume. These are <b>your</b> numbers, not his: his 150→90ms OpenVINO result was on edge hardware in production.</p>
                </div>
              )}
            </div>
            {err && <p className="vl-err" role="alert">{err}</p>}
          </>
        )}
      </div>

      <div className="lab-foot">
        <p className="whatis">
          <b>What this is:</b> real inference with YOLO11n (Ultralytics, AGPL-3.0, COCO's 80 classes) using the same thresholds as Ultralytics' defaults, plus a simple IoU tracker and line-crossing counter. <b>What it isn't:</b> his production pipeline — that used BoT-SORT, OpenVINO and RTSP streams on edge hardware; this tracker is deliberately simpler. Sample image: Ultralytics assets.
        </p>
      </div>

      <style>{`
        .vl-gate { display: grid; gap: 14px; justify-items: start; max-width: 70ch; }
        .vl-gate p { font-size: 15px; line-height: 1.7; }
        .vl-bar { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 14px; }
        .vl-bar b { color: var(--signal); font-weight: 400; }
        .vl-src { display: flex; flex-wrap: wrap; gap: 6px; }
        .vl-src button, .vl-upload { border: 1px solid var(--border-strong); background: none; padding: 8px 12px; font: 12px var(--font-mono); color: var(--text-2); cursor: pointer; }
        .vl-src [aria-pressed='true'] { background: var(--signal); border-color: var(--signal); color: var(--on-signal); }
        .vl-upload input { position: absolute; width: 1px; height: 1px; opacity: 0; }
        .vl-upload:focus-within { outline: 2px solid var(--focus-ring); outline-offset: 3px; }
        .vl-stage { position: relative; background: var(--bg); border: 1px solid var(--border); display: grid; place-items: center; min-height: 240px; }
        .vl-stage canvas { max-width: 100%; max-height: 70vh; height: auto; }
        .vl-counts { position: absolute; top: 10px; left: 10px; display: flex; gap: 6px; }
        .vl-counts span { background: rgba(10,10,8,.78); color: #f5f0e8; font: 12px var(--font-mono); padding: 6px 10px; }
        .vl-counts b { color: #c8f135; }
        .vl-gatebar { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; margin-top: 8px; }
        .vl-gatebar input { accent-color: var(--signal); vertical-align: -2px; }
        .vl-pipe { list-style: none; display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 1px; background: var(--border); border: 1px solid var(--border); margin-top: 16px; }
        .vl-pipe li { background: var(--bg); padding: 12px 14px; display: grid; gap: 4px; position: relative; }
        .vl-pipe li b { font: 400 12.5px var(--font-mono); color: var(--ink); }
        .vl-pipe li i { font: 700 12px var(--font-mono); font-style: normal; color: var(--signal); }
        .vl-sum { margin-top: 12px; font-size: 15px; }
        .vl-bench { margin-top: 18px; display: grid; gap: 10px; justify-items: start; }
        .vl-bench .btn { padding: 9px 14px; font-size: 11.5px; }
        .vl-bres { display: flex; flex-wrap: wrap; gap: 8px 18px; font: 13px var(--font-mono); }
        .vl-bres b { color: var(--signal); }
        .vl-bres .whatis { flex-basis: 100%; }
        .vl-err { color: var(--orange); font: 12.5px var(--font-mono); margin-top: 10px; }
      `}</style>
    </div>
  );
}
