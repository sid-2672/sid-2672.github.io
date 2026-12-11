/**
 * Page chrome — vanilla, no framework. Ported from the original script.js
 * (disclosures, Konami) plus the new
 * request rail, boot log, telemetry and "ask about this" plumbing.
 */
import { bootLog } from './bootlog';
import { scrambleHover, scrambleIn } from './fx/scramble';
import { mountField, type Preset } from './fx/field';
import { mountHero } from './hero';

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];


export function initChrome() {
  progress();
  menu();
  fx();
  reveal();
  disclosures();
  spotlight();
  konami();
  stackHighlight();
  askPlumbing();
  bootSequence();
  telemetry();
}

/* ---------------- scroll progress + current chapter ---------------- */
function progress() {
  const strip = $('#strip-fill');
  const sections = $$<HTMLElement>('main > section[id]');
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => { if (e.isIntersecting) document.body.dataset.chapter = (e.target as HTMLElement).dataset.chapter ?? ''; }),
    { rootMargin: '-45% 0px -50% 0px' },
  );
  sections.forEach((s) => io.observe(s));
  let ticking = false;
  const update = () => {
    ticking = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    if (strip) strip.style.width = `${max > 0 ? Math.min(100, (scrollY / max) * 100) : 0}%`;
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}

/* ---------------- expanding pill menu ---------------- */
function menu() {
  const pill = $('.pill-menu');
  const btn = $<HTMLButtonElement>('.pill-burger');
  if (!pill || !btn) return;
  const links = $$<HTMLAnchorElement>('.pill-links a');
  const set = (open: boolean) => {
    pill.dataset.open = String(open);
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    links.forEach((a) => (a.tabIndex = open ? 0 : -1));
  };
  btn.addEventListener('click', () => set(pill.dataset.open !== 'true'));
  links.forEach((a) => a.addEventListener('click', () => set(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && pill.dataset.open === 'true') { set(false); btn.focus(); } });
  document.addEventListener('click', (e) => { if (pill.dataset.open === 'true' && !pill.contains(e.target as Node)) set(false); });
}

/* ---------------- motion: hover scramble, scramble-in headings, shader fields, hero ---------------- */
function fx() {
  $$<HTMLElement>('[data-scramble]').forEach((el) => scrambleHover(el.closest('a, button') ?? el, el));
  const ins = $$<HTMLElement>('[data-scramble-in]');
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (!e.isIntersecting) return;
    const el = e.target as HTMLElement;
    scrambleIn(el, el.dataset.text, Number(el.dataset.delay ?? 0));
    io.unobserve(el);
  }), { threshold: 0.3 });
  ins.forEach((el) => { el.dataset.text ??= el.textContent ?? ''; io.observe(el); });
  $$<HTMLCanvasElement>('canvas[data-field]').forEach((c) => mountField(c, c.dataset.field as Preset));
  const hero = $('[data-hero]');
  if (hero) mountHero(hero);
  tilt();
}

/* 3D-tilted manifesto: translateY follows (spring-smoothed) scroll progress through its section. */
function tilt() {
  const box = $('[data-tilt]');
  if (!box) return;
  const sec = box.closest('section')!;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { box.style.opacity = '1'; return; }
  let cur = 0, raf = 0, active = false;
  const step = () => {
    const r = sec.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
    cur += (p - cur) * 0.06; // heavy, smoothed follow of scroll progress (no overshoot)
    const y = 60 + (-120 - 60) * cur;
    const o = Math.min(1, Math.max(0, (cur - 0.3) / 0.2));
    box.style.transform = `rotateX(24deg) translateY(${y.toFixed(1)}px) translateZ(15px)`;
    box.style.opacity = o.toFixed(3);
    if (active) raf = requestAnimationFrame(step);
  };
  new IntersectionObserver(([e]) => { active = e.isIntersecting; cancelAnimationFrame(raf); if (active) raf = requestAnimationFrame(step); }, { rootMargin: '200px' }).observe(sec);
}

/* ---------------- reveal ---------------- */
function reveal() {
  const els = $$('.reveal');
  if (reduceMotion() || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
  els.forEach((e) => io.observe(e));
}

/* ---------------- disclosures ---------------- */
function disclosures() {
  $$<HTMLButtonElement>('.depth-toggle').forEach((btn) => {
    const panel = document.getElementById(btn.getAttribute('aria-controls')!);
    btn.addEventListener('click', () => {
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      panel?.classList.toggle('open', open);
    });
  });
}

/* ---------------- dossier spotlight ---------------- */
function spotlight() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  $$('.dossier').forEach((el) =>
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    }),
  );
}

/* ---------------- konami ---------------- */
function konami() {
  const dlg = $<HTMLDialogElement>('#egg')!;
  const seq = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let i = 0;
  let last: Element | null = null;
  addEventListener('keydown', (e) => {
    if (dlg.open) return;
    const t = e.target as HTMLElement;
    if (t.matches('input, textarea, [contenteditable]')) return;
    i = e.key === seq[i] ? i + 1 : e.key === seq[0] ? 1 : 0;
    if (i === seq.length) { i = 0; last = document.activeElement; dlg.showModal(); }
  });
  $$('[data-close]', dlg).forEach((b) => b.addEventListener('click', () => dlg.close()));
  dlg.addEventListener('close', () => (last as HTMLElement | null)?.focus?.());
}

/* ---------------- stack: where was this tool actually used? ---------------- */
function stackHighlight() {
  const note = $('#stack-note');
  let active: HTMLButtonElement | null = null;
  const clear = () => {
    $$('.hl-source').forEach((e) => e.classList.remove('hl-source'));
    active?.setAttribute('aria-pressed', 'false');
    active = null;
    if (note) note.textContent = '';
  };
  // the logo loop (StackStrip) links here: jump to the stack grid and light up where that tool was used
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[data-stack]');
    if (!a) return;
    const btn = document.querySelector<HTMLButtonElement>(`.stack-item[data-name="${CSS.escape(a.dataset.stack!)}"]`);
    if (!btn || btn.dataset.count === '0') return; // no project link — default jump to #ship
    e.preventDefault();
    if (btn.getAttribute('aria-pressed') !== 'true') btn.click();
    document.querySelector('.stack')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  });
  $$<HTMLButtonElement>('.stack-item').forEach((btn) => {
    if (btn.dataset.count === '0') return;
    btn.addEventListener('click', () => {
      const was = active === btn;
      clear();
      if (was) return;
      active = btn;
      btn.setAttribute('aria-pressed', 'true');
      const where = (btn.dataset.where ?? '').split(',').filter(Boolean);
      const names: string[] = [];
      where.forEach((w) => {
        const el = document.querySelector<HTMLElement>(`[data-source="${w}"]`);
        if (el) { el.classList.add('hl-source'); names.push(el.dataset.sourceName ?? w); }
      });
      if (note) note.textContent = `${btn.dataset.name} → used in: ${names.join(' · ')}`;
    });
  });
}

/* ---------------- "ask" plumbing: hero box + "ask about this" buttons → assistant island ---------------- */
function askPlumbing() {
  const send = (q: string) => {
    (window as any).__pendingAsk = q;
    window.dispatchEvent(new CustomEvent('assistant:ask', { detail: q }));
    document.getElementById('assistant')?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
  };
  $<HTMLFormElement>('#hero-ask')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $<HTMLInputElement>('#hero-ask-input')!;
    const q = input.value.trim();
    if (q) send(q);
  });
  $$<HTMLButtonElement>('[data-ask]').forEach((b) => b.addEventListener('click', () => send(b.dataset.ask!)));
}

/* ---------------- boot log: real numbers from this page load ---------------- */
function bootSequence() {
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (nav) bootLog('html parsed', `${Math.round(nav.domInteractive)}ms`);
  document.fonts?.ready.then(() => bootLog('fonts ready', `${Math.round(performance.now())}ms`));
}

/* ---------------- footer telemetry: TTFB / LCP / JS weight, measured here ---------------- */
function telemetry() {
  const out = $('#perf');
  if (!out) return;
  let lcp = 0;
  try {
    new PerformanceObserver((list) => {
      const e = list.getEntries().at(-1);
      if (e) lcp = e.startTime;
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch {}
  const render = () => {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const js = (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
      .filter((r) => r.initiatorType === 'script' || r.name.endsWith('.js'))
      .reduce((a, r) => a + (r.transferSize || r.encodedBodySize || 0), 0);
    const parts = [
      nav ? `TTFB <b>${Math.round(nav.responseStart)}ms</b>` : '',
      lcp ? `LCP <b>${Math.round(lcp)}ms</b>` : '',
      `JS so far <b>${(js / 1024).toFixed(1)}KB</b>`,
    ].filter(Boolean);
    out.innerHTML = parts.join(' · ');
  };
  // LCP is final after the first interaction; islands load lazily, so re-measure on later visits to the footer.
  addEventListener('load', () => setTimeout(render, 600));
  addEventListener('scroll', render, { passive: true, once: true });
  new IntersectionObserver((e) => e[0].isIntersecting && render()).observe(out);
}
