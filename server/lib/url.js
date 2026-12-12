import net from 'node:net';

// Accept only public http(s) URLs. Throws with a user-facing message otherwise.
export function validatePublicUrl(input) {
  if (typeof input !== 'string' || input.length > 2000) throw new Error('Enter a supplier URL.');
  let u;
  try {
    u = new URL(input.trim().match(/^https?:\/\//i) ? input.trim() : `https://${input.trim()}`);
  } catch {
    throw new Error('That is not a valid URL.');
  }
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('Only http and https URLs are allowed.');
  const host = u.hostname.toLowerCase();
  if (net.isIP(host.replace(/^\[|\]$/g, '')) || !host.includes('.') || /(^|\.)(localhost|local|internal|test)$/.test(host)) {
    throw new Error('Use a public website address.');
  }
  u.hash = '';
  return u.href;
}
