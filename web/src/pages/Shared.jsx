import { useEffect, useState } from 'react';
import { getShared } from '../api.js';
import Result from '../components/Result.jsx';
import DiscoverResult from '../components/DiscoverResult.jsx';
import { Icon, Spinner } from '../ui.jsx';

// Read-only report opened from a share link. Works with or without an account.
export default function Shared({ token, signedIn }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getShared(token).then(setData, (e) => setError(e.message));
  }, [token]);

  if (error)
    return (
      <div role="alert" className="mx-auto max-w-lg rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-800">
        <p className="inline-flex items-center gap-1.5 font-medium">
          <Icon name="alert" /> {error}
        </p>
        <p className="mt-1 text-sm">The owner may have stopped sharing it.</p>
      </div>
    );
  if (!data)
    return (
      <p className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
        <Spinner /> Loading report…
      </p>
    );

  const r = data.result;
  const isDiscover = data.input?.type === 'discover';
  const checked = new Date(data.finishedAt);
  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-teal-50 px-4 py-3 text-sm text-teal-900 ring-1 ring-inset ring-teal-700/20">
        <span className="font-medium">Shared SourceProof report.</span> Read-only. Checked {Number.isNaN(checked.getTime()) ? '' : checked.toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}.{' '}
        {!signedIn && (
          <a href="#/signup" className="font-medium underline underline-offset-2">
            Check your own suppliers free
          </a>
        )}
      </div>
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{isDiscover ? `Suppliers for “${data.input.product}”` : r.company}</h1>
        {data.input?.url && <p className="truncate text-sm text-slate-500">{data.input.url}</p>}
      </div>
      {data.status === 'partial' && (
        <p role="status" className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <Icon name="alert" /> Partial result: some claims could not be checked and are shown as Not verified.
        </p>
      )}
      {isDiscover ? <DiscoverResult result={r} readOnly /> : <Result result={r} runId={`share:${token}`} run={{ certs: data.certs }} readOnly />}
    </div>
  );
}
