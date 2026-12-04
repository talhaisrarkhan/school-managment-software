// Student & parent portal, plus staff self-service. Every :sid route goes
// through assertStudentAccess, so a parent only ever reaches their own children.
import { Router } from 'express';
import { all, get } from '../db.js';
import { assertStudentAccess, STUDENT_SQL } from '../access.js';
import { forbidden, int, isMonth, today, addDays } from '../util.js';

const router = Router();
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

router.get('/portal/children', (req, res) => {
  const u = req.user;
  if (u.role === 'student') return res.json({ rows: all(`${STUDENT_SQL} WHERE s.id = ?`, u.student_id) });
  if (u.role === 'parent') return res.json({ rows: all(`${STUDENT_SQL} WHERE s.parent_id = ? AND s.status = 'Active' ORDER BY c.sort_order`, u.parent_id) });
  throw forbidden();
});

function guard(req) {
  return assertStudentAccess(req.user, int(req.params.sid), { allowOffice: true });
}

router.get('/portal/:sid/overview', (req, res) => {
  const s = guard(req);
  const m = today().slice(0, 7);
  const att = get("SELECT COUNT(*) total, SUM(status IN ('P','Lt')) present, SUM(status = 'A') absent FROM student_attendance WHERE student_id = ? AND substr(date,1,7) = ?", s.id, m);
  const yearAtt = get(`SELECT COUNT(*) total, SUM(status IN ('P','Lt')) present FROM student_attendance WHERE student_id = ?
    AND date >= COALESCE((SELECT start_date FROM academic_sessions WHERE is_current = 1), '1900-01-01')`, s.id);
  const dues = get("SELECT COALESCE(SUM(net - paid),0) n, MIN(due_date) due FROM fee_invoices WHERE student_id = ? AND status IN ('Unpaid','Partial')", s.id);
  const latestExam = get(`SELECT e.id, e.name, SUM(m.obtained) obtained, SUM(m.total) total FROM marks m JOIN exams e ON e.id = m.exam_id
    WHERE m.student_id = ? AND e.is_published = 1 GROUP BY e.id ORDER BY e.start_date DESC LIMIT 1`, s.id);
  const dayName = DAY[new Date().getDay()];
  const todayPeriods = all(`SELECT tt.period, tt.start_time, tt.end_time, sub.name AS subject, st.name AS teacher, tt.room FROM timetable tt
    LEFT JOIN subjects sub ON sub.id = tt.subject_id LEFT JOIN staff st ON st.id = tt.teacher_id
    WHERE tt.section_id = ? AND tt.day = ? ORDER BY tt.period`, s.section_id, dayName);
  const homework = all(`SELECT h.id, h.title, h.details, h.date, h.due_date, sub.name AS subject FROM homework h LEFT JOIN subjects sub ON sub.id = h.subject_id
    WHERE h.section_id = ? AND h.date >= ? ORDER BY h.date DESC LIMIT 5`, s.section_id, addDays(today(), -7));
  res.json({ student: s, month: { ...att }, session: yearAtt, dues, latestExam, todayPeriods, homework, day: dayName });
});

router.get('/portal/:sid/attendance', (req, res) => {
  const s = guard(req);
  const month = isMonth(req.query.month) ? req.query.month : today().slice(0, 7);
  const rows = all('SELECT date, status, remarks FROM student_attendance WHERE student_id = ? AND substr(date,1,7) = ? ORDER BY date', s.id, month);
  const summary = rows.reduce((a, r) => ({ ...a, [r.status]: (a[r.status] || 0) + 1 }), { P: 0, A: 0, L: 0, Lt: 0 });
  const holidays = all("SELECT title, start_date, COALESCE(end_date, start_date) AS end_date FROM events WHERE type = 'Holiday' AND (substr(start_date,1,7) = ? OR substr(COALESCE(end_date,start_date),1,7) = ?)", month, month);
  res.json({ month, rows, summary, holidays });
});

router.get('/portal/:sid/timetable', (req, res) => {
  const s = guard(req);
  const rows = all(`SELECT tt.day, tt.period, tt.start_time, tt.end_time, tt.room, sub.name AS subject, st.name AS teacher FROM timetable tt
    LEFT JOIN subjects sub ON sub.id = tt.subject_id LEFT JOIN staff st ON st.id = tt.teacher_id WHERE tt.section_id = ? ORDER BY tt.period`, s.section_id);
  res.json({ section: s.class_section, rows });
});

router.get('/portal/:sid/homework', (req, res) => {
  const s = guard(req);
  res.json({ rows: all(`SELECT h.*, sub.name AS subject, st.name AS teacher FROM homework h LEFT JOIN subjects sub ON sub.id = h.subject_id
    LEFT JOIN staff st ON st.id = h.teacher_id WHERE h.section_id = ? AND h.date >= ? ORDER BY h.date DESC, h.id DESC`, s.section_id, addDays(today(), -45)) });
});

router.get('/portal/:sid/results', (req, res) => {
  const s = guard(req);
  res.json({ rows: all(`SELECT e.id, e.name, e.term, e.start_date, SUM(m.obtained) obtained, SUM(m.total) total, COUNT(m.id) subjects
    FROM marks m JOIN exams e ON e.id = m.exam_id WHERE m.student_id = ? AND e.is_published = 1 GROUP BY e.id ORDER BY e.start_date DESC`, s.id) });
});

router.get('/portal/:sid/fees', (req, res) => {
  const s = guard(req);
  const rows = all("SELECT id, challan_no, month, due_date, net, paid, ROUND(net - paid, 2) balance, status FROM fee_invoices WHERE student_id = ? AND status <> 'Cancelled' ORDER BY month DESC", s.id);
  const payments = all(`SELECT p.receipt_no, p.amount, p.method, p.paid_on, i.month FROM fee_payments p JOIN fee_invoices i ON i.id = p.invoice_id
    WHERE i.student_id = ? ORDER BY p.paid_on DESC`, s.id);
  res.json({ rows, payments });
});

router.get('/portal/:sid/library', (req, res) => {
  const s = guard(req);
  res.json({ rows: all(`SELECT bi.*, b.title, b.author FROM book_issues bi JOIN books b ON b.id = bi.book_id WHERE bi.student_id = ? ORDER BY bi.issue_date DESC`, s.id) });
});

router.get('/portal/:sid/exams', (req, res) => {
  const s = guard(req);
  const rows = all(`SELECT es.*, e.name AS exam, sub.name AS subject FROM exam_schedule es JOIN exams e ON e.id = es.exam_id
    JOIN subjects sub ON sub.id = es.subject_id WHERE es.class_id = ? AND es.date >= ? ORDER BY es.date, es.start_time`, s.class_id, addDays(today(), -1));
  res.json({ rows });
});

// ── Staff self-service ──
router.get('/me/timetable', (req, res) => {
  if (!req.user.staff_id) return res.json({ rows: [] });
  res.json({ rows: all(`SELECT tt.day, tt.period, tt.start_time, tt.end_time, tt.room, sub.name AS subject, c.name || ' – ' || sec.name AS section
    FROM timetable tt JOIN sections sec ON sec.id = tt.section_id JOIN classes c ON c.id = sec.class_id LEFT JOIN subjects sub ON sub.id = tt.subject_id
    WHERE tt.teacher_id = ? ORDER BY tt.period`, req.user.staff_id) });
});

router.get('/me/attendance', (req, res) => {
  if (!req.user.staff_id) return res.json({ rows: [] });
  const month = isMonth(req.query.month) ? req.query.month : today().slice(0, 7);
  const rows = all('SELECT date, status, check_in, check_out FROM staff_attendance WHERE staff_id = ? AND substr(date,1,7) = ? ORDER BY date', req.user.staff_id, month);
  res.json({ month, rows });
});

export default router;
