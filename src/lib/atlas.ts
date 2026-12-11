/**
 * The Latent Atlas (vanilla — keeps React off the critical path).
 * Every dot is a real passage from this site positioned by a build-time
 * layout of TF-IDF similarity (PCA seed + force layout on the k-NN graph); every line is a measured nearest-neighbour
 * similarity. The assistant lights up what it retrieves. Redraws only on change.
 */
import { loadKB, type HighlightDetail } from './kbClient';
import type { KB } from './kb';

const CHAPTER_VAR: Record<string, string> = {
  retrieve: '--sky', perceive: '--orange', reason: '--pink', speak: '--lime', questions: '--lime',
  ship: '--ink', boot: '--lime', about: '--muted', logs: '--muted', handshake: '--muted',
};

export function mountAtlas(root: HTMLElement) {
  const stage = root.querySelector<HTMLElement>('.atlas-stage')!;
  const canvas = stage.querySelector('canvas')!;
  const tip = stage.querySelector<HTMLElement>('.atlas-tip')!;
  const summary = root.querySelector<HTMLElement>('[data-atlas-summary]');
  const ctx = canvas.getContext('2d')!;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let kb: KB | null = null;
  let hover = -1;
  let lit = new Set<string>();
  let t = reduce ? 1 : 0;

  const size = () => stage.getBoundingClientRect();
  const toScreen = (x: number, y: number, w: number, h: number) => {
    const pad = 26, s = Math.min(w, h) / 2 - pad;
    return [w / 2 + x * s, h / 2 - y * s] as const;
  };

  function draw() {
    if (!kb) return;
    const { width: w, height: h } = size();
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const css = getComputedStyle(document.documentElement);
    const col = (ch: string) => css.getPropertyValue(CHAPTER_VAR[ch] ?? '--muted').trim();
    const border = css.getPropertyValue('--border-strong').trim();
    const e = 1 - Math.pow(1 - t, 3);
    const anyLit = lit.size > 0;
    const pos = kb.chunks.map((p) => toScreen(p.x * e, p.y * e, w, h));

    ctx.lineWidth = 1;
    for (const [a, b, s] of kb.edges) {
      const on = lit.has(kb.chunks[a].id) && lit.has(kb.chunks[b].id);
      ctx.strokeStyle = on ? col('boot') : border;
      ctx.globalAlpha = (on ? 0.9 : anyLit ? 0.12 : 0.25 + s * 0.6) * e;
      ctx.beginPath(); ctx.moveTo(pos[a][0], pos[a][1]); ctx.lineTo(pos[b][0], pos[b][1]); ctx.stroke();
    }

    if (anyLit) {
      const [qx, qy] = [w / 2, h / 2];
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = col('boot');
      ctx.globalAlpha = 0.6;
      kb.chunks.forEach((p, i) => {
        if (!lit.has(p.id)) return;
        ctx.beginPath(); ctx.moveTo(qx, qy); ctx.lineTo(pos[i][0], pos[i][1]); ctx.stroke();
      });
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      ctx.fillStyle = col('boot');
      ctx.beginPath(); ctx.arc(qx, qy, 4, 0, Math.PI * 2); ctx.fill();
      ctx.font = '10px "Space Mono", monospace';
      ctx.fillText('your query', qx + 8, qy - 8);
    }

    kb.chunks.forEach((p, i) => {
      const isLit = lit.has(p.id), isHover = hover === i;
      const r = isLit ? 5.5 : isHover ? 5 : p.id.endsWith(':summary') ? 4 : 2.6;
      ctx.globalAlpha = (anyLit && !isLit ? 0.25 : 0.95) * e;
      ctx.fillStyle = col(p.chapter);
      ctx.beginPath(); ctx.arc(pos[i][0], pos[i][1], r, 0, Math.PI * 2); ctx.fill();
      if (isLit || isHover) {
        ctx.globalAlpha = 0.4;
        ctx.strokeStyle = col(p.chapter);
        ctx.beginPath(); ctx.arc(pos[i][0], pos[i][1], r + 5, 0, Math.PI * 2); ctx.stroke();
      }
    });
    ctx.globalAlpha = 1;
  }

  function nearest(clientX: number, clientY: number) {
    if (!kb) return -1;
    const r = size();
    const mx = clientX - r.left, my = clientY - r.top;
    let best = -1, bd = 16 * 16;
    kb.chunks.forEach((p, i) => {
      const [x, y] = toScreen(p.x, p.y, r.width, r.height);
      const d = (x - mx) ** 2 + (y - my) ** 2;
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  function showTip(i: number, clientX: number, clientY: number) {
    if (!kb || i < 0) { tip.hidden = true; return; }
    const p = kb.chunks[i];
    const r = size();
    tip.querySelector('.label')!.textContent = p.source;
    tip.querySelector('strong')!.textContent = p.title;
    tip.querySelector('p')!.textContent = p.text.length > 160 ? `${p.text.slice(0, 160)}…` : p.text;
    tip.style.left = `${Math.max(0, Math.min(clientX - r.left + 14, r.width - 262))}px`;
    tip.style.top = `${Math.min(clientY - r.top + 14, r.height - 40)}px`;
    tip.hidden = false;
  }

  stage.addEventListener('pointermove', (e) => {
    const i = nearest(e.clientX, e.clientY);
    stage.style.cursor = i >= 0 ? 'pointer' : 'default';
    if (i !== hover) { hover = i; draw(); }
    showTip(i, e.clientX, e.clientY);
  });
  stage.addEventListener('pointerleave', () => { hover = -1; tip.hidden = true; draw(); });
  stage.addEventListener('click', (e) => {
    const i = nearest(e.clientX, e.clientY);
    if (!kb || i < 0) return;
    const url = kb.chunks[i].url;
    if (url.startsWith('#')) document.querySelector(url)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    else window.open(url, '_blank', 'noopener');
  });

  window.addEventListener('kb:highlight', (e) => { lit = new Set((e as CustomEvent<HighlightDetail>).detail.ids); draw(); });
  window.addEventListener('themechange', draw);
  new ResizeObserver(draw).observe(stage);

  loadKB()
    .then((data) => {
      kb = data;
      const kinds = new Set(data.chunks.map((c) => c.source)).size;
      if (summary) summary.textContent = `${data.chunks.length} passages from ${kinds} kinds of source on this page`;
      canvas.setAttribute('aria-label', `Map of ${data.chunks.length} passages from this site, clustered by shared vocabulary.`);
      if (t >= 1) return draw();
      const t0 = performance.now();
      const step = (now: number) => { t = Math.min(1, (now - t0) / 900); draw(); if (t < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
      setTimeout(() => { if (t < 1) { t = 1; draw(); } }, 1500); // rAF is paused in background tabs / some renderers
    })
    .catch(() => { stage.insertAdjacentHTML('beforeend', '<p class="atlas-err">Couldn’t load the knowledge map. Everything else works without it.</p>'); });
}
