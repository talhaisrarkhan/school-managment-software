import { Router } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { get, all, run, tx, audit, allSettings, setSetting, db, DATA_DIR } from '../db.js';
import {
  authenticate, requireRole, signToken, checkPassword, hashPassword, publicUser,
  assertNotLocked, recordFailure, clearFailures, touchLogin, MANAGEMENT,
} from '../auth.js';
import { schoolInfo, STUDENT_SQL } from '../access.js';
import { HttpError, bad, notFound, int } from '../util.js';

export const publicRouter = Router();
export const router = Router();

publicRouter.get('/health', (_req, res) => res.json({ ok: true, app: 'Taleem360', time: new Date().toISOString() }));

publicRouter.get('/public/school', (_req, res) => res.json(schoolInfo()));

publicRouter.post('/auth/login', (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  if (!username || !password) throw bad('Enter your username and password.');
  const key = `${username.toLowerCase()}|${req.ip}`;
  assertNotLocked(key);
  const user = get('SELECT * FROM users WHERE username = ?', username);
  if (!user || !checkPassword(password, user.password_hash)) {
    recordFailure(key);
    throw new HttpError(401, 'Incorrect username or password.');
  }
  if (!user.active) throw new HttpError(403, 'This account has been disabled. Please contact the school office.');
  clearFailures(key);
  touchLogin(user.id);
  audit(user, 'login', 'users', user.id);
  res.json({ token: signToken(user), user: publicUser(user) });
});

router.use(authenticate);

function profileFor(user) {
  if (user.staff_id) return { staff: get('SELECT id, employee_no, name, designation, department, phone, email, staff_type FROM staff WHERE id = ?', user.staff_id) };
  if (user.student_id) return { student: get(`${STUDENT_SQL} WHERE s.id = ?`, user.student_id) };
  if (user.parent_id) {
    return {
      parent: get('SELECT id, father_name, father_phone, father_cnic, email FROM parents WHERE id = ?', user.parent_id),
      children: all(`${STUDENT_SQL} WHERE s.parent_id = ? AND s.status = 'Active' ORDER BY c.sort_order`, user.parent_id),
    };
  }
  return {};
}

router.get('/auth/me', (req, res) => {
  res.json({ user: req.user, profile: profileFor(req.user), school: schoolInfo() });
});

router.post('/auth/change-password', (req, res) => {
  const { current, next } = req.body || {};
  const row = get('SELECT password_hash FROM users WHERE id = ?', req.user.id);
  if (!checkPassword(String(current || ''), row.password_hash)) throw bad('Your current password is incorrect.', { current: 'Incorrect password' });
  if (String(next || '').length < 6) throw bad('New password must be at least 6 characters.', { next: 'At least 6 characters' });
  run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(String(next)), req.user.id);
  audit(req.user, 'change-password', 'users', req.user.id);
  res.json({ ok: true });
});

// ── Settings ──
const SETTING_KEYS = ['school_name', 'school_short', 'urdu_name', 'tagline', 'address', 'city', 'phone', 'email', 'website',
  'principal_name', 'established', 'affiliation', 'emis_code', 'bank_name', 'bank_account_title', 'bank_account_no',
  'bank_branch', 'late_fee', 'fee_due_day', 'library_fine_per_day', 'lost_book_fine', 'eobi_employee_share',
  'sms_signature', 'currency', 'school_start_time', 'school_end_time', 'kuickpay_prefix', 'late_fee_cap_percent',
  'grading_scheme_school', 'grading_scheme_ug', 'income_tax_slabs', 'demo_mode'];

router.get('/settings', requireRole(MANAGEMENT, 'accountant'), (_req, res) => {
  const s = allSettings();
  res.json(Object.fromEntries(SETTING_KEYS.map((k) => [k, s[k] ?? ''])));
});

router.put('/settings', requireRole('admin'), (req, res) => {
  tx(() => {
    const body = req.body || {};
    if ('income_tax_slabs' in body && body.income_tax_slabs) {
      let slabs;
      try { slabs = JSON.parse(body.income_tax_slabs); } catch { throw bad('Income tax slabs must be valid JSON.', { income_tax_slabs: 'Invalid JSON' }); }
      if (!Array.isArray(slabs) || slabs.some((r) => typeof r !== 'object' || !('upto' in r) || !('fixed' in r) || !('rate' in r))) {
        throw bad('Each tax slab needs upto, fixed and rate.', { income_tax_slabs: 'Each slab needs upto, fixed, rate' });
      }
    }
    for (const k of SETTING_KEYS) if (k in body) setSetting(k, String(body[k] ?? '').slice(0, k === 'income_tax_slabs' ? 4000 : 500));
    audit(req.user, 'update', 'settings', null, { keys: Object.keys(req.body || {}) });
  });
  res.json({ ok: true });
});

// ── Login management ──
const randomPassword = () => crypto.randomBytes(6).toString('base64url').replace(/[-_]/g, 'x').slice(0, 8);

router.post('/users/:id/reset-password', requireRole('admin'), (req, res) => {
  const u = get('SELECT id, username FROM users WHERE id = ?', int(req.params.id));
  if (!u) throw notFound();
  const password = req.body?.password ? String(req.body.password) : randomPassword();
  if (password.length < 6) throw bad('Password must be at least 6 characters.');
  run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(password), u.id);
  audit(req.user, 'reset-password', 'users', u.id);
  res.json({ username: u.username, password });
});

/** Create portal logins for every student / parent / staff member who has none yet. */
router.post('/users/generate', requireRole('admin'), (req, res) => {
  const type = req.body?.type;
  const created = [];
  tx(() => {
    if (type === 'students') {
      for (const s of all("SELECT s.id, s.admission_no, s.name, s.phone FROM students s WHERE s.status = 'Active' AND NOT EXISTS (SELECT 1 FROM users u WHERE u.student_id = s.id)")) {
        const username = s.admission_no.toLowerCase();
        if (get('SELECT 1 FROM users WHERE username = ?', username)) continue;
        const password = randomPassword();
        run("INSERT INTO users (username, password_hash, role, full_name, phone, student_id) VALUES (?, ?, 'student', ?, ?, ?)", username, hashPassword(password), s.name, s.phone, s.id);
        created.push({ name: s.name, username, password, role: 'student' });
      }
    } else if (type === 'parents') {
      for (const p of all('SELECT p.* FROM parents p WHERE p.father_cnic IS NOT NULL AND NOT EXISTS (SELECT 1 FROM users u WHERE u.parent_id = p.id)')) {
        const username = p.father_cnic.replace(/\D/g, '');
        if (get('SELECT 1 FROM users WHERE username = ?', username)) continue;
        const password = randomPassword();
        run("INSERT INTO users (username, password_hash, role, full_name, phone, email, parent_id) VALUES (?, ?, 'parent', ?, ?, ?, ?)", username, hashPassword(password), p.father_name, p.father_phone, p.email, p.id);
        created.push({ name: p.father_name, username, password, role: 'parent' });
      }
    } else if (type === 'staff') {
      const roleFor = (d) => ({ Principal: 'principal', Accountant: 'accountant', Librarian: 'librarian', Receptionist: 'receptionist', 'Transport Manager': 'transport', 'Hostel Warden': 'warden' }[d] || null);
      for (const s of all("SELECT * FROM staff s WHERE s.status = 'Active' AND NOT EXISTS (SELECT 1 FROM users u WHERE u.staff_id = s.id)")) {
        const role = roleFor(s.designation) || (s.staff_type === 'Teaching' ? 'teacher' : null);
        if (!role) continue;
        const username = s.employee_no.toLowerCase();
        if (get('SELECT 1 FROM users WHERE username = ?', username)) continue;
        const password = randomPassword();
        run('INSERT INTO users (username, password_hash, role, full_name, phone, email, staff_id) VALUES (?, ?, ?, ?, ?, ?, ?)', username, hashPassword(password), role, s.name, s.phone, s.email, s.id);
        created.push({ name: s.name, username, password, role });
      }
    } else throw bad('type must be students, parents or staff');
    audit(req.user, 'generate-logins', 'users', null, { type, count: created.length });
  });
  res.json({ created });
});

// ── Backup: download a consistent copy of the database ──
router.get('/admin/backup', requireRole('admin'), (req, res) => {
  const dir = path.join(DATA_DIR, 'backups');
  fs.mkdirSync(dir, { recursive: true });
  const name = `taleem360-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.db`;
  const file = path.join(dir, name);
  db.exec(`VACUUM INTO '${file.replaceAll("'", "''")}'`);
  audit(req.user, 'backup', 'system', null, { file: name });
  res.download(file, name);
});
