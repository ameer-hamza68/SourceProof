// Step 3: independent evidence. Olostep Search (with page content) + one Olostep Answers company profile.
import { search, answer, CreditLimitError } from '../olostep.js';
import { norm, bareHost } from '../lib/text.js';
import { registryTerms } from '../lib/countries.js';

const GENERIC = new Set(
  'co ltd limited company inc llc corp corporation group factory industrial industry industries technology technologies tech trading trade international manufacturing manufacturer electronic electronics product products plastic plastics the and pvt private gmbh srl import export shenzhen guangzhou ningbo yiwu dongguan shanghai beijing hangzhou xiamen zhejiang guangdong jiangsu foshan'.split(' '),
);

const squash = (s) => norm(s).replace(/[^\p{L}\p{N}]/gu, '');

// Distinctive words of the company name, used to check a source is about the same company.
export function companyKeys(company, supplierDomain) {
  const words = norm(company)
    .replace(/[^\p{L}\p{N} ]/gu, ' ')
    .split(' ')
    .filter((w) => w.length >= 4 && !GENERIC.has(w));
  const nameKey = words.length ? words.slice(0, 2) : [squash(company)];
  const label = (supplierDomain || '').split('.').find((p) => p !== 'www' && p !== 'm') || '';
  return { nameKey, domainKey: label.length >= 5 ? label : '' };
}

export function mentionsCompany(text, keys) {
  const t = squash(text);
  if (!t) return false;
  return keys.nameKey.every((k) => k && t.includes(k)) || (keys.domainKey && t.includes(keys.domainKey));
}

// Domains that are the supplier's own (never independent evidence).
export function excludedDomains(kind, supplierDomain) {
  const list = [supplierDomain];
  if (kind === 'alibaba') list.push('alibaba.com');
  return [...new Set(list.filter(Boolean))];
}

export function isExcluded(url, excluded) {
  const h = bareHost(url);
  return excluded.some((d) => h === d || h.endsWith(`.${d}`));
}

export async function gatherEvidence(ctx, { company, country, supplierDomain, kind, claims }) {
  ctx.evidenceTexts ??= {};
  const excluded = excludedDomains(kind, supplierDomain);
  const keys = companyKeys(company, supplierDomain);
  const certs = claims
    .filter((c) => c.type === 'certification')
    .slice(0, 3)
    .map((c) => c.value)
    .join(' ');
  const queries = [
    { purpose: 'Registration', query: `"${company}" ${registryTerms(country)}` },
    { purpose: 'Certifications', query: certs ? `"${company}" ${certs} certificate` : `"${company}" factory audit manufacturer` },
    { purpose: 'Reviews and complaints', query: `"${company}" reviews complaints` },
  ];

  ctx.step(`Searching independent sources (${country || 'country unknown'}): registration, certifications, reviews`);
  const settled = await Promise.allSettled(
    queries.map((q) => search(ctx, { query: q.query, limit: 5, excludeDomains: excluded, scrapePages: true })),
  );

  const searches = [];
  const independent = new Map();
  settled.forEach((s, i) => {
    const q = queries[i];
    if (s.status === 'rejected') {
      if (s.reason instanceof CreditLimitError) ctx.partial = s.reason.message;
      searches.push({ ...q, error: s.reason.message, links: [] });
      return;
    }
    const links = s.value.links
      .filter((l) => !isExcluded(l.url, excluded))
      .map((l) => {
        if (l.markdown) ctx.evidenceTexts[l.url] = l.markdown;
        const mentions = mentionsCompany(`${l.title} ${l.description} ${l.markdown}`, keys);
        if (mentions) independent.set(l.url, { url: l.url, title: l.title });
        return { url: l.url, title: l.title, mentionsCompany: mentions };
      });
    searches.push({ ...q, links });
  });
  ctx.step(`Found ${independent.size} independent page(s) that name this company`);
  return { excluded, keys, searches, independent: [...independent.values()] };
}

const pick = (v, options) => {
  const s = String(v || '').toLowerCase().trim();
  if (s.includes('|') || s.startsWith('unknown')) return 'unknown'; // template echoed back unfilled, or unknown
  return options.find((o) => new RegExp(`\\b${o}\\b`).test(s)) || 'unknown'; // whole words: "unknown" is not "no"
};

// One Olostep Answers call: manufacturer vs trading company, registration, complaints.
export async function companyProfile(ctx, { company, country, supplierDomain, excluded }) {
  ctx.step('Asking Olostep Answers: manufacturer or trading company, registration, complaints');
  const task = [
    `Research the supplier company "${company}"${country ? ` based in ${country}` : ''} (its own site or storefront: ${supplierDomain}).`,
    `Use independent sources only: company registers, certification bodies, trade directories, news and review sites. Do not rely on ${excluded.join(', ')}.`,
    'Answer: Is it a manufacturer, a trading company, or both? Is it a registered legal company, and under what name or number?',
    'Are there public complaints, disputes, or warnings about it? Use "unknown" when you cannot find out. Never guess.',
  ].join(' ');
  try {
    const { data, sources } = await answer(ctx, {
      task,
      jsonFormat: {
        business_type: 'manufacturer | trading company | both | unknown',
        business_type_basis: '',
        registered: 'yes | no | unknown',
        registration_details: '',
        complaints: 'yes | no | unknown',
        complaints_same_company: 'yes if the complaint source clearly refers to this exact company, otherwise unsure',
        complaints_summary: '',
      },
    });
    const d = data || {};
    const indep = sources.filter((u) => !isExcluded(u, excluded));
    return {
      businessType: pick(d.business_type, ['both', 'trading company', 'manufacturer']),
      businessTypeBasis: d.business_type_basis || '',
      registered: pick(d.registered, ['yes', 'no']),
      registrationDetails: d.registration_details || '',
      complaints: pick(d.complaints, ['yes', 'no']),
      complaintsConfirmed: pick(d.complaints, ['yes', 'no']) === 'yes' && /^\s*yes\b/i.test(String(d.complaints_same_company || '')),
      complaintsSummary: d.complaints_summary || '',
      sources: indep,
    };
  } catch (e) {
    if (e instanceof CreditLimitError) ctx.partial = e.message;
    return { error: e.message, businessType: 'unknown', registered: 'unknown', complaints: 'unknown', sources: [] };
  }
}
