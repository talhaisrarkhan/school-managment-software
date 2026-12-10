import { Injectable } from '@nestjs/common';
import { DatabaseService, type Row } from '../../database/database.service.js';
import { AccessService } from '../access/access.service.js';
import { bad, forbidden, notFound } from '../../common/errors.js';
import { MANAGEMENT, isFamily, type AuthUser } from '../../common/roles.js';
import { int } from '../../common/utils/numbers.js';
import { GradingService } from './grading.service.js';

const r2 = (x: number) => Math.round(x * 100) / 100;
const SECTIONS_SQL = "SELECT sec.id, c.name || ' – ' || sec.name AS label FROM sections sec JOIN classes c ON c.id = sec.class_id";

@Injectable()
export class ExamsService {
  constructor(private readonly db: DatabaseService, private readonly access: AccessService, private readonly grading: GradingService) {}

  private async sectionLevel(sectionId: number | null, schoolId: number) {
    return (await this.db.get('SELECT c.level FROM sections s JOIN classes c ON c.id = s.class_id WHERE s.id = ? AND s.school_id = ?', sectionId, schoolId))?.level;
  }

  private async canEnterMarks(user: AuthUser, sectionId: number | null, subjectId: number | null, schoolId: number) {
    if (MANAGEMENT.includes(user.role)) return true;
    if (user.role !== 'teacher') return false;
    return !!(await this.db.get('SELECT 1 FROM allocations WHERE school_id = ? AND section_id = ? AND subject_id = ? AND teacher_id = ?', schoolId, sectionId, subjectId, user.staff_id)
      || await this.db.get('SELECT 1 FROM sections WHERE school_id = ? AND id = ? AND class_teacher_id = ?', schoolId, sectionId, user.staff_id));
  }

  private async loadExam(id: number | null, schoolId: number) {
    const exam = await this.db.get('SELECT * FROM exams WHERE id = ? AND school_id = ?', id, schoolId);
    if (!exam) throw notFound('Exam not found.');
    return exam;
  }

  async markSubjects(user: AuthUser, sectionInput: unknown) {
    const sid = this.access.schoolId(user);
    const sectionId = int(sectionInput);
    await this.access.assertSectionAccess(user, sectionId);
    const rows = await this.db.all(`SELECT sub.id, sub.name, sub.code, a.teacher_id FROM allocations a JOIN subjects sub ON sub.id = a.subject_id
      WHERE a.section_id = ? AND a.school_id = ? ORDER BY sub.name`, sectionId, sid);
    // canEnterMarks is async: filtering on its promise kept every subject, so a teacher was offered subjects
    // they do not teach (and then refused on save). Await each check.
    const allowed = await Promise.all(rows.map((r) => this.canEnterMarks(user, sectionId, r.id, sid)));
    return { rows: rows.filter((_, i) => allowed[i]) };
  }

  async markSheet(user: AuthUser, q: Record<string, string | undefined>) {
    const sid = this.access.schoolId(user);
    const examId = int(q.exam_id); const sectionId = int(q.section_id); const subjectId = int(q.subject_id);
    if (!examId || !sectionId || !subjectId) throw bad('Choose an exam, section and subject.');
    await this.access.assertSectionAccess(user, sectionId);
    if (!await this.canEnterMarks(user, sectionId, subjectId, sid)) throw forbidden('You are not assigned to teach this subject in this section.');
    const exam = await this.loadExam(examId, sid);
    const classId = (await this.db.get('SELECT class_id FROM sections WHERE id = ? AND school_id = ?', sectionId, sid))?.class_id;
    const sched = await this.db.get('SELECT total_marks FROM exam_schedule WHERE exam_id = ? AND class_id = ? AND subject_id = ? AND school_id = ?', examId, classId, subjectId, sid);
    const students = await this.db.all(`SELECT s.id, s.name, s.roll_no, s.admission_no, m.obtained, m.is_absent, m.total
      FROM students s LEFT JOIN marks m ON m.student_id = s.id AND m.exam_id = ? AND m.subject_id = ?
      WHERE s.section_id = ? AND s.school_id = ? AND s.status = 'Active' ORDER BY to_int(s.roll_no), s.name`, examId, subjectId, sectionId, sid);
    const total = students.find((s) => s.total)?.total || sched?.total_marks || 100;
    const passMark = this.grading.passMark(await this.grading.scale(await this.grading.schemeFor(await this.sectionLevel(sectionId, sid), sid), sid));
    return { exam, total, students, passMark, locked: !!exam.is_published && !MANAGEMENT.includes(user.role) };
  }

  async saveMarks(user: AuthUser, { exam_id, section_id, subject_id, total, records = [] }: Row) {
    const sid = this.access.schoolId(user);
    const examId = int(exam_id); const sectionId = int(section_id); const subjectId = int(subject_id);
    await this.access.assertSectionAccess(user, sectionId);
    if (!await this.canEnterMarks(user, sectionId, subjectId, sid)) throw forbidden('You are not assigned to teach this subject in this section.');
    const exam = await this.loadExam(examId, sid);
    if (!await this.db.get('SELECT 1 FROM subjects WHERE id = ? AND school_id = ?', subjectId, sid)) throw notFound('Subject not found.');
    if (exam.is_published && !MANAGEMENT.includes(user.role)) throw bad('Results for this exam are published. Ask the principal to un-publish before editing marks.');
    const tot = Number(total);
    if (!(tot > 0 && tot <= 1000)) throw bad('Total marks must be between 1 and 1000.');
    const list: Row[] = Array.isArray(records) ? records : [];
    const valid = new Set((await this.db.all("SELECT id FROM students WHERE section_id = ? AND school_id = ? AND status = 'Active'", sectionId, sid)).map((r) => r.id));
    const errors: Record<string, string> = {};
    for (const r of list) {
      if (r.is_absent || r.obtained === '' || r.obtained == null) continue;
      const o = Number(r.obtained);
      if (!Number.isFinite(o) || o < 0 || o > tot) errors[r.student_id] = `Marks must be between 0 and ${tot}`;
    }
    if (Object.keys(errors).length) throw bad('Some marks are out of range.', errors);
    const count = await this.db.tx(async () => {
      let c = 0;
      for (const r of list) {
        const studentId = int(r.student_id);
        if (!valid.has(studentId)) continue;
        const absent = r.is_absent ? 1 : 0;
        const obtained = absent || r.obtained === '' || r.obtained == null ? null : Number(r.obtained);
        if (obtained === null && !absent) { await this.db.run('DELETE FROM marks WHERE exam_id = ? AND student_id = ? AND subject_id = ? AND school_id = ?', examId, studentId, subjectId, sid); continue; }
        await this.db.run(`INSERT INTO marks (school_id, exam_id, student_id, subject_id, total, obtained, is_absent, entered_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(exam_id, student_id, subject_id) DO UPDATE SET total = excluded.total, obtained = excluded.obtained, is_absent = excluded.is_absent, entered_by = excluded.entered_by`,
        sid, examId, studentId, subjectId, tot, obtained, absent, user.id);
        c++;
      }
      await this.db.audit(user, 'enter-marks', 'marks', examId, { section_id: sectionId, subject_id: subjectId, count: c });
      return c;
    });
    return { count };
  }

  /** Tabulation sheet: totals, %, grade, pass/fail and class position for one section within a school. */
  async tabulate(examId: number, sectionId: number, schoolId: number) {
    const { all } = this.db;
    const level = await this.sectionLevel(sectionId, schoolId);
    const scheme = await this.grading.schemeFor(level, schoolId);
    const bands = await this.grading.scale(scheme, schoolId);
    const pass = this.grading.passMark(bands);
    const subjects = await all(`SELECT DISTINCT sub.id, sub.name, sub.code, sub.credit_hours FROM marks m JOIN subjects sub ON sub.id = m.subject_id
      JOIN students s ON s.id = m.student_id WHERE m.exam_id = ? AND s.section_id = ? AND m.school_id = ? ORDER BY sub.name`, examId, sectionId, schoolId);
    const students = await all("SELECT id, name, roll_no, admission_no, father_name FROM students WHERE section_id = ? AND school_id = ? AND status = 'Active' ORDER BY to_int(roll_no), name", sectionId, schoolId);
    const marks = await all('SELECT m.* FROM marks m JOIN students s ON s.id = m.student_id WHERE m.exam_id = ? AND s.section_id = ? AND m.school_id = ?', examId, sectionId, schoolId);
    const map = new Map<number, Row>(students.map((s) => [s.id, { ...s, marks: {}, obtained: 0, total: 0, failed: 0, gpSum: 0, credits: 0 }]));
    for (const m of marks) {
      const s = map.get(m.student_id);
      if (!s) continue;
      const ob = m.is_absent ? 0 : m.obtained ?? 0;
      const pct = (ob / m.total) * 100;
      const g = this.grading.gradeFor(pct, bands);
      s.marks[m.subject_id] = { obtained: m.obtained, total: m.total, absent: !!m.is_absent, pct: r2(pct), grade: g.grade };
      s.obtained += ob;
      s.total += m.total;
      if (m.is_absent || pct < pass) s.failed++;
      const ch = subjects.find((x) => x.id === m.subject_id)?.credit_hours || 3;
      if (g.grade_point != null) { s.gpSum += g.grade_point * ch; s.credits += ch; }
    }
    const rows: Row[] = [...map.values()].map((s) => {
      const pct = s.total ? (s.obtained / s.total) * 100 : 0;
      const g = this.grading.gradeFor(pct, bands);
      return {
        ...s, pct: r2(pct), grade: s.total ? g.grade : '-', remarks: g.remarks, gpa: s.credits ? r2(s.gpSum / s.credits) : null,
        result: !s.total ? 'No marks' : s.failed ? `Fail (${s.failed})` : 'Pass',
      };
    });
    const ranked = rows.filter((r) => r.total).sort((a, b) => b.obtained - a.obtained);
    let pos = 0; let prev: number | null = null;
    ranked.forEach((r, i) => { if (r.obtained !== prev) { pos = i + 1; prev = r.obtained; } r.position = pos; });
    return { scheme, passMark: pass, bands, subjects, students: rows, isUndergraduate: level === 'Undergraduate' };
  }

  async results(user: AuthUser, examInput: unknown, sectionInput: unknown) {
    const sid = this.access.schoolId(user);
    const examId = int(examInput); const sectionId = int(sectionInput);
    if (!examId || !sectionId) throw bad('Choose an exam and a section.');
    await this.access.assertSectionAccess(user, sectionId);
    const exam = await this.loadExam(examId, sid);
    const t = await this.tabulate(examId, sectionId, sid);
    const withMarks = t.students.filter((s) => s.total);
    const passed = withMarks.filter((s) => s.result === 'Pass').length;
    const section = await this.db.get("SELECT c.name || ' – ' || s.name AS label FROM sections s JOIN classes c ON c.id = s.class_id WHERE s.id = ? AND s.school_id = ?", sectionId, sid);
    return {
      exam, section, ...t,
      summary: {
        appeared: withMarks.length, passed, passPct: withMarks.length ? Math.round((passed / withMarks.length) * 100) : 0,
        average: withMarks.length ? r2(withMarks.reduce((a, s) => a + s.pct, 0) / withMarks.length) : 0,
      },
    };
  }

  async resultCard(user: AuthUser, examInput: unknown, studentInput: unknown) {
    const sid = this.access.schoolId(user);
    const s = await this.access.assertStudentAccess(user, int(studentInput));
    const exam = await this.loadExam(int(examInput), sid);
    if (isFamily(user) && !exam.is_published) throw forbidden('This result has not been published yet.');
    const t = await this.tabulate(exam.id, s.section_id, sid);
    const me = t.students.find((x) => x.id === s.id);
    if (!me || !me.total) throw notFound('No marks have been entered for this student in this exam.');
    const range = exam.start_date ? [`${exam.start_date.slice(0, 4)}-01-01`, exam.end_date || exam.start_date] : ['1900-01-01', '2999-12-31'];
    const attendance = await this.db.get(`SELECT COUNT(*) total, SUM((status IN ('P','Lt'))::int) present FROM student_attendance WHERE student_id = ? AND school_id = ?
      AND date >= COALESCE((SELECT start_date FROM academic_sessions WHERE school_id = ? AND is_current = 1), ?) AND date <= ?`, s.id, sid, sid, range[0], range[1]);
    return {
      school: await this.access.schoolInfo(sid), exam, student: s, scheme: t.scheme, passMark: t.passMark, bands: t.bands, isUndergraduate: t.isUndergraduate,
      subjects: t.subjects.map((sub) => ({ ...sub, ...(me.marks[sub.id] || {}) })).filter((x) => x.total),
      totals: {
        obtained: me.obtained, total: me.total, pct: me.pct, grade: me.grade, remarks: me.remarks, result: me.result,
        position: me.position, gpa: me.gpa, of: t.students.filter((x) => x.total).length,
      },
      attendance,
    };
  }

  async resultSections(user: AuthUser) {
    const sid = this.access.schoolId(user);
    if (MANAGEMENT.includes(user.role)) return { rows: await this.db.all(`${SECTIONS_SQL} WHERE sec.school_id = ? ORDER BY c.sort_order, sec.name`, sid) };
    if (user.role !== 'teacher') throw forbidden();
    const ids = (await this.access.teacherSectionIds(user.staff_id, sid)).join(',') || '0';
    return { rows: await this.db.all(`${SECTIONS_SQL} WHERE sec.school_id = ? AND sec.id IN (${ids}) ORDER BY c.sort_order, sec.name`, sid) };
  }

  async publish(user: AuthUser, id: number, publishInput: unknown) {
    const sid = this.access.schoolId(user);
    await this.loadExam(id, sid);
    const publish = publishInput ? 1 : 0;
    await this.db.run('UPDATE exams SET is_published = ? WHERE id = ? AND school_id = ?', publish, id, sid);
    await this.db.audit(user, publish ? 'publish-result' : 'unpublish-result', 'exams', id);
    return { ok: true, is_published: publish };
  }
}
