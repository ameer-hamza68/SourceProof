// Normalise text so a quote can be matched against scraped markdown.
export function norm(s) {
  return String(s ?? '')
    .toLowerCase()
    .replace(/<[^>]+>/g, ' ') // inline HTML such as <br>, <sup>
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ') // images
    .replace(/\]\([^)]*\)/g, ' ') // link targets
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/[*_#>\[\]|\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// True only if the quote literally appears in the text (after normalising).
// Falls back to ignoring all whitespace, because table cells often merge ("Floor space2100").
export function quoteFound(quote, text) {
  const q = norm(quote);
  if (q.length < 4) return false;
  const t = norm(text);
  if (t.includes(q)) return true;
  return t.replace(/ /g, '').includes(q.replace(/ /g, ''));
}

// Readable version of a quote for display (drops inline HTML tags).
export function cleanQuote(s) {
  return String(s ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export function bareHost(url) {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^(www|m)\./, '');
  } catch {
    return '';
  }
}
