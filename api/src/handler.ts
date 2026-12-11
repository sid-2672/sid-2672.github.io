/**
 * HTTP layer: CORS allow-list, input validation, per-IP rate limit, SSE response.
 * Pure (deps injected) so api/test/pipeline.test.ts can exercise it without Cloudflare.
 *
 * SSE events → the site's Assistant island:
 *   retrieval {hits, candidates} · token "…" · warning "…" · refusal "…" · done {} · error "…"
 */
import { retrieveHybrid, buildEngines, buildMessages, checkAnswer, tokens, MODES, REFUSAL, CONFIG, type Index, type Deps, type Mode } from './pipeline.ts';

export interface HandlerDeps extends Deps {
  index: Index;
  generate: (messages: { role: string; content: string }[]) => Promise<ReadableStream<Uint8Array>>;
  limit?: (key: string) => Promise<boolean>;
  allowedOrigins: string[];
  model: string;
  minRerank?: number;
}

const MAX_BODY = 2000;
const MAX_Q = 300;

export function createHandler(d: HandlerDeps) {
  const engines = buildEngines(d.index);

  const cors = (origin: string | null) => {
    const ok = origin && d.allowedOrigins.includes(origin);
    return {
      ...(ok ? { 'Access-Control-Allow-Origin': origin! } : {}),
      'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
  };
  const json = (body: unknown, status: number, origin: string | null) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors(origin) } });

  return async function handle(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const origin = req.headers.get('Origin');

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(origin) });
    if (url.pathname === '/health' && req.method === 'GET')
      return json({ ok: true, chunks: d.index.chunks.length, dense: !!d.index.vectors, model: d.model }, 200, origin);
    if (url.pathname !== '/ask') return json({ error: 'not found' }, 404, origin);
    if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405, origin);
    if (!origin || !d.allowedOrigins.includes(origin)) return json({ error: 'origin not allowed' }, 403, origin);

    const ip = req.headers.get('CF-Connecting-IP') ?? 'unknown';
    if (d.limit && !(await d.limit(ip))) return json({ error: 'rate limited — try again in a minute' }, 429, origin);

    const raw = await req.text();
    if (raw.length > MAX_BODY) return json({ error: 'request too large' }, 413, origin);
    let body: { q?: unknown; mode?: unknown };
    try { body = JSON.parse(raw); } catch { return json({ error: 'invalid JSON' }, 400, origin); }
    const q = typeof body.q === 'string' ? body.q.trim() : '';
    const mode = (MODES as string[]).includes(body.mode as string) ? (body.mode as Mode) : 'anything';
    if (!q || q.length > MAX_Q) return json({ error: `question must be 1–${MAX_Q} characters` }, 400, origin);

    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
    const w = writable.getWriter();
    const enc = new TextEncoder();
    const send = (event: string, data: unknown) => w.write(enc.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));

    (async () => {
      try {
        const r = await retrieveHybrid(q, mode, d.index, engines, d, d.minRerank ?? CONFIG.minRerank);
        if (r.kind === 'refuse') {
          await send('retrieval', { hits: [], candidates: r.candidates });
          await send('refusal', r.reason);
          await send('done', {});
          return;
        }
        // citations reference hits by position; strip full text from what we echo back (the site has it)
        await send('retrieval', { hits: r.hits.map(({ text: _t, ...h }) => h), candidates: r.candidates });
        // Verify before showing: generate in full, check citations + every number against the sources,
        // and if numbers don't match, ask once for a corrected answer. Only then stream it to the visitor.
        const collect = async (messages: { role: string; content: string }[]) => {
          let out = '';
          for await (const t of tokens(await d.generate(messages))) out += t;
          return out.trim();
        };
        const messages = buildMessages(q, r.hits);
        let answer = await collect(messages);
        let warnings = checkAnswer(answer, r.hits);
        const numberIssue = warnings.find((w) => w.startsWith('Numbers not found'));
        if (numberIssue) {
          const retry = await collect([
            ...messages,
            { role: 'assistant', content: answer },
            { role: 'user', content: `${numberIssue}. Rewrite your answer using numbers exactly as they are written in the sources, keeping the citations. If a number isn't in the sources, leave it out.` },
          ]);
          const retryWarnings = checkAnswer(retry, r.hits);
          if (retryWarnings.length <= warnings.length) { answer = retry; warnings = retryWarnings; }
        }
        for (const piece of answer.match(/\S+\s*/g) ?? []) await send('token', piece);
        if (answer === REFUSAL) await send('refusal', 'The model found the retrieved passages insufficient to answer.');
        for (const warning of warnings) await send('warning', warning);
        await send('done', {});
      } catch (e) {
        await send('error', (e as Error).message?.slice(0, 200) || 'failed');
      } finally {
        await w.close();
      }
    })();

    return new Response(readable, {
      headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', ...cors(origin) },
    });
  };
}
