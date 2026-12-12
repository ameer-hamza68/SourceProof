// Every request carries the session cookie (same origin). A 401 means the session ended: tell the app.
async function request(path, options = {}) {
  const res = await fetch(path, { credentials: 'same-origin', ...options }).catch(() => null);
  if (res?.status === 401 && !path.startsWith('/api/auth/')) window.dispatchEvent(new Event('sp:logged-out'));
  return res;
}

async function post(path, body, fallback) {
  const res = await request(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const json = res ? await res.json().catch(() => ({})) : {};
  if (!res?.ok) throw new Error(json.error || fallback);
  return json;
}

// --- accounts ---
export async function getMe() {
  const res = await request('/api/auth/me');
  return res?.ok ? (await res.json()).user : null;
}
export const signup = (body) => post('/api/auth/signup', body, 'Could not create the account. Try again.').then((j) => j.user);
export const login = (body) => post('/api/auth/login', body, 'Could not log in. Try again.').then((j) => j.user);
export const logout = () => post('/api/auth/logout', {}, 'Could not log out.');

// --- checks and searches ---
export const startVerify = (url) => post('/api/verify', { url }, 'Could not start the check. Try again.').then((j) => j.runId);
export const startDiscover = (body) => post('/api/discover', body, 'Could not start the search. Try again.').then((j) => j.runId);
export const loadMore = (id) => post(`/api/runs/${id}/more`, {}, 'Could not load more suppliers. Try again.');
export const writeRfq = (id, body) => post(`/api/runs/${id}/rfq`, body, 'Could not write the inquiry. Try again.');
export const startWatch = (id, email) => post(`/api/runs/${id}/watch`, { email }, 'Could not start watching. Try again.');

export const checkCerts = (id) => post(`/api/runs/${id}/certs`, {}, 'Could not check the certificates. Try again.');
export const shareRun = (id) => post(`/api/runs/${id}/share`, {}, 'Could not create the share link.').then((j) => j.token);
export async function unshareRun(id) {
  const res = await request(`/api/runs/${id}/share`, { method: 'DELETE' });
  if (!res?.ok) throw new Error('Could not stop sharing.');
}
export async function getShared(token) {
  const res = await request(`/api/share/${encodeURIComponent(token)}`);
  const json = res ? await res.json().catch(() => ({})) : {};
  if (!res?.ok) throw new Error(json.error || 'Could not load this report.');
  return json;
}

export async function getWatch(id) {
  const res = await request(`/api/runs/${id}/watch`);
  return res?.ok ? res.json() : { monitor: null, events: [] };
}

export async function getHistory() {
  const res = await request('/api/history');
  if (!res?.ok) throw new Error('Could not load your history.');
  return res.json();
}

export async function getRun(id) {
  const res = await request(`/api/runs/${id}`);
  if (!res) throw new Error('Network error');
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('Could not load this run');
  return res.json();
}
