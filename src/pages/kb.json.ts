import type { APIRoute } from 'astro';
import { buildKB } from '../lib/kb';

/** Static at build time → /kb.json. Feeds the atlas, demo-mode retrieval, and kb/ ingestion. */
export const GET: APIRoute = async () =>
  new Response(JSON.stringify(await buildKB()), { headers: { 'Content-Type': 'application/json' } });
