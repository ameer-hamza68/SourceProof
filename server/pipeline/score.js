// Step 5: transparent evidence score, computed in code. Every point is explained in the breakdown.
import { isExcluded } from './evidence.js';

const isMfr = (s) => /manufactur|factory|maker|producer/i.test(s || '');
const isTrader = (s) => /trad(ing|er)|sourcing agent|distributor|wholesal/i.test(s || '');

export function computeScore({ claims, profile, evidence }) {
  const checked = claims.filter((c) => c.checked);
  // Core claims are the ones an importer relies on; marketing metrics ("other", product lists) don't dilute the score.
  const core = checked.filter((c) => !['other', 'main_products'].includes(c.type));
  const base = core.length ? core : checked;
  const sup = base.filter((c) => c.verdict === 'SUPPORTED').length;
  const con = checked.filter((c) => c.verdict === 'CONTRADICTED').length;
  const parts = [];

  parts.push({
    label: 'Core claims backed by independent evidence',
    points: base.length ? Math.round((50 * sup) / base.length) : 0,
    max: 50,
    detail: `${sup} of ${base.length} core claims supported with a verified quote`,
  });

  const n = evidence.independent.length;
  parts.push({
    label: 'Independent pages naming the company',
    points: n >= 3 ? 20 : n >= 1 ? 10 : 0,
    max: 20,
    detail: `${n} independent page(s) found (10 points for 1 or more, 20 for 3 or more)`,
  });

  const regOk = profile.registered === 'yes' && profile.sources.some((u) => !isExcluded(u, evidence.excluded));
  parts.push({
    label: 'Company registration found',
    points: regOk ? 15 : 0,
    max: 15,
    detail: regOk ? `Olostep Answers found a registration${profile.registrationDetails ? `: ${profile.registrationDetails}` : ''}` : 'No registration found in independent sources',
  });

  const claimed = claims.find((c) => c.type === 'business_type')?.value || '';
  let bt = { points: 0, detail: 'Business type could not be compared' };
  if (claimed && profile.businessType !== 'unknown') {
    if (isMfr(claimed) && profile.businessType === 'trading company') bt = { points: -10, detail: `Claims "${claimed}", but independent sources describe a trading company` };
    else if ((isMfr(claimed) && profile.businessType !== 'trading company') || (isTrader(claimed) && profile.businessType !== 'manufacturer'))
      bt = { points: 15, detail: `Claims "${claimed}"; independent sources say: ${profile.businessType}` };
    else bt = { points: 0, detail: `Claims "${claimed}"; independent sources say: ${profile.businessType}` };
  }
  parts.push({ label: 'Business type matches independent sources', ...bt, max: 15 });

  if (con) parts.push({ label: 'Contradicted claims', points: -Math.min(45, 15 * con), max: 0, detail: `${con} claim(s) contradicted (−15 each)` });
  if (profile.complaints === 'yes' && profile.complaintsConfirmed)
    parts.push({ label: 'Public complaints found', points: -10, max: 0, detail: profile.complaintsSummary || 'Olostep Answers found public complaints' });
  else if (profile.complaints === 'yes')
    parts.push({ label: 'Possible complaints (not confirmed to be this company)', points: 0, max: 0, detail: profile.complaintsSummary || '' });

  const total = Math.max(0, Math.min(100, parts.reduce((s, p) => s + p.points, 0)));
  return { total, parts, formula: 'Sum of the parts above, limited to 0–100. Computed in code, not by an AI model.' };
}

const ASK = {
  business_type: 'Ask for the business licence showing manufacturing scope, and a live video walk-through of the production line.',
  year_founded: 'Ask for the business licence or registration certificate showing the date of establishment.',
  years_in_business: 'Ask for the business licence or registration certificate showing the date of establishment.',
  certification: (v) => `Ask for the ${v} certificate number and issuing body, then check it on the issuer's own website.`,
  factory_size: 'Ask for a factory video tour and the property lease or ownership document.',
  employees: 'Ask for social insurance records or a third-party audit report showing headcount.',
  production_capacity: 'Ask for a recent third-party factory audit report (for example SGS, TÜV, Intertek or BV).',
  address: 'Ask for the registered address on the business licence and compare it with the factory address.',
  export_markets: 'Ask for export references or customs export records.',
};

export function askBeforePaying(claims, profile) {
  const items = [];
  const seen = new Set();
  for (const c of claims.filter((x) => x.verdict !== 'SUPPORTED')) {
    const t = ASK[c.type];
    if (!t) continue;
    const text = typeof t === 'function' ? t(c.value) : t;
    if (!seen.has(text)) {
      seen.add(text);
      items.push({ claimId: c.id, text });
    }
  }
  if (profile.complaints === 'yes' && profile.complaintsConfirmed) items.push({ text: 'Read the public complaints in the sources below and ask the supplier how they were resolved.' });
  items.push({ text: 'Pay the deposit through a protected method (for example Trade Assurance or a letter of credit), never to a personal account.' });
  return items;
}
