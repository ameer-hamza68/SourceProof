import express from 'express';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getDb } from './db.js';
import { validatePublicUrl } from './lib/url.js';
import { createRun, makeCtx, getRun, getBus } from './runs.js';
import { runVerify } from './pipeline/index.js';
import { runDiscover, runDiscoverMore } from './pipeline/discover.js';
import { writeRfq } from './pipeline/rfq.js';
import { checkCertificates } from './pipeline/certs.js';
import { startWatch, watchStatus } from './watch.js';
import { signup, login, logout, me, requireUser, canAccess, toObjectId } from './auth.js';

const app = express();
app.set('trust proxy', 1); // correct client IP behind Render/Railway proxies
app.use(express.json({ limit: '20kb' }));

// --- accounts ---
app.post('/api/auth/signup', signup);
app.post('/api/auth/login', login);
app.post('/api/auth/logout', logout);
app.get('/api/auth/me', me);

// Public read-only report, opened with a share token the owner created. Exposes no account data, emails or monitors.
app.get('/api/share/:token', async (req, res) => {
  const token = String(req.params.token || '');
  if (!/^[A-Za-z0-9_-]{20,40}$/.test(token)) return res.status(404).json({ error: 'This shared report was not found.' });
  try {
    const db = await getDb();
    const run = await db.collection('runs').findOne({ shareToken: token });
    if (!run?.result) return res.status(404).json({ error: 'This shared report was not found or is no longer shared.' });
    const { type, url, product, quantity, targetPrice, country } = run.input || {};
    res.json({
      input: { type, url, product, quantity, targetPrice, country },
      status: run.status,
      result: run.result,
      certs: run.certs || null,
      finishedAt: run.finishedAt || run.createdAt,
    });
  } catch {
    res.status(500).json({ error: 'Could not load this report.' });
  }
});

// Everything else under /api needs a signed-in user.
app.use('/api', requireUser);

// Loads a run the signed-in user may see, or answers 404.
async function ownedRun(req, res) {
  const run = await getRun(req.params.id).catch(() => null);
  if (!canAccess(run, req.user)) {
    res.status(404).json({ error: 'Run not found' });
    return null;
  }
  return run;
}

app.post('/api/verify', async (req, res) => {
  let url;
  try {
    url = validatePublicUrl(req.body?.url);
  } catch (e) {
    return res.status(400).json({ error: e.message });
  }
  try {
    const runId = await createRun({ type: 'verify', url }, req.user.id);
    runVerify(makeCtx(runId), url).catch((e) => console.error('run failed', runId, e));
    res.json({ runId });
  } catch {
    res.status(500).json({ error: 'Could not start the run.' });
  }
});

const num = (v) => (v === '' || v == null ? null : Number(v));

app.post('/api/discover', async (req, res) => {
  const b = req.body || {};
  const product = String(b.product || '').trim();
  const quantity = num(b.quantity);
  const targetPrice = num(b.targetPrice);
  const country = String(b.country || '').trim().slice(0, 60);
  if (product.length < 2 || product.length > 120) return res.status(400).json({ error: 'Enter a product name (2–120 characters).' });
  if (quantity != null && !(Number.isInteger(quantity) && quantity > 0)) return res.status(400).json({ error: 'Quantity must be a whole number above 0.' });
  if (targetPrice != null && !(targetPrice > 0)) return res.status(400).json({ error: 'Target price must be a number above 0.' });
  try {
    const input = { type: 'discover', product, quantity, targetPrice, country };
    const runId = await createRun(input, req.user.id);
    runDiscover(makeCtx(runId), input).catch((e) => console.error('discover failed', runId, e));
    res.json({ runId });
  } catch {
    res.status(500).json({ error: 'Could not start the search.' });
  }
});

// "Find 10 more": re-opens a finished supplier search and screens the next page of 10.
app.post('/api/runs/:id/more', async (req, res) => {
  const run = await ownedRun(req, res);
  if (!run) return;
  if (run.input?.type !== 'discover' || !run.result) return res.status(404).json({ error: 'Supplier search not found.' });
  if (run.status === 'running') return res.status(409).json({ error: 'This search is already running.' });
  if (run.result.exhausted) return res.status(400).json({ error: 'No more suppliers found for this product.' });
  try {
    const db = await getDb();
    const { modifiedCount } = await db.collection('runs').updateOne({ _id: run._id, status: { $ne: 'running' } }, { $set: { status: 'running' } });
    if (!modifiedCount) return res.status(409).json({ error: 'This search is already running.' });
    const startSeq = Math.max(0, ...(run.events || []).map((e) => e.seq || 0));
    runDiscoverMore(makeCtx(req.params.id, { startSeq }), run.result).catch((e) => console.error('more failed', req.params.id, e));
    res.json({ runId: req.params.id, startSeq });
  } catch {
    res.status(500).json({ error: 'Could not load more suppliers.' });
  }
});

// A small context for one-off Olostep calls outside a run (inquiry writing).
const oneOffCtx = (limit) => ({ credits: 0, limit, emit() {}, step() {} });

app.post('/api/runs/:id/rfq', async (req, res) => {
  const run = await ownedRun(req, res);
  if (!run) return;
  if (!run.result?.claims?.length) return res.status(404).json({ error: 'Run a supplier check first.' });
  const b = req.body || {};
  const quantity = num(b.quantity);
  const targetPrice = num(b.targetPrice);
  if (quantity != null && !(Number.isInteger(quantity) && quantity > 0)) return res.status(400).json({ error: 'Quantity must be a whole number above 0.' });
  if (targetPrice != null && !(targetPrice > 0)) return res.status(400).json({ error: 'Target price must be a number above 0.' });
  try {
    const ctx = oneOffCtx(25);
    const rfq = await writeRfq(ctx, run.result, { product: String(b.product || '').trim().slice(0, 120), quantity, targetPrice });
    rfq.credits = ctx.credits;
    const db = await getDb();
    await db.collection('runs').updateOne({ _id: run._id }, { $set: { rfq } });
    res.json(rfq);
  } catch (e) {
    res.status(502).json({ error: e.message });
  }
});

// Certificate check against issuer and registry databases (about 25–45 credits).
app.post('/api/runs/:id/certs', async (req, res) => {
  const run = await ownedRun(req, res);
  if (!run) return;
  if (!run.result?.claims?.length) return res.status(404).json({ error: 'Run a supplier check first.' });
  try {
    const ctx = oneOffCtx(60);
    const certs = await checkCertificates(ctx, run.result);
    certs.credits = ctx.credits;
    const db = await getDb();
    await db.collection('runs').updateOne({ _id: run._id }, { $set: { certs } });
    res.json(certs);
  } catch (e) {
    res.status(e.message.startsWith('This supplier does not claim') ? 400 : 502).json({ error: e.message });
  }
});

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[a-z]{2,}$/i;

app.post('/api/runs/:id/watch', async (req, res) => {
  const run = await ownedRun(req, res);
  if (!run) return;
  if (!run.result?.claims?.length) return res.status(404).json({ error: 'Run a supplier check first.' });
  const email = String(req.body?.email || '').trim();
  if (email && !EMAIL.test(email)) return res.status(400).json({ error: 'Enter a valid email address, or leave it empty.' });
  try {
    res.json(await startWatch(run, email));
  } catch (e) {
    res.status(502).json({ error: `Olostep could not create the monitor: ${e.message}` });
  }
});

app.get('/api/runs/:id/watch', async (req, res) => {
  const run = await ownedRun(req, res);
  if (!run) return;
  try {
    res.json(await watchStatus(run));
  } catch (e) {
    res.json({ monitor: run.monitor || null, events: [], error: e.message });
  }
});

// Create (or return) the read-only share link for a finished run; DELETE stops sharing.
app.post('/api/runs/:id/share', async (req, res) => {
  const run = await ownedRun(req, res);
  if (!run) return;
  if (!run.result || run.status === 'running') return res.status(400).json({ error: 'Share the report once it has finished.' });
  const token = run.shareToken || randomBytes(18).toString('base64url');
  const db = await getDb();
  await db.collection('runs').updateOne({ _id: run._id }, { $set: { shareToken: token } });
  res.json({ token });
});

app.delete('/api/runs/:id/share', async (req, res) => {
  const run = await ownedRun(req, res);
  if (!run) return;
  const db = await getDb();
  await db.collection('runs').updateOne({ _id: run._id }, { $unset: { shareToken: '' } });
  res.json({ ok: true });
});

app.get('/api/runs/:id', async (req, res) => {
  const run = await ownedRun(req, res);
  if (!run) return;
  const { userId, ...rest } = run;
  res.json(rest);
});

// Server-sent events: replays stored events, then streams live ones until the run ends.
app.get('/api/runs/:id/events', async (req, res) => {
  const id = req.params.id;
  const bus = getBus(id);
  const buffered = [];
  const onEvent = (e) => buffered.push(e);
  bus?.on('event', onEvent);

  const run = await getRun(id).catch(() => null);
  if (!canAccess(run, req.user)) {
    bus?.off('event', onEvent);
    return res.status(404).json({ error: 'Run not found' });
  }

  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  let lastSeq = 0;
  const send = (data) => res.write(`data: ${JSON.stringify(data)}\n\n`);
  const sendEvent = (e) => {
    if (e.seq <= lastSeq) return;
    lastSeq = e.seq;
    send({ kind: 'event', ...e });
  };
  const sendDone = (d) => {
    send({ kind: 'done', ...d });
    res.end();
  };

  for (const e of [...(run.events || [])].sort((a, b) => a.seq - b.seq)) sendEvent(e);
  bus?.off('event', onEvent);
  for (const e of buffered) sendEvent(e);

  if (run.status !== 'running' || !bus) return sendDone({ status: run.status, result: run.result, error: run.error });

  bus.on('event', sendEvent);
  bus.once('done', sendDone);
  req.on('close', () => {
    bus.off('event', sendEvent);
    bus.off('done', sendDone);
  });
});

// The signed-in user's own checks and supplier searches, newest first.
app.get('/api/history', async (req, res) => {
  try {
    const db = await getDb();
    const rows = await db
      .collection('runs')
      .find(
        { userId: toObjectId(req.user.id) },
        {
          projection: {
            input: 1,
            status: 1,
            createdAt: 1,
            'result.company': 1,
            'result.country': 1,
            'result.kind': 1,
            'result.score.total': 1,
            'result.claims.verdict': 1,
            'result.candidates.name': 1,
            'result.pages': 1,
            'result.credits': 1,
          },
        },
      )
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();
    res.json(
      rows.map((r) => ({
        runId: r._id.toString(),
        type: r.input?.type === 'discover' ? 'discover' : 'verify',
        status: r.status,
        createdAt: r.createdAt,
        url: r.input?.url,
        product: r.input?.product,
        company: r.result?.company,
        country: r.result?.country || r.input?.country || '',
        kind: r.result?.kind,
        score: r.result?.score?.total ?? null,
        claims: r.result?.claims?.length || 0,
        contradicted: r.result?.claims?.filter((c) => c.verdict === 'CONTRADICTED').length || 0,
        suppliers: r.result?.candidates?.length || 0,
        pages: r.result?.pages || 0,
        credits: r.result?.credits || 0,
      })),
    );
  } catch {
    res.status(500).json({ error: 'Could not load your history.' });
  }
});

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

// Serve the built web app in production.
const dist = fileURLToPath(new URL('../web/dist', import.meta.url));
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(`${dist}/index.html`));
}

const port = Number(process.env.PORT || 8787);
app.listen(port, () => console.log(`SourceProof API on http://localhost:${port}`));
