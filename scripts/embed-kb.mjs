/**
 * Builds api/src/index.generated.json from dist/kb.json (run after `astro build`).
 *   CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_API_TOKEN=… node scripts/embed-kb.mjs   → with bge embeddings (hybrid search)
 *   node scripts/embed-kb.mjs --no-embed                                       → keyword + rerank only (local tests)
 */
import { readFileSync, writeFileSync } from 'node:fs';

const MODEL = '@cf/baai/bge-base-en-v1.5';
const kb = JSON.parse(readFileSync('dist/kb.json', 'utf8'));
const chunks = kb.chunks.map(({ id, title, text, url, source, kind }) => ({ id, title, text, url, source, kind }));
const noEmbed = process.argv.includes('--no-embed');
const { CLOUDFLARE_ACCOUNT_ID: acct, CLOUDFLARE_API_TOKEN: token } = process.env;

let vectors = null, dim = 0;
if (!noEmbed) {
  if (!acct || !token) { console.error('Missing CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN. Put them in a .env file at the repo root (git-ignored), or pass --no-embed.'); process.exit(1); }
  const all = [];
  for (let i = 0; i < chunks.length; i += 50) {
    const batch = chunks.slice(i, i + 50).map((c) => `${c.title}. ${c.text}`);
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${acct}/ai/run/${MODEL}`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ text: batch }),
    });
    const j = await r.json();
    if (!r.ok || !j.success) { console.error('embedding failed:', JSON.stringify(j.errors ?? j).slice(0, 400)); process.exit(1); }
    all.push(...j.result.data);
    console.log(`embedded ${Math.min(i + 50, chunks.length)}/${chunks.length}`);
  }
  dim = all[0].length;
  const f = new Float32Array(all.length * dim);
  all.forEach((v, i) => f.set(v, i * dim));
  vectors = Buffer.from(f.buffer).toString('base64');
}
writeFileSync('api/src/index.generated.json', JSON.stringify({ embedModel: vectors ? MODEL : null, dim, chunks, vectors }));
console.log(`wrote api/src/index.generated.json — ${chunks.length} passages, ${vectors ? `${dim}-d embeddings` : 'no embeddings'}`);
