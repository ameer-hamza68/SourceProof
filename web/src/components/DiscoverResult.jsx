import { useEffect, useState } from 'react';
import { startVerify } from '../api.js';
import { Card, ExtLink, ScoreBand, Spinner, scoreTone, host } from '../ui.jsx';
import { useStaggerIn } from '../motion.js';

function Fact({ label, fact, fallback = 'Not stated' }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="truncate text-sm text-slate-900" title={fact?.quote ? `“${fact.quote}”` : ''}>
        {fact?.value || <span className="text-slate-400">{fallback}</span>}
      </dd>
    </div>
  );
}

function Candidate({ c, rank, readOnly }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const tone = scoreTone(c.score.total);

  async function fullCheck() {
    setBusy(true);
    setError('');
    try {
      window.location.hash = `#/run/${await startVerify(c.url)}`;
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <li data-stagger className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start gap-3">
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 text-sm font-semibold text-slate-700">{rank}</div>
        <div className="min-w-0 flex-1">
          <div className="font-medium text-slate-900">{c.name}</div>
          <div className="text-xs text-slate-500">
            {[c.country, host(c.url)].filter(Boolean).join(' · ')} · <ExtLink href={c.url}>open page</ExtLink>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <div className={`font-display text-2xl font-semibold ${tone.text}`}>{c.score.total}</div>
          <ScoreBand score={c.score.total} />
          <div className="text-[11px] text-slate-500">quick screen</div>
        </div>
      </div>

      {c.error ? (
        <p className="mt-3 text-sm text-slate-600">This page could not be read: {c.error}</p>
      ) : (
        <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-2 min-[400px]:grid-cols-2 sm:grid-cols-4">
          <Fact label="Says it is" fact={c.facts.business_type} />
          <div className="min-w-0">
            <dt className="text-xs text-slate-500">Independent sources say</dt>
            <dd className="text-sm capitalize text-slate-900">{c.check.businessType}</dd>
          </div>
          <Fact label="MOQ" fact={c.facts.moq} />
          <Fact label="Price" fact={c.facts.price} />
          <Fact label="Years" fact={c.facts.years_in_business} />
          <div className="min-w-0 min-[400px]:col-span-2 sm:col-span-3">
            <dt className="text-xs text-slate-500">Certifications claimed</dt>
            <dd className="truncate text-sm text-slate-900">{c.facts.certifications?.map((x) => x.value).join(', ') || <span className="text-slate-400">None stated</span>}</dd>
          </div>
        </dl>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button onClick={fullCheck} disabled={busy} hidden={readOnly} className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60">
          {busy && <Spinner className="h-3.5 w-3.5" />}
          Run full check
        </button>
        <button onClick={() => setOpen((v) => !v)} className="text-sm font-medium text-teal-700 hover:underline">
          {open ? 'Hide' : 'Why this score?'}
        </button>
        {error && <span className="text-sm text-rose-700">{error}</span>}
      </div>

      {open && (
        <ul className="mt-3 divide-y divide-slate-100 rounded-lg bg-slate-50 px-3 text-sm">
          {c.score.parts.map((p) => (
            <li key={p.label} className="flex items-start justify-between gap-3 py-2">
              <div className="min-w-0">
                <div className="text-slate-800">{p.label}</div>
                <div className="text-xs text-slate-500">{p.detail}</div>
              </div>
              <div className={`shrink-0 tabular-nums ${p.points < 0 ? 'text-rose-700' : p.points > 0 ? 'text-emerald-700' : 'text-slate-500'}`}>
                {p.points > 0 ? '+' : ''}
                {p.points}
              </div>
            </li>
          ))}
          {c.check.note && <li className="py-2 text-xs text-slate-600">Olostep Answers note: {c.check.note}</li>}
        </ul>
      )}
    </li>
  );
}

export default function DiscoverResult({ result, onMore, busy, moreError, readOnly = false }) {
  const { input } = result;
  const pages = Math.max(1, result.pages || 1);
  const [page, setPage] = useState(pages);
  useEffect(() => setPage(pages), [pages]); // jump to the newest page when one is added
  const candidates = result.candidates.filter((c) => (c.page || 1) === page);
  const offset = result.candidates.filter((c) => (c.page || 1) < page).length;
  const list = useStaggerIn(`discover:${result.candidates[0]?.url}:${page}`, '[data-stagger]', [page]);

  const pager = (
    <div className="flex flex-wrap items-center gap-2">
      {pages > 1 &&
        Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
          <button
            key={p}
            onClick={() => setPage(p)}
            aria-current={p === page ? 'page' : undefined}
            className={`h-9 min-w-9 rounded-lg px-3 text-sm font-medium ring-1 ring-inset ${p === page ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-50'}`}
          >
            {p}
          </button>
        ))}
      {readOnly ? null : result.exhausted ? (
        <span className="text-sm text-slate-500">No more suppliers found for this product.</span>
      ) : (
        <button onClick={onMore} disabled={busy} className="inline-flex h-9 items-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60">
          {busy && <Spinner className="h-3.5 w-3.5" />}
          {busy ? 'Finding 10 more…' : 'Find 10 more suppliers'}
        </button>
      )}
      {!readOnly && !result.exhausted && !busy && <span className="text-xs text-slate-500">About 120–150 credits per page</span>}
      {moreError && <span className="text-sm text-rose-700">{moreError}</span>}
    </div>
  );

  return (
    <div className="space-y-4">
      <Card
        title={`Suppliers for “${input.product}”`}
        subtitle={[input.quantity && `${input.quantity} units`, input.targetPrice && `target USD ${input.targetPrice}/unit`, input.country].filter(Boolean).join(' · ') || 'Any quantity, any country'}
      >
        <p className="text-sm text-slate-600">
          Ranked by a quick screen: what each supplier states on its page (quotes checked word for word) plus an independent check by Olostep Answers. Each page holds 10 suppliers ranked against each other. It is a starting list, not a verdict. Run a full check on a supplier before paying.
        </p>
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-slate-900">
          Page {page} of {pages} · suppliers {offset + 1}–{offset + candidates.length} of {result.candidates.length}
        </h2>
        {pages > 1 && pager}
      </div>
      {candidates.length ? (
        <ol ref={list} className="space-y-3">
          {candidates.map((c, i) => (
            <Candidate key={c.url} c={c} rank={offset + i + 1} readOnly={readOnly} />
          ))}
        </ol>
      ) : (
        <p className="text-sm text-slate-600">No suppliers on this page.</p>
      )}
      <div className="border-t border-slate-200 pt-4">{pager}</div>
    </div>
  );
}
