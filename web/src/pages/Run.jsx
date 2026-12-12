import { useEffect, useRef, useState } from 'react';
import ActivityLog, { summarise } from '../components/ActivityLog.jsx';
import Result from '../components/Result.jsx';
import DiscoverResult from '../components/DiscoverResult.jsx';
import ShareButton from '../components/ShareButton.jsx';
import { getRun, loadMore } from '../api.js';
import { Icon, Spinner, secs } from '../ui.jsx';

export default function Run({ id }) {
  const [events, setEvents] = useState([]);
  const [done, setDone] = useState(null);
  const [fatal, setFatal] = useState('');
  const [run, setRun] = useState(null);
  const [showLog, setShowLog] = useState(false);
  const [reopen, setReopen] = useState(0); // bump to re-subscribe after "Find 10 more"
  const [moreFrom, setMoreFrom] = useState(null); // event seq where the current "more" started
  const [moreError, setMoreError] = useState('');
  const started = useRef(Date.now());

  async function findMore() {
    setMoreError('');
    try {
      const { startSeq } = await loadMore(id);
      setMoreFrom(startSeq);
      setReopen((n) => n + 1);
    } catch (e) {
      setMoreError(e.message);
    }
  }

  useEffect(() => {
    let es;
    let closed = false;
    let retry;

    const addEvent = (e) => setEvents((list) => (list.some((x) => x.seq === e.seq) ? list : [...list, e].sort((a, b) => a.seq - b.seq)));

    function open() {
      es = new EventSource(`/api/runs/${id}/events`);
      es.onmessage = (m) => {
        const d = JSON.parse(m.data);
        if (d.kind === 'event') addEvent(d);
        else if (d.kind === 'done') {
          setDone(d);
          setMoreFrom(null);
          es.close();
          getRun(id).then((r) => r && setRun(r)).catch(() => {}); // picks up saved inquiry / monitor
        }
      };
      es.onerror = async () => {
        es.close();
        if (closed) return;
        try {
          const run = await getRun(id);
          if (!run) return setFatal('This check was not found.');
          (run.events || []).forEach(addEvent);
          if (run.status !== 'running') {
            setDone({ status: run.status, result: run.result, error: run.error });
            setMoreFrom(null);
          } else retry = setTimeout(open, 2000);
        } catch {
          retry = setTimeout(open, 3000);
        }
      };
    }

    getRun(id)
      .then((r) => r && setRun(r))
      .catch(() => {});
    open();
    return () => {
      closed = true;
      clearTimeout(retry);
      es?.close();
    };
  }, [id, reopen]);

  const running = (!done && !fatal) || moreFrom != null;
  const isDiscover = run?.input?.type === 'discover';
  const s = summarise(events);

  if (fatal)
    return (
      <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-5 text-rose-800">
        <p className="inline-flex items-center gap-1.5 font-medium">
          <Icon name="alert" /> {fatal}
        </p>
        <a href="#/" className="mt-2 inline-block text-sm underline">
          Start a new check
        </a>
      </div>
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <a href="#/" className="text-sm text-teal-700 hover:underline">
            ← New check
          </a>
          <h1 className="mt-1 truncate text-2xl font-semibold text-slate-900">
            {isDiscover ? `Finding suppliers: ${run.input.product}` : done?.result?.company || 'Checking supplier'}
          </h1>
          {run?.input?.url && <p className="truncate text-sm text-slate-500">{run.input.url}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600 tabular-nums">
          {!running && done?.result && run && <ShareButton runId={id} initialToken={run.shareToken} key={run.shareToken || 'none'} />}
          {running ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-teal-50 px-3 py-1 text-teal-800">
              <span className="pulse-dot h-2 w-2 rounded-full bg-teal-600" /> Running · {s.calls} Olostep calls · {s.credits} credits
            </span>
          ) : (
            done?.result && (
              <span>
                {done.result.credits ?? s.credits} credits · {secs(done.result.ms ?? Date.now() - started.current)}
                {(done.result.creditsSaved || 0) > 0 && <span className="text-slate-500"> · {done.result.creditsSaved} saved by cache</span>}
              </span>
            )
          )}
        </div>
      </div>

      {running && <ActivityLog events={moreFrom != null ? events.filter((e) => e.seq > moreFrom) : events} running />}

      {done && (
        <>
          {done.status === 'error' && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <p className="inline-flex items-center gap-1.5 font-medium">
                <Icon name="alert" /> Error: the check could not finish.
              </p>
              <p className="mt-1">{done.error}</p>
              <p className="mt-2 text-rose-700">Nothing below is invented: only results gathered before the error are shown.</p>
            </div>
          )}
          {done.status === 'partial' && (
            <div role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="inline-flex items-center gap-1.5 font-medium">
                <Icon name="alert" /> Partial result
              </p>
              <p className="mt-1">
                {done.error} {isDiscover ? 'Suppliers found so far are shown.' : 'Claims that could not be checked are shown as Not verified.'}
              </p>
            </div>
          )}
          {done.result?.type === 'discover' && done.result.candidates?.length > 0 && (
            <DiscoverResult result={done.result} onMore={findMore} busy={moreFrom != null} moreError={moreError} />
          )}
          {done.result?.claims?.length > 0 && <Result result={done.result} runId={id} run={run} key={run ? 'loaded' : 'pending'} />}
          {done.status !== 'error' && !done.result?.claims?.length && !done.result?.candidates?.length && (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
              <p className="font-medium text-slate-900">{isDiscover ? 'No suppliers found' : 'No claims found'}</p>
              <p className="mt-1">
                {isDiscover
                  ? 'No supplier pages matched this product. Try a more specific product name.'
                  : 'Olostep read the supplier’s pages but found no claims it could quote word for word. Try the company’s About or profile page instead.'}
              </p>
              <a href="#/" className="mt-3 inline-block font-medium text-teal-700 hover:underline">
                Start a new check
              </a>
            </div>
          )}

          <div>
            <button onClick={() => setShowLog((v) => !v)} className="text-sm font-medium text-teal-700 hover:underline">
              {showLog ? 'Hide' : 'Show'} the Olostep activity log ({s.calls} calls)
            </button>
            {showLog && (
              <div className="mt-3">
                <ActivityLog events={events} running={false} />
              </div>
            )}
          </div>
        </>
      )}

      {running && events.length === 0 && (
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Spinner /> Connecting…
        </p>
      )}
    </div>
  );
}
