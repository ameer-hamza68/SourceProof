// Moves the runs made before accounts existed (no owner) into one account's history.
// Usage: npm run claim -- you@example.com
import { getDb, closeDb } from '../server/db.js';

const email = String(process.argv[2] || '').trim().toLowerCase();
if (!email) throw new Error('Usage: npm run claim -- <account email>');
const db = await getDb();
const user = await db.collection('users').findOne({ email });
if (!user) throw new Error(`No account with email ${email}. Sign up in the app first.`);
const { modifiedCount } = await db.collection('runs').updateMany({ $or: [{ userId: null }, { userId: { $exists: false } }] }, { $set: { userId: user._id } });
console.log(`Moved ${modifiedCount} earlier run(s) into ${email}'s history.`);
await closeDb();
