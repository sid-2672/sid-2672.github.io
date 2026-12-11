/**
 * Text scramble effects (original implementation).
 *  - scrambleIn: characters resolve left→right out of noise, with a short "lookahead" of random glyphs.
 *  - scrambleHover: on hover/focus the label re-decodes; on leave it snaps back.
 *  - scrambleTo: morph from the current text to a new word (used by the hero watermark).
 * All honour prefers-reduced-motion by rendering the final text immediately.
 */
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+~|}{[]:;?><';
const rnd = () => GLYPHS[(Math.random() * GLYPHS.length) | 0];
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function scrambleIn(el: HTMLElement, text = el.dataset.text ?? el.textContent ?? '', delay = 0, speed = 0.5) {
  el.setAttribute('aria-label', text);
  if (reduce()) { el.textContent = text; return; }
  el.textContent = ' ';
  setTimeout(() => {
    let cursor = 0;
    const id = setInterval(() => {
      cursor += speed;
      let out = '';
      for (let i = 0; i < text.length; i++) {
        if (text[i] === ' ') out += ' ';
        else if (i < cursor) out += text[i];
        else if (i < cursor + 3) out += rnd();
      }
      el.textContent = out || ' ';
      if (cursor >= text.length) { clearInterval(id); el.textContent = text; }
    }, 25);
  }, delay);
}

export function scrambleHover(trigger: HTMLElement, target: HTMLElement = trigger) {
  const original = target.textContent ?? '';
  let id = 0;
  const run = () => {
    if (reduce()) return;
    clearInterval(id);
    let frame = 0;
    id = window.setInterval(() => {
      const revealed = Math.floor(frame / 4);
      target.textContent = [...original].map((c, i) => (c === ' ' || i < revealed ? c : rnd())).join('');
      if (revealed >= original.length) { clearInterval(id); target.textContent = original; }
      frame++;
    }, 25);
  };
  const reset = () => { clearInterval(id); target.textContent = original; };
  trigger.addEventListener('pointerenter', run);
  trigger.addEventListener('focus', run);
  trigger.addEventListener('pointerleave', reset);
  trigger.addEventListener('blur', reset);
}

/** Morph an element's text to `next`; returns a cancel function. */
export function scrambleTo(el: HTMLElement, next: string, frames = 18) {
  if (reduce()) { el.textContent = next; return () => {}; }
  const from = el.textContent ?? '';
  const len = Math.max(from.length, next.length);
  let f = 0;
  const id = setInterval(() => {
    const k = f / frames;
    let out = '';
    for (let i = 0; i < len; i++) {
      const settle = i / len;
      out += k > settle + 0.25 ? (next[i] ?? '') : k > settle ? rnd().toUpperCase() : (from[i] ?? '');
    }
    el.textContent = out;
    if (++f > frames * 1.3) { clearInterval(id); el.textContent = next; }
  }, 28);
  return () => clearInterval(id);
}
