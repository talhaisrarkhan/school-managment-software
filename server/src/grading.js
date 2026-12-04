// Grades come from the editable grading_scales table so a school can follow
// its own board (IBCC 2026 40% pass, legacy BISE 33% pass, HEC GPA for BS…).
import { all, getSetting } from './db.js';

export function schemeFor(level) {
  return level === 'Undergraduate'
    ? getSetting('grading_scheme_ug', 'HEC (BS)')
    : getSetting('grading_scheme_school', 'IBCC 2026 (40% pass)');
}

export function scale(scheme) {
  return all('SELECT * FROM grading_scales WHERE scheme = ? ORDER BY min_percent DESC', scheme);
}

export function gradeFor(pct, rows) {
  for (const r of rows) if (pct >= r.min_percent) return r;
  return rows[rows.length - 1] || { grade: '-', remarks: '', is_fail: 0, grade_point: null };
}

export function passMark(rows) {
  const passing = rows.filter((r) => !r.is_fail);
  return passing.length ? Math.min(...passing.map((r) => r.min_percent)) : 33;
}
