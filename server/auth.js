// Email + password accounts with server-side sessions in an HttpOnly cookie. Node crypto only, no extra packages.
import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { ObjectId } from 'mongodb';
import { getDb } from './db.js';

const scrypt = promisify(scryptCb);
const COOKIE = 'sp_session';
const SESSION_DAYS = 30;
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[a-z]{2,}$/i;

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

async function verifyPassword(password, stored) {
  const [, salt, hash] = String(stored).split('$');
  if (!salt || !hash) return false;
  const key = await scrypt(password, Buffer.from(salt, 'base64'), 64);
  const expected = Buffer.from(hash, 'base64');
  return expected.length === key.length && timingSafeEqual(expected, key);
}

const hashToken = (t) => createHash('sha256').update(t).digest('hex');

function readCookie(req, name) {
  for (const part of String(req.headers.cookie || '').split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

function setCookie(res, value, maxAgeSeconds) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${secure}`);
}

const publicUser = (u) => ({ id: u._id.toString(), email: u.email, name: u.name || '' });

async function startSession(res, userId) {
  const db = await getDb();
  const token = randomBytes(32).toString('base64url');
  await db.collection('sessions').insertOne({
    tokenHash: hashToken(token),
    userId,
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86400_000),
  });
  setCookie(res, token, SESSION_DAYS * 86400);
}

export async function currentUser(req) {
  const token = readCookie(req, COOKIE);
  if (!token) return null;
  const db = await getDb();
  const session = await db.collection('sessions').findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } });
  if (!session) return null;
  const user = await db.collection('users').findOne({ _id: session.userId });
  return user ? publicUser(user) : null;
}

// Express middleware: 401 unless signed in; sets req.user.
export async function requireUser(req, res, next) {
  try {
    req.user = await currentUser(req);
  } catch {
    req.user = null;
  }
  if (!req.user) return res.status(401).json({ error: 'Please log in to continue.' });
  next();
}

// Simple in-memory brake on repeated login/signup attempts per IP.
const attempts = new Map();
function tooManyAttempts(ip) {
  const now = Date.now();
  const a = attempts.get(ip) || { count: 0, since: now };
  if (now - a.since > 15 * 60_000) Object.assign(a, { count: 0, since: now });
  a.count++;
  attempts.set(ip, a);
  return a.count > 20;
}

export async function signup(req, res) {
  if (tooManyAttempts(req.ip)) return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const name = String(req.body?.name || '').trim().slice(0, 80);
  if (!EMAIL.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (password.length < 8 || password.length > 200) return res.status(400).json({ error: 'Use a password of at least 8 characters.' });
  const db = await getDb();
  try {
    const { insertedId } = await db.collection('users').insertOne({ email, name, passwordHash: await hashPassword(password), createdAt: new Date() });
    await startSession(res, insertedId);
    res.json({ user: { id: insertedId.toString(), email, name } });
  } catch (e) {
    if (e?.code === 11000) return res.status(409).json({ error: 'An account with this email already exists. Log in instead.' });
    res.status(500).json({ error: 'Could not create the account. Try again.' });
  }
}

export async function login(req, res) {
  if (tooManyAttempts(req.ip)) return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const db = await getDb();
  const user = await db.collection('users').findOne({ email });
  if (!user || !(await verifyPassword(password, user.passwordHash))) return res.status(401).json({ error: 'Email or password is incorrect.' });
  await startSession(res, user._id);
  res.json({ user: publicUser(user) });
}

export async function logout(req, res) {
  const token = readCookie(req, COOKIE);
  if (token) {
    const db = await getDb();
    await db.collection('sessions').deleteOne({ tokenHash: hashToken(token) });
  }
  setCookie(res, '', 0);
  res.json({ ok: true });
}

export async function me(req, res) {
  res.json({ user: await currentUser(req).catch(() => null) });
}

// A run is visible to its owner. Runs made before accounts existed (no owner) are visible to any signed-in user.
export function canAccess(run, user) {
  return Boolean(run && user && (!run.userId || String(run.userId) === user.id));
}

export const toObjectId = (id) => new ObjectId(id);
