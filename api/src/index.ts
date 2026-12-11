/**
 * Cloudflare Worker entry — wires Workers AI into the pure handler.
 * Index (passages + embeddings) is generated at deploy time by scripts/embed-kb.mjs.
 */
import data from './index.generated.json' with { type: 'json' };
import { createHandler } from './handler.ts';
import type { Index } from './pipeline.ts';

interface Env {
  AI: { run: (model: string, input: Record<string, unknown>) => Promise<any> };
  LIMITER?: { limit: (o: { key: string }) => Promise<{ success: boolean }> };
  ALLOWED_ORIGINS: string;
  LLM_MODEL: string;
  EMBED_MODEL: string;
  RERANK_MODEL: string;
  MIN_RERANK?: string;
}

/** Embeddings travel as base64 float32 to keep the bundle small. */
function decodeVectors(b64: string | null) {
  if (!b64) return null;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Float32Array(bytes.buffer);
}
const index: Index = { chunks: (data as any).chunks, dim: (data as any).dim, vectors: decodeVectors((data as any).vectors), embedModel: (data as any).embedModel };

// bge v1.5 retrieval instruction for queries (passages are embedded without it)
const QUERY_PREFIX = 'Represent this sentence for searching relevant passages: ';

let handler: ((r: Request) => Promise<Response>) | null = null;

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    handler ??= createHandler({
      index,
      model: env.LLM_MODEL,
      allowedOrigins: env.ALLOWED_ORIGINS.split(',').map((s) => s.trim()),
      minRerank: env.MIN_RERANK ? Number(env.MIN_RERANK) : undefined,
      limit: env.LIMITER ? async (key) => (await env.LIMITER!.limit({ key })).success : undefined,
      embedQuery: async (q) => {
        if (index.embedModel && index.embedModel !== env.EMBED_MODEL) throw new Error('embedding model mismatch — re-run embed-kb');
        const r = await env.AI.run(env.EMBED_MODEL, { text: [QUERY_PREFIX + q] });
        return new Float32Array(r.data[0]);
      },
      rerank: async (q, texts) => {
        const r = await env.AI.run(env.RERANK_MODEL, { query: q, contexts: texts.map((text) => ({ text })) });
        return r.response as { id: number; score: number }[];
      },
      generate: async (messages) => env.AI.run(env.LLM_MODEL, { messages, stream: true, max_tokens: 400, temperature: 0.2 }),
    });
    return handler(req);
  },
};
