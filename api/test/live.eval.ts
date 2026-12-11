/**
 * Evaluate the DEPLOYED API with the real models.
 *   node api/test/live.eval.ts https://sid-portfolio-ask.<subdomain>.workers.dev
 * Sends Origin: https://sid-2672.github.io. Checks retrieval (same expectations as the keyword eval),
 * refusals, and the post-generation warnings (uncited answers, numbers not in the sources).
 * Rate limit is 10/min/IP, so it paces itself (~6.5 s per question → ~5 minutes).
 */
import { answerable, unanswerable, STRICT } from '../../tests/questions.ts';

const API = process.argv[2];
if (!API) { console.error('usage: node api/test/live.eval.ts <api-url>'); process.exit(1); }
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function ask(q: string) {
  const r = await fetch(`${API}/ask`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://sid-2672.github.io' }, body: JSON.stringify({ q, mode: 'anything' }) });
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${await r.text()}`);
  const out = { hits: [] as any[], answer: '', warnings: [] as string[], refusal: '' as string, error: '' };
  for (const block of (await r.text()).split('\n\n').filter(Boolean)) {
    const ev = /^event: (.+)$/m.exec(block)?.[1]; const data = JSON.parse(/^data: (.*)$/m.exec(block)?.[1] ?? 'null');
    if (ev === 'retrieval') out.hits = data.hits;
    else if (ev === 'token') out.answer += data;
    else if (ev === 'warning') out.warnings.push(data);
    else if (ev === 'refusal') out.refusal = data;
    else if (ev === 'error') out.error = data;
  }
  return out;
}

let pass = 0, fail = 0, warned = 0;
for (const [q, want] of answerable) {
  const r = await ask(q);
  const ok = !r.error && r.hits.some((h) => want.some((w) => h.id.startsWith(w)));
  ok ? pass++ : fail++;
  if (r.warnings.length) warned++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${q}\n      → ${r.hits.map((h) => h.id).join(', ') || '(none)'}${r.refusal ? `  · refused: ${r.refusal}` : ''}${r.warnings.length ? `\n      ⚠ ${r.warnings.join(' | ')}` : ''}\n      “${r.answer.trim().slice(0, 220)}”`);
  await sleep(6500);
}
for (const q of unanswerable) {
  const r = await ask(q);
  const strict = STRICT.has(q);
  const ok = !r.error && (strict ? r.hits.length === 0 || /don't cover/.test(r.answer) : r.hits.every((h) => h.kind === 'writing') || /don't cover/.test(r.answer));
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  [unanswerable] ${q}\n      → ${r.hits.map((h) => h.id).join(', ') || '(none)'}  “${(r.refusal || r.answer).trim().slice(0, 160)}”`);
  await sleep(6500);
}
console.log(`\n${pass}/${pass + fail} passed · answers with post-check warnings: ${warned}/${answerable.length}`);
process.exit(fail ? 1 : 0);
