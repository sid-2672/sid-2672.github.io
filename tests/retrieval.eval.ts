/**
 * Demo-mode retrieval eval. Run: node tests/retrieval.eval.ts (after `astro build`).
 * Answerable questions must surface an expected passage in the top 3 *accepted* hits;
 * unanswerable ones must never surface résumé/project/profile passages as evidence
 * (STRICT ones must return nothing at all; others may surface his labelled Medium writing).
 * Uses the exact acceptance logic the UI uses (retrieve() in src/lib/text.ts).
 */
import { readFileSync } from 'node:fs';
import { BM25, retrieve } from '../src/lib/text.ts';
import { answerable, unanswerable, STRICT } from './questions.ts';

const kb = JSON.parse(readFileSync(new URL('../dist/kb.json', import.meta.url), 'utf8'));
const bm = new BM25(kb.chunks.map((c: any) => `${c.title} ${c.text}`));




const accepted = (q: string) => {
  const r = retrieve(bm, q, 8, (i) => kb.chunks[i].kind !== 'writing');
  return { ids: r.accepted.map((x) => kb.chunks[x.index].id), kinds: r.accepted.map((x) => kb.chunks[x.index].kind), unseen: r.unseen };
};



let pass = 0, fail = 0;
for (const [q, want] of answerable) {
  const { ids } = accepted(q);
  const ok = ids.some((id) => want.some((w) => id.startsWith(w)));
  ok ? pass++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${q}\n      → ${ids.join(', ') || '(none)'}`);
}
let refused = 0;
for (const q of unanswerable) {
  const { ids, kinds, unseen } = accepted(q);
  // Nothing from his work history / projects / profile may be presented as evidence.
  // His own Medium writing may surface (the UI labels it "things he has written about, not done").
  const strict = STRICT.has(q);
  // A work passage may appear only if it literally mentions what was asked about (e.g. "Google" Gemini in a README).
  const named = (q.match(/(?<!^)\b[A-Z][A-Za-z0-9]+/g) ?? []).map((w) => w.toLowerCase());
  const ok = strict
    ? ids.length === 0
    : ids.every((id: string, i: number) => kinds[i] === 'writing' || named.some((n) => kb.chunks.find((c: any) => c.id === id).text.toLowerCase().includes(n)));
  ok ? refused++ : fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  [unanswerable] ${q}\n      → ${ids.join(', ') || '(none)'}${unseen.length ? `  · unseen: ${unseen.join(', ')}` : ''}`);
}
// invariant: ZenoVision / Nexora appear only in the approved sentences — never elaborated anywhere
const APPROVED = new Set(['octolabs:0', 'about:0', 'about:2', 'now:0', 'intro:perceive']);
const leaks = kb.chunks.filter((c: any) => /zenovision|nexora/i.test(c.text) && !APPROVED.has(c.id)).map((c: any) => c.id);
if (leaks.length) { fail++; console.log(`FAIL  ZenoVision/Nexora mentioned outside approved passages: ${leaks.join(', ')}`); }
else console.log('PASS  ZenoVision/Nexora only in approved passages');

console.log(`\nrecall@3 (answerable): ${pass}/${answerable.length}   honest on unanswerable: ${refused}/${unanswerable.length}`);
process.exit(fail ? 1 : 0);
