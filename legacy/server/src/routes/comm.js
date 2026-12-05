import { Router } from 'express';
import { all, get, run, tx, audit, getSetting } from '../db.js';
import { requireRole, MANAGEMENT, STAFF_ROLES } from '../auth.js';
import { assertStudentAccess } from '../access.js';
import { bad, int, isDate, today, forbidden, notFound } from '../util.js';
import { OVERDUE_SQL } from './fees.js';

const router = Router();

/**
 * SMS broadcast. Messages are written to sms_log with status "Sent (simulated)";
 * plug a Pakistani SMS gateway into deliver() to send them for real.
 */
function deliver(recipient, phone, message, category, userId) {
  run('INSERT INTO sms_log (recipient, phone, message, category, sent_by) VALUES (?, ?, ?, ?, ?)', recipient, phone, message, category, userId);
}

/** Normalise a Pakistani mobile number to 03XX-XXXXXXX, or null when it is not one. */
function pkMobile(v) {
  let d = String(v).replace(/[^\d+]/g, '');
  if (d.startsWith('+92')) d = `0${d.slice(3)}`;
  else if (d.startsWith('0092')) d = `0${d.slice(4)}`;
  else if (d.startsWith('92') && d.length === 12) d = `0${d.slice(2)}`;
  else if (/^3\d{9}$/.test(d)) d = `0${d}`;
  return /^03\d{9}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4)}` : null;
}

const pkr = (v) => `Rs ${Math.round(v).toLocaleString('en-PK')}`;

/** Who receives a broadcast. Each row: { recipient, phone, dues? }. Parent lists are de-duplicated by phone (siblings get one SMS). */
function recipientsFor({ audience, class_id, section_id, phones } = {}) {
  const parentSql = (extra) => `SELECT COALESCE(p.father_name, s.name) AS recipient, COALESCE(p.father_phone, s.phone) AS phone
    FROM students s LEFT JOIN parents p ON p.id = s.parent_id LEFT JOIN sections sec ON sec.id = s.section_id
    WHERE s.status = 'Active' ${extra} GROUP BY COALESCE(p.father_phone, s.phone)`;
  if (audience === 'all_parents') return all(parentSql(''));
  if (audience === 'class') { if (!int(class_id)) throw bad('Choose the class.'); return all(parentSql('AND sec.class_id = ?'), int(class_id)); }
  if (audience === 'section') { if (!int(section_id)) throw bad('Choose the section.'); return all(parentSql('AND s.section_id = ?'), int(section_id)); }
  if (audience === 'defaulters') {
    return all(`SELECT COALESCE(p.father_name, s.name) AS recipient, COALESCE(p.father_phone, s.phone) AS phone, SUM(${OVERDUE_SQL}) AS dues
      FROM fee_invoices i JOIN students s ON s.id = i.student_id LEFT JOIN parents p ON p.id = s.parent_id
      WHERE i.status IN ('Unpaid','Partial') AND s.status = 'Active'
      GROUP BY COALESCE(p.father_phone, s.phone) HAVING dues > 0`, today());
  }
  if (audience === 'staff') return all("SELECT name AS recipient, phone FROM staff WHERE status IN ('Active','On Leave') GROUP BY phone");
  if (audience === 'teachers') return all("SELECT name AS recipient, phone FROM staff WHERE status IN ('Active','On Leave') AND staff_type = 'Teaching' GROUP BY phone");
  if (audience === 'custom') {
    // Split on commas / semicolons / new lines; a chunk that is not one number may be several separated by spaces.
    const list = String(phones || '').split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean)
      .flatMap((x) => (pkMobile(x) ? [x] : x.split(/\s+/).filter(Boolean)));
    if (!list.length) throw bad('Enter at least one mobile number.', { phones: 'Required' });
    const invalid = list.filter((p) => !pkMobile(p));
    if (invalid.length) throw bad(`Not valid Pakistani mobile numbers: ${invalid.slice(0, 5).join(', ')}`, { phones: 'Use the format 0300-1234567' });
    return [...new Set(list.map(pkMobile))].map((p) => ({ recipient: p, phone: p, greet: 'Sir / Madam' }));
  }
  throw bad('Choose who should receive the SMS.');
}

/** {name} → recipient name, {dues} → outstanding dues (defaulters only). */
const personalise = (text, r) => text.replaceAll('{name}', r.greet || r.recipient || 'Parent').replaceAll('{dues}', r.dues != null ? pkr(r.dues) : '');

router.get('/sms/preview', requireRole(MANAGEMENT, 'receptionist'), (req, res) => {
  let rows = [];
  let error = null;
  try { rows = recipientsFor(req.query); } catch (e) { if (e.status !== 400) throw e; error = e.message; }
  const withPhone = rows.filter((r) => r.phone);
  res.json({ count: withPhone.length, signature: getSetting('sms_signature', ''), sample: withPhone.slice(0, 3).map((r) => r.recipient), error });
});

router.post('/sms/send', requireRole(MANAGEMENT, 'receptionist'), (req, res) => {
  const { audience, message } = req.body || {};
  const text = String(message || '').trim();
  if (text.length < 3) throw bad('Write the message first.', { message: 'Required' });
  if (text.length > 480) throw bad('Message is too long (max 480 characters, about 3 SMS).', { message: 'Too long' });
  const rows = recipientsFor(req.body || {});
  const signature = getSetting('sms_signature', '');
  const body = signature && !text.endsWith(signature) ? `${text} - ${signature}` : text;
  const category = { custom: 'Custom', defaulters: 'Fee Reminder' }[audience] || 'Broadcast';
  const sent = tx(() => {
    let c = 0;
    for (const r of rows) if (r.phone) { deliver(r.recipient, r.phone, personalise(body, r), category, req.user.id); c++; }
    audit(req.user, 'sms', 'sms_log', null, { audience, count: c });
    return c;
  });
  res.json({ sent });
});

// ── Notice feed for any signed-in user ──
router.get('/notices/feed', (req, res) => {
  const role = req.user.role;
  const aud = role === 'student' ? ['All', 'Students'] : role === 'parent' ? ['All', 'Parents']
    : role === 'teacher' ? ['All', 'Staff', 'Teachers'] : MANAGEMENT.includes(role) ? ['All', 'Staff', 'Teachers', 'Students', 'Parents'] : ['All', 'Staff'];
  const rows = all(`SELECT n.id, n.title, n.body, n.audience, n.publish_date, n.is_pinned, u.full_name AS posted_by
    FROM notices n LEFT JOIN users u ON u.id = n.posted_by
    WHERE n.audience IN (${aud.map(() => '?').join(',')}) AND n.publish_date <= ? AND (n.expires_on IS NULL OR n.expires_on >= ?)
    ORDER BY n.is_pinned DESC, n.publish_date DESC LIMIT 50`, ...aud, today(), today());
  res.json({ rows });
});

// ── Leave applications (staff for themselves, parents/students for the child) ──
router.get('/leaves/mine', (req, res) => {
  res.json({ rows: all('SELECT * FROM leave_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 50', req.user.id) });
});

router.post('/leaves', (req, res) => {
  const { leave_type = 'Casual', from_date, to_date, reason, student_id } = req.body || {};
  if (!isDate(from_date) || !isDate(to_date) || to_date < from_date) throw bad('Enter valid From and To dates.');
  if (!['Casual', 'Sick', 'Earned', 'Maternity', 'Other'].includes(leave_type)) throw bad('Invalid leave type.');
  if (!String(reason || '').trim()) throw bad('Write a reason for the leave.', { reason: 'Required' });
  let applicantType = 'Staff'; let applicant = req.user.full_name; let sid = null;
  if (req.user.role === 'student' || req.user.role === 'parent') {
    const s = assertStudentAccess(req.user, int(student_id) || req.user.student_id);
    applicantType = 'Student'; applicant = s.name; sid = s.id;
  } else if (!STAFF_ROLES.includes(req.user.role)) throw forbidden();
  const id = Number(run('INSERT INTO leave_requests (user_id, applicant_name, applicant_type, student_id, leave_type, from_date, to_date, reason) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    req.user.id, applicant, applicantType, sid, leave_type, from_date, to_date, String(reason).trim().slice(0, 1000)).lastInsertRowid);
  audit(req.user, 'apply-leave', 'leave_requests', id);
  res.status(201).json(get('SELECT * FROM leave_requests WHERE id = ?', id));
});

router.get('/leaves/all', requireRole(MANAGEMENT), (req, res) => {
  const status = ['Pending', 'Approved', 'Rejected'].includes(req.query.status) ? req.query.status : null;
  res.json({ rows: all(`SELECT lr.*, u.username, u.role AS applicant_role, rv.full_name AS reviewed_by_name,
      c.name || ' – ' || sec.name AS class_section, st.designation
    FROM leave_requests lr JOIN users u ON u.id = lr.user_id LEFT JOIN users rv ON rv.id = lr.reviewed_by
    LEFT JOIN students s ON s.id = lr.student_id LEFT JOIN sections sec ON sec.id = s.section_id LEFT JOIN classes c ON c.id = sec.class_id
    LEFT JOIN staff st ON st.id = u.staff_id
    ${status ? 'WHERE lr.status = ?' : ''}
    ORDER BY CASE lr.status WHEN 'Pending' THEN 0 ELSE 1 END, lr.created_at DESC LIMIT 300`, ...(status ? [status] : [])) });
});

router.post('/leaves/:id/review', requireRole(MANAGEMENT), (req, res) => {
  const id = int(req.params.id);
  const status = req.body?.status;
  if (!['Approved', 'Rejected'].includes(status)) throw bad('Choose Approve or Reject.');
  const lr = get('SELECT * FROM leave_requests WHERE id = ?', id);
  if (!lr) throw notFound();
  tx(() => {
    const remarks = String(req.body?.remarks || '').trim().slice(0, 500) || null;
    run("UPDATE leave_requests SET status = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP, review_remarks = ? WHERE id = ?", status, req.user.id, remarks, id);
    // Approved student leave is reflected in the attendance register as "L".
    if (status === 'Approved' && lr.student_id) {
      const sec = get('SELECT section_id FROM students WHERE id = ?', lr.student_id)?.section_id;
      for (let d = new Date(`${lr.from_date}T00:00:00`); d <= new Date(`${lr.to_date}T00:00:00`); d.setDate(d.getDate() + 1)) {
        const ds = today(d);
        if (d.getDay() === 0) continue;
        run(`INSERT INTO student_attendance (student_id, section_id, date, status, remarks, marked_by) VALUES (?, ?, ?, 'L', 'Approved leave', ?)
          ON CONFLICT(student_id, date) DO UPDATE SET status = 'L', remarks = 'Approved leave'`, lr.student_id, sec, ds, req.user.id);
      }
    }
    audit(req.user, `leave-${status.toLowerCase()}`, 'leave_requests', id);
  });
  res.json(get('SELECT * FROM leave_requests WHERE id = ?', id));
});

// ── Complaints / feedback from parents, students and staff ──
router.get('/complaints/mine', (req, res) => {
  res.json({ rows: all('SELECT * FROM complaints WHERE user_id = ? ORDER BY date DESC, id DESC', req.user.id) });
});

router.post('/complaints/mine', (req, res) => {
  const { category = 'Other', description } = req.body || {};
  const text = String(description || '').trim();
  if (text.length < 10) throw bad('Please describe the issue (at least 10 characters).', { description: 'Too short' });
  const type = req.user.role === 'parent' ? 'Parent' : req.user.role === 'student' ? 'Student' : 'Staff';
  const phone = req.user.phone
    || (req.user.parent_id && get('SELECT father_phone AS p FROM parents WHERE id = ?', req.user.parent_id)?.p)
    || (req.user.student_id && get('SELECT phone AS p FROM students WHERE id = ?', req.user.student_id)?.p)
    || (req.user.staff_id && get('SELECT phone AS p FROM staff WHERE id = ?', req.user.staff_id)?.p) || null;
  const id = Number(run('INSERT INTO complaints (date, complainant, complainant_type, phone, category, description, user_id) VALUES (?, ?, ?, ?, ?, ?, ?)',
    today(), req.user.full_name, type, phone, category, text.slice(0, 2000), req.user.id).lastInsertRowid);
  audit(req.user, 'complaint', 'complaints', id);
  res.status(201).json(get('SELECT * FROM complaints WHERE id = ?', id));
});

export default router;
