import { useCallback, useMemo, useState } from 'react';
import { RfqCard, WatchCard } from './Actions.jsx';
import CertCard from './CertCard.jsx';
import { Card, Drawer, ExtLink, Highlight, Icon, VerdictBadge, TYPE_LABELS, VERDICT_STYLE, scoreTone, host } from '../ui.jsx';
import { useCountUp, useStaggerIn } from '../motion.js';

function ScoreRing({ score, animKey }) {
  const tone = scoreTone(score);
  const shown = useCountUp(animKey, score);
  const r = 42;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative h-28 w-28 shrink-0">
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={r} fill="none" stroke="#D8E3DD" strokeWidth="9" />
        <circle cx="50" cy="50" r={r} fill="none" stroke={tone.ring} strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(c * score) / 100} ${c}`} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className={`font-display text-4xl font-semibold ${tone.text}`} aria-label={`${score} out of 100`}>
            {shown}
          </div>
          <div className="text-[11px] text-slate-500">of 100</div>
        </div>
      </div>
    </div>
  );
}

function ScoreCard({ result, animKey }) {
  const { score } = result;
  const tone = scoreTone(score.total);
  return (
    <Card title="Evidence score" subtitle="How much of what the supplier says is backed by independent sources. It is not a judgement of honesty.">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
        <div className="flex items-center gap-4 sm:flex-col sm:items-center">
          <ScoreRing score={score.total} animKey={animKey} />
          <div className={`inline-flex items-center gap-1.5 text-sm font-medium ${tone.text}`}>
            <Icon name={tone.icon} strokeWidth={2.6} />
            {tone.label}
          </div>
        </div>
        <ul className="flex-1 divide-y divide-slate-100 text-sm">
          {score.parts.map((p) => (
            <li key={p.label} className="flex items-start justify-between gap-3 py-2">
              <div className="min-w-0">
                <div className="font-medium text-slate-800">{p.label}</div>
                <div className="text-xs text-slate-500">{p.detail}</div>
              </div>
              <div className={`shrink-0 text-right tabular-nums ${p.points < 0 ? 'text-rose-700' : p.points > 0 ? 'text-emerald-700' : 'text-slate-500'}`}>
                {p.points > 0 ? '+' : ''}
                {p.points}
                {p.max > 0 && <span className="text-slate-400"> / {p.max}</span>}
              </div>
            </li>
          ))}
          <li className="pt-2 text-xs text-slate-500">{score.formula}</li>
        </ul>
      </div>
    </Card>
  );
}

function Fact({ label, value, sub }) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 font-medium capitalize text-slate-900">{value}</dd>
      {sub && <dd className="mt-0.5 text-xs text-slate-600">{sub}</dd>}
    </div>
  );
}

function ProfileCard({ profile }) {
  if (!profile) return null;
  return (
    <Card title="Company profile from independent sources" subtitle="Olostep Answers summary. Use the sources to confirm.">
      {profile.error ? (
        <p className="text-sm text-slate-600">Could not build the profile: {profile.error}</p>
      ) : (
        <>
          <dl className="grid gap-4 text-sm sm:grid-cols-3">
            <Fact label="Business type" value={profile.businessType} sub={profile.businessTypeBasis} />
            <Fact label="Registered company" value={profile.registered === 'yes' ? 'Found' : profile.registered === 'no' ? 'Not found' : 'Unknown'} sub={profile.registrationDetails} />
            <Fact
              label="Public complaints"
              value={profile.complaints === 'yes' ? (profile.complaintsConfirmed ? 'Found' : 'Possible, unconfirmed') : profile.complaints === 'no' ? 'None found' : 'Unknown'}
              sub={profile.complaintsSummary}
            />
          </dl>
          {profile.sources?.length > 0 && (
            <div className="mt-4 text-xs text-slate-600">
              <span className="font-medium text-slate-700">Sources: </span>
              {profile.sources.map((s, i) => (
                <span key={s}>
                  {i > 0 && ' · '}
                  <ExtLink href={s}>{host(s)}</ExtLink>
                </span>
              ))}
            </div>
          )}
        </>
      )}
    </Card>
  );
}

// Words worth highlighting in quotes: distinctive parts of the company name, plus numbers and key words of the claim.
const GENERIC = /^(co|ltd|limited|company|corp|corporation|inc|llc|group|industry|industries|industrial|technology|trading|international|manufacturing|factory|the|and|of)$/i;
function highlightTerms(company, claim) {
  const name = String(company || '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 4 && !GENERIC.test(w));
  const nums = String(claim?.value || '').match(/\d[\d,.]*/g) || [];
  return [...new Set([...name, ...nums.filter((n) => n.length >= 2)])];
}

function ClaimRow({ c, onOpen }) {
  return (
    <li data-stagger>
      <button onClick={() => onOpen(c)} className="group -mx-2 flex w-[calc(100%+1rem)] items-start gap-3 rounded-lg px-2 py-3 text-left transition-colors hover:bg-slate-50 active:bg-slate-100">
        <div className="w-28 shrink-0 pt-0.5 sm:w-32">
          <VerdictBadge verdict={c.verdict} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs text-slate-500">{TYPE_LABELS[c.type] || c.type}</div>
          <div className="text-sm font-medium text-slate-900">{c.value}</div>
        </div>
        <span className="mt-0.5 hidden shrink-0 text-xs font-medium text-teal-700 group-hover:underline sm:inline">View evidence</span>
        <svg viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 group-hover:text-teal-700" fill="currentColor" aria-hidden="true">
          <path d="M7.5 5.2a.75.75 0 011.06 0l4.27 4.27a.75.75 0 010 1.06L8.56 14.8a.75.75 0 11-1.06-1.06L11.2 10 7.5 6.26a.75.75 0 010-1.06z" />
        </svg>
      </button>
    </li>
  );
}

function ClaimDrawer({ claim, company, onClose }) {
  const terms = highlightTerms(company, claim);
  const v = VERDICT_STYLE[claim?.verdict] || VERDICT_STYLE.NOT_VERIFIED;
  return (
    <Drawer open={Boolean(claim)} onClose={onClose} title={claim ? TYPE_LABELS[claim.type] || claim.type : ''}>
      {claim && (
        <div className="space-y-5 text-sm">
          <div>
            <VerdictBadge verdict={claim.verdict} />
            <p className="mt-2 font-display text-xl font-semibold text-slate-900">{claim.value}</p>
          </div>
          <section className="rounded-lg bg-slate-50 p-4">
            <h3 className="text-xs font-medium text-slate-500">Supplier says</h3>
            <blockquote className="mt-1.5 leading-relaxed text-slate-800">
              “<Highlight text={claim.quote} terms={terms} />”
            </blockquote>
            <ExtLink href={claim.sourceUrl} className="mt-2 inline-flex items-center gap-1 text-xs">
              {host(claim.sourceUrl)} <Icon name="external" className="h-3 w-3" />
            </ExtLink>
          </section>
          <section className={`rounded-lg p-4 ${v.panel}`}>
            <h3 className="text-xs font-medium text-slate-500">Independent evidence</h3>
            {claim.evidenceQuote ? (
              <>
                <blockquote className="mt-1.5 leading-relaxed text-slate-800">
                  “<Highlight text={claim.evidenceQuote} terms={terms} />”
                </blockquote>
                <ExtLink href={claim.evidenceUrl} className="mt-2 inline-flex items-center gap-1 text-xs">
                  {host(claim.evidenceUrl)} <Icon name="external" className="h-3 w-3" />
                </ExtLink>
                {claim.reason && <p className="mt-3 text-xs text-slate-600">{claim.reason}</p>}
              </>
            ) : (
              <p className="mt-1.5 text-slate-700">{claim.reason || 'No independent source found.'}</p>
            )}
          </section>
          <p className="text-xs text-slate-500">
            <mark className="rounded bg-teal-100 px-0.5 text-slate-900">Highlighted</mark> words are the company name and the figures in the claim. Both quotes were found word for word on the linked pages.
          </p>
        </div>
      )}
    </Drawer>
  );
}

function ClaimsCard({ claims, company, animKey }) {
  const [filter, setFilter] = useState('ALL');
  const [openClaim, setOpenClaim] = useState(null);
  const close = useCallback(() => setOpenClaim(null), []);
  const list = useStaggerIn(`claims:${animKey}`);
  const counts = useMemo(() => {
    const c = { ALL: claims.length, SUPPORTED: 0, CONTRADICTED: 0, NOT_VERIFIED: 0 };
    claims.forEach((x) => (c[x.verdict] = (c[x.verdict] || 0) + 1));
    return c;
  }, [claims]);
  const order = { CONTRADICTED: 0, SUPPORTED: 1, NOT_VERIFIED: 2 };
  const shown = claims.filter((c) => filter === 'ALL' || c.verdict === filter).sort((a, b) => order[a.verdict] - order[b.verdict] || (a.checked === b.checked ? 0 : a.checked ? -1 : 1));

  return (
    <Card title="Claims and evidence" subtitle="Every supplier quote and every evidence quote was found word for word on the linked page.">
      <div className="mb-1 flex flex-wrap gap-2" role="tablist">
        {['ALL', 'CONTRADICTED', 'SUPPORTED', 'NOT_VERIFIED'].map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={filter === k}
            onClick={() => setFilter(k)}
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ring-1 ring-inset transition-colors ${filter === k ? 'bg-slate-900 text-white ring-slate-900' : 'bg-white text-slate-700 ring-slate-200 hover:bg-slate-50'}`}
          >
            {k !== 'ALL' && <Icon name={VERDICT_STYLE[k].icon} className="h-3.5 w-3.5" strokeWidth={2.6} />}
            {k === 'ALL' ? 'All' : VERDICT_STYLE[k].label} ({counts[k] || 0})
          </button>
        ))}
      </div>
      <div ref={list}>
        {shown.length ? (
          <ul className="divide-y divide-slate-100">
            {shown.map((c) => (
              <ClaimRow key={c.id} c={c} onOpen={setOpenClaim} />
            ))}
          </ul>
        ) : (
          <p className="py-4 text-sm text-slate-500">No claims in this group.</p>
        )}
      </div>
      <ClaimDrawer claim={openClaim} company={company} onClose={close} />
    </Card>
  );
}

function SourcesCard({ evidence }) {
  const [open, setOpen] = useState(false);
  if (!evidence?.searches?.length) return null;
  const total = evidence.searches.reduce((s, q) => s + q.links.length, 0);
  return (
    <Card
      title="Independent sources searched"
      subtitle={`Excluded as the supplier’s own: ${evidence.excluded.join(', ')}`}
      right={
        <button onClick={() => setOpen((v) => !v)} className="text-xs font-medium text-teal-700 hover:underline">
          {open ? 'Hide' : `Show ${total} pages`}
        </button>
      }
    >
      <p className="text-sm text-slate-600">
        {evidence.independent.length} of {total} pages found name this company.
      </p>
      {open && (
        <div className="mt-3 space-y-4">
          {evidence.searches.map((s) => (
            <div key={s.query}>
              <div className="text-xs font-medium text-slate-700">{s.purpose}</div>
              <div className="text-xs text-slate-500">Search: {s.query}</div>
              {s.error && <div className="text-xs text-rose-700">Failed: {s.error}</div>}
              <ul className="mt-1 space-y-1 text-sm">
                {s.links.map((l) => (
                  <li key={l.url} className="flex flex-col gap-0.5 sm:flex-row sm:items-start sm:gap-3">
                    <span className={`inline-flex w-36 shrink-0 items-center gap-1 text-xs font-medium ${l.mentionsCompany ? 'text-teal-700' : 'text-slate-500'}`}>
                      <Icon name={l.mentionsCompany ? 'check' : 'x'} className="h-3.5 w-3.5" strokeWidth={2.6} />
                      {l.mentionsCompany ? 'Names this company' : 'Does not name it'}
                    </span>
                    <ExtLink href={l.url} className="min-w-0">
                      {l.title || host(l.url)}
                    </ExtLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export default function Result({ result, runId, run, readOnly = false }) {
  const kind = result.kind === 'alibaba' ? 'Alibaba storefront' : result.kind === 'marketplace' ? 'Marketplace page' : 'Company website';
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2 text-xs">
        {result.country && <span className="rounded-full bg-white px-2.5 py-1 text-slate-700 ring-1 ring-slate-200">{result.country}</span>}
        <span className="rounded-full bg-white px-2.5 py-1 text-slate-700 ring-1 ring-slate-200">{kind}</span>
        <span className="rounded-full bg-white px-2.5 py-1 text-slate-700 ring-1 ring-slate-200">
          {result.pages?.filter((p) => !p.error).length || 0} supplier pages read · {result.claims.length} claims
        </span>
      </div>

      {result.score && <ScoreCard result={result} animKey={runId} />}

      {result.askBeforePaying?.length > 0 && (
        <Card title="What to ask before paying" subtitle="Built from the claims that could not be confirmed.">
          <ol className="list-decimal space-y-1.5 pl-5 text-sm text-slate-800">
            {result.askBeforePaying.map((a) => (
              <li key={a.text}>{a.text}</li>
            ))}
          </ol>
        </Card>
      )}

      <ClaimsCard claims={result.claims} company={result.company} animKey={runId} />
      {(!readOnly || run?.certs) && <CertCard runId={runId} claims={result.claims} saved={run?.certs} readOnly={readOnly} />}
      {result.score && !readOnly && <RfqCard runId={runId} saved={run?.rfq} country={result.country} />}
      <ProfileCard profile={result.profile} />
      <SourcesCard evidence={result.evidence} />
      {result.score && !readOnly && <WatchCard runId={runId} saved={run?.monitor} />}
    </div>
  );
}
