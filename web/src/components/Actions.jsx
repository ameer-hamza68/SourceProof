// Inquiry (RFQ) writer and "Watch this supplier" cards shown under a full check.
import { useEffect, useState } from 'react';
import { writeRfq, startWatch, getWatch } from '../api.js';
import { Card, Spinner } from '../ui.jsx';

const field = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20';
const btn = 'inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60';

function CopyBox({ title, subject, body, lang }) {
  const [copied, setCopied] = useState(false);
  const text = `${subject ? `Subject: ${subject}\n\n` : ''}${body}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  }
  return (
    <div className="flex min-w-0 flex-col rounded-lg border border-slate-200">
      <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2">
        <span className="text-xs font-medium text-slate-600">{title}</span>
        <button onClick={copy} className="rounded-md px-2 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50">
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <div lang={lang} className="whitespace-pre-wrap px-3 py-2 text-sm text-slate-800">
        {subject && <div className="mb-2 font-medium">{subject}</div>}
        {body}
      </div>
    </div>
  );
}

export function RfqCard({ runId, saved, country }) {
  const [f, setF] = useState({ product: saved?.product || '', quantity: saved?.quantity || '', targetPrice: saved?.targetPrice || '' });
  const [rfq, setRfq] = useState(saved || null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function go(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      setRfq(await writeRfq(runId, f));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Inquiry to the supplier" subtitle={`Written by Olostep Answers in English${country ? ' and the supplier’s business language' : ''}. It asks for proof of every claim that was not confirmed. About 20 credits.`}>
      <form onSubmit={go} className="grid gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
        <input value={f.product} onChange={set('product')} placeholder="Product (optional)" className={field} aria-label="Product" />
        <input value={f.quantity} onChange={set('quantity')} inputMode="numeric" placeholder="Quantity" className={field} aria-label="Quantity" />
        <input value={f.targetPrice} onChange={set('targetPrice')} inputMode="decimal" placeholder="USD/unit" className={field} aria-label="Target price in USD per unit" />
        <button disabled={busy} className={btn}>
          {busy && <Spinner className="h-3.5 w-3.5" />}
          {busy ? 'Writing…' : rfq ? 'Rewrite' : 'Write inquiry'}
        </button>
      </form>
      {error && <p className="mt-2 text-sm text-rose-700">{error}</p>}
      {rfq && (
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <CopyBox title="English" subject={rfq.subjectEn} body={rfq.bodyEn} lang="en" />
          {rfq.bodyLocal && <CopyBox title={rfq.language} subject={rfq.subjectLocal} body={rfq.bodyLocal} />}
        </div>
      )}
      {rfq && <p className="mt-2 text-xs text-slate-500">This is a draft. Read it before sending.</p>}
    </Card>
  );
}

export function WatchCard({ runId, saved }) {
  const [state, setState] = useState({ monitor: saved || null, events: [] });
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (saved?.id) getWatch(runId).then((s) => s.monitor && setState(s));
  }, [runId, saved?.id]);

  async function go(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      setState(await startWatch(runId, email.trim()));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function refresh() {
    setBusy(true);
    setState(await getWatch(runId));
    setBusy(false);
  }

  const m = state.monitor;
  return (
    <Card title="Watch this supplier" subtitle="An Olostep Monitor re-checks the supplier’s pages every day and records any change to its claims or new complaints.">
      {!m ? (
        <form onSubmit={go} className="flex flex-col gap-2 sm:flex-row">
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email for alerts (optional)" className={`${field} sm:flex-1`} aria-label="Email for alerts" />
          <button disabled={busy} className={btn}>
            {busy && <Spinner className="h-3.5 w-3.5" />}
            Start watching
          </button>
        </form>
      ) : (
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>
              Status: <span className="font-medium capitalize">{m.status}</span>
            </span>
            <span>Checks: {m.frequency}</span>
            {m.nextRunAt && <span>Next check: {new Date(m.nextRunAt).toLocaleString()}</span>}
            <span>{m.email ? 'Email alerts on' : 'No email alerts'}</span>
            <button onClick={refresh} disabled={busy} className="text-teal-700 hover:underline">
              Refresh
            </button>
          </div>
          {m.status === 'provisioning' && <p className="text-xs text-slate-500">Olostep is planning the monitor. This takes a minute or two.</p>}
          {m.errorMessage && <p className="text-rose-700">{m.errorMessage}</p>}
          <div>
            <div className="text-xs font-medium text-slate-600">Changes detected</div>
            {state.events.length ? (
              <ul className="mt-1 space-y-1">
                {state.events.map((e) => (
                  <li key={e.id} className="rounded-md bg-slate-50 px-3 py-2">
                    <span className="text-xs text-slate-500">{new Date(e.created * 1000).toLocaleString()}</span>
                    {e.changed && <span className="ml-2 rounded bg-amber-100 px-1.5 text-xs text-amber-900">changed</span>}
                    <div className="text-slate-800">{e.summary || 'Snapshot taken'}</div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-slate-500">No checks have run yet.</p>
            )}
          </div>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-rose-700">{error}</p>}
    </Card>
  );
}
