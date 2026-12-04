import { Router } from 'express';
import { all, get, run, tx, audit } from '../db.js';
import { MANAGEMENT } from '../auth.js';
import { teacherSectionIds } from '../resources.js';
import { assertSectionAccess, assertStudentAccess, isFamily, schoolInfo } from '../access.js';
import { schemeFor, scale, gradeFor, passMark } from '../grading.js';
import { bad, forbidden, int, notFound } from '../util.js';

const router = Router();
const r1 = (x) => Math.round(x * 100) / 100;

function canEnterMarks(user, sectionId, subjectId) {
  if (MANAGEMENT.includes(user.role)) return true;
  if (user.role !== 'teacher') return false;
  const own = get('SELECT 1 FROM allocations WHERE section_id = ? AND subject_id = ? AND teacher_id = ?', sectionId, subjectId, user.staff_id)
    || get('SELECT 1 FROM sections WHERE id = ? AND class_teacher_id = ?', sectionId, user.staff_id);
  return !!own;
}

/** Subjects a user may enter marks for in a section (used to fill the dropdown). */
router.get('/marks/subjects', (req, res) => {
  const sectionId = int(req.query.section_id);
  assertSectionAccess(req.user, sectionId);
  const rows = all(`SELECT sub.id, sub.name, sub.code, a.teacher_id FROM allocations a JOIN subjects sub ON sub.id = a.subject_id
    WHERE a.section_id = ? ORDER BY sub.name`, sectionId);
  res.json({ rows: rows.filter((r) => canEnterMarks(req.user, sectionId, r.id)) });
});

router.get('/marks/sheet', (req, res) => {
  const examId = int(req.query.exam_id);
  const sectionId = int(req.query.section_id);
  const subjectId = int(req.query.subject_id);
  if (!examId || !sectionId || !subjectId) throw bad('Choose an exam, section and subject.');
  if (!canEnterMarks(req.user, sectionId, subjectId)) throw forbidden('You are not assigned to teach this subject in this section.');
  const exam = get('SELECT * FROM exams WHERE id = ?', examId);
  if (!exam) throw notFound('Exam not found.');
  const classId = get('SELECT class_id FROM sections WHERE id = ?', sectionId)?.class_id;
  const sched = get('SELECT total_marks FROM exam_schedule WHERE exam_id = ? AND class_id = ? AND subject_id = ?', examId, classId, subjectId);
  const students = all(`SELECT s.id, s.name, s.roll_no, s.admission_no, m.obtained, m.is_absent, m.total
    FROM students s LEFT JOIN marks m ON m.student_id = s.id AND m.exam_id = ? AND m.subject_id = ?
    WHERE s.section_id = ? AND s.status = 'Active' ORDER BY CAST(s.roll_no AS INTEGER), s.name`, examId, subjectId, sectionId);
  const total = students.find((s) => s.total)?.total || sched?.total_marks || 100;
  const level = get('SELECT c.level FROM sections s JOIN classes c ON c.id = s.class_id WHERE s.id = ?', sectionId)?.level;
  res.json({ exam, total, students, passMark: passMark(scale(schemeFor(level))), locked: !!exam.is_published && !MANAGEMENT.includes(req.user.role) });
});

router.post('/marks/sheet', (req, res) => {
  const { exam_id, section_id, subject_id, total, records = [] } = req.body || {};
  const examId = int(exam_id); const sectionId = int(section_id); const subjectId = int(subject_id);
  if (!canEnterMarks(req.user, sectionId, subjectId)) throw forbidden('You are not assigned to teach this subject in this section.');
  const exam = get('SELECT * FROM exams WHERE id = ?', examId);
  if (!exam) throw notFound('Exam not found.');
  if (exam.is_published && !MANAGEMENT.includes(req.user.role)) throw bad('Results for this exam are published. Ask the principal to un-publish before editing marks.');
  const tot = Number(total);
  if (!(tot > 0 && tot <= 1000)) throw bad('Total marks must be between 1 and 1000.');
  const valid = new Set(all("SELECT id FROM students WHERE section_id = ? AND status = 'Active'", sectionId).map((r) => r.id));
  const errors = {};
  for (const r of records) {
    if (r.is_absent || r.obtained === '' || r.obtained == null) continue;
    const o = Number(r.obtained);
    if (!Number.isFinite(o) || o < 0 || o > tot) errors[r.student_id] = `Marks must be between 0 and ${tot}`;
  }
  if (Object.keys(errors).length) throw bad('Some marks are out of range.', errors);
  const count = tx(() => {
    let c = 0;
    for (const r of records) {
      const sid = int(r.student_id);
      if (!valid.has(sid)) continue;
      const absent = r.is_absent ? 1 : 0;
      const obtained = absent || r.obtained === '' || r.obtained == null ? null : Number(r.obtained);
      if (obtained === null && !absent) { run('DELETE FROM marks WHERE exam_id = ? AND student_id = ? AND subject_id = ?', examId, sid, subjectId); continue; }
      run(`INSERT INTO marks (exam_id, student_id, subject_id, total, obtained, is_absent, entered_by) VALUES (?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(exam_id, student_id, subject_id) DO UPDATE SET total = excluded.total, obtained = excluded.obtained, is_absent = excluded.is_absent, entered_by = excluded.entered_by`,
      examId, sid, subjectId, tot, obtained, absent, req.user.id);
      c++;
    }
    audit(req.user, 'enter-marks', 'marks', examId, { section_id: sectionId, subject_id: subjectId, count: c });
    return c;
  });
  res.json({ count });
});

/** Tabulation sheet: totals, %, grade, pass/fail and class position for one section. */
export function tabulate(examId, sectionId) {
  const level = get('SELECT c.level FROM sections s JOIN classes c ON c.id = s.class_id WHERE s.id = ?', sectionId)?.level;
  const scheme = schemeFor(level);
  const bands = scale(scheme);
  const pass = passMark(bands);
  const subjects = all(`SELECT DISTINCT sub.id, sub.name, sub.code, sub.credit_hours FROM marks m JOIN subjects sub ON sub.id = m.subject_id
    JOIN students s ON s.id = m.student_id WHERE m.exam_id = ? AND s.section_id = ? ORDER BY sub.name`, examId, sectionId);
  const students = all("SELECT id, name, roll_no, admission_no, father_name FROM students WHERE section_id = ? AND status = 'Active' ORDER BY CAST(roll_no AS INTEGER), name", sectionId);
  const marks = all('SELECT m.* FROM marks m JOIN students s ON s.id = m.student_id WHERE m.exam_id = ? AND s.section_id = ?', examId, sectionId);
  const map = new Map(students.map((s) => [s.id, { ...s, marks: {}, obtained: 0, total: 0, failed: 0, gpSum: 0, credits: 0 }]));
  for (const m of marks) {
    const s = map.get(m.student_id);
    if (!s) continue;
    const ob = m.is_absent ? 0 : m.obtained ?? 0;
    const pct = (ob / m.total) * 100;
    const g = gradeFor(pct, bands);
    s.marks[m.subject_id] = { obtained: m.obtained, total: m.total, absent: !!m.is_absent, pct: r1(pct), grade: g.grade };
    s.obtained += ob;
    s.total += m.total;
    if (m.is_absent || pct < pass) s.failed++;
    const ch = subjects.find((x) => x.id === m.subject_id)?.credit_hours || 3;
    if (g.grade_point != null) { s.gpSum += g.grade_point * ch; s.credits += ch; }
  }
  const rows = [...map.values()].map((s) => {
    const pct = s.total ? (s.obtained / s.total) * 100 : 0;
    const g = gradeFor(pct, bands);
    return {
      ...s, pct: r1(pct), grade: s.total ? g.grade : '-', remarks: g.remarks, gpa: s.credits ? r1(s.gpSum / s.credits) : null,
      result: !s.total ? 'No marks' : s.failed ? `Fail (${s.failed})` : 'Pass',
    };
  });
  const ranked = rows.filter((r) => r.total).sort((a, b) => b.obtained - a.obtained);
  let pos = 0; let prev = null;
  ranked.forEach((r, i) => { if (r.obtained !== prev) { pos = i + 1; prev = r.obtained; } r.position = pos; });
  return { scheme, passMark: pass, bands, subjects, students: rows, isUndergraduate: level === 'Undergraduate' };
}

router.get('/results', (req, res) => {
  const examId = int(req.query.exam_id);
  const sectionId = int(req.query.section_id);
  if (!examId || !sectionId) throw bad('Choose an exam and a section.');
  assertSectionAccess(req.user, sectionId);
  const exam = get('SELECT * FROM exams WHERE id = ?', examId);
  if (!exam) throw notFound();
  const t = tabulate(examId, sectionId);
  const withMarks = t.students.filter((s) => s.total);
  const passed = withMarks.filter((s) => s.result === 'Pass').length;
  const section = get("SELECT c.name || ' – ' || s.name AS label FROM sections s JOIN classes c ON c.id = s.class_id WHERE s.id = ?", sectionId);
  res.json({ exam, section, ...t, summary: { appeared: withMarks.length, passed, passPct: withMarks.length ? Math.round((passed / withMarks.length) * 100) : 0, average: withMarks.length ? r1(withMarks.reduce((a, s) => a + s.pct, 0) / withMarks.length) : 0 } });
});

/** Detailed Marks Certificate (result card) for one student. */
router.get('/results/card', (req, res) => {
  const examId = int(req.query.exam_id);
  const s = assertStudentAccess(req.user, int(req.query.student_id));
  const exam = get('SELECT * FROM exams WHERE id = ?', examId);
  if (!exam) throw notFound('Exam not found.');
  if (isFamily(req.user) && !exam.is_published) throw forbidden('This result has not been published yet.');
  const t = tabulate(examId, s.section_id);
  const me = t.students.find((x) => x.id === s.id);
  if (!me || !me.total) throw notFound('No marks have been entered for this student in this exam.');
  const range = exam.start_date ? [exam.start_date.slice(0, 4) + '-01-01', exam.end_date || exam.start_date] : ['1900-01-01', '2999-12-31'];
  const att = get(`SELECT COUNT(*) total, SUM(status IN ('P','Lt')) present FROM student_attendance WHERE student_id = ?
    AND date >= COALESCE((SELECT start_date FROM academic_sessions WHERE is_current = 1), ?) AND date <= ?`, s.id, range[0], range[1]);
  res.json({
    school: schoolInfo(), exam, student: s, scheme: t.scheme, passMark: t.passMark, bands: t.bands, isUndergraduate: t.isUndergraduate,
    subjects: t.subjects.map((sub) => ({ ...sub, ...(me.marks[sub.id] || {}) })).filter((x) => x.total),
    totals: { obtained: me.obtained, total: me.total, pct: me.pct, grade: me.grade, remarks: me.remarks, result: me.result, position: me.position, gpa: me.gpa, of: t.students.filter((x) => x.total).length },
    attendance: att,
  });
});

/** Sections + exams a teacher may open on the results page. */
router.get('/results/sections', (req, res) => {
  if (MANAGEMENT.includes(req.user.role)) {
    return res.json({ rows: all("SELECT sec.id, c.name || ' – ' || sec.name AS label FROM sections sec JOIN classes c ON c.id = sec.class_id ORDER BY c.sort_order, sec.name") });
  }
  if (req.user.role !== 'teacher') throw forbidden();
  const ids = teacherSectionIds(req.user.staff_id).join(',') || '0';
  res.json({ rows: all(`SELECT sec.id, c.name || ' – ' || sec.name AS label FROM sections sec JOIN classes c ON c.id = sec.class_id WHERE sec.id IN (${ids}) ORDER BY c.sort_order, sec.name`) });
});

router.post('/exams/:id/publish', (req, res) => {
  if (!MANAGEMENT.includes(req.user.role)) throw forbidden();
  const id = int(req.params.id);
  const publish = req.body?.publish ? 1 : 0;
  run('UPDATE exams SET is_published = ? WHERE id = ?', publish, id);
  audit(req.user, publish ? 'publish-result' : 'unpublish-result', 'exams', id);
  res.json({ ok: true, is_published: publish });
});

export { schoolInfo };
export default router;
