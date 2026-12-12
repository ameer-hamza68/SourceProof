import { useEffect, useState } from 'react';
import { startVerify, startDiscover, getHistory } from '../api.js';
import { Icon, ScoreBand, Spinner, scoreTone } from '../ui.jsx';
import { useStaggerIn } from '../motion.js';

const STEPS = [
  ['Read the supplier’s pages', 'Olostep maps the site or storefront and extracts every claim with its exact quote.'],
  ['Search independent sources', 'Country-aware searches cover company registers, certification bodies, directories and reviews.'],
  ['Check every quote', 'Each claim is marked Supported, Contradicted or Not verified, with a link and a quote checked word for word.'],
];

const input =
  'min-w-0 w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-base shadow-sm outline-none placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20';
const button = 'inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-3 text-base font-medium text-white shadow-sm hover:bg-teal-800 disabled:opacity-60';

function VerifyForm() {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    if (!url.trim()) return setError('Paste a supplier website or marketplace page.');
    setBusy(true);
    setError('');
    try {
      window.location.hash = `#/run/${await startVerify(url.trim())}`;
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <div className="flex flex-col gap-2 sm:flex-row">
        <label htmlFor="url" className="sr-only">
          Supplier URL
        </label>
        <input id="url" type="text" inputMode="url" autoComplete="off" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://supplier.en.alibaba.com or supplier-website.com" className={`${input} flex-1`} />
        <button type="submit" disabled={busy} className={button}>
          {busy && <Spinner />}
          {busy ? 'Starting…' : 'Verify supplier'}
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-left text-sm text-rose-700">
          {error}
        </p>
      )}
      <p className="mt-2 text-xs text-slate-500">A new check takes about 1–2 minutes and 100–120 Olostep credits. Checks already run open instantly.</p>
    </form>
  );
}

function DiscoverForm() {
  const [f, setF] = useState({ product: '', quantity: '', targetPrice: '', country: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function submit(e) {
    e.preventDefault();
    if (f.product.trim().length < 2) return setError('Enter the product you want to buy.');
    setBusy(true);
    setError('');
    try {
      window.location.hash = `#/run/${await startDiscover(f)}`;
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-2 text-left">
      <label className="block">
        <span className="text-xs font-medium text-slate-600">Product</span>
        <input value={f.product} onChange={set('product')} placeholder="e.g. silicone baby feeding set" className={`${input} mt-1`} />
      </label>
      <div className="grid gap-2 sm:grid-cols-3">
        <label className="block">
          <span className="text-xs font-medium text-slate-600">Quantity (optional)</span>
          <input value={f.quantity} onChange={set('quantity')} inputMode="numeric" placeholder="1000" className={`${input} mt-1`} />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-slate-600">Target price, USD/unit (optional)</span>
          <input value={f.targetPrice} onChange={set('targetPrice')} inputMode="decimal" placeholder="4.50" className={`${input} mt-1`} />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-slate-600">Country (optional)</span>
          <input value={f.country} onChange={set('country')} placeholder="Any country" className={`${input} mt-1`} />
        </label>
      </div>
      {error && (
        <p role="alert" className="text-sm text-rose-700">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={`${button} w-full`}>
        {busy && <Spinner />}
        {busy ? 'Starting…' : 'Find suppliers'}
      </button>
      <p className="text-xs text-slate-500">Shows 10 suppliers per page, ranked with a quick screen (about 165 credits, 1–2 minutes). Add more pages of 10, then run a full check on any of them.</p>
    </form>
  );
}

const when = (d) => {
  const t = new Date(d);
  return Number.isNaN(t.getTime()) ? '' : t.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) + ', ' + t.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
};

function HistoryRow({ h, selected, onToggle, canSelect }) {
  const isSearch = h.type === 'discover';
  const tone = h.score != null ? scoreTone(h.score) : null;
  const title = isSearch ? h.product : h.company || h.url;
  const meta = isSearch
    ? [h.country, `${h.suppliers} supplier${h.suppliers === 1 ? '' : 's'}`, h.pages > 1 ? `${h.pages} pages` : null]
    : [h.country, h.kind === 'alibaba' ? 'Alibaba' : h.kind === 'marketplace' ? 'Marketplace' : h.kind ? 'Website' : null, h.claims ? `${h.claims} claims` : null, h.contradicted ? `${h.contradicted} contradicted` : null];
  return (
    <li data-stagger className="flex items-stretch gap-2">
      {canSelect && (
        <label
          className={`flex w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border bg-white shadow-sm transition-colors hover:border-teal-600/40 ${selected ? 'border-teal-700 bg-teal-50' : 'border-slate-200'}`}
          title="Select to compare"
        >
          <input type="checkbox" checked={selected} onChange={() => onToggle(h.runId)} className="h-4 w-4 accent-teal-700" aria-label={`Compare ${h.company || h.url}`} />
        </label>
      )}
      <a href={`#/run/${h.runId}`} className="group flex min-w-0 flex-1 items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-teal-600/40 hover:shadow">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${isSearch ? 'bg-white text-slate-700 ring-slate-300' : 'bg-teal-50 text-teal-800 ring-teal-700/20'}`}>{isSearch ? 'Search' : 'Check'}</span>
            <span className="truncate font-medium text-slate-900 group-hover:text-teal-800">{title}</span>
          </div>
          <div className="mt-1 truncate text-xs text-slate-500">{[when(h.createdAt), ...meta].filter(Boolean).join(' · ')}</div>
        </div>
        <div className="shrink-0 text-right">
          {h.status === 'running' ? (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
              <Spinner className="h-3.5 w-3.5" /> Running
            </span>
          ) : h.status === 'failed' ? (
            <span className="inline-flex items-center gap-1 text-xs text-rose-700">
              <Icon name="alert" className="h-3.5 w-3.5" /> Failed
            </span>
          ) : tone ? (
            <>
              <div className={`font-display text-2xl font-semibold ${tone.text}`}>
                {h.score}
                <span className="text-xs font-normal text-slate-500"> /100</span>
              </div>
              <ScoreBand score={h.score} />
            </>
          ) : (
            <span className="text-xs text-slate-500">Open</span>
          )}
        </div>
      </a>
    </li>
  );
}

function History() {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('all');
  useEffect(() => {
    getHistory().then(setRows, (e) => setError(e.message));
  }, []);
  const shown = (rows || []).filter((h) => filter === 'all' || h.type === filter);
  const list = useStaggerIn(rows ? 'history' : null, '[data-stagger]', [rows]);
  const [picked, setPicked] = useState([]);
  const toggle = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 3 ? p : [...p, id]));
  const comparable = (h) => h.type === 'verify' && h.score != null && h.status !== 'running';
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">Your history</h2>
        {rows?.length > 0 && (
          <div className="inline-flex rounded-lg bg-slate-200/70 p-1 text-sm">
            {[
              ['all', 'All'],
              ['verify', 'Checks'],
              ['discover', 'Searches'],
            ].map(([k, label]) => (
              <button key={k} onClick={() => setFilter(k)} aria-pressed={filter === k} className={`rounded-md px-3 py-1 font-medium ${filter === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      {error ? (
        <p className="text-sm text-rose-700">{error}</p>
      ) : rows === null ? (
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Spinner /> Loading…
        </p>
      ) : shown.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
          {rows.length === 0 ? 'Nothing here yet. Verify a supplier or find suppliers above, and it will be saved here.' : 'Nothing of this kind yet.'}
        </div>
      ) : (
        <ul ref={list} className="grid gap-3 sm:grid-cols-2">
          {shown.map((h) => (
            <HistoryRow key={h.runId} h={h} canSelect={comparable(h)} selected={picked.includes(h.runId)} onToggle={toggle} />
          ))}
        </ul>
      )}
      {rows?.length > 0 && (
        <p className="mt-2 text-xs text-slate-500">Opening a saved check or search uses no credits. Tick 2 or 3 checks to compare them side by side.</p>
      )}
      {picked.length > 0 && (
        <div className="sticky bottom-4 z-10 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-lg">
          <span>
            {picked.length} of 3 selected{picked.length < 2 ? ' · pick at least 2' : ''}
          </span>
          <div className="flex items-center gap-2">
            <button onClick={() => setPicked([])} className="rounded-lg px-3 py-1.5 font-medium text-slate-200 hover:bg-white/10">
              Clear
            </button>
            <button
              onClick={() => (window.location.hash = `#/compare/${picked.join(',')}`)}
              disabled={picked.length < 2}
              className="rounded-lg bg-white px-3 py-1.5 font-medium text-slate-900 hover:bg-teal-50 disabled:opacity-50"
            >
              Compare {picked.length}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export default function Home({ user }) {
  const [mode, setMode] = useState('verify');
  const first = (user?.name || '').split(' ')[0];

  return (
    <div className="space-y-10">
      <section className="mx-auto max-w-2xl text-center">
        {first && <p className="mb-2 text-sm font-medium text-teal-700">Welcome, {first}</p>}
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Check a supplier before you send money</h1>
        <p className="mt-3 text-base text-slate-600">
          Paste a supplier’s website or its Alibaba, Made-in-China, IndiaMART or Global Sources page. SourceProof checks what they claim against independent sources, anywhere in the world.
        </p>

        <div className="mx-auto mt-6 inline-flex rounded-lg bg-slate-200/70 p-1 text-sm" role="tablist">
          {[
            ['verify', 'Verify a supplier'],
            ['discover', 'Find suppliers'],
          ].map(([k, label]) => (
            <button
              key={k}
              role="tab"
              aria-selected={mode === k}
              onClick={() => setMode(k)}
              className={`rounded-md px-4 py-1.5 font-medium ${mode === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="mt-4">{mode === 'verify' ? <VerifyForm /> : <DiscoverForm />}</div>
      </section>

      <History />

      <section className="grid gap-3 sm:grid-cols-3">
        {STEPS.map(([t, d], i) => (
          <div key={t} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-teal-700">Step {i + 1}</div>
            <div className="mt-1 text-sm font-semibold text-slate-900">{t}</div>
            <p className="mt-1 text-sm text-slate-600">{d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
