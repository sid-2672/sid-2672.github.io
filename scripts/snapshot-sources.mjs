/**
 * Snapshot approved external sources into kb/sources/ (committed, reviewed before shipping).
 *   node scripts/snapshot-sources.mjs
 * Sources approved by Siddharth: public READMEs of the six project repos + his Medium articles.
 * Nothing is fetched at build time — the build only reads these committed snapshots.
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const REPOS = {
  'voice-agent': 'Voice-agent',
  'video-analytics': 'Video-analytics-pipeline',
  'multimodal-doc-qa': 'Multimodal-document-processing-system',
  'financial-chatbot': 'financial-chatbot',
  'sentiment-dashboard': 'End-to-end-sentiment-analysis-dashboard',
  'analytics-agent': 'Autonomous-Analytics-Agent',
};
const FEED = 'https://algorithm-alchemist.medium.com/feed';
const UA = { 'User-Agent': 'portfolio-kb-snapshot/1.0' };

/** Remove contact details that shouldn't be indexed (phone numbers, emails). */
const scrub = (s) =>
  s.replace(/\+\d[\d\s-]{8,}\d|\b\d{5}\s?\d{5}\b/g, '[removed]').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[removed]');

const decode = (s) =>
  s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');

const htmlToMd = (html) =>
  decode(html)
    .replace(/<figure[\s\S]*?<\/figure>/gi, '')
    .replace(/<img[^>]*>/gi, '')
    .replace(/<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/gi, '\n\n## $1\n\n')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '\n- $1')
    .replace(/<\/(p|blockquote|pre|ul|ol)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const fm = (o) => `---\n${Object.entries(o).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n')}\n---\n\n`;

mkdirSync('kb/sources/github', { recursive: true });
mkdirSync('kb/sources/medium', { recursive: true });

for (const [id, repo] of Object.entries(REPOS)) {
  const url = `https://raw.githubusercontent.com/sid-2672/${repo}/HEAD/README.md`;
  const r = await fetch(url, { headers: UA });
  if (!r.ok) { console.warn(`! ${repo}: HTTP ${r.status}`); continue; }
  const md = scrub(await r.text());
  writeFileSync(`kb/sources/github/${id}.md`, fm({ project: id, repo: `https://github.com/sid-2672/${repo}`, fetched: new Date().toISOString().slice(0, 10) }) + md);
  console.log(`✓ README ${repo} (${md.length} chars)`);
}

const feed = await (await fetch(FEED, { headers: UA })).text();
for (const item of feed.split('<item>').slice(1)) {
  const get = (tag) => decode((new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`).exec(item) ?? [])[1] ?? '').trim();
  const title = get('title');
  const link = get('link').split('?')[0];
  const date = new Date(get('pubDate')).toISOString().slice(0, 10);
  const body = scrub(htmlToMd(get('content:encoded')));
  const slug = link.split('/').pop().replace(/-[0-9a-f]{8,}$/, '').slice(0, 80) || title.toLowerCase().replace(/\W+/g, '-');
  writeFileSync(`kb/sources/medium/${slug}.md`, fm({ title, url: link, date, fetched: new Date().toISOString().slice(0, 10) }) + body);
  console.log(`✓ Medium "${title}" (${body.length} chars)`);
}
