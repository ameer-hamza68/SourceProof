import dns from 'node:dns';
import { MongoClient } from 'mongodb';

// The default Windows resolver fails on Atlas SRV lookups, so use public DNS for them.
dns.setServers(['8.8.8.8', '1.1.1.1']);

let client;
let db;

export async function getDb() {
  if (db) return db;
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI missing in .env');
  client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  await client.connect();
  db = client.db('sourceproof');
  await Promise.all([
    db.collection('cache').createIndex({ key: 1 }, { unique: true }),
    db.collection('users').createIndex({ email: 1 }, { unique: true }),
    db.collection('sessions').createIndex({ tokenHash: 1 }, { unique: true }),
    db.collection('sessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db.collection('runs').createIndex({ userId: 1, createdAt: -1 }),
    db.collection('runs').createIndex({ shareToken: 1 }, { unique: true, sparse: true }),
  ]);
  return db;
}

export async function closeDb() {
  await client?.close();
  client = db = undefined;
}
