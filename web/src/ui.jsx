// Shared UI pieces and labels. Every state shows an icon and a word, never colour alone.
import { useEffect, useRef } from 'react';
import { gsap, useGSAP, reducedMotion } from './motion.js';

export const TYPE_LABELS = {
  business_type: 'Business type',
  year_founded: 'Year founded',
  years_in_business: 'Years in business',
  factory_size: 'Factory size',
  employees: 'Staff',
  production_capacity: 'Capacity',
  address: 'Address',
  country: 'Country',
  export_markets: 'Exports',
  main_products: 'Main products',
  certification: 'Certification',
  other: 'Other claim',
};

const PATHS = {
  check: 'M5 12.5l4.5 4.5L19 7.5',
  x: 'M7 7l10 10M17 7L7 17',
  question: 'M9.5 9a2.5 2.5 0 114 2c-1 .6-1.5 1.1-1.5 2.2M12 16.8v.2',
  alert: 'M12 8v5M12 16.5v.2M10.3 4.2L3 17.5A2 2 0 004.7 20.5h14.6a2 2 0 001.7-3L13.7 4.2a2 2 0 00-3.4 0z',
  close: 'M6 6l12 12M18 6L6 18',
  external: 'M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 01-1 1H6a1 1 0 01-1-1V8a1 1 0 011-1h4',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  dot: 'M12 12h.01',
};

export function Icon({ name, className = 'h-4 w-4', strokeWidth = 2.2 }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

export const VERDICT_STYLE = {
  SUPPORTED: { label: 'Supported', icon: 'check', cls: 'bg-teal-50 text-teal-800 ring-teal-700/25', panel: 'bg-teal-50' },
  CONTRADICTED: { label: 'Contradicted', icon: 'x', cls: 'bg-rose-50 text-rose-800 ring-rose-600/25', panel: 'bg-rose-50' },
  NOT_VERIFIED: { label: 'Not verified', icon: 'question', cls: 'bg-slate-100 text-slate-700 ring-slate-500/20', panel: 'bg-slate-50' },
};

export function VerdictBadge({ verdict }) {
  const v = VERDICT_STYLE[verdict] || VERDICT_STYLE.NOT_VERIFIED;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full py-0.5 pr-2.5 pl-1.5 text-xs font-medium ring-1 ring-inset ${v.cls}`}>
      <Icon name={v.icon} className="h-3.5 w-3.5" strokeWidth={2.6} />
      {v.label}
    </span>
  );
}

export function Card({ title, subtitle, right, children, className = '' }) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white shadow-sm ${className}`}>
      {(title || right) && (
        <header className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          {right}
        </header>
      )}
      <div className="px-4 py-4 sm:px-5">{children}</div>
    </section>
  );
}

// Score bands: the band word and icon always travel with the colour.
export function scoreTone(score) {
  if (score >= 70) return { text: 'text-teal-700', ring: '#2F6B1F', label: 'Strong evidence', short: 'Strong', icon: 'check' };
  if (score >= 40) return { text: 'text-amber-700', ring: '#B45309', label: 'Mixed evidence', short: 'Mixed', icon: 'question' };
  return { text: 'text-rose-700', ring: '#BE123C', label: 'Weak evidence', short: 'Weak', icon: 'alert' };
}

export function ScoreBand({ score, className = '' }) {
  const t = scoreTone(score);
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${t.text} ${className}`}>
      <Icon name={t.icon} className="h-3.5 w-3.5" strokeWidth={2.6} />
      {t.short}
    </span>
  );
}

export function ExtLink({ href, children, className = '' }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className={`break-all text-teal-700 underline decoration-teal-700/30 underline-offset-2 hover:decoration-teal-700 ${className}`}>
      {children || href}
    </a>
  );
}

export const host = (u) => {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return u;
  }
};

export const secs = (ms) => `${Math.max(1, Math.round((ms || 0) / 1000))} s`;

export function Spinner({ className = 'h-4 w-4' }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.2" strokeWidth="3" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

// Highlights every occurrence of the given terms inside text (case-insensitive), as <mark>.
export function Highlight({ text, terms = [] }) {
  const words = terms.filter((t) => t && t.length >= 3).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!words.length) return text;
  const parts = String(text).split(new RegExp(`(${words.join('|')})`, 'gi'));
  return parts.map((p, i) =>
    i % 2 ? (
      <mark key={i} className="rounded bg-teal-100 px-0.5 text-slate-900">
        {p}
      </mark>
    ) : (
      p
    ),
  );
}

// Side drawer that slides in from the right (bottom sheet feel on phones). Closes on Esc and backdrop click.
export function Drawer({ open, onClose, title, children }) {
  const panel = useRef(null);
  const backdrop = useRef(null);

  useGSAP(
    () => {
      if (!open || reducedMotion()) return;
      gsap.fromTo(backdrop.current, { opacity: 0 }, { opacity: 1, duration: 0.2 });
      gsap.fromTo(panel.current, { xPercent: 100 }, { xPercent: 0, duration: 0.32, ease: 'power3.out' });
    },
    { dependencies: [open] },
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panel.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40">
      <div ref={backdrop} className="absolute inset-0 bg-slate-900/30" onClick={onClose} aria-hidden="true" />
      <aside
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="absolute inset-y-0 right-0 flex w-full max-w-lg flex-col bg-white shadow-lg outline-none"
      >
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <h2 className="min-w-0 truncate text-lg font-semibold text-slate-900">{title}</h2>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900" aria-label="Close">
            <Icon name="close" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
      </aside>
    </div>
  );
}
