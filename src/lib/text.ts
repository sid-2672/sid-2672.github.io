/** Shared tokenizer + BM25 — used at build time (projection) and in the browser (demo retrieval). */

const STOP = new Set(
  'a an and are as at be been but by can could did do does for from had has have he her his how i if in into is it its just me more most my no not of on or our out so than that the their them then there these they this to too up us was we were what when where which while who why will with would you your about after also any because both each every here only other over same such through under very via vs what\'s whats did does doing been being'.split(
    ' ',
  ),
);

/** Light stemmer: enough to match "optimize/optimized/optimization", "streams/stream". */
function stem(w: string) {
  if (w.length === 4 && w.endsWith('s') && !/(ss|us|is)$/.test(w)) return w.slice(0, 3); // llms → llm
  if (w.length <= 4) return w;
  return w
    .replace(/(ization|isation)$/, 'ize')
    .replace(/(ational)$/, 'ate')
    .replace(/(ings|ing)$/, '')
    .replace(/(ied|ies)$/, 'y')
    .replace(/(ed|es|s)$/, '')
    .replace(/(ise)$/, 'ize');
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/<[^>]+>/g, ' ')
    .replace(/[^a-z0-9+#.-]+/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^[.-]+|[.-]+$/g, ''))
    // hyphenated compounds index as the whole AND the parts: "people-counting" matches "people counting"
    .flatMap((t) => (t.includes('-') ? [t, ...t.split('-')] : [t]))
    .filter((t) => t.length > 1 && !STOP.has(t))
    .map(stem);
}

export interface Scored { index: number; score: number; coverage: number; coverageAll: number }

/** Words that describe what the visitor wants, not what to look for. Query-side only. */
const QUERY_STOP = new Set(
  'many much explains explained demonstrates demonstrated shows tells describes knows achieves uses handles computes explain tell describe show give know demonstrate strongest biggest main best hardest most good great really him he siddharth sid prabhu project please achieve achieved low high handle handled compute computed anyone anything way used use using'.split(' ').map(stem),
);

/**
 * Small, explicit domain thesaurus for query expansion (weight 0.5). This is the
 * vocabulary-mismatch problem dense embeddings solve properly; the live API does that.
 * Kept short and visible in the retrieval trace so nothing is hidden.
 */
const EXPAND: Record<string, string[]> = {
  computer: ['yolov11', 'detection', 'track', 'video', 'opencv'],
  vision: ['yolov11', 'detection', 'track', 'video', 'opencv', 'surveillance', 'frame'],
  cv: ['yolov11', 'detection', 'track', 'video', 'opencv'],
  rag: ['retrieval', 'milvus', 'hybrid', 'document'],
  retrieval: ['rag', 'milvus'],
  latency: ['ms', 'p95', 'fps'],
  fast: ['latency', 'ms'],
  speed: ['latency', 'ms'],
  optimize: ['openvino', 'latency', 'cut'],
  llm: ['gemini', 'llama', 'groq', 'ollama'],
  agent: ['agentic', 'multi-agent', 'orchestration'],
  voice: ['speech', 'tts', 'stt', 'deepgram'],
  paper: ['ieee', 'publish', 'esci'],
  publication: ['ieee', 'publish', 'paper'],
  research: ['question', 'ieee'],
  challenge: ['hurdle', 'problem'],
  problem: ['hurdle', 'challenge'],
  edge: ['openvino', 'rtsp'],
  cloud: ['local', 'external', 'machine'],
  now: ['present', 'current'],
  current: ['present', 'now'],
  currently: ['present', 'now'],
  work: ['role', 'engineer', 'present'],
  job: ['role', 'engineer', 'work'],
  employer: ['role', 'engineer', 'company'],
  company: ['role', 'engineer'],
  education: ['b.e', 'siddaganga', 'institute', 'electronics'],
  degree: ['b.e', 'siddaganga', 'electronics'],
  university: ['siddaganga', 'institute'],
  college: ['siddaganga', 'institute'],
  frontend: ['react', 'mern', 'javascript'],
  backend: ['fastapi', 'node.js', 'asyncio'],
  reliable: ['self-healing', 'supervisor', 'unattended', 'frozen'],
  reliability: ['self-healing', 'supervisor', 'unattended', 'frozen'],
  mentor: ['intern', 'supervise', 'train'],
  privacy: ['local', 'machine', 'sensitive'],
  count: ['line-crossing', 'gate'],
};

export function queryTerms(query: string) {
  const base = [...new Set(tokenize(query))].filter((t) => !QUERY_STOP.has(t));
  const expanded = new Map<string, number>(base.map((t) => [t, 1]));
  for (const t of base) for (const e of EXPAND[t] ?? []) { const s = stem(e); if (!expanded.has(s)) expanded.set(s, 0.5); }
  return { base, weighted: expanded };
}

/** Okapi BM25 (k1 = 1.2, b = 0.75) over a small in-memory corpus. */
export class BM25 {
  private docs: string[][];
  private df = new Map<string, number>();
  private avgdl: number;
  private k1: number;
  private b: number;
  constructor(texts: string[], k1 = 1.2, b = 0.75) {
    this.k1 = k1;
    this.b = b;
    this.docs = texts.map(tokenize);
    this.docs.forEach((d) => new Set(d).forEach((t) => this.df.set(t, (this.df.get(t) ?? 0) + 1)));
    this.avgdl = this.docs.reduce((a, d) => a + d.length, 0) / Math.max(1, this.docs.length);
  }
  /** Does any document matching `pred` contain this (already-stemmed) term? */
  termIn(t: string, pred: (index: number) => boolean) {
    return this.docs.some((d, i) => pred(i) && d.includes(t));
  }
  /** Does document `index` contain any of these (stemmed) terms? */
  docHas(index: number, terms: string[]) {
    return terms.some((t) => this.docs[index].includes(t));
  }
  idf(t: string) {
    const n = this.df.get(t) ?? 0;
    return Math.log(1 + (this.docs.length - n + 0.5) / (n + 0.5));
  }
  /**
   * Weighted BM25 with query expansion. `coverage` = idf-weighted share of the query's own
   * terms (those that exist in the corpus) that the passage matches; a synonym match earns half — so one generic word ("work")
   * can't make a passage look like an answer to "did he work at Google?".
   * `unseen` = query terms that appear nowhere in the corpus.
   */
  search(query: string, k = 8): { results: Scored[]; terms: string[]; expansions: string[]; unseen: string[] } {
    const { base, weighted } = queryTerms(query);
    // a term absent from the corpus but with corpus-present synonyms is still answerable ("mentor" → "intern")
    const synIdf = (t: string) => {
      const xs = (EXPAND[t] ?? []).map(stem).filter((e) => this.df.has(e)).map((e) => this.idf(e));
      return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
    };
    const weightOf = (t: string) => (this.df.has(t) ? this.idf(t) : synIdf(t));
    const unseen = base.filter((t) => weightOf(t) === 0);
    const seen = base.filter((t) => weightOf(t) > 0);
    // which base term each expansion stands in for (partial coverage credit)
    const parent = new Map<string, string[]>();
    for (const t of seen) for (const e of EXPAND[t] ?? []) { const st = stem(e); parent.set(st, [...(parent.get(st) ?? []), t]); }
    const baseWeight = seen.reduce((a, t) => a + weightOf(t), 0) || 1;
    // unseen terms still count against "is this passage about the question?", at the corpus-median idf
    const idfs = [...this.df.keys()].map((t) => this.idf(t)).sort((a, b) => a - b);
    const medianIdf = idfs[Math.floor(idfs.length / 2)] ?? 1;
    const allWeight = baseWeight + unseen.length * medianIdf;
    const results = this.docs
      .map((d, index) => {
        let score = 0;
        const credit = new Map<string, number>();
        for (const [t, w] of weighted) {
          const f = d.reduce((a, x) => a + (x === t ? 1 : 0), 0);
          if (!f) continue;
          score += w * this.idf(t) * ((f * (this.k1 + 1)) / (f + this.k1 * (1 - this.b + (this.b * d.length) / this.avgdl)));
          for (const owner of w === 1 ? [t] : parent.get(t) ?? []) credit.set(owner, Math.max(credit.get(owner) ?? 0, w));
        }
        let covered = 0;
        credit.forEach((c, t) => (covered += c * weightOf(t)));
        return { index, score, coverage: covered / baseWeight, coverageAll: covered / allWeight };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
    return { results, terms: base, expansions: [...weighted].filter(([, w]) => w < 1).map(([t]) => t), unseen };
  }
}

/* ---------- acceptance: one place, used by the UI and by tests/retrieval.eval.ts ---------- */

export const THRESHOLDS = {
  minScore: 1.6,        // below this BM25 score a "match" is a coincidental word, not evidence
  minCoverage: 0.34,    // passage must match ≥ a third of the query's (idf-weighted) known terms
  minCoverageAll: 0.25, // …counting words that appear nowhere on the site too
  top: 3,
};

/** Capitalised words (not sentence-initial) — likely names: "Google", "NeurIPS", "Kubernetes". */
function namedTerms(query: string) {
  return query
    .split(/(?<=[.?!])\s+/)
    .flatMap((sentence) => sentence.split(/\s+/).slice(1))
    .map((w) => w.replace(/[^A-Za-z0-9+#.-]/g, ''))
    .filter((w) => /^[A-Z][A-Za-z0-9+#.-]+$/.test(w) || /^[A-Z]{2,}/.test(w))
    .flatMap((w) => tokenize(w));
}

/**
 * @param isEvidence marks passages that describe his work (résumé, projects, profile) as opposed to
 *   his own writing. A name that never appears in evidence passages ("Google", "Kubernetes") can't be
 *   answered from them — only his labelled writing may surface.
 */
export function retrieve(bm: BM25, query: string, k = 8, isEvidence: (index: number) => boolean = () => true) {
  const r = bm.search(query, k);
  const names = namedTerms(query);
  const missingNames = names.filter((t) => r.unseen.includes(t));
  const namesNotInWork = names.filter((t) => !r.unseen.includes(t) && !bm.termIn(t, isEvidence));
  // half or more of the question is vocabulary that appears nowhere on the site → any match is a coincidence
  const mostlyUnknown = r.terms.length >= 2 && r.unseen.length / r.terms.length >= 0.5;
  const accepted = missingNames.length || mostlyUnknown
    ? [] // a specific name the site never mentions: anything we return would be a coincidence
    : r.results
        .filter((x) => x.score >= THRESHOLDS.minScore && x.coverage >= THRESHOLDS.minCoverage && x.coverageAll >= THRESHOLDS.minCoverageAll)
        .filter((x) => !namesNotInWork.length || !isEvidence(x.index))
        // a question that names something: a work passage only counts if it mentions that name
        .filter((x) => !names.length || !isEvidence(x.index) || bm.docHas(x.index, names))
        .slice(0, THRESHOLDS.top);
  return { ...r, accepted, missingNames, mostlyUnknown, namesNotInWork, names };
}

/** Why a candidate wasn't used — shown in the retrieval trace. */
export function rejectReason(x: Scored, missingNames: string[], mostlyUnknown = false, nameNotInWork = false) {
  if (missingNames.length) return 'unknown name';
  if (mostlyUnknown) return 'question mostly off-site';
  if (nameNotInWork) return 'name not in work history';
  if (x.score < THRESHOLDS.minScore) return 'score < τ';
  if (x.coverage < THRESHOLDS.minCoverage || x.coverageAll < THRESHOLDS.minCoverageAll) return 'coverage too low';
  return 'beyond top 3';
}
