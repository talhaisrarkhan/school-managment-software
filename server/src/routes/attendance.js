import { Router } from 'express';
import { all, get, run, tx, audit, getSetting } from '../db.js';
import { requireRole, MANAGEMENT } from '../auth.js';
import { assertSectionAccess } from '../access.js';
import { bad, int, isDate, isMonth, today } from '../util.js';

const router = Router();
const STATUSES = ['P', 'A', 'L', 'Lt'];

function sectionLabel(id) {
  return get("SELECT sec.id, c.name || ' – ' || sec.name AS label, sec.class_teacher_id FROM sections sec JOIN classes c ON c.id = sec.class_id WHERE sec.id = ?", id);
}

function holidayOn(date) {
  return get("SELECT title FROM events WHERE type = 'Holiday' AND start_date <= ? AND COALESCE(end_date, start_date) >= ?", date, date);
}

// ── Student attendance sheet ──
router.get('/attendance/sheet', (req, res) => {
  const sectionId = int(req.query.section_id);
  const date = req.query.date || today();
  if (!sectionId || !isDate(date)) throw bad('Choose a section and a valid date.');
  assertSectionAccess(req.user, sectionId);
  const students = all(`SELECT s.id, s.name, s.father_name, s.roll_no, s.admission_no, s.gender, a.status, a.remarks
    FROM students s LEFT JOIN student_attendance a ON a.student_id = s.id AND a.date = ?
    WHERE s.section_id = ? AND s.status = 'Active' ORDER BY CAST(s.roll_no AS INTEGER), s.name`, date, sectionId);
  res.json({ section: sectionLabel(sectionId), date, students, marked: students.some((s) => s.status), holiday: holidayOn(date) });
});

router.post('/attendance/sheet', (req, res) => {
  const { section_id, date, records = [], notifyAbsentees } = req.body || {};
  const sectionId = int(section_id);
  if (!sectionId || !isDate(date)) throw bad('Choose a section and a valid date.');
  if (date > today()) throw bad('Attendance cannot be marked for a future date.');
  assertSectionAccess(req.user, sectionId);
  const valid = new Set(all("SELECT id FROM students WHERE section_id = ? AND status = 'Active'", sectionId).map((r) => r.id));
  const school = getSetting('sms_signature', getSetting('school_short', 'School'));
  const saved = tx(() => {
    let count = 0;
    let sms = 0;
    for (const r of records) {
      const sid = int(r.student_id);
      if (!valid.has(sid) || !STATUSES.includes(r.status)) continue;
      run(`INSERT INTO student_attendance (student_id, section_id, date, status, remarks, marked_by) VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(student_id, date) DO UPDATE SET status = excluded.status, remarks = excluded.remarks, marked_by = excluded.marked_by, section_id = excluded.section_id`,
      sid, sectionId, date, r.status, r.remarks || null, req.user.id);
      count++;
      if (notifyAbsentees && r.status === 'A') {
        const p = get('SELECT s.name, COALESCE(p.father_phone, s.phone) AS phone, p.father_name FROM students s LEFT JOIN parents p ON p.id = s.parent_id WHERE s.id = ?', sid);
        if (p?.phone) {
          run("INSERT INTO sms_log (recipient, phone, message, category, sent_by) VALUES (?, ?, ?, 'Attendance', ?)",
            p.father_name || p.name, p.phone, `Dear Parent, ${p.name} was absent from school today (${date}). Please contact the class teacher if this is unexpected. - ${school}`, req.user.id);
          sms++;
        }
      }
    }
    audit(req.user, 'mark-attendance', 'student_attendance', sectionId, { date, count, sms });
    return { count, sms };
  });
  res.json(saved);
});

// ── Monthly register (class-wise) ──
router.get('/attendance/report', (req, res) => {
  const sectionId = int(req.query.section_id);
  const month = req.query.month || today().slice(0, 7);
  if (!sectionId || !isMonth(month)) throw bad('Choose a section and month.');
  assertSectionAccess(req.user, sectionId);
  const students = all("SELECT id, name, roll_no, father_name FROM students WHERE section_id = ? AND status = 'Active' ORDER BY CAST(roll_no AS INTEGER), name", sectionId);
  const rows = all('SELECT student_id, date, status FROM student_attendance WHERE section_id = ? AND substr(date,1,7) = ?', sectionId, month);
  const days = [...new Set(rows.map((r) => r.date))].sort();
  const byStudent = new Map(students.map((s) => [s.id, { ...s, marks: {}, P: 0, A: 0, L: 0, Lt: 0 }]));
  for (const r of rows) {
    const s = byStudent.get(r.student_id);
    if (!s) continue;
    s.marks[r.date] = r.status;
    s[r.status]++;
  }
  const out = [...byStudent.values()].map((s) => {
    const total = s.P + s.A + s.L + s.Lt;
    return { ...s, pct: total ? Math.round(((s.P + s.Lt) / total) * 100) : null };
  });
  res.json({ section: sectionLabel(sectionId), month, days, students: out });
});

// ── Staff attendance (management only) ──
router.get('/attendance/staff', requireRole(MANAGEMENT), (req, res) => {
  const date = req.query.date || today();
  if (!isDate(date)) throw bad('Invalid date.');
  const staff = all(`SELECT s.id, s.employee_no, s.name, s.designation, s.department, a.status, a.check_in, a.check_out
    FROM staff s LEFT JOIN staff_attendance a ON a.staff_id = s.id AND a.date = ?
    WHERE s.status IN ('Active','On Leave') ORDER BY s.staff_type, s.name`, date);
  res.json({ date, staff, holiday: holidayOn(date) });
});

router.post('/attendance/staff', requireRole(MANAGEMENT), (req, res) => {
  const { date, records = [] } = req.body || {};
  if (!isDate(date)) throw bad('Invalid date.');
  if (date > today()) throw bad('Attendance cannot be marked for a future date.');
  const count = tx(() => {
    let c = 0;
    for (const r of records) {
      if (!STATUSES.includes(r.status)) continue;
      run(`INSERT INTO staff_attendance (staff_id, date, status, check_in, check_out) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(staff_id, date) DO UPDATE SET status = excluded.status, check_in = excluded.check_in, check_out = excluded.check_out`,
      int(r.staff_id), date, r.status, r.check_in || null, r.check_out || null);
      c++;
    }
    audit(req.user, 'mark-staff-attendance', 'staff_attendance', null, { date, count: c });
    return c;
  });
  res.json({ count });
});

export default router;
