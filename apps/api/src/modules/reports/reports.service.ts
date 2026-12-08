import { Injectable } from '@nestjs/common';
import { DatabaseService, type Row } from '../../database/database.service.js';
import { AccessService } from '../access/access.service.js';
import { MANAGEMENT, type AuthUser } from '../../common/roles.js';
import { lastMonths, today } from '../../common/utils/dates.js';
import { ExamsService } from '../exams/exams.service.js';

const label = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleString('en-US', { month: 'short', year: '2-digit' });

@Injectable()
export class ReportsService {
  constructor(private readonly db: DatabaseService, private readonly access: AccessService, private readonly exams: ExamsService) {}

  async overview(user: AuthUser) {
    const sid = this.access.schoolId(user);
    const { num, all, get } = this.db;
    const ms = lastMonths(12);
    const finance: Row[] = [];
    for (const m of ms) {
      const fees = await num('SELECT COALESCE(SUM(amount),0) n FROM fee_payments WHERE school_id = ? AND substr(paid_on,1,7) = ?', sid, m);
      const other = await num('SELECT COALESCE(SUM(amount),0) n FROM income WHERE school_id = ? AND substr(date,1,7) = ?', sid, m);
      const expense = await num('SELECT COALESCE(SUM(amount),0) n FROM expenses WHERE school_id = ? AND substr(date,1,7) = ?', sid, m);
      finance.push({ month: m, label: label(m), fees, other, income: fees + other, expense, net: fees + other - expense });
    }
    const expenseByCategory = await all('SELECT category AS label, ROUND(SUM(amount)) AS value FROM expenses WHERE school_id = ? AND date >= ? GROUP BY category ORDER BY value DESC', sid, `${ms[0]}-01`);
    const out: Row = { finance, expenseByCategory };
    if (!MANAGEMENT.includes(user.role)) return out;

    out.strength = await all(`SELECT c.name AS class, c.level, SUM((s.gender = 'Male')::int) AS boys, SUM((s.gender = 'Female')::int) AS girls, COUNT(s.id) AS total
      FROM classes c LEFT JOIN sections sec ON sec.class_id = c.id LEFT JOIN students s ON s.section_id = sec.id AND s.status = 'Active'
      WHERE c.school_id = ? GROUP BY c.id ORDER BY c.sort_order`, sid);
    out.admissions = [];
    for (const m of ms) {
      out.admissions.push({ label: label(m), value: await num('SELECT COUNT(*) n FROM students WHERE school_id = ? AND substr(admission_date,1,7) = ?', sid, m) });
    }
    out.attendance = [];
    for (const m of ms.slice(-6)) {
      const r = await get("SELECT COUNT(*) total, SUM((status IN ('P','Lt'))::int) present FROM student_attendance WHERE school_id = ? AND substr(date,1,7) = ?", sid, m);
      out.attendance.push({ label: label(m), value: r.total ? Math.round((r.present / r.total) * 100) : 0 });
    }
    out.classAttendance = await all(`SELECT c.name || ' – ' || sec.name AS label,
        ROUND(100.0 * SUM((a.status IN ('P','Lt'))::int) / NULLIF(COUNT(a.id), 0)) AS value
      FROM sections sec JOIN classes c ON c.id = sec.class_id LEFT JOIN student_attendance a ON a.section_id = sec.id AND substr(a.date,1,7) = ?
      WHERE sec.school_id = ? GROUP BY sec.id, c.id HAVING COUNT(a.id) > 0 ORDER BY value`, today().slice(0, 7), sid);
    const exam = await get('SELECT * FROM exams WHERE school_id = ? AND is_published = 1 ORDER BY start_date DESC LIMIT 1', sid)
      || await get('SELECT * FROM exams WHERE school_id = ? ORDER BY start_date DESC LIMIT 1', sid);
    if (exam) {
      const sections = await all("SELECT sec.id, c.name || ' – ' || sec.name AS label FROM sections sec JOIN classes c ON c.id = sec.class_id WHERE sec.school_id = ? ORDER BY c.sort_order, sec.name", sid);
      out.exam = {
        name: exam.name,
        sections: (await Promise.all(sections.map(async (s) => {
          const t = await this.exams.tabulate(exam.id, s.id, sid);
          const appeared = t.students.filter((x) => x.total);
          const passed = appeared.filter((x) => x.result === 'Pass').length;
          return {
            label: s.label, appeared: appeared.length, passed,
            passPct: appeared.length ? Math.round((passed / appeared.length) * 100) : null,
            average: appeared.length ? Math.round(appeared.reduce((a, x) => a + x.pct, 0) / appeared.length) : null,
          };
        }))).filter((s) => s.appeared),
      };
    }
    out.statusCounts = await all('SELECT status AS label, COUNT(*) AS value FROM students WHERE school_id = ? GROUP BY status', sid);
    out.concessions = await all("SELECT COALESCE(concession_reason, 'Other') AS label, COUNT(*) AS value FROM students WHERE school_id = ? AND concession_percent > 0 AND status = 'Active' GROUP BY concession_reason", sid);
    return out;
  }
}
