import { useEffect, useRef } from 'react';
import { Card, Icon, Spinner, secs } from '../ui.jsx';

const ENDPOINT = {
  searches: 'Search',
  maps: 'Map',
  scrapes: 'Scrape',
  answers: 'Answers',
};

// Real counts per Olostep endpoint: calls made, live vs cached, failures and credits. No estimated progress.
function EndpointProgress({ events }) {
  const rows = Object.entries(ENDPOINT)
    .map(([key, label]) => {
      const calls = events.filter((e) => e.type === 'olostep' && e.endpoint === key);
      return {
        key,
        label,
        total: calls.length,
        live: calls.filter((c) => !c.cached && !c.error).length,
        cached: calls.filter((c) => c.cached).length,
        failed: calls.filter((c) => c.error).length,
        credits: calls.reduce((s, c) => s + (c.credits || 0), 0),
      };
    })
    .filter((r) => r.total);
  if (!rows.length) return null;
  return (
    <dl className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {rows.map((r) => (
        <div key={r.key} className="rounded-lg bg-slate-50 px-3 py-2 ring-1 ring-inset ring-slate-200">
          <dt className="text-xs font-medium text-slate-600">{r.label}</dt>
          <dd className="font-display text-xl font-semibold text-slate-900">{r.total}</dd>
          <dd className="text-[11px] leading-tight text-slate-500">
            {[r.live && `${r.live} live`, r.cached && `${r.cached} cached`, r.failed && `${r.failed} failed`].filter(Boolean).join(' · ')}
            {` · ${r.credits} cr`}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function summarise(events) {
  const calls = events.filter((e) => e.type === 'olostep');
  return {
    calls: calls.length,
    live: calls.filter((c) => !c.cached && !c.error).length,
    cached: calls.filter((c) => c.cached).length,
    credits: calls.reduce((s, c) => s + (c.credits || 0), 0),
    saved: calls.reduce((s, c) => s + (c.saved || 0), 0),
    errors: calls.filter((c) => c.error).length,
  };
}

export default function ActivityLog({ events, running }) {
  const end = useRef(null);
  const s = summarise(events);

  useEffect(() => {
    if (running) end.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [events.length, running]);

  return (
    <Card
      title="Live activity"
      subtitle="Every Olostep call made for this check"
      right={
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600 tabular-nums">
          <span>{s.calls} calls</span>
          <span>{s.credits} credits used</span>
          {s.cached > 0 && <span>{s.cached} from cache (saved {s.saved})</span>}
        </div>
      }
    >
      <EndpointProgress events={events} />
      <ol className="max-h-[420px] space-y-1.5 overflow-y-auto pr-1 text-sm">
        {events.map((e) =>
          e.type === 'step' ? (
            <li key={e.seq} className="flex gap-2 pt-1 text-slate-800">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-600" />
              <span>{e.message}</span>
            </li>
          ) : (
            <li key={e.seq} className="ml-3.5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md bg-slate-50 px-2.5 py-1.5 text-xs">
              <span className="w-16 shrink-0 rounded bg-white px-1.5 py-0.5 text-center font-medium text-slate-800 ring-1 ring-inset ring-slate-200">{ENDPOINT[e.endpoint] || e.endpoint}</span>
              <span className="min-w-0 flex-1 truncate text-slate-600" title={e.target}>
                {e.target}
              </span>
              {e.error ? (
                <span className="inline-flex items-center gap-1 font-medium text-rose-700">
                  <Icon name="alert" className="h-3.5 w-3.5" />
                  Failed ({e.status}): {e.error}
                </span>
              ) : e.cached ? (
                <span className="inline-flex items-center gap-1 text-slate-600">
                  <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.6} />
                  Cached · 0 credits
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-slate-700">
                  <Icon name="check" className="h-3.5 w-3.5 text-teal-700" strokeWidth={2.6} />
                  Live · {e.credits} credits · {secs(e.ms)}
                </span>
              )}
            </li>
          ),
        )}
        {running && (
          <li className="flex items-center gap-2 pt-1 text-slate-500">
            <Spinner className="h-3.5 w-3.5" /> Working…
          </li>
        )}
        {!events.length && !running && <li className="text-slate-500">No activity recorded.</li>}
        <li ref={end} />
      </ol>
    </Card>
  );
}
