import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { DATA_DIR, get, run } from './db.js';
import { HttpError, forbidden } from './util.js';

// A per-install secret is generated once and kept beside the database,
// so logins survive restarts without shipping a hard-coded key.
function loadSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const file = path.join(DATA_DIR, '.jwt-secret');
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim();
  const secret = crypto.randomBytes(48).toString('hex');
  fs.writeFileSync(file, secret, { mode: 0o600 });
  return secret;
}
const SECRET = loadSecret();
const TOKEN_TTL = process.env.TOKEN_TTL || '12h';

export const ROLES = ['admin', 'principal', 'teacher', 'accountant', 'librarian', 'receptionist', 'transport', 'warden', 'student', 'parent'];
export const STAFF_ROLES = ROLES.filter((r) => r !== 'student' && r !== 'parent');
export const MANAGEMENT = ['admin', 'principal'];

export const hashPassword = (pw) => bcrypt.hashSync(pw, 10);
export const checkPassword = (pw, hash) => bcrypt.compareSync(pw, hash);

export function publicUser(u) {
  if (!u) return null;
  const { password_hash, ...rest } = u;
  return rest;
}

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, SECRET, { expiresIn: TOKEN_TTL });
}

// Simple brute-force guard: 8 failed attempts per username+IP locks for 10 minutes.
const failures = new Map();
const LOCK_MS = 10 * 60 * 1000;
export function assertNotLocked(key) {
  const f = failures.get(key);
  if (f && f.count >= 8 && Date.now() - f.at < LOCK_MS) {
    throw new HttpError(429, 'Too many failed attempts. Please wait 10 minutes and try again.');
  }
}
export function recordFailure(key) {
  const f = failures.get(key);
  if (!f || Date.now() - f.at > LOCK_MS) failures.set(key, { count: 1, at: Date.now() });
  else failures.set(key, { count: f.count + 1, at: Date.now() });
}
export const clearFailures = (key) => failures.delete(key);

export function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new HttpError(401, 'Please sign in.'));
  let payload;
  try {
    payload = jwt.verify(token, SECRET);
  } catch {
    return next(new HttpError(401, 'Your session has expired. Please sign in again.'));
  }
  const user = get('SELECT * FROM users WHERE id = ?', payload.sub);
  if (!user || !user.active) return next(new HttpError(401, 'This account is disabled.'));
  req.user = publicUser(user);
  next();
}

export const requireRole = (...roles) => (req, _res, next) => {
  const allowed = roles.flat();
  if (!req.user || !allowed.includes(req.user.role)) return next(forbidden());
  next();
};

export function touchLogin(userId) {
  run("UPDATE users SET last_login = datetime('now', 'localtime') WHERE id = ?", userId);
}
