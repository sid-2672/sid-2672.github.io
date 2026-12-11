# Turning on live AI answers (≈10 minutes, $0)

Until this is done the site's assistant runs in **keyword mode**: real BM25 retrieval in the browser, showing cited passages and never generating text. These steps add meaning-based search, reranking and a grounded LLM answer on Cloudflare's free tier.

**What it costs:** Workers AI includes 10,000 Neurons a day free. That's roughly 150 answers a day with Llama 4 Scout. When the daily quota runs out, requests fail, and the site **automatically falls back to keyword mode** and says so on screen. You're never billed unless you deliberately upgrade to Workers Paid ($5/month).

## 1. Cloudflare account and token
1. Sign up at https://dash.cloudflare.com/sign-up (free plan).
2. Copy your **Account ID** from the dashboard. It's shown on the Workers & Pages overview, in the right-hand sidebar.
3. Go to **My Profile → API Tokens → Create Token**.
   - Start from the **"Edit Cloudflare Workers"** template.
   - Add the permission **Account → Workers AI → Read** (needed for the embedding step).
   - Under Account Resources, choose your account. Then create the token and copy it; it's shown once.

## 2. GitHub secrets
In the repo, go to **Settings → Secrets and variables → Actions**:
- **Secrets → New repository secret:**
  - `CLOUDFLARE_API_TOKEN` = the token from step 1.
  - `CLOUDFLARE_ACCOUNT_ID` = your Account ID.

## 3. First deploy
Either push to `main` (the **Deploy AI API** workflow runs automatically), or deploy from your machine:
```bash
npx wrangler login          # one-time, opens the browser
CLOUDFLARE_ACCOUNT_ID=… CLOUDFLARE_API_TOKEN=… npm run api:deploy
```
Wrangler prints the Worker URL, like `https://sid-portfolio-ask.<your-subdomain>.workers.dev`. Check it:
```bash
curl https://sid-portfolio-ask.<your-subdomain>.workers.dev/health
# → {"ok":true,"chunks":200,"dense":true,"model":"@cf/meta/llama-4-scout-17b-16e-instruct"}
```

## 4. Point the site at it
**Settings → Secrets and variables → Actions → Variables → New variable:** `PUBLIC_RAG_API` = the Worker URL, with no trailing slash. The next site deploy picks it up, and the assistant's badge changes to **Live · RAG**.

For local testing, run `PUBLIC_RAG_API=https://… npm run dev`. `http://localhost:4321` is already on the API's allowed-origins list.

## 5. Evaluate with the real models
```bash
node api/test/live.eval.ts https://sid-portfolio-ask.<your-subdomain>.workers.dev
```
This runs the same 38 answerable and 9 unanswerable questions as the keyword eval, against the real embeddings, reranker and LLM. It also reports any answer that tripped the post-checks (missing citations, or numbers not found in the sources). It paces itself to the rate limit, so it takes about 5 minutes.

If answers are too timid or too loose, tune `MIN_RERANK` in `api/wrangler.toml`: higher means stricter, and refuses more often. To switch models, change `LLM_MODEL`.

## What's protected
- **No secrets in the site.** The token lives only in GitHub secrets and Cloudflare. CI greps the built site to make sure.
- **Origin allow-list:** only `sid-2672.github.io` and `localhost:4321` can call `/ask`.
- **Rate limit:** about 10 questions per minute per IP (Cloudflare's approximate, per-location limiter). Questions are capped at 300 characters and bodies at 2 KB.
- **Questions aren't logged or stored.**
- **Grounding:** off-site questions are refused *before* any model call. The model sees only the top reranked passages, and must cite them and refuse when they don't answer. Every number in an answer is checked against the cited passages, and visitors see a warning if one isn't found.

## Models (checked 2026-12-11)
| Role | Model |
|---|---|
| Embeddings | `@cf/baai/bge-base-en-v1.5` (768-d) |
| Reranker | `@cf/baai/bge-reranker-base` |
| Answers | `@cf/meta/llama-4-scout-17b-16e-instruct` |

The smaller Llama 3.1 and 3.2 instruct models on Workers AI were deprecated on 2026-11-20, which is why Llama 4 Scout is used.
