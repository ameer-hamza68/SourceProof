// Orchestrates a verification run. Never throws: the run ends as done, partial or error.
import { CreditLimitError } from '../olostep.js';
import { finishRun } from '../runs.js';
import { collectPages } from './collect.js';
import { extractClaims } from './claims.js';
import { gatherEvidence, companyProfile } from './evidence.js';
import { judgeClaims } from './verdicts.js';
import { computeScore, askBeforePaying } from './score.js';

export async function runVerify(ctx, url) {
  const t = Date.now();
  const result = { inputUrl: url };
  let status = 'done';
  let error = null;
  try {
    const collected = await collectPages(ctx, url);
    Object.assign(result, { kind: collected.kind, supplierDomain: collected.supplierDomain });

    ctx.step('Extracting claims with Olostep');
    Object.assign(result, await extractClaims(ctx, collected));
    if (!result.claims.length) throw new Error('No claims with exact quotes were found on the supplier pages.');

    const evidence = await gatherEvidence(ctx, result);
    const [profile, judged] = await Promise.all([
      companyProfile(ctx, { ...result, excluded: evidence.excluded }),
      judgeClaims(ctx, { ...result, evidence }),
    ]);
    result.claims = judged;
    result.profile = profile;
    result.evidence = { excluded: evidence.excluded, searches: evidence.searches, independent: evidence.independent };
    result.score = computeScore({ claims: judged, profile, evidence });
    result.askBeforePaying = askBeforePaying(judged, profile);
    ctx.step(`Evidence score: ${result.score.total}/100`);

    if (ctx.partial) {
      status = 'partial';
      error = ctx.partial;
    }
  } catch (e) {
    status = e instanceof CreditLimitError ? 'partial' : 'error';
    error = e.message;
    ctx.step(`Stopped: ${e.message}`);
  }
  result.credits = ctx.credits;
  result.creditsSaved = ctx.saved || 0;
  result.ms = Date.now() - t;
  await finishRun(ctx, status, result, error);
  return { status, result, error };
}
