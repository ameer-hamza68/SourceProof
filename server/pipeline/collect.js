// Step 1: find the pages most likely to hold company facts.
import { scrape, map } from '../olostep.js';
import { bareHost } from '../lib/text.js';

const LINKS_QUERY = 'about us company profile factory certificates quality contact';
const SKIP_EXT = /\.(pdf|jpe?g|png|gif|svg|webp|zip|docx?|xlsx?|mp4)(\?|$)/i;
// Ordered buckets: we take the best link from each so pages cover different facts.
const BUCKETS = [
  /about|company|profile|who-?we-?are|overview|introduc|history/i,
  /certif|quality|qc|iso|standard/i,
  /factory|manufactur|production|capabilit|facilit|contact/i,
];

const MARKETPLACES = /(^|\.)(indiamart\.com|made-in-china\.com|globalsources\.com|tradeindia\.com|ec21\.com|europages\.[a-z.]+|dhgate\.com|1688\.com)$/i;

function alibabaStore(u) {
  const m = u.hostname.toLowerCase().match(/^([a-z0-9-]+)\.(?:m\.)?en\.alibaba\.com$/);
  return m && m[1] !== 'www' ? m[1] : null;
}

function pickPages(links, host, exclude) {
  const seen = new Set([exclude]);
  const candidates = [];
  for (const raw of links) {
    let u;
    try {
      u = new URL(raw);
    } catch {
      continue;
    }
    u.hash = '';
    for (const k of [...u.searchParams.keys()]) if (/^(srsltid|utm_|spm|gclid|fbclid)/i.test(k)) u.searchParams.delete(k);
    const href = u.href;
    if (seen.has(href) || bareHost(href) !== host || SKIP_EXT.test(u.pathname)) continue;
    seen.add(href);
    candidates.push(href);
  }
  // Prefer default-language pages: push "/fr/..." or "/ch/fr/..." style paths to the back.
  const localised = (c) => (/^\/([a-z]{2}(-[a-z]{2})?\/){1,2}/i.test(new URL(c).pathname) && !/^\/en\//i.test(new URL(c).pathname) ? 1 : 0);
  candidates.sort((a, b) => localised(a) - localised(b));
  const chosen = [];
  for (const re of BUCKETS) {
    const hit = candidates.find((c) => re.test(new URL(c).pathname) && !chosen.includes(c));
    if (hit) chosen.push(hit);
  }
  return chosen.slice(0, 3);
}

export async function collectPages(ctx, inputUrl) {
  const u = new URL(inputUrl);

  // Alibaba: the storefront home is mostly JS; company_profile.html holds the facts.
  let store = alibabaStore(u);
  if (!store && /(^|\.)alibaba\.com$/i.test(u.hostname)) {
    ctx.step('Alibaba product page: looking for the supplier storefront');
    const page = await scrape(ctx, { url: inputUrl, wait: 3000, linksQuery: 'company profile supplier store' });
    for (const l of page.links) {
      try {
        store = alibabaStore(new URL(l));
      } catch {}
      if (store) break;
    }
    if (!store) throw new Error('Could not find the supplier storefront on this Alibaba page.');
  }
  if (store) {
    const profile = `https://${store}.en.alibaba.com/company_profile.html`;
    ctx.step(`Alibaba storefront "${store}": reading the company profile page`);
    return { kind: 'alibaba', supplierDomain: `${store}.en.alibaba.com`, pages: [{ url: profile, wait: 4000 }] };
  }

  // Other marketplaces: stay on the given page (its origin is the marketplace itself).
  const isMarket = MARKETPLACES.test(u.hostname);
  const startUrl = isMarket ? inputUrl : `${u.origin}/`;
  const host = bareHost(startUrl);
  const wait = isMarket ? 3000 : undefined;

  ctx.step(`Reading ${isMarket ? 'the marketplace page' : 'the home page'} and ranking its links`);
  const home = await scrape(ctx, { url: startUrl, wait, linksQuery: LINKS_QUERY });
  let pages = pickPages(home.links, host, startUrl);

  if (pages.length < 2 && !isMarket) {
    ctx.step('Few company pages linked from the home page: mapping the site');
    try {
      const m = await map(ctx, { url: startUrl, searchQuery: LINKS_QUERY });
      pages = pickPages([...pages, ...m.urls], host, startUrl);
    } catch (e) {
      ctx.step(`Site map failed (${e.message}); using the home page only`);
    }
  }

  const list = pages.map((url) => ({ url, wait }));
  if (!list.length) list.push({ url: startUrl, wait });
  ctx.step(`Chose ${list.length} page(s): ${list.map((p) => new URL(p.url).pathname).join(', ')}`);
  return { kind: isMarket ? 'marketplace' : 'website', supplierDomain: host, pages: list };
}
