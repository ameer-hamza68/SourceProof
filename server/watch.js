// "Watch this supplier": an Olostep Monitor that checks the supplier's pages daily for changes.
import { ObjectId } from 'mongodb';
import { getDb } from './db.js';
import { createMonitor, getMonitor, monitorEvents } from './olostep.js';

const pickMonitor = (m) => ({
  id: m.id,
  status: m.status,
  frequency: m.schedule?.frequency || 'every day',
  nextRunAt: m.schedule?.next_run_at || null,
  lastRun: m.last_run || null,
  errorMessage: m.error_message || null,
  trackedUrls: m.tracked?.urls || [],
});

export async function startWatch(run, email) {
  if (run.monitor?.id) return watchStatus(run);
  const r = run.result;
  const urls = [...new Set((r.pages || []).filter((p) => !p.error).map((p) => p.url))].slice(0, 5);
  const body = {
    query: `Track changes to the supplier ${r.company} (${r.supplierDomain}): business type, certifications, factory size, address, company name, and any new public complaints or disputes.`,
    frequency: 'every day',
    source_policy: urls.length ? { include_urls: urls } : undefined,
    metadata: { runId: String(run._id), app: 'sourceproof' },
  };
  if (email) body.notification = { events: ['changed'], channels: [{ type: 'email', target: email }] };
  const m = await createMonitor(body);
  const monitor = { ...pickMonitor(m), email: Boolean(email), createdAt: new Date() };
  const db = await getDb();
  await db.collection('runs').updateOne({ _id: new ObjectId(run._id) }, { $set: { monitor } });
  return { monitor, events: [] };
}

export async function watchStatus(run) {
  if (!run.monitor?.id) return { monitor: null, events: [] };
  const [m, ev] = await Promise.all([getMonitor(run.monitor.id), monitorEvents(run.monitor.id).catch(() => ({ data: [] }))]);
  const monitor = { ...run.monitor, ...pickMonitor(m) };
  const db = await getDb();
  await db.collection('runs').updateOne({ _id: new ObjectId(run._id) }, { $set: { monitor } });
  const events = (ev.data || []).map((e) => ({ id: e.id, created: e.created, changed: e.changed, summary: e.summary }));
  return { monitor, events };
}
