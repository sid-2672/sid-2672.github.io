/**
 * Reads the committed snapshots in kb/sources/ (GitHub READMEs, Medium articles —
 * both approved by Siddharth) and turns them into retrieval sections.
 * Build-time only. Nothing is fetched during the build; see scripts/snapshot-sources.mjs.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export interface SourceDoc { meta: Record<string, string>; sections: { heading: string; text: string }[] }

const MIN_WORDS = 60, MAX_WORDS = 300;

function frontmatter(raw: string) {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(raw);
  const meta: Record<string, string> = {};
  if (m) for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = JSON.parse(line.slice(i + 1).trim());
  }
  return { meta, body: m ? raw.slice(m[0].length) : raw };
}

/** Markdown → retrieval text: drop code, images, badges; keep link text and table cells. */
function clean(md: string) {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^https?:\/\/\S+$/gm, ' ')
    .replace(/^\|?[-:| ]+\|?$/gm, ' ')
    .replace(/\|/g, ' ')
    .replace(/[`*_>#]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Split on markdown headings, then merge small sections and split large ones by paragraph. */
function sectionize(body: string) {
  const raw: { heading: string; text: string }[] = [];
  let heading = '', buf: string[] = [];
  const flush = () => { const t = buf.join('\n'); if (clean(t)) raw.push({ heading, text: t }); buf = []; };
  for (const line of body.split('\n')) {
    const h = /^#{1,4}\s+(.*)$/.exec(line);
    if (h) { flush(); heading = clean(h[1]); } else buf.push(line);
  }
  flush();

  const out: { heading: string; text: string }[] = [];
  for (const s of raw) {
    const paras = s.text.split(/\n\s*\n/).map(clean).filter(Boolean);
    let cur = '';
    for (const p of paras) {
      if (cur && words(cur) + words(p) > MAX_WORDS) { out.push({ heading: s.heading, text: cur }); cur = ''; }
      cur = cur ? `${cur} ${p}` : p;
    }
    if (cur) {
      const prev = out.at(-1);
      // fold a tiny tail into the previous section of the same heading rather than emitting a fragment
      if (prev && prev.heading === s.heading && words(cur) < MIN_WORDS) prev.text += ` ${cur}`;
      else out.push({ heading: s.heading, text: cur });
    }
  }
  // merge consecutive tiny sections (e.g. a heading with one line under it) into the next one
  const merged: typeof out = [];
  for (const s of out) {
    const prev = merged.at(-1);
    if (prev && words(prev.text) < MIN_WORDS) { prev.text += ` ${s.heading ? `${s.heading}: ` : ''}${s.text}`; }
    else merged.push({ ...s });
  }
  return merged;
}

export function readSources(kind: 'github' | 'medium'): SourceDoc[] {
  const dir = join(process.cwd(), 'kb', 'sources', kind);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .sort()
    .map((f) => {
      const { meta, body } = frontmatter(readFileSync(join(dir, f), 'utf8'));
      return { meta: { ...meta, file: f.replace(/\.md$/, '') }, sections: sectionize(body) };
    });
}
