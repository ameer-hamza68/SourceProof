// Step 2: Olostep LLM extraction on each chosen page. Keep only claims whose quote is on the page.
import { scrape, CreditLimitError } from '../olostep.js';
import { quoteFound, cleanQuote, norm } from '../lib/text.js';

const claim = (description) => ({
  type: 'object',
  description,
  properties: {
    value: { type: 'string', description: 'The claim in a few words' },
    quote: { type: 'string', description: 'Exact text copied verbatim from the page that states it' },
  },
});
const claimList = (description) => ({ type: 'array', description, items: claim(description) });

// Named fields extract far more reliably than one generic list with a type enum.
const FIELDS = {
  business_type: claim('Whether the supplier says it is a manufacturer/factory, trading company, or both'),
  year_founded: claim('Year the company was founded or established'),
  years_in_business: claim('Number of years in business, e.g. "23yrs"'),
  factory_size: claim('Factory, floor or laboratory area, with unit'),
  employees: claim('Number of employees, staff, technical team or QA/QC inspectors (say which)'),
  production_capacity: claim('Production capacity or output'),
  address: claim('Company or factory address'),
  export_markets: claim('Export markets, export share, or years exporting'),
  main_products: claim('Main products or product categories'),
  certifications: claimList('Each certification, accreditation, registration or test standard claimed, one per item'),
  other_claims: claimList('Other factual claims about the company: awards, patents, customer numbers, ratings, R&D'),
};

const SCHEMA = {
  type: 'object',
  properties: {
    company_name: { type: 'string', description: 'Name of the supplier this page is about' },
    country: { type: 'string', description: 'Country where the supplier is based, only if stated on the page' },
    ...FIELDS,
  },
  required: ['company_name'],
};

export const CLAIM_TYPES = Object.keys(FIELDS).map((k) => (k === 'certifications' ? 'certification' : k === 'other_claims' ? 'other' : k));

function mostCommon(values) {
  const counts = {};
  for (const v of values.filter((x) => typeof x === 'string' && x.trim())) counts[v] = (counts[v] || 0) + 1;
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
}

function* rawClaims(data) {
  for (const [field, val] of Object.entries(data || {})) {
    if (!(field in FIELDS)) continue;
    const type = field === 'certifications' ? 'certification' : field === 'other_claims' ? 'other' : field;
    for (const c of Array.isArray(val) ? val : [val]) if (c?.value && c?.quote) yield { type, ...c };
  }
}

export async function extractClaims(ctx, collected) {
  ctx.texts ??= {};
  const settled = await Promise.allSettled(
    collected.pages.map((p) => scrape(ctx, { url: p.url, wait: p.wait, formats: ['markdown'], schema: SCHEMA })),
  );

  const pages = [];
  const claims = [];
  const seen = new Set();
  const names = [];
  const countries = [];
  let dropped = 0;

  settled.forEach((s, i) => {
    const url = collected.pages[i].url;
    if (s.status === 'rejected') {
      if (s.reason instanceof CreditLimitError) ctx.partial = s.reason.message;
      pages.push({ url, error: s.reason.message });
      return;
    }
    const page = s.value;
    ctx.texts[url] = page.markdown;
    names.push(page.json?.company_name);
    countries.push(page.json?.country);
    let kept = 0;
    for (const c of rawClaims(page.json)) {
      if (!quoteFound(c.quote, page.markdown)) {
        dropped++;
        continue;
      }
      const k = `${c.type}|${norm(c.value)}`;
      if (seen.has(k)) continue;
      seen.add(k);
      claims.push({ id: `c${claims.length + 1}`, type: c.type, value: cleanQuote(c.value), quote: cleanQuote(c.quote), sourceUrl: url });
      kept++;
    }
    pages.push({ url, title: page.title, chars: page.markdown.length, claims: kept });
  });

  if (dropped) ctx.step(`Dropped ${dropped} extracted claim(s) whose quote was not found word-for-word on the page`);
  ctx.step(`Kept ${claims.length} claim(s) with exact quotes`);

  const company = mostCommon(names) || pages.find((p) => p.title)?.title || collected.supplierDomain;
  const country = mostCommon(countries);
  return { company, country, pages, claims };
}
