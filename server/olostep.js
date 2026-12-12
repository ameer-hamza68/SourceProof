// Olostep client: MongoDB cache, credit meter, one retry, max 4 parallel calls, live events.
// Response shapes verified in spike-output/ (2026-12-12). json_content is a string.
import { createHash } from 'node:crypto';
import { getDb } from './db.js';

const BASE = 'https://api.olostep.com/v1';
const MAX_PARALLEL = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class CreditLimitError extends Error {}
export class OlostepError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

// --- concurrency limiter ---
let active = 0;
const waiting = [];
async function withSlot(fn) {
  while (active >= MAX_PARALLEL) await new Promise((r) => waiting.push(r));
  active++;
  try {
    return await fn();
  } finally {
    active--;
    waiting.shift()?.();
  }
}

// Map and Answers do not return credits_consumed, so fall back to the documented price list.
function estimate(endpoint, p) {
  if (endpoint === 'searches') return 15 + (p.scrape_options ? p.limit ?? 12 : 0);
  if (endpoint === 'answers') return 20;
  if (endpoint === 'maps') return 1;
  if (endpoint === 'scrapes') return 1 + (p.llm_extract ? 10 : 0);
  return 1;
}

const today = () => new Date().toISOString().slice(0, 10);

function errorMessage(json, status) {
  return json?.error?.message || json?.message || (typeof json?.error === 'string' ? json.error : '') || `HTTP ${status}`;
}

async function once(endpoint, payload) {
  return withSlot(async () => {
    const res = await fetch(`${BASE}/${endpoint}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.OLOSTEP_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(150_000),
    });
    const json = await res.json().catch(() => ({}));
    return { status: res.status, ok: res.ok, json };
  });
}

async function call(ctx, endpoint, payload, target) {
  const db = await getDb();
  const key = createHash('sha256').update(endpoint + JSON.stringify(payload)).digest('hex');
  const ev = { type: 'olostep', endpoint, target };

  const hit = await db.collection('cache').findOne({ key });
  if (hit) {
    // Credits this call cost when it first ran live (older cache entries fall back to the price list).
    const saved = hit.credits ?? hit.response?.credits_consumed ?? hit.response?.result?.credits_consumed ?? estimate(endpoint, payload);
    ctx.saved = (ctx.saved || 0) + saved;
    ctx.emit({ ...ev, status: 200, credits: 0, cached: true, saved, ms: 0 });
    return hit.response;
  }

  const est = estimate(endpoint, payload);
  if (ctx.credits + est > ctx.limit) throw new CreditLimitError(`Stopped: this run reached its ${ctx.limit}-credit cap.`);
  const dayLimit = Number(process.env.MAX_CREDITS_PER_DAY || 1500);
  const day = await db.collection('usage').findOne({ _id: today() });
  if ((day?.credits || 0) + est > dayLimit) throw new CreditLimitError(`Stopped: today's ${dayLimit}-credit cap was reached.`);

  const t = Date.now();
  let r;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      r = await once(endpoint, payload);
      if (r.ok || !(r.status === 429 || r.status >= 500)) break; // only retry 429 and 5xx (incl. 504 scrape_poll_timeout)
    } catch (e) {
      r = { status: 'NETWORK', ok: false, json: { message: e.name === 'TimeoutError' ? 'timed out' : String(e.message || e) } };
    }
    if (attempt === 0) await sleep(2000);
  }
  const ms = Date.now() - t;

  if (!r.ok) {
    ctx.emit({ ...ev, status: r.status, credits: 0, cached: false, ms, error: errorMessage(r.json, r.status) });
    throw new OlostepError(errorMessage(r.json, r.status), r.status);
  }

  const credits = r.json.credits_consumed ?? r.json.result?.credits_consumed ?? est;
  ctx.credits += credits;
  await Promise.all([
    db.collection('usage').updateOne({ _id: today() }, { $inc: { credits } }, { upsert: true }),
    db.collection('cache').updateOne({ key }, { $set: { key, endpoint, payload, response: r.json, credits, createdAt: new Date() } }, { upsert: true }),
  ]);
  ctx.emit({ ...ev, status: r.status, credits, cached: false, ms });
  return r.json;
}

function parseJson(s) {
  if (!s) return null;
  if (typeof s !== 'string') return s;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}

// --- public API ---

export async function scrape(ctx, { url, formats = ['markdown'], wait, linksQuery, schema }) {
  const p = { url_to_scrape: url, formats: [...formats] };
  if (wait) p.wait_before_scraping = wait;
  if (linksQuery) p.links_on_page = { query_to_order_links_by: linksQuery };
  if (schema) {
    p.llm_extract = { schema };
    if (!p.formats.includes('json')) p.formats.push('json');
  }
  const j = await call(ctx, 'scrapes', p, url);
  const r = j.result || {};
  return {
    url,
    markdown: r.markdown_content || '',
    links: r.links_on_page || [],
    json: parseJson(r.json_content),
    title: r.page_metadata?.title || '',
    statusCode: r.page_metadata?.status_code,
  };
}

export async function map(ctx, { url, searchQuery, topN = 100 }) {
  const p = { url, top_n: topN };
  if (searchQuery) p.search_query = searchQuery;
  const j = await call(ctx, 'maps', p, url);
  return { urls: j.urls || [] };
}

export async function search(ctx, { query, limit = 8, excludeDomains, includeDomains, scrapePages = false }) {
  const p = { query, limit };
  if (excludeDomains?.length) p.exclude_domains = excludeDomains;
  if (includeDomains?.length) p.include_domains = includeDomains;
  if (scrapePages) p.scrape_options = { formats: ['markdown'], timeout: 25 };
  const j = await call(ctx, 'searches', p, query);
  const links = (j.result?.links || []).map((l) => ({
    url: l.url,
    title: l.title || '',
    description: l.description || '',
    markdown: l.markdown_content || '',
  }));
  return { links };
}

export async function answer(ctx, { task, jsonFormat }) {
  const p = { task };
  if (jsonFormat) p.json_format = jsonFormat;
  const j = await call(ctx, 'answers', p, task.slice(0, 80));
  return { data: parseJson(j.result?.json_content) ?? j.result?.result ?? null, sources: j.result?.sources || [] };
}

// --- Monitors (stateful, so never cached) ---
async function direct(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.OLOSTEP_API_KEY}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(60_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new OlostepError(errorMessage(json, res.status), res.status);
  return json;
}

export const createMonitor = (body) => direct('POST', '/monitors', body);
export const getMonitor = (id) => direct('GET', `/monitors/${encodeURIComponent(id)}?include_total_count=false`);
export const monitorEvents = (id) => direct('GET', `/monitors/${encodeURIComponent(id)}/events?limit=10`);

export async function creditBalance() {
  const res = await fetch('https://api.olostep.com/user/credits/info', {
    headers: { Authorization: `Bearer ${process.env.OLOSTEP_API_KEY}` },
  });
  const j = await res.json().catch(() => ({}));
  return res.ok ? j.credits : null;
}
