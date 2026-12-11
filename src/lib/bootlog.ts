/** Appends a line to the hero boot log. Only ever called with values measured on this page load. */
export function bootLog(label: string, value: string, ok = true) {
  const el = document.getElementById('bootlog');
  if (!el) return;
  const line = document.createElement('div');
  const pad = label.padEnd(22, '.');
  line.innerHTML = `<span class="${ok ? 'ok' : ''}">${ok ? '✓' : '·'}</span> ${pad} <span class="v"></span>`;
  (line.querySelector('.v') as HTMLElement).textContent = value;
  el.appendChild(line);
}
