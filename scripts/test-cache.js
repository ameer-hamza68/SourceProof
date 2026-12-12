// Shows that a second identical Olostep call is served from the MongoDB cache (0 credits).
// Usage: npm run test:cache   (costs at most 1 credit, and 0 if already cached)
import { scrape } from '../server/olostep.js';
import { closeDb } from '../server/db.js';

const ctx = { credits: 0, limit: 5, emit: (e) => console.log(JSON.stringify(e)), step: () => {} };

for (const n of [1, 2]) {
  const r = await scrape(ctx, { url: 'https://example.com/' });
  console.log(`call ${n}: ${r.markdown.length} chars, run credits so far = ${ctx.credits}`);
}
await closeDb();
