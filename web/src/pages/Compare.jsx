import { useEffect, useState } from 'react';
import { getRun } from '../api.js';
import { Icon, ScoreBand, Spinner, TYPE_LABELS, VerdictBadge, scoreTone } from '../ui.jsx';
import { useStaggerIn } from '../motion.js';

const CLAIM_ORDER = ['business_type', 'year_founded', 'years_in_business', 'factory_size', 'employees', 'production_capacity', 'address', 'export_markets', 'certification'];
const KIND = { alibaba: 'Alibaba', marketplace: 'Marketplace', website: 'Website' };
const yesNo = (v, yes, no) => (v === 'yes' ? yes : v === 'no' ? no : 'Unknown');

// The facts compared for every supplier, built only from saved check results.
function rowsFor(runs) {
  const claimTypes = CLAIM_ORDER.filter((t) => runs.some((r) => r.result.claims.some((c) => c.type === t)));
  return [
    { label: 'Evidence score', cell: (r) => <Score score={r.result.score?.total} /> },
    { label: 'Country', cell: (r) => r.result.country || 'Unknown' },
    { label: 'Checked from', cell: (r) => KIND[r.result.kind] || 'Website' },
    { label: 'Independent sources say', cell: (r) => <span className="capitalize">{r.result.profile?.businessType || 'Unknown'}</span> },
    { label: 'Registered company', cell: (r) => yesNo(r.result.profile?.registered, 'Found', 'Not found') },
    {
      label: 'Public complaints',
      cell: (r) => (r.result.profile?.complaints === 'yes' ? (r.result.profile.complaintsConfirmed ? 'Found' : 'Possible, unconfirmed') : yesNo(r.result.profile?.complaints, 'Found', 'None found')),
    },
    {
      label: 'Claims',
      cell: (r) => {
        const n = (v) => r.result.claims.filter((c) => c.verdict === v).length;
        return `${n('SUPPORTED')} supported · ${n('CONTRADICTED')} contradicted · ${n('NOT_VERIFIED')} not verified`;
      },
    },
    {
      label: 'Certificate check',
      cell: (r) => {
        const list = r.certs?.certificates;
        if (!list) return <span className="text-slate-500">Not run</span>;
        return `${list.filter((c) => c.status === 'VERIFIED').length} of ${list.length} found in a registry`;
      },
    },
    ...claimTypes.map((t) => ({
      label: TYPE_LABELS[t] || t,
      cell: (r) => {
        const list = r.result.claims.filter((c) => c.type === t);
        if (!list.length) return <span className="text-slate-500">Not claimed</span>;
        return (
          <ul className="space-y-1.5">
            {list.slice(0, 4).map((c) => (
              <li key={c.id}>
                <VerdictBadge verdict={c.verdict} />
                <div className="mt-0.5 text-slate-800">{c.value}</div>
              </li>
            ))}
            {list.length > 4 && <li className="text-xs text-slate-500">+{list.length - 4} more</li>}
          </ul>
        );
      },
    })),
  ];
}

function Score({ score }) {
  if (score == null) return <span className="text-slate-500">No score</span>;
  return (
    <div>
      <span className={`font-display text-3xl font-semibold ${scoreTone(score).text}`}>{score}</span>
      <span className="text-xs text-slate-500"> /100</span>
      <div>
        <ScoreBand score={score} />
      </div>
    </div>
  );
}

export default function Compare({ ids }) {
  const [runs, setRuns] = useState(null);
  const [error, setError] = useState('');
  const scope = useStaggerIn(runs ? `compare:${ids.join()}` : null, '[data-stagger]', [runs]);

  useEffect(() => {
    Promise.all(ids.slice(0, 3).map((id) => getRun(id).then((r) => (r ? { ...r, id } : null))))
      .then((list) => {
        const ok = list.filter((r) => r?.result?.claims?.length);
        if (ok.length < 2) setError('Pick at least two finished supplier checks to compare.');
        setRuns(ok);
      })
      .catch(() => setError('Could not load these checks.'));
  }, [ids]);

  const header = (
    <div>
      <a href="#/" className="text-sm text-teal-700 hover:underline">
        ← Back to history
      </a>
      <h1 className="mt-1 text-2xl font-semibold text-slate-900">Compare suppliers</h1>
      <p className="text-sm text-slate-500">Side by side from saved checks. Opening this uses no credits.</p>
    </div>
  );

  if (error)
    return (
      <div className="space-y-4">
        {header}
        <p role="alert" className="inline-flex items-center gap-1.5 text-sm text-rose-700">
          <Icon name="alert" /> {error}
        </p>
      </div>
    );
  if (!runs)
    return (
      <div className="space-y-4">
        {header}
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Spinner /> Loading checks…
        </p>
      </div>
    );

  const rows = rowsFor(runs);
  const best = runs.reduce((a, b) => ((b.result.score?.total ?? -1) > (a.result.score?.total ?? -1) ? b : a));
  const name = (r) => (
    <a href={`#/run/${r.id}`} className="font-display text-base font-semibold text-slate-900 hover:text-teal-800 hover:underline">
      {r.result.company}
    </a>
  );

  return (
    <div ref={scope} className="space-y-5">
      {header}
      <p data-stagger className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-900 ring-1 ring-inset ring-teal-700/20">
        <Icon name="check" strokeWidth={2.6} /> Most independent evidence: <span className="font-medium">{best.result.company}</span> ({best.result.score?.total}/100). This ranks evidence, not honesty.
      </p>

      {/* Wide screens: a table with suppliers across. */}
      <div data-stagger className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm md:block">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200">
              <th className="w-44 px-4 py-3 text-xs font-medium text-slate-500">Supplier</th>
              {runs.map((r) => (
                <th key={r.id} className="px-4 py-3 align-bottom">
                  {name(r)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row) => (
              <tr key={row.label} className="align-top">
                <th scope="row" className="px-4 py-3 text-xs font-medium text-slate-500">
                  {row.label}
                </th>
                {runs.map((r) => (
                  <td key={r.id} className="px-4 py-3 text-slate-800">
                    {row.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Phones: one card per supplier. */}
      <div className="space-y-4 md:hidden">
        {runs.map((r) => (
          <section key={r.id} data-stagger className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            {name(r)}
            <dl className="mt-3 divide-y divide-slate-100 text-sm">
              {rows.map((row) => (
                <div key={row.label} className="grid grid-cols-[7.5rem_1fr] gap-3 py-2">
                  <dt className="text-xs font-medium text-slate-500">{row.label}</dt>
                  <dd className="min-w-0 text-slate-800">{row.cell(r)}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </div>
  );
}
