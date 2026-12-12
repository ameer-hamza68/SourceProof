// Public page for logged-out visitors. Every result shown here comes from a real check SourceProof ran.

const signupBtn = 'inline-flex items-center justify-center rounded-lg bg-teal-700 px-6 py-3 text-base font-medium text-white shadow-sm hover:bg-teal-800';
const ghostBtn = 'inline-flex items-center justify-center rounded-lg bg-white px-6 py-3 text-base font-medium text-slate-800 ring-1 ring-inset ring-slate-300 hover:bg-slate-50';

const STEPS = [
  ['Paste a supplier', 'Their website, or their page on Alibaba, Made-in-China, IndiaMART, Global Sources, TradeIndia, EC21 or Europages.'],
  ['Claims are extracted', 'Manufacturer or trader, year founded, factory size, staff, certifications, address. Each with the exact quote from their page.'],
  ['Independent evidence', 'Company registers, certification bodies, directories and reviews in the supplier’s own country. Their own pages never count.'],
  ['A clear report', 'Every claim marked Supported, Contradicted or Not verified, with a source link and a quote checked word for word.'],
];

const FEATURES = [
  ['Verify a supplier', 'A trust score from a published formula, not an AI guess, plus a list of what to ask for before you pay.'],
  ['Find suppliers', 'Type a product, get ranked suppliers 10 per page, and load more pages whenever you want.'],
  ['Inquiry in their language', 'A ready-to-send RFQ in English and the supplier’s language that asks for proof of the weak claims.'],
  ['Watch for changes', 'A daily monitor on the supplier’s pages, so you hear when their story changes.'],
  ['Your history', 'Every check and search is saved to your account. Reopening one costs nothing.'],
  ['Works worldwide', 'China, India, Vietnam, Turkey, Pakistan, Europe and more, with country-specific registers.'],
];

// Results from real checks run during development.
const RESULTS = [
  {
    name: 'Alibaba supplier, China',
    score: 28,
    tone: 'text-rose-700',
    lines: [
      ['CONTRADICTED', 'Factory size: the storefront says 2,100 m². An independent trade directory lists “3,000-5,000 square meters”.'],
      ['NOT VERIFIED', 'Several certifications had no independent source, so the inquiry asks for the certificate numbers.'],
    ],
  },
  {
    name: 'Chemical supplier website, United States',
    score: 68,
    tone: 'text-amber-700',
    lines: [
      ['SUPPORTED', 'Several core claims matched independent pages that name the company.'],
      ['NOT VERIFIED', 'Claims with no outside source are listed separately, never counted as true.'],
    ],
  },
  {
    name: 'Supplier search: insulated water bottles',
    score: null,
    tone: 'text-slate-900',
    lines: [
      ['30 SUPPLIERS', 'Three pages of 10 distinct companies, duplicates across sites removed, each with quoted MOQ, price and certifications.'],
    ],
  },
];

const VERDICT = {
  SUPPORTED: 'bg-emerald-50 text-emerald-800 ring-emerald-600/20',
  CONTRADICTED: 'bg-rose-50 text-rose-800 ring-rose-600/20',
  'NOT VERIFIED': 'bg-slate-100 text-slate-700 ring-slate-500/20',
};

const FAQ = [
  ['Does SourceProof say a supplier is a scam?', 'No. It reports what independent sources say and quotes them. Missing evidence is shown as Not verified, never as a judgement.'],
  ['Where does the evidence come from?', 'Olostep searches and reads the public web: company registers, certification databases, trade directories, news and reviews. The supplier’s own site and storefront are never used as proof.'],
  ['Can I trust the quotes?', 'Every quote is checked in code against the page it came from. If the exact words are not on that page, the claim is downgraded to Not verified.'],
  ['How is the score calculated?', 'By a fixed formula you can read in every report: supported core claims, independent pages naming the company, registration, business type and contradictions.'],
  ['Who is it for?', 'Importers, Amazon and e-commerce sellers, and sourcing agents who want evidence before sending a deposit.'],
];

// Add real customer quotes here once you have them, e.g. { quote: '…', name: '…', role: '…' }. The section stays hidden while this is empty.
const TESTIMONIALS = [];

function Section({ id, eyebrow, title, children, className = '' }) {
  return (
    <section id={id} className={`mx-auto max-w-5xl px-4 py-14 sm:py-20 ${className}`}>
      {eyebrow && <p className="text-sm font-semibold text-teal-700">{eyebrow}</p>}
      {title && <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">{title}</h2>}
      <div className="mt-8">{children}</div>
    </section>
  );
}

function SampleReport() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg shadow-slate-900/5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xs text-slate-500">Sample report · Alibaba supplier, China</div>
          <div className="mt-1 font-semibold text-slate-900">Trust score</div>
        </div>
        <div className="text-right">
          <span className="font-display text-4xl font-semibold text-rose-700">28</span>
          <span className="text-sm text-slate-500"> / 100</span>
        </div>
      </div>
      <ul className="mt-4 space-y-3 text-sm">
        <li className="rounded-lg border border-slate-200 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-slate-900">Factory size</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${VERDICT.CONTRADICTED}`}>Contradicted</span>
          </div>
          <p className="mt-1 text-slate-600">Claims 2,100 m². Independent directory: “3,000-5,000 square meters”.</p>
        </li>
        <li className="rounded-lg border border-slate-200 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium text-slate-900">Certifications</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${VERDICT['NOT VERIFIED']}`}>Not verified</span>
          </div>
          <p className="mt-1 text-slate-600">No independent record found. Ask for certificate numbers.</p>
        </li>
      </ul>
      <div className="mt-4 rounded-lg bg-teal-50 p-3 text-sm text-teal-900">
        <span className="font-medium">Before paying, ask for:</span> business licence, factory photos with date, certificate numbers.
      </div>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="bg-slate-50">
      {/* Hero */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-14 sm:py-20 lg:grid-cols-2">
          <div>
            <p className="inline-flex rounded-full bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800 ring-1 ring-inset ring-teal-600/20">Supplier due diligence, anywhere in the world</p>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">Check a supplier before you send money</h1>
            <p className="mt-4 text-lg text-slate-600">
              SourceProof reads what a supplier claims about itself and checks each claim against independent sources. You get evidence with links and exact quotes, not a guess.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#/signup" className={signupBtn}>
                Create a free account
              </a>
              <a href="#/login" className={ghostBtn}>
                Log in
              </a>
            </div>
            <p className="mt-3 text-sm text-slate-500">A full check takes about 1-2 minutes.</p>
          </div>
          <SampleReport />
        </div>
      </div>

      {/* How it works */}
      <Section id="how" eyebrow="How it works" title="From a supplier link to evidence in four steps">
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="rounded-xl border border-slate-200 bg-white p-5">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-teal-700 text-sm font-semibold text-white">{i + 1}</span>
              <h3 className="mt-3 font-semibold text-slate-900">{t}</h3>
              <p className="mt-1 text-sm text-slate-600">{d}</p>
            </li>
          ))}
        </ol>
      </Section>

      {/* Features */}
      <div className="border-y border-slate-200 bg-white">
        <Section eyebrow="What you get" title="Everything you need before the first deposit">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([t, d]) => (
              <div key={t}>
                <h3 className="flex items-center gap-2 font-semibold text-slate-900">
                  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-teal-700" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                  {t}
                </h3>
                <p className="mt-1 pl-7 text-sm text-slate-600">{d}</p>
              </div>
            ))}
          </div>
        </Section>
      </div>

      {/* Real results */}
      <Section eyebrow="Real results" title="What SourceProof found in real checks">
        <div className="grid gap-4 lg:grid-cols-3">
          {RESULTS.map((r) => (
            <article key={r.name} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-semibold text-slate-900">{r.name}</h3>
                {r.score != null && (
                  <span className="shrink-0 text-right">
                    <span className={`font-display text-3xl font-semibold ${r.tone}`}>{r.score}</span>
                    <span className="text-xs text-slate-500"> / 100</span>
                  </span>
                )}
              </div>
              <ul className="mt-4 space-y-3">
                {r.lines.map(([label, text]) => (
                  <li key={text} className="text-sm text-slate-600">
                    <span className={`mr-2 inline-block rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${VERDICT[label] || 'bg-teal-50 text-teal-800 ring-teal-600/20'}`}>{label}</span>
                    {text}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        <p className="mt-4 text-xs text-slate-500">Supplier names are left out here. Full reports, with every source and quote, are available to signed-in users.</p>
      </Section>

      {TESTIMONIALS.length > 0 && (
        <div className="border-y border-slate-200 bg-white">
          <Section eyebrow="Reviews" title="What buyers say">
            <div className="grid gap-4 md:grid-cols-3">
              {TESTIMONIALS.map((t) => (
                <figure key={t.name} className="rounded-xl border border-slate-200 bg-slate-50 p-5">
                  <blockquote className="text-slate-700">“{t.quote}”</blockquote>
                  <figcaption className="mt-3 text-sm">
                    <span className="font-medium text-slate-900">{t.name}</span>
                    {t.role && <span className="text-slate-500"> · {t.role}</span>}
                  </figcaption>
                </figure>
              ))}
            </div>
          </Section>
        </div>
      )}

      {/* Principles */}
      <div className="border-y border-slate-200 bg-white">
        <Section eyebrow="Why you can rely on it" title="Built to be checked, not trusted blindly">
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              ['Quotes checked in code', 'A quote only counts if its exact words are on the source page.'],
              ['Independent sources only', 'The supplier’s own website and storefront never count as proof.'],
              ['A score you can read', 'The formula is shown point by point in every report.'],
            ].map(([t, d]) => (
              <div key={t} className="rounded-xl bg-slate-50 p-5 ring-1 ring-inset ring-slate-200">
                <h3 className="font-semibold text-slate-900">{t}</h3>
                <p className="mt-1 text-sm text-slate-600">{d}</p>
              </div>
            ))}
          </div>
        </Section>
      </div>

      {/* FAQ */}
      <Section eyebrow="Questions" title="Frequently asked questions">
        <div className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group p-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-slate-900">
                {q}
                <span className="text-slate-400 transition group-open:rotate-45" aria-hidden="true">
                  +
                </span>
              </summary>
              <p className="mt-2 text-sm text-slate-600">{a}</p>
            </details>
          ))}
        </div>
      </Section>

      {/* Final call to action */}
      <div className="bg-teal-800">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-6 px-4 py-12 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-semibold text-white">Check your next supplier before you pay</h2>
            <p className="mt-1 text-teal-100">Create an account and run your first check in under a minute.</p>
          </div>
          <a href="#/signup" className="inline-flex shrink-0 items-center justify-center rounded-lg bg-white px-6 py-3 text-base font-medium text-teal-800 shadow-sm hover:bg-teal-50">
            Create a free account
          </a>
        </div>
      </div>
    </div>
  );
}
