// Run the verification pipeline from the command line.
// Usage: npm run verify -- <supplierUrl>
import { createRun, makeCtx } from '../server/runs.js';
import { runVerify } from '../server/pipeline/index.js';
import { validatePublicUrl } from '../server/lib/url.js';
import { closeDb } from '../server/db.js';

const url = validatePublicUrl(process.argv[2]);
const runId = await createRun({ url });
const ctx = makeCtx(runId, {
  onEvent: (e) =>
    console.log(
      e.type === 'step'
        ? `• ${e.message}`
        : `  [${e.endpoint}] ${e.status} ${e.cached ? 'CACHED' : `${e.credits} cr`} ${e.ms}ms ${e.target}${e.error ? ` ERROR ${e.error}` : ''}`,
    ),
});
const { status, result, error } = await runVerify(ctx, url);
console.log(`\nRun ${runId}: ${status}${error ? ` (${error})` : ''}  credits=${result.credits}  ${Math.round(result.ms / 1000)}s`);
console.log(`${result.company} | ${result.country} | score ${result.score?.total ?? '-'}/100`);
for (const p of result.score?.parts || []) console.log(`  ${String(p.points).padStart(4)}/${p.max}  ${p.label}: ${p.detail}`);
if (result.profile) console.log(`Profile: type=${result.profile.businessType} registered=${result.profile.registered} complaints=${result.profile.complaints} sources=${result.profile.sources?.length}${result.profile.error ? ` ERROR ${result.profile.error}` : ''}`);
for (const c of result.claims || []) {
  console.log(`  [${c.verdict}] ${c.type}: ${c.value}`);
  if (c.checked) console.log(`      ${c.evidenceUrl ? `${c.evidenceUrl}\n      "${c.evidenceQuote?.slice(0, 160)}"` : c.reason}`);
}
for (const a of result.askBeforePaying || []) console.log(`  ASK: ${a.text}`);
const { mkdir, writeFile } = await import('node:fs/promises');
await mkdir('spike-output', { recursive: true });
await writeFile(`spike-output/run-${runId}.json`, JSON.stringify({ status, error, result }, null, 2));
await new Promise((r) => setTimeout(r, 500)); // let event writes finish
await closeDb();
