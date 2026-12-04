import { Router } from 'express';
import { all, get } from '../db.js';
import { requireRole, MANAGEMENT } from '../auth.js';
import { tabulate } from './exams.js';
import { today } from '../util.js';

const router = Router();

function months(count) {
  const out = [];
  const d = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}
const label = (m) => new Date(`${m}-01T00:00:00`).toLocaleString('en-US', { month: 'short', year: '2-digit' });
const sum = (sql, ...p) => get(sql, ...p)?.n ?? 0;

router.get('/reports/overview', requireRole(MANAGEMENT, 'accountant'), (req, res) => {
  const ms = months(12);
  const finance = ms.map((m) => {
    const fees = sum('SELECT COALESCE(SUM(amount),0) n FROM fee_payments WHERE substr(paid_on,1,7) = ?', m);
    const other = sum('SELECT COALESCE(SUM(amount),0) n FROM income WHERE substr(date,1,7) = ?', m);
    const expense = sum('SELECT COALESCE(SUM(amount),0) n FROM expenses WHERE substr(date,1,7) = ?', m);
    return { month: m, label: label(m), fees, other, income: fees + other, expense, net: fees + other - expense };
  });
  const expenseByCategory = all("SELECT category AS label, ROUND(SUM(amount)) AS value FROM expenses WHERE date >= ? GROUP BY category ORDER BY value DESC", `${ms[0]}-01`);
  const out = { finance, expenseByCategory };

  if (MANAGEMENT.includes(req.user.role)) {
    out.strength = all(`SELECT c.name AS class, c.level, SUM(s.gender = 'Male') AS boys, SUM(s.gender = 'Female') AS girls, COUNT(s.id) AS total
      FROM classes c LEFT JOIN sections sec ON sec.class_id = c.id LEFT JOIN students s ON s.section_id = sec.id AND s.status = 'Active'
      GROUP BY c.id ORDER BY c.sort_order`);
    out.admissions = ms.map((m) => ({ label: label(m), value: sum('SELECT COUNT(*) n FROM students WHERE substr(admission_date,1,7) = ?', m) }));
    out.attendance = ms.slice(-6).map((m) => {
      const r = get("SELECT COUNT(*) total, SUM(status IN ('P','Lt')) present FROM student_attendance WHERE substr(date,1,7) = ?", m);
      return { label: label(m), value: r.total ? Math.round((r.present / r.total) * 100) : 0 };
    });
    out.classAttendance = all(`SELECT c.name || ' – ' || sec.name AS label,
        ROUND(100.0 * SUM(a.status IN ('P','Lt')) / NULLIF(COUNT(a.id), 0)) AS value
      FROM sections sec JOIN classes c ON c.id = sec.class_id LEFT JOIN student_attendance a ON a.section_id = sec.id AND substr(a.date,1,7) = ?
      GROUP BY sec.id HAVING COUNT(a.id) > 0 ORDER BY value`, today().slice(0, 7));
    const exam = get('SELECT * FROM exams WHERE is_published = 1 ORDER BY start_date DESC LIMIT 1') || get('SELECT * FROM exams ORDER BY start_date DESC LIMIT 1');
    if (exam) {
      const secs = all("SELECT sec.id, c.name || ' – ' || sec.name AS label FROM sections sec JOIN classes c ON c.id = sec.class_id ORDER BY c.sort_order, sec.name");
      out.exam = {
        name: exam.name,
        sections: secs.map((s) => {
          const t = tabulate(exam.id, s.id);
          const appeared = t.students.filter((x) => x.total);
          const passed = appeared.filter((x) => x.result === 'Pass').length;
          return { label: s.label, appeared: appeared.length, passed, passPct: appeared.length ? Math.round((passed / appeared.length) * 100) : null, average: appeared.length ? Math.round(appeared.reduce((a, x) => a + x.pct, 0) / appeared.length) : null };
        }).filter((s) => s.appeared),
      };
    }
    out.statusCounts = all('SELECT status AS label, COUNT(*) AS value FROM students GROUP BY status');
    out.concessions = all("SELECT COALESCE(concession_reason, 'Other') AS label, COUNT(*) AS value FROM students WHERE concession_percent > 0 AND status = 'Active' GROUP BY concession_reason");
  }
  res.json(out);
});

export default router;
