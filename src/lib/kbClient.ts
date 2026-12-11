import type { KB } from './kb';
import { bootLog } from './bootlog';

let promise: Promise<KB> | null = null;

/** One fetch of /kb.json shared by the atlas and the assistant; logs real size + timing to the boot log. */
export function loadKB(): Promise<KB> {
  if (!promise) {
    const t0 = performance.now();
    promise = fetch('/kb.json')
      .then(async (r) => {
        if (!r.ok) throw new Error(`kb.json ${r.status}`);
        const text = await r.text();
        const kb = JSON.parse(text) as KB;
        bootLog('knowledge base', `${kb.chunks.length} passages · ${(text.length / 1024).toFixed(0)}KB · ${Math.round(performance.now() - t0)}ms`);
        return kb;
      })
      .catch((e) => { promise = null; throw e; });
  }
  return promise;
}

export interface HighlightDetail { ids: string[]; scores?: number[] }
export const highlight = (detail: HighlightDetail) => window.dispatchEvent(new CustomEvent<HighlightDetail>('kb:highlight', { detail }));
