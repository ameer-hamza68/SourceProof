// Spike: test each Olostep endpoint once and save raw responses to /spike-output.
// Usage: npm run spike -- <supplierUrl> [marketplaceUrl ...]
// Cost: about 50 credits plus 1 per marketplace URL.
import { mkdir, writeFile } from 'node:fs/promises';

const KEY = process.env.OLOSTEP_API_KEY;
if (!KEY) throw new Error('OLOSTEP_API_KEY missing in .env');
const [supplierUrl, ...marketUrls] = process.argv.slice(2);
if (!supplierUrl) throw new Error('Usage: npm run spike -- <supplierUrl> [marketplaceUrl ...]');

const OUT = new URL('../spike-output/', import.meta.url);
await mkdir(OUT, { recursive: true });

async function call(name, method, url, body) {
  const t = Date.now();
  let status, json;
  try {
    const res = await fetch(url, {
      method,
      headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    status = res.status;
    const text = await res.text();
    try { json = JSON.parse(text); } catch { json = { raw: text }; }
  } catch (e) {
    status = 'NETWORK_ERROR';
    json = { error: String(e) };
  }
  const ms = Date.now() - t;
  await writeFile(new URL(`${name}.json`, OUT), JSON.stringify({ request: body, status, ms, response: json }, null, 2));
  const r = json?.result ?? json;
  const content = r?.markdown_content ?? r?.json_content ?? r?.links ?? r?.urls ?? r;
  console.log(`\n=== ${name}  status=${status}  ${ms}ms  credits=${json?.credits_consumed ?? r?.credits_consumed ?? 'n/a'}`);
  console.log(String(typeof content === 'string' ? content : JSON.stringify(content)).slice(0, 300));
  return json;
}

const API = 'https://api.olostep.com/v1';
const host = new URL(supplierUrl).hostname.replace(/^www\./, '');

const before = await call('00_credits_before', 'GET', 'https://api.olostep.com/user/credits/info');

await call('01_search', 'POST', `${API}/searches`, {
  query: 'silicone baby feeding set manufacturer', limit: 8,
});

const map = await call('02_map', 'POST', `${API}/maps`, {
  url: supplierUrl, search_query: 'about us company profile factory certificate quality contact', top_n: 100,
});
const urls = map?.urls ?? [];
const aboutUrl = urls.find((u) => /about|company|profile|factory/i.test(u)) ?? supplierUrl;
console.log(`\nPicked about page: ${aboutUrl}  (map returned ${urls.length} urls)`);

await call('03_scrape_home', 'POST', `${API}/scrapes`, { url_to_scrape: supplierUrl, formats: ['markdown'] });
await call('04_scrape_about', 'POST', `${API}/scrapes`, { url_to_scrape: aboutUrl, formats: ['markdown'] });

const ext = await call('05_scrape_extract', 'POST', `${API}/scrapes`, {
  url_to_scrape: aboutUrl,
  formats: ['json'],
  llm_extract: {
    schema: {
      type: 'object',
      properties: {
        company_name: { type: 'string' },
        country: { type: 'string' },
        year_founded: { type: 'string' },
        business_type: { type: 'string', description: 'manufacturer, trading company, or both, as claimed' },
        certifications: { type: 'array', items: { type: 'string' } },
      },
    },
  },
});
let company = host;
try { company = JSON.parse(ext?.result?.json_content ?? '{}').company_name || host; } catch { console.log('json_content did not parse'); }

await call('06_answer', 'POST', `${API}/answers`, {
  task: `Is "${company}" (website ${host}) a manufacturer or a trading company? Are there public complaints about it? Use sources other than ${host}.`,
  json_format: { business_type: '', evidence_summary: '', complaints_found: '', country: '' },
});

for (const [i, u] of marketUrls.entries()) {
  await call(`07_marketplace_${i + 1}`, 'POST', `${API}/scrapes`, { url_to_scrape: u, formats: ['markdown'] });
}

const after = await call('99_credits_after', 'GET', 'https://api.olostep.com/user/credits/info');
console.log(`\nCredits: ${before?.credits} -> ${after?.credits} (used ${before?.credits - after?.credits})`);
