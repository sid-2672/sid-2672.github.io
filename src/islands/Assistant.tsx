import { useEffect, useMemo, useRef, useState } from 'react';
import { loadKB, highlight } from '../lib/kbClient';
import { BM25, retrieve, rejectReason, THRESHOLDS, type Scored } from '../lib/text';
import type { KB } from '../lib/kb';

/**
 * "Ask the index".
 *
 * Two honest modes:
 *  - LIVE (when PUBLIC_RAG_API is configured): hybrid retrieval + reranking + grounded
 *    generation on the edge Worker, streamed back with citations.
 *  - DEMO (default / fallback): BM25 keyword retrieval in your browser over the same
 *    passages. Shows the passages themselves — no generated text, so nothing can be invented.
 */

type Mode = 'anything' | 'projects' | 'architecture' | 'research';
const MODES: { id: Mode; label: string; kinds: string[] | null }[] = [
  { id: 'anything', label: 'Anything', kinds: null },
  { id: 'projects', label: 'Projects', kinds: ['project', 'overview'] },
  { id: 'architecture', label: 'Architecture', kinds: ['project', 'experience', 'overview'] },
  { id: 'research', label: 'Research', kinds: ['research', 'publication'] },
];
const SUGGESTED = [
  'How did he optimize inference latency?',
  'Explain his RAG architecture.',
  'How does his voice agent achieve low perceived latency?',
  'Which project demonstrates his strongest computer vision experience?',
  'What was the hardest engineering problem in the video analytics pipeline?',
];

const API = import.meta.env.PUBLIC_RAG_API as string | undefined;

interface Hit { id: string; kind?: string; title: string; text: string; url: string; source: string; score: number; coverage?: number; why?: string; rerank?: number }
interface Result { q: string; hits: Hit[]; candidates: Hit[]; terms: string[]; expansions?: string[]; unseen?: string[]; answer?: string; warnings?: string[]; mode: 'live' | 'demo'; ms: number; note?: string }

export default function Assistant() {
  const [kb, setKb] = useState<KB | null>(null);
  const [mode, setMode] = useState<Mode>('anything');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<Result | null>(null);
  const [trace, setTrace] = useState(false);
  const [apiDown, setApiDown] = useState(!API);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { loadKB().then(setKb).catch(() => setKb(null)); }, []);

  const engines = useMemo(() => {
    if (!kb) return null;
    const out = {} as Record<Mode, { bm: BM25; idx: number[] }>;
    for (const m of MODES) {
      const idx = kb.chunks.map((c, i) => [c, i] as const).filter(([c]) => !m.kinds || m.kinds.includes(c.kind)).map(([, i]) => i);
      out[m.id] = { bm: new BM25(idx.map((i) => `${kb.chunks[i].title} ${kb.chunks[i].text}`)), idx };
    }
    return out;
  }, [kb]);

  const demo = (query: string, m: Mode): Result => {
    const t0 = performance.now();
    const e = engines![m];
    const isEvidence = (i: number) => kb!.chunks[e.idx[i]].kind !== 'writing';
    const { results, accepted, terms, expansions, unseen, missingNames, mostlyUnknown, namesNotInWork } = retrieve(e.bm, query, 8, isEvidence);
    const toHit = (x: Scored, why?: string): Hit => {
      const c = kb!.chunks[e.idx[x.index]];
      return { id: c.id, kind: c.kind, title: c.title, text: c.text, url: c.url, source: c.source, score: x.score, coverage: x.coverage, why };
    };
    const hits = accepted.map((x) => toHit(x));
    const candidates = results.map((x) => toHit(x, accepted.includes(x) ? 'used' : rejectReason(x, missingNames, mostlyUnknown, namesNotInWork.length > 0 && isEvidence(x.index))));
    const note = missingNames.length
      ? `Nothing on this site mentions ${missingNames.join(', ')}.`
      : namesNotInWork.length
        ? `Nothing in his work history or projects mentions ${namesNotInWork.join(', ')}.`
        : unseen.length ? `Not found anywhere on the site: ${unseen.join(', ')}.` : undefined;
    return { q: query, hits, candidates, terms, expansions, unseen, note, mode: 'demo', ms: performance.now() - t0 };
  };

  const live = async (query: string, m: Mode, onUpdate: (r: Result) => void) => {
    const t0 = performance.now();
    const resp = await fetch(`${API}/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify({ q: query, mode: m }),
    });
    if (!resp.ok || !resp.body) throw new Error(`api ${resp.status}`);
    const reader = resp.body.pipeThrough(new TextDecoderStream()).getReader();
    let buf = '';
    let r: Result = { q: query, hits: [], candidates: [], terms: [], answer: '', mode: 'live', ms: 0 };
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += value;
      let cut;
      while ((cut = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, cut); buf = buf.slice(cut + 2);
        const ev = /^event: (.+)$/m.exec(block)?.[1] ?? 'message';
        const data = /^data: (.*)$/m.exec(block)?.[1] ?? '';
        if (ev === 'retrieval') { const d = JSON.parse(data); r = { ...r, hits: d.hits, candidates: d.candidates }; }
        else if (ev === 'token') r = { ...r, answer: (r.answer ?? '') + JSON.parse(data) };
        else if (ev === 'refusal') r = { ...r, note: JSON.parse(data) };
        else if (ev === 'warning') r = { ...r, warnings: [...(r.warnings ?? []), JSON.parse(data)] };
        else if (ev === 'error') throw new Error(JSON.parse(data));
        r.ms = performance.now() - t0;
        onUpdate(r);
      }
    }
  };

  const ask = async (query: string, m = mode) => {
    query = query.trim().slice(0, 300);
    if (!query || !engines) return;
    setQ(query); setBusy(true);
    try {
      if (API && !apiDown) {
        try {
          await live(query, m, (r) => { setRes(r); highlight({ ids: r.hits.map((h) => h.id) }); });
          return;
        } catch {
          setApiDown(true); // fall through to demo mode, and say so
        }
      }
      const r = demo(query, m);
      setRes(r);
      highlight({ ids: r.hits.map((h) => h.id) });
    } finally { setBusy(false); }
  };

  // questions sent from the hero box / "ask about this" buttons
  useEffect(() => {
    if (!engines) return;
    const w = window as any;
    if (w.__pendingAsk) { ask(w.__pendingAsk); w.__pendingAsk = null; }
    const on = (e: Event) => { (window as any).__pendingAsk = null; ask((e as CustomEvent<string>).detail); };
    window.addEventListener('assistant:ask', on);
    return () => window.removeEventListener('assistant:ask', on);
  }, [engines, mode, apiDown]);


  const isLive = !!API && !apiDown;
  const cite = (url: string) => (url.startsWith('#') ? { href: url } : { href: url, target: '_blank', rel: 'noopener' });

  return (
    <div className="asst">
      <div className="lab-head">
        <div className="lab-title" id="assistant-h">Ask the index</div>
        {isLive ? <span className="badge live">Live · RAG</span> : <span className="badge demo">Demo mode · keyword retrieval</span>}
      </div>

      <div className="lab-body">
        <div className="asst-modes" role="radiogroup" aria-label="What to search">
          {MODES.map((m) => (
            <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} onClick={() => setMode(m.id)}>{m.label}</button>
          ))}
        </div>

        <form className="ask" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
          <label htmlFor="asst-input">›</label>
          <input id="asst-input" ref={inputRef} value={q} maxLength={300} autoComplete="off" onChange={(e) => setQ(e.target.value)}
            placeholder="Ask about his projects, architecture, or research…" />
          <button type="submit" disabled={busy || !engines}>{busy ? '…' : 'ASK'}</button>
        </form>

        <div className="asst-suggest" aria-label="Suggested questions">
          {SUGGESTED.map((s) => <button key={s} type="button" onClick={() => ask(s)}>{s}</button>)}
        </div>

        <div className="asst-out" aria-live="polite" aria-busy={busy}>
          {!engines && <p className="whatis">Loading the knowledge base…</p>}

          {res && (
            <>
              <div className="asst-meta label">
                {res.mode === 'live' ? 'retrieved · reranked · generated' : `BM25 over ${engines?.[mode].idx.length ?? ''} passages`} in {res.ms.toFixed(res.ms < 10 ? 1 : 0)}ms
              </div>

              {res.mode === 'live' && res.answer && (
                <div className="asst-answer">
                  {res.answer.split(/(\[\d+\])/g).map((part, i) => {
                    const m = /^\[(\d+)\]$/.exec(part);
                    const h = m ? res.hits[Number(m[1]) - 1] : undefined;
                    return h ? <a key={i} className="asst-cite" {...cite(h.url)} title={h.title}>{part}</a> : <span key={i}>{part}</span>;
                  })}
                </div>
              )}
              {res.mode === 'live' && res.warnings?.map((w) => <p key={w} className="asst-warn">Check: {w}</p>)}

              {res.hits.length > 0 && res.note && <p className="asst-warn">{res.note} The passages below match the rest of the question.</p>}
              {res.hits.length > 0 && res.hits.every((h) => h.kind === 'writing') && (
                <p className="asst-warn">Only his Medium writing mentions this — not his work history or projects. Read these as things he has written about, not things he has done.</p>
              )}
              {res.hits.length === 0 ? (
                <div className="asst-none">
                  <strong>Nothing on this site answers that.</strong>
                  <p>{res.note ? `${res.note} ` : ''}{'Rather than guess, the index only answers from passages it can cite. Try rephrasing with a project or tool name, or switch the mode to "Anything".'}</p>
                </div>
              ) : (
                <ol className="asst-hits">
                  {res.hits.map((h, i) => (
                    <li key={h.id}>
                      <span className="asst-n">[{i + 1}]</span>
                      <div>
                        <a {...cite(h.url)} className="asst-title">{h.title}</a>
                        <span className="label"> · {h.source}</span>
                        {res.mode === 'demo' && <p>{h.text}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              )}

              <button type="button" className="linkish asst-trace-btn" aria-expanded={trace} onClick={() => setTrace(!trace)}>
                {trace ? 'Hide' : 'Show'} retrieval trace
              </button>
              {trace && (
                <div className="asst-trace">
                  {res.mode === 'demo' && <p className="label">query terms (stemmed, intent words dropped): {res.terms.join(' · ') || '—'}{res.expansions?.length ? ` · expanded with (×0.5): ${res.expansions.join(' · ')}` : ''}</p>}
                  <table>
                    <thead><tr><th>#</th><th>passage</th><th>{res.mode === 'live' ? 'fused' : 'BM25'}</th>{res.mode === 'demo' && <th>coverage</th>}{res.mode === 'live' && <th>rerank</th>}<th>used</th></tr></thead>
                    <tbody>
                      {res.candidates.map((c, i) => {
                        const used = res.hits.some((h) => h.id === c.id);
                        return (
                          <tr key={c.id} className={used ? 'used' : ''}>
                            <td>{i + 1}</td><td>{c.title}</td><td>{c.score.toFixed(2)}</td>{res.mode === 'demo' && <td>{Math.round((c.coverage ?? 0) * 100)}%</td>}
                            {res.mode === 'live' && <td>{c.rerank?.toFixed(3) ?? '—'}</td>}
                            <td>{used ? '✓' : c.why ?? ''}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <div className="lab-foot">
        <p className="whatis">
          {isLive ? (
            <><b>What this is:</b> retrieval over an approved knowledge base (this site's content), hybrid dense + keyword search, reranking, then a language model that may only answer from the cited passages — and refuses when they don't cover the question.</>
          ) : (
            <><b>What this is:</b> real keyword retrieval (Okapi BM25) running in your browser over every passage on this page. <b>What it isn't:</b> generative AI — it shows you the passages rather than writing an answer, so it can't invent anything. {API && apiDown ? 'The live model endpoint is unavailable right now, so you are seeing this fallback.' : 'The semantic + LLM version runs on an edge API that isn’t switched on in this build.'}</>
          )}
        </p>
      </div>

      <style>{`
        .asst-modes { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
        .asst-modes button { border: 1px solid var(--border-strong); background: none; padding: 7px 12px; font: 11.5px var(--font-mono); color: var(--text-2); }
        .asst-modes button[aria-checked='true'] { background: var(--signal); border-color: var(--signal); color: var(--on-signal); }
        .asst .ask { max-width: none; }
        .asst-suggest { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }
        .asst-suggest button { background: none; border: 1px dashed var(--border-strong); color: var(--muted); padding: 6px 10px; font: 11px var(--font-mono); text-align: left; }
        .asst-suggest button:hover { color: var(--signal); border-color: var(--signal); }
        .asst-out { margin-top: 24px; min-height: 40px; }
        .asst-meta { margin-bottom: 12px; color: var(--signal); }
        .asst-answer { font-size: 16px; line-height: 1.75; margin-bottom: 18px; white-space: pre-wrap; }
        .asst-hits { list-style: none; display: grid; gap: 1px; background: var(--border); border: 1px solid var(--border); }
        .asst-hits li { background: var(--bg); padding: 16px 18px; display: grid; grid-template-columns: auto 1fr; gap: 12px; }
        .asst-n { font: 12px var(--font-mono); color: var(--signal); }
        .asst-title { font-weight: 700; text-decoration: none; }
        .asst-title:hover { color: var(--signal); }
        .asst-hits p { margin-top: 6px; font-size: 14px; line-height: 1.7; color: var(--text-2); }
        .asst-cite { color: var(--signal); text-decoration: none; font: 700 12px var(--font-mono); vertical-align: 1px; }
        .asst-warn { font: 12px/1.6 var(--font-mono); color: var(--orange); margin-bottom: 12px; }
        .asst-none { border: 1px dashed var(--border-strong); padding: 16px 18px; }
        .asst-none p { margin-top: 6px; font-size: 14px; color: var(--text-2); }
        .asst-trace-btn { margin-top: 14px; font-size: 11.5px; font-family: var(--font-mono); }
        .asst-trace { margin-top: 12px; overflow-x: auto; }
        .asst-trace table { width: 100%; border-collapse: collapse; font: 11.5px var(--font-mono); margin-top: 8px; }
        .asst-trace th, .asst-trace td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--border); color: var(--muted); }
        .asst-trace tr.used td { color: var(--ink); }
      `}</style>
    </div>
  );
}
