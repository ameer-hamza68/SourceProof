import { useState } from 'react';
import { checkCerts } from '../api.js';
import { Card, ExtLink, Icon, Spinner, host } from '../ui.jsx';
import { useStaggerIn } from '../motion.js';

const STATUS = {
  VERIFIED: { label: 'Record found', icon: 'check', cls: 'bg-teal-50 text-teal-800 ring-teal-700/25' },
  NO_RECORD: { label: 'No registry record', icon: 'alert', cls: 'bg-amber-50 text-amber-900 ring-amber-600/25' },
  NOT_VERIFIED: { label: 'Not verified', icon: 'question', cls: 'bg-slate-100 text-slate-700 ring-slate-500/20' },
};

function CertRow({ c }) {
  const s = STATUS[c.status] || STATUS.NOT_VERIFIED;
  const facts = [c.standard && `Standard: ${c.standard}`, c.certificateNumber && `No. ${c.certificateNumber}`, c.issuer && `Issuer: ${c.issuer}`, c.validUntil && `Valid until ${c.validUntil}`].filter(Boolean);
  return (
    <li data-stagger className="py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xs text-slate-500">Supplier claims</div>
          <div className="text-sm font-medium text-slate-900">{c.claim}</div>
        </div>
        <span className={`inline-flex shrink-0 items-center gap-1 rounded-full py-0.5 pr-2.5 pl-1.5 text-xs font-medium ring-1 ring-inset ${s.cls}`}>
          <Icon name={s.icon} className="h-3.5 w-3.5" strokeWidth={2.6} />
          {s.label}
        </span>
      </div>
      {c.status === 'VERIFIED' && facts.length > 0 && <p className="mt-1 text-xs text-slate-700">{facts.join(' · ')}</p>}
      {c.quote && (
        <blockquote className="mt-2 rounded-lg bg-teal-50 p-3 text-sm text-slate-800">
          “{c.quote}”
          {c.registryUrl && (
            <ExtLink href={c.registryUrl} className="mt-1 flex items-center gap-1 text-xs">
              {host(c.registryUrl)} <Icon name="external" className="h-3 w-3" />
            </ExtLink>
          )}
        </blockquote>
      )}
      <p className="mt-1 text-xs text-slate-600">{c.reason}</p>
    </li>
  );
}

export default function CertCard({ runId, claims, saved, readOnly }) {
  const [data, setData] = useState(saved || null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const list = useStaggerIn(data ? `certs:${runId}:${data.checkedAt}` : null, '[data-stagger]', [data]);
  const claimed = claims.filter((c) => c.type === 'certification').length;

  async function run() {
    setBusy(true);
    setError('');
    try {
      setData(await checkCerts(runId));
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  const counts = data ? Object.fromEntries(Object.keys(STATUS).map((k) => [k, data.certificates.filter((c) => c.status === k).length])) : {};

  return (
    <Card
      title="Certificate check"
      subtitle="Each claimed certificate looked up in issuer and registry databases (IAF CertSearch, certification bodies, EU NANDO, FDA). Registry quotes are re-read and checked word for word."
    >
      {!data ? (
        claimed === 0 ? (
          <p className="text-sm text-slate-600">No certificates were claimed on the pages read, so there is nothing to look up.</p>
        ) : readOnly ? (
          <p className="text-sm text-slate-600">Certificates were not checked for this report.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={run} disabled={busy} className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-teal-800 disabled:opacity-60">
              {busy && <Spinner className="h-3.5 w-3.5" />}
              {busy ? 'Searching registries…' : `Check ${Math.min(claimed, 6)} certificate${claimed === 1 ? '' : 's'}`}
            </button>
            <span className="text-xs text-slate-500">About 25–45 credits, under a minute.</span>
          </div>
        )
      ) : (
        <>
          <p className="text-sm text-slate-700">
            {counts.VERIFIED} of {data.certificates.length} found in a registry
            {counts.NO_RECORD ? ` · ${counts.NO_RECORD} with no public record` : ''}
            {counts.NOT_VERIFIED ? ` · ${counts.NOT_VERIFIED} not verified` : ''}.
          </p>
          <ul ref={list} className="divide-y divide-slate-100">
            {data.certificates.map((c, i) => (
              <CertRow key={i} c={c} />
            ))}
          </ul>
          <p className="mt-2 text-xs text-slate-500">
            No public record does not mean a certificate is fake: many registers, including IAF CertSearch, only show results to signed-in users. Ask the supplier for the certificate number and look it up on{' '}
            <ExtLink href="https://www.iafcertsearch.org/search/certified-entities">IAF CertSearch</ExtLink> or the issuer’s site.
            {data.credits != null && ` · ${data.credits} credits`}
          </p>
        </>
      )}
      {error && (
        <p role="alert" className="mt-2 inline-flex items-center gap-1.5 text-sm text-rose-700">
          <Icon name="alert" /> {error}
        </p>
      )}
    </Card>
  );
}
