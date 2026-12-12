import { useState } from 'react';
import { shareRun, unshareRun } from '../api.js';
import { Icon, Spinner } from '../ui.jsx';

const linkFor = (token) => `${window.location.origin}/#/share/${token}`;

// Creates a read-only link to this report that works without an account, with copy and stop-sharing.
export default function ShareButton({ runId, initialToken }) {
  const [token, setToken] = useState(initialToken || null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  async function act(fn) {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  const copy = (t) =>
    navigator.clipboard?.writeText(linkFor(t)).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });

  if (!token)
    return (
      <div className="flex items-center gap-2">
        <button
          onClick={() =>
            act(async () => {
              const t = await shareRun(runId);
              setToken(t);
              await copy(t);
            })
          }
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-sm ring-1 ring-inset ring-slate-300 hover:bg-slate-50 disabled:opacity-60"
        >
          {busy ? <Spinner className="h-3.5 w-3.5" /> : <Icon name="external" className="h-3.5 w-3.5" />}
          Share report
        </button>
        {error && <span className="text-xs text-rose-700">{error}</span>}
      </div>
    );

  return (
    <div className="flex w-full flex-wrap items-center gap-2 rounded-lg bg-white p-2 shadow-sm ring-1 ring-inset ring-slate-200 sm:w-auto">
      <input readOnly value={linkFor(token)} onFocus={(e) => e.target.select()} aria-label="Share link" className="min-w-0 flex-1 bg-transparent px-1 text-xs text-slate-700 outline-none sm:w-64" />
      <button onClick={() => copy(token)} className="inline-flex items-center gap-1 rounded-md bg-teal-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800">
        <Icon name={copied ? 'check' : 'copy'} className="h-3.5 w-3.5" />
        {copied ? 'Copied' : 'Copy link'}
      </button>
      <button
        onClick={() =>
          act(async () => {
            await unshareRun(runId);
            setToken(null);
          })
        }
        disabled={busy}
        className="rounded-md px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      >
        Stop sharing
      </button>
      {error && <span className="w-full text-xs text-rose-700">{error}</span>}
    </div>
  );
}
