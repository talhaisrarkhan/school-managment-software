import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service.js';
import { AccessService, STUDENT_SQL } from '../access/access.service.js';
import { forbidden } from '../../common/errors.js';
import type { AuthUser } from '../../common/roles.js';
import { addDays, isMonth, today, WEEKDAYS } from '../../common/utils/dates.js';

@Injectable()
export class PortalService {
  constructor(private readonly db: DatabaseService, private readonly access: AccessService) {}

  private async student(user: AuthUser, sid: number) {
    return await this.access.assertStudentAccess(user, sid, { allowOffice: true });
  }

  async children(user: AuthUser) {
    const schoolId = this.access.schoolId(user);
    if (user.role === 'student') return { rows: await this.db.all(`${STUDENT_SQL} WHERE s.id = ? AND s.school_id = ?`, user.student_id, schoolId) };
    if (user.role === 'parent') return { rows: await this.db.all(`${STUDENT_SQL} WHERE s.parent_id = ? AND s.school_id = ? AND s.status = 'Active' ORDER BY c.sort_order`, user.parent_id, schoolId) };
    throw forbidden();
  }

  async overview(user: AuthUser, sid: number) {
    const schoolId = this.access.schoolId(user);
    const s = await this.student(user, sid);
    const { get, all } = this.db;
    const m = today().slice(0, 7);
    const day = WEEKDAYS[new Date().getDay()];
    return {
      student: s,
      month: { ...await get("SELECT COUNT(*) total, SUM((status IN ('P','Lt'))::int) present, SUM((status = 'A')::int) absent FROM student_attendance WHERE student_id = ? AND school_id = ? AND substr(date,1,7) = ?", s.id, schoolId, m) },
      session: await get(`SELECT COUNT(*) total, SUM((status IN ('P','Lt'))::int) present FROM student_attendance WHERE student_id = ? AND school_id = ?
        AND date >= COALESCE((SELECT start_date FROM academic_sessions WHERE school_id = ? AND is_current = 1), '1900-01-01')`, s.id, schoolId, schoolId),
      dues: await get("SELECT COALESCE(SUM(net - paid),0) n, MIN(due_date) due FROM fee_invoices WHERE student_id = ? AND school_id = ? AND status IN ('Unpaid','Partial')", s.id, schoolId),
      latestExam: await get(`SELECT e.id, e.name, SUM(m.obtained) obtained, SUM(m.total) total FROM marks m JOIN exams e ON e.id = m.exam_id
        WHERE m.student_id = ? AND m.school_id = ? AND e.is_published = 1 GROUP BY e.id ORDER BY e.start_date DESC LIMIT 1`, s.id, schoolId) ?? null,
      todayPeriods: await all(`SELECT tt.period, tt.start_time, tt.end_time, sub.name AS subject, st.name AS teacher, tt.room FROM timetable tt
        LEFT JOIN subjects sub ON sub.id = tt.subject_id LEFT JOIN staff st ON st.id = tt.teacher_id
        WHERE tt.section_id = ? AND tt.school_id = ? AND tt.day = ? ORDER BY tt.period`, s.section_id, schoolId, day),
      homework: await all(`SELECT h.id, h.title, h.details, h.date, h.due_date, sub.name AS subject FROM homework h LEFT JOIN subjects sub ON sub.id = h.subject_id
        WHERE h.section_id = ? AND h.school_id = ? AND h.date >= ? ORDER BY h.date DESC LIMIT 5`, s.section_id, schoolId, addDays(today(), -7)),
      day,
    };
  }

  async attendance(user: AuthUser, sid: number, monthInput?: string) {
    const schoolId = this.access.schoolId(user);
    const s = await this.student(user, sid);
    const month = isMonth(monthInput) ? monthInput : today().slice(0, 7);
    const rows = await this.db.all('SELECT date, status, remarks FROM student_attendance WHERE student_id = ? AND school_id = ? AND substr(date,1,7) = ? ORDER BY date', s.id, schoolId, month);
    const summary = rows.reduce((a, r) => ({ ...a, [r.status]: (a[r.status] || 0) + 1 }), { P: 0, A: 0, L: 0, Lt: 0 } as Record<string, number>);
    const holidays = await this.db.all("SELECT title, start_date, COALESCE(end_date, start_date) AS end_date FROM events WHERE school_id = ? AND type = 'Holiday' AND (substr(start_date,1,7) = ? OR substr(COALESCE(end_date,start_date),1,7) = ?)", schoolId, month, month);
    return { month, rows, summary, holidays };
  }

  async timetable(user: AuthUser, sid: number) {
    const schoolId = this.access.schoolId(user);
    const s = await this.student(user, sid);
    const rows = await this.db.all(`SELECT tt.day, tt.period, tt.start_time, tt.end_time, tt.room, sub.name AS subject, st.name AS teacher FROM timetable tt
      LEFT JOIN subjects sub ON sub.id = tt.subject_id LEFT JOIN staff st ON st.id = tt.teacher_id WHERE tt.section_id = ? AND tt.school_id = ? ORDER BY tt.period`, s.section_id, schoolId);
    return { section: s.class_section, rows };
  }

  async homework(user: AuthUser, sid: number) {
    const schoolId = this.access.schoolId(user);
    const s = await this.student(user, sid);
    return {
      rows: await this.db.all(`SELECT h.*, sub.name AS subject, st.name AS teacher FROM homework h LEFT JOIN subjects sub ON sub.id = h.subject_id
        LEFT JOIN staff st ON st.id = h.teacher_id WHERE h.section_id = ? AND h.school_id = ? AND h.date >= ? ORDER BY h.date DESC, h.id DESC`, s.section_id, schoolId, addDays(today(), -45)),
    };
  }

  async results(user: AuthUser, sid: number) {
    const schoolId = this.access.schoolId(user);
    const s = await this.student(user, sid);
    return {
      rows: await this.db.all(`SELECT e.id, e.name, e.term, e.start_date, SUM(m.obtained) obtained, SUM(m.total) total, COUNT(m.id) subjects
        FROM marks m JOIN exams e ON e.id = m.exam_id WHERE m.student_id = ? AND m.school_id = ? AND e.is_published = 1 GROUP BY e.id ORDER BY e.start_date DESC`, s.id, schoolId),
    };
  }

  async fees(user: AuthUser, sid: number) {
    const schoolId = this.access.schoolId(user);
    const s = await this.student(user, sid);
    return {
      rows: await this.db.all("SELECT id, challan_no, month, due_date, net, paid, ROUND(net - paid, 2) balance, status FROM fee_invoices WHERE student_id = ? AND school_id = ? AND status <> 'Cancelled' ORDER BY month DESC", s.id, schoolId),
      payments: await this.db.all(`SELECT p.receipt_no, p.amount, p.method, p.paid_on, i.month FROM fee_payments p JOIN fee_invoices i ON i.id = p.invoice_id
        WHERE i.student_id = ? AND p.school_id = ? ORDER BY p.paid_on DESC`, s.id, schoolId),
    };
  }

  async library(user: AuthUser, sid: number) {
    const schoolId = this.access.schoolId(user);
    const s = await this.student(user, sid);
    return { rows: await this.db.all('SELECT bi.*, b.title, b.author FROM book_issues bi JOIN books b ON b.id = bi.book_id WHERE bi.student_id = ? AND bi.school_id = ? ORDER BY bi.issue_date DESC', s.id, schoolId) };
  }

  async exams(user: AuthUser, sid: number) {
    const schoolId = this.access.schoolId(user);
    const s = await this.student(user, sid);
    return {
      rows: await this.db.all(`SELECT es.*, e.name AS exam, sub.name AS subject FROM exam_schedule es JOIN exams e ON e.id = es.exam_id
        JOIN subjects sub ON sub.id = es.subject_id WHERE es.class_id = ? AND es.school_id = ? AND es.date >= ? ORDER BY es.date, es.start_time`, s.class_id, schoolId, addDays(today(), -1)),
    };
  }

  async myTimetable(user: AuthUser) {
    const schoolId = this.access.schoolId(user);
    if (!user.staff_id) return { rows: [] };
    return {
      rows: await this.db.all(`SELECT tt.day, tt.period, tt.start_time, tt.end_time, tt.room, sub.name AS subject, c.name || ' – ' || sec.name AS section
        FROM timetable tt JOIN sections sec ON sec.id = tt.section_id JOIN classes c ON c.id = sec.class_id LEFT JOIN subjects sub ON sub.id = tt.subject_id
        WHERE tt.teacher_id = ? AND tt.school_id = ? ORDER BY tt.period`, user.staff_id, schoolId),
    };
  }

  async myAttendance(user: AuthUser, monthInput?: string) {
    const schoolId = this.access.schoolId(user);
    if (!user.staff_id) return { rows: [] };
    const month = isMonth(monthInput) ? monthInput : today().slice(0, 7);
    return { month, rows: await this.db.all('SELECT date, status, check_in, check_out FROM staff_attendance WHERE staff_id = ? AND school_id = ? AND substr(date,1,7) = ? ORDER BY date', user.staff_id, schoolId, month) };
  }
}
