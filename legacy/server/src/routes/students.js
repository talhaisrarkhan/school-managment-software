import { Router } from 'express';
import crypto from 'node:crypto';
import { all, get, run, tx, audit } from '../db.js';
import { requireRole, hashPassword, MANAGEMENT } from '../auth.js';
import { RESOURCES, nextAdmissionNo } from '../resources.js';
import { coerce } from '../crud.js';
import { assertStudentAccess, assertSectionAccess, loadStudent, schoolInfo, STUDENT_SQL } from '../access.js';
import { HttpError, bad, int, today, notFound } from '../util.js';

const router = Router();
const randomPassword = () => crypto.randomBytes(6).toString('base64url').replace(/[-_]/g, 'x').slice(0, 8);

/**
 * New admission in one step: parent (re-used when the father's CNIC is already
 * on file, so siblings share one parent login), student, and optional portal logins.
 */
router.post('/admissions', requireRole(MANAGEMENT, 'receptionist'), (req, res) => {
  const { student = {}, parent = {}, createLogins = true } = req.body || {};
  const result = tx(() => {
    let parentId = int(student.parent_id);
    let parentCreated = false;
    if (!parentId) {
      const p = coerce(RESOURCES.parents, parent, null);
      const existing = p.father_cnic ? get('SELECT id FROM parents WHERE father_cnic = ?', p.father_cnic) : null;
      if (existing) parentId = existing.id;
      else {
        const cols = Object.keys(p);
        parentId = Number(run(`INSERT INTO parents (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, ...cols.map((c) => p[c])).lastInsertRowid);
        parentCreated = true;
      }
    }
    const pr = get('SELECT * FROM parents WHERE id = ?', parentId);
    const s = coerce(RESOURCES.students, { father_name: pr.father_name, address: pr.address, city: pr.city, phone: pr.father_phone, ...student, parent_id: parentId }, null);
    if (!s.admission_no) s.admission_no = nextAdmissionNo();
    if (!s.admission_date) s.admission_date = today();
    s.status = 'Active';
    if (!s.roll_no && s.section_id) {
      const last = get("SELECT MAX(CAST(roll_no AS INTEGER)) n FROM students WHERE section_id = ? AND status = 'Active'", s.section_id).n || 0;
      s.roll_no = String(last + 1);
    }
    const cols = Object.keys(s);
    const studentId = Number(run(`INSERT INTO students (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, ...cols.map((c) => s[c])).lastInsertRowid);

    const logins = [];
    if (createLogins) {
      const sUser = s.admission_no.toLowerCase();
      if (!get('SELECT 1 FROM users WHERE username = ?', sUser)) {
        const pw = randomPassword();
        run("INSERT INTO users (username, password_hash, role, full_name, phone, student_id) VALUES (?, ?, 'student', ?, ?, ?)", sUser, hashPassword(pw), s.name, s.phone, studentId);
        logins.push({ role: 'Student', username: sUser, password: pw });
      }
      if (pr.father_cnic && !get('SELECT 1 FROM users WHERE parent_id = ?', parentId)) {
        const pUser = pr.father_cnic.replace(/\D/g, '');
        if (!get('SELECT 1 FROM users WHERE username = ?', pUser)) {
          const pw = randomPassword();
          run("INSERT INTO users (username, password_hash, role, full_name, phone, email, parent_id) VALUES (?, ?, 'parent', ?, ?, ?, ?)", pUser, hashPassword(pw), pr.father_name, pr.father_phone, pr.email, parentId);
          logins.push({ role: 'Parent', username: pUser, password: pw });
        }
      }
    }
    audit(req.user, 'admission', 'students', studentId, { admission_no: s.admission_no });
    return { studentId, parentId, parentCreated, admission_no: s.admission_no, logins };
  });
  res.status(201).json({ ...result, student: loadStudent(result.studentId) });
});

/**
 * Transport, hostel and library staff may open the basic profile (contact details, route / room,
 * books) of the students they serve, but not fees, results or logins.
 */
function profileAccess(user, id) {
  const limited = { transport: (s) => !!s.route_id, warden: (s) => !!s.room_id, librarian: () => true }[user.role];
  if (!limited) return { s: assertStudentAccess(user, id), limited: false };
  const s = loadStudent(id);
  if (!limited(s)) throw new HttpError(403, 'You can only open students you serve.');
  return { s, limited: true };
}

router.get('/students/:id/profile', (req, res) => {
  const { s, limited } = profileAccess(req.user, int(req.params.id));
  if (limited) {
    const library = all(`SELECT bi.id, b.title, bi.issue_date, bi.due_date, bi.return_date, bi.status, bi.fine FROM book_issues bi
      JOIN books b ON b.id = bi.book_id WHERE bi.student_id = ? ORDER BY bi.issue_date DESC LIMIT 10`, s.id);
    const transport = s.route_id ? get('SELECT r.name, r.pickup_time, r.drop_time, r.monthly_fare, v.reg_no, v.driver_name, v.driver_phone FROM routes r LEFT JOIN vehicles v ON v.id = r.vehicle_id WHERE r.id = ?', s.route_id) : null;
    const hostel = s.room_id ? get('SELECT h.name AS hostel, r.room_no, r.monthly_fee FROM hostel_rooms r JOIN hostels h ON h.id = r.hostel_id WHERE r.id = ?', s.room_id) : null;
    return res.json({ student: s, limited: true, attendance: null, invoices: [], balance: null, exams: [], siblings: [], library, transport, hostel, logins: [] });
  }
  const att = get(`SELECT COUNT(*) total, SUM(status='P') P, SUM(status='A') A, SUM(status='L') L, SUM(status='Lt') Lt
    FROM student_attendance WHERE student_id = ? AND date >= COALESCE((SELECT start_date FROM academic_sessions WHERE is_current = 1), '1900-01-01')`, s.id);
  const invoices = all('SELECT id, challan_no, month, due_date, net, paid, status FROM fee_invoices WHERE student_id = ? ORDER BY month DESC LIMIT 12', s.id);
  const balance = get("SELECT COALESCE(SUM(net - paid),0) n FROM fee_invoices WHERE student_id = ? AND status IN ('Unpaid','Partial')", s.id).n;
  const family = req.user.role === 'student' || req.user.role === 'parent';
  const exams = all(`SELECT e.id, e.name, e.term, e.is_published, SUM(m.obtained) obtained, SUM(m.total) total
    FROM marks m JOIN exams e ON e.id = m.exam_id WHERE m.student_id = ? ${family ? 'AND e.is_published = 1' : ''}
    GROUP BY e.id ORDER BY e.start_date DESC`, s.id);
  const siblings = s.parent_id ? all(`${STUDENT_SQL} WHERE s.parent_id = ? AND s.id <> ?`, s.parent_id, s.id) : [];
  const library = all(`SELECT bi.id, b.title, bi.issue_date, bi.due_date, bi.return_date, bi.status, bi.fine FROM book_issues bi
    JOIN books b ON b.id = bi.book_id WHERE bi.student_id = ? ORDER BY bi.issue_date DESC LIMIT 10`, s.id);
  const transport = s.route_id ? get('SELECT r.name, r.pickup_time, r.drop_time, r.monthly_fare, v.reg_no, v.driver_name, v.driver_phone FROM routes r LEFT JOIN vehicles v ON v.id = r.vehicle_id WHERE r.id = ?', s.route_id) : null;
  const hostel = s.room_id ? get('SELECT h.name AS hostel, r.room_no, r.monthly_fee FROM hostel_rooms r JOIN hostels h ON h.id = r.hostel_id WHERE r.id = ?', s.room_id) : null;
  const logins = family ? [] : all('SELECT username, role, last_login, active FROM users WHERE student_id = ? OR (parent_id = ? AND parent_id IS NOT NULL)', s.id, s.parent_id);
  res.json({ student: s, limited: false, attendance: att, invoices, balance, exams, siblings, library, transport, hostel, logins });
});

/** Move students to another section (annual promotion) or mark them graduated / left. */
router.post('/students/promote', requireRole(MANAGEMENT), (req, res) => {
  const { student_ids = [], to_section_id, status } = req.body || {};
  const ids = student_ids.map((x) => int(x)).filter(Boolean);
  if (!ids.length) throw bad('Select at least one student.');
  if (!to_section_id && !['Graduated', 'Left'].includes(status)) throw bad('Choose the class / section to promote to.');
  if (to_section_id && !get('SELECT 1 FROM sections WHERE id = ?', int(to_section_id))) throw notFound('Section not found.');
  const changed = tx(() => {
    let c = 0;
    for (const id of ids) {
      if (to_section_id) c += Number(run('UPDATE students SET section_id = ? WHERE id = ?', int(to_section_id), id).changes);
      else c += Number(run('UPDATE students SET status = ?, leaving_date = ? WHERE id = ?', status, today(), id).changes);
    }
    audit(req.user, to_section_id ? 'promote' : `mark-${status}`, 'students', null, { count: c, to_section_id });
    return c;
  });
  res.json({ changed });
});

// ── Certificates (School Leaving, Character, Bonafide, Provisional) ──
router.post('/certificates', requireRole(MANAGEMENT, 'receptionist'), (req, res) => {
  const { type, student_id, remarks, mark_left, override_dues } = req.body || {};
  if (!['School Leaving', 'Character', 'Bonafide', 'Provisional'].includes(type)) throw bad('Choose a certificate type.');
  const s = loadStudent(int(student_id));
  const dues = get("SELECT COALESCE(SUM(net - paid),0) n FROM fee_invoices WHERE student_id = ? AND status IN ('Unpaid','Partial')", s.id).n;
  // Common practice (and Punjab's 2020 directive): no leaving certificate while fee dues are outstanding.
  if (type === 'School Leaving' && dues > 0 && !(override_dues && req.user.role === 'admin')) {
    throw bad(`This student has outstanding dues of Rs ${Math.round(dues).toLocaleString()}. Clear the dues first (an admin can override).`);
  }
  const cert = tx(() => {
    const year = new Date().getFullYear();
    const count = get('SELECT COUNT(*) n FROM certificates WHERE type = ? AND substr(issued_on,1,4) = ?', type, String(year)).n + 1;
    const code = { 'School Leaving': 'SLC', Character: 'CC', Bonafide: 'BC', Provisional: 'PC' }[type];
    const serial = `${code}-${year}-${String(count).padStart(4, '0')}`;
    const id = Number(run('INSERT INTO certificates (serial_no, type, student_id, issued_on, remarks, issued_by) VALUES (?, ?, ?, ?, ?, ?)', serial, type, s.id, today(), remarks || null, req.user.id).lastInsertRowid);
    if (type === 'School Leaving' && mark_left) run("UPDATE students SET status = 'Left', leaving_date = ? WHERE id = ?", today(), s.id);
    audit(req.user, 'issue-certificate', 'certificates', id, { type, serial, ...(type === 'School Leaving' && dues > 0 ? { dues_override: true, outstanding: Math.round(dues) } : {}) });
    return get('SELECT * FROM certificates WHERE id = ?', id);
  });
  res.status(201).json({ certificate: cert, student: loadStudent(s.id), school: schoolInfo(), dues });
});

router.get('/certificates/:id/print', requireRole(MANAGEMENT, 'receptionist'), (req, res) => {
  const cert = get('SELECT * FROM certificates WHERE id = ?', int(req.params.id));
  if (!cert) throw notFound();
  res.json({ certificate: cert, student: loadStudent(cert.student_id), school: schoolInfo() });
});

/** Data for ID cards / roll-number slips of a whole section. */
router.get('/students/cards', requireRole(MANAGEMENT, 'receptionist', 'teacher'), (req, res) => {
  const sectionId = int(req.query.section_id);
  if (!sectionId) throw bad('Choose a section.');
  if (req.user.role === 'teacher') assertSectionAccess(req.user, sectionId);
  const students = all(`${STUDENT_SQL} WHERE s.section_id = ? AND s.status = 'Active' ORDER BY CAST(s.roll_no AS INTEGER), s.name`, sectionId);
  const examId = int(req.query.exam_id);
  const schedule = examId && students[0]
    ? all('SELECT es.*, sub.name AS subject FROM exam_schedule es JOIN subjects sub ON sub.id = es.subject_id WHERE es.exam_id = ? AND es.class_id = ? ORDER BY es.date, es.start_time', examId, students[0].class_id)
    : [];
  const exam = examId ? get('SELECT * FROM exams WHERE id = ?', examId) : null;
  res.json({ students, school: schoolInfo(), exam, schedule, session: get('SELECT name FROM academic_sessions WHERE is_current = 1')?.name || '' });
});

export default router;
