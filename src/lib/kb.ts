/**
 * Build-time knowledge base.
 *
 * Turns the same content that renders the page into retrieval chunks, then
 * computes a REAL 2-D projection of them (TF-IDF → PCA) and a k-NN similarity
 * graph for the hero atlas. Nothing here is decorative: every point is a
 * passage, every edge is a measured cosine similarity.
 *
 * When the semantic API lands, kb/ (Python) re-embeds these exact chunks with
 * bge-base and the projection is swapped for the embedding projection.
 */
import { getCollection } from 'astro:content';
import { about, publication, research, writing, now, person, chapterIntros, type ChapterId } from '../data/site';
import { tokenize } from './text';
import { readSources } from './sources';

export interface Chunk {
  id: string;
  chapter: ChapterId;
  kind: 'project' | 'experience' | 'about' | 'research' | 'publication' | 'writing' | 'now' | 'overview';
  title: string;
  text: string;
  url: string;
  source: string;
}

export interface KB {
  version: 1;
  method: string;
  chunks: (Chunk & { x: number; y: number })[];
  edges: [number, number, number][];
}

export const stripHtml = (s: string) =>
  s.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

export async function buildChunks(): Promise<Chunk[]> {
  const chunks: Chunk[] = [];
  const add = (c: Omit<Chunk, 'text'> & { text: string }) => chunks.push({ ...c, text: stripHtml(c.text) });

  const projects = (await getCollection('projects')).sort((a, b) => a.data.num.localeCompare(b.data.num));
  for (const p of projects) {
    const d = p.data;
    add({ id: `${p.id}:summary`, chapter: d.chapter, kind: 'project', title: d.title, text: `${d.title}. ${d.summary} Stack: ${d.tags.join(', ')}.`, url: `#p-${p.id}`, source: 'Project' });
    d.depth.forEach((item, i) =>
      add({ id: `${p.id}:${i}`, chapter: d.chapter, kind: 'project', title: `${d.title} — ${item.label}`, text: `${d.title} — ${item.label}: ${item.text}`, url: `#p-${p.id}`, source: 'Project · technical depth' }),
    );
  }

  const jobs = (await getCollection('experience')).sort((a, b) => a.data.sort - b.data.sort);
  for (const j of jobs) {
    j.data.bullets.forEach((b, i) =>
      add({ id: `${j.id}:${i}`, chapter: 'ship', kind: 'experience', title: `${j.data.role}, ${j.data.company}`, text: `At ${j.data.company} (${j.data.role}, ${j.data.dates}): ${b}`, url: `#job-${j.id}`, source: 'Experience' }),
    );
  }

  for (const [ch, intro] of Object.entries(chapterIntros)) {
    add({ id: `intro:${ch}`, chapter: ch as ChapterId, kind: 'overview', title: stripHtml(intro.title), text: intro.lede, url: `#${ch}`, source: 'Chapter overview' });
  }

  add({ id: 'about:tagline', chapter: 'boot', kind: 'about', title: person.name, text: `${person.name}: ${person.tagline}`, url: '#boot', source: 'About' });
  about.paragraphs.forEach((p, i) => add({ id: `about:${i}`, chapter: 'about', kind: 'about', title: 'About', text: p, url: '#about', source: 'About' }));
  about.facts.forEach((f, i) => add({ id: `fact:${i}`, chapter: 'about', kind: 'about', title: f.title, text: `${f.title}: ${f.desc}`, url: '#about', source: 'About' }));

  research.intro.forEach((p, i) => add({ id: `research:${i}`, chapter: 'questions', kind: 'research', title: 'Research direction', text: p, url: '#questions', source: 'Research direction' }));
  add({ id: 'research:areas', chapter: 'questions', kind: 'research', title: 'Research areas', text: `Areas he keeps returning to: ${research.areas.join('; ')}.`, url: '#questions', source: 'Research direction' });
  research.questions.forEach((q, i) => add({ id: `rq:${i}`, chapter: 'questions', kind: 'research', title: `Open question ${i + 1}`, text: q, url: `#rq-${i + 1}`, source: 'Research questions' }));

  add({ id: 'pub:summary', chapter: 'questions', kind: 'publication', title: `${publication.title} (${publication.venue})`, text: `Publication: peer-reviewed paper "${publication.title}", published at ${publication.venue}, indexed in IEEE Xplore (${publication.urlLabel}). Authors: ${publication.authors}${publication.authorsNote ? ` ${publication.authorsNote}` : ''}.`, url: '#publication', source: publication.venue });
  publication.body.forEach((b, i) =>
    add({ id: `pub:${i}`, chapter: 'questions', kind: 'publication', title: `${publication.title} — ${b.label}`, text: `${publication.title} (${publication.venue}) — ${b.label}: ${b.text}`, url: '#publication', source: publication.venue }),
  );

  writing.forEach((w, i) => add({ id: `post:${i}`, chapter: 'logs', kind: 'writing', title: w.title, text: `Medium article "${w.title}" (${w.date}): ${w.excerpt}`, url: w.url, source: 'Medium' }));
  now.forEach((n, i) => add({ id: `now:${i}`, chapter: 'logs', kind: 'now', title: `Now — ${n.label}`, text: `${n.label}: ${n.text}${n.meta ? ` (${n.meta})` : ''}`, url: '#now', source: 'Now' }));

  // ---- approved external sources (committed snapshots in kb/sources/) ----
  const byId = new Map(projects.map((p) => [p.id, p.data]));
  for (const doc of readSources('github')) {
    const p = byId.get(doc.meta.project);
    if (!p) continue;
    doc.sections.forEach((s, i) =>
      add({ id: `gh:${doc.meta.project}:${i}`, chapter: p.chapter, kind: 'project', title: `${p.title} — README${s.heading ? `: ${s.heading}` : ''}`, text: `${p.title} README${s.heading ? ` — ${s.heading}` : ''}: ${s.text}`, url: doc.meta.repo, source: 'GitHub README' }),
    );
  }
  for (const doc of readSources('medium')) {
    doc.sections.forEach((s, i) =>
      add({ id: `md:${doc.meta.file}:${i}`, chapter: 'logs', kind: 'writing', title: `${doc.meta.title}${s.heading ? ` — ${s.heading}` : ''}`, text: `Medium article "${doc.meta.title}" (${doc.meta.date})${s.heading ? ` — ${s.heading}` : ''}: ${s.text}`, url: doc.meta.url, source: 'Medium' }),
    );
  }

  return chunks;
}

/* ---------- TF-IDF → PCA projection + k-NN graph ---------- */

function tfidf(docs: string[][]) {
  const df = new Map<string, number>();
  docs.forEach((d) => new Set(d).forEach((t) => df.set(t, (df.get(t) ?? 0) + 1)));
  const vocab = [...df.keys()].filter((t) => (df.get(t) ?? 0) >= 2); // drop hapaxes: they add noise, not structure
  const index = new Map(vocab.map((t, i) => [t, i]));
  const N = docs.length;
  return docs.map((d) => {
    const v = new Float64Array(vocab.length);
    d.forEach((t) => { const i = index.get(t); if (i !== undefined) v[i] += 1; });
    for (let i = 0; i < v.length; i++) if (v[i]) v[i] = (1 + Math.log(v[i])) * Math.log(1 + N / (df.get(vocab[i]) ?? 1));
    const n = Math.hypot(...v) || 1;
    for (let i = 0; i < v.length; i++) v[i] /= n;
    return v;
  });
}

function pca2(X: Float64Array[]) {
  const n = X.length, d = X[0].length;
  const mean = new Float64Array(d);
  X.forEach((r) => r.forEach((v, i) => (mean[i] += v / n)));
  const C = X.map((r) => r.map((v, i) => v - mean[i]));
  const comps: Float64Array[] = [];
  for (let k = 0; k < 2; k++) {
    // deterministic start so the layout is stable between builds
    let w = new Float64Array(d).map((_, i) => Math.sin(i * 12.9898 + k * 78.233));
    for (let it = 0; it < 200; it++) {
      const s = C.map((r) => r.reduce((a, v, i) => a + v * w[i], 0));
      const next = new Float64Array(d);
      C.forEach((r, j) => r.forEach((v, i) => (next[i] += v * s[j])));
      comps.forEach((c) => { const dot = next.reduce((a, v, i) => a + v * c[i], 0); next.forEach((_, i) => (next[i] -= dot * c[i])); });
      const nn = Math.hypot(...next) || 1;
      w = next.map((v) => v / nn);
    }
    comps.push(w);
  }
  return C.map((r) => comps.map((c) => r.reduce((a, v, i) => a + v * c[i], 0)) as [number, number]);
}

/** k-NN graph by cosine similarity (vectors are L2-normalised, so dot = cosine). */
function knn(vecs: Float64Array[], k: number, min: number) {
  const cos = (a: Float64Array, b: Float64Array) => a.reduce((s, v, i) => s + v * b[i], 0);
  const edges = new Map<string, [number, number, number]>();
  vecs.forEach((v, i) => {
    vecs
      .map((u, j) => [j, i === j ? -1 : cos(v, u)] as const)
      .sort((a, b) => b[1] - a[1])
      .slice(0, k)
      .forEach(([j, s]) => {
        if (s < min) return;
        edges.set(i < j ? `${i}-${j}` : `${j}-${i}`, [Math.min(i, j), Math.max(i, j), Math.round(s * 1000) / 1000]);
      });
  });
  return [...edges.values()];
}

/**
 * PCA-seeded force layout on the similarity graph (a tiny, deterministic cousin of UMAP):
 * neighbours attract in proportion to measured similarity, everything repels a little.
 * PCA alone crushes most passages into a band; this keeps neighbourhoods but uses the space.
 */
function forceLayout(seed: [number, number][], edges: [number, number, number][], iters = 400) {
  const n = seed.length;
  const std = (k: 0 | 1) => { const m = seed.reduce((a, p) => a + p[k], 0) / n; return Math.sqrt(seed.reduce((a, p) => a + (p[k] - m) ** 2, 0) / n) || 1; };
  const sx = std(0), sy = std(1);
  const p = seed.map(([x, y]) => [Math.max(-2.5, Math.min(2.5, x / sx)) * 0.4, Math.max(-2.5, Math.min(2.5, y / sy)) * 0.4]);
  for (let it = 0; it < iters; it++) {
    const cool = 1 - it / iters;
    const f = p.map(() => [0, 0]);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const dx = p[i][0] - p[j][0], dy = p[i][1] - p[j][1];
      const d2 = dx * dx + dy * dy + 1e-4;
      const r = 0.0009 / d2;
      f[i][0] += dx * r; f[i][1] += dy * r; f[j][0] -= dx * r; f[j][1] -= dy * r;
    }
    for (const [a, b, s] of edges) {
      const dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1];
      const d = Math.hypot(dx, dy) || 1e-6;
      const pull = 0.06 * s * (d - 0.08);
      f[a][0] += (dx / d) * pull; f[a][1] += (dy / d) * pull; f[b][0] -= (dx / d) * pull; f[b][1] -= (dy / d) * pull;
    }
    for (let i = 0; i < n; i++) {
      f[i][0] -= p[i][0] * 0.012; f[i][1] -= p[i][1] * 0.012; // gentle gravity keeps islands on screen
      const m = Math.hypot(f[i][0], f[i][1]), cap = 0.05 * cool + 0.002;
      const k = m > cap ? cap / m : 1;
      p[i][0] += f[i][0] * k; p[i][1] += f[i][1] * k;
    }
  }
  const max = Math.max(...p.flat().map(Math.abs)) || 1;
  return p.map(([x, y]) => [Math.round((x / max) * 1000) / 1000, Math.round((y / max) * 1000) / 1000] as const);
}

export async function buildKB(): Promise<KB> {
  const chunks = await buildChunks();
  const vecs = tfidf(chunks.map((c) => tokenize(`${c.title} ${c.text}`)));
  const layoutEdges = knn(vecs, 4, 0.08);
  const xy = forceLayout(pca2(vecs), layoutEdges);
  const edges = knn(vecs, 2, 0.12); // fewer, stronger edges for drawing

  return {
    version: 1,
    method: 'TF-IDF (log-tf, smoothed idf) → PCA seed → force layout on the 4-NN cosine graph; drawn edges = 2 nearest neighbours, cosine ≥ 0.12',
    chunks: chunks.map((c, i) => ({ ...c, x: xy[i][0], y: xy[i][1] })),
    edges,
  };
}
