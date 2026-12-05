// Row-level access rules shared by the custom routes.
import { get, allSettings } from './db.js';
import { MANAGEMENT } from './auth.js';
import { teacherSectionIds } from './resources.js';
import { forbidden, notFound } from './util.js';

export const STUDENT_SQL = `
  SELECT s.*, sec.name AS section_name, c.name AS class_name, c.level AS class_level, c.id AS class_id,
         c.name || ' – ' || sec.name AS class_section,
         p.father_name AS parent_name, p.father_phone, p.father_cnic, p.mother_name, p.email AS parent_email,
         p.address AS parent_address
  FROM students s
  LEFT JOIN sections sec ON sec.id = s.section_id
  LEFT JOIN classes c ON c.id = sec.class_id
  LEFT JOIN parents p ON p.id = s.parent_id`;

export function loadStudent(id) {
  const s = get(`${STUDENT_SQL} WHERE s.id = ?`, id);
  if (!s) throw notFound('Student not found.');
  return s;
}

/**
 * Who may see one student's records:
 *  - the student themself, their parent, management, and the office roles;
 *  - a teacher only for sections they teach or are in charge of.
 */
export function assertStudentAccess(user, studentId, { allowOffice = true } = {}) {
  const s = loadStudent(studentId);
  const ok =
    (user.role === 'student' && user.student_id === s.id) ||
    (user.role === 'parent' && user.parent_id && user.parent_id === s.parent_id) ||
    MANAGEMENT.includes(user.role) ||
    (allowOffice && ['accountant', 'receptionist'].includes(user.role)) ||
    (user.role === 'teacher' && teacherSectionIds(user.staff_id).includes(s.section_id));
  if (!ok) throw forbidden();
  return s;
}

export function assertSectionAccess(user, sectionId) {
  if (MANAGEMENT.includes(user.role)) return;
  if (user.role === 'teacher' && teacherSectionIds(user.staff_id).includes(Number(sectionId))) return;
  throw forbidden('You can only work with your own classes.');
}

export const isFamily = (user) => user.role === 'student' || user.role === 'parent';

export function schoolInfo() {
  const s = allSettings();
  const keys = ['school_name', 'school_short', 'tagline', 'address', 'city', 'phone', 'email', 'website', 'principal_name',
    'established', 'affiliation', 'emis_code', 'bank_name', 'bank_account_title', 'bank_account_no', 'bank_branch',
    'late_fee', 'fee_due_day', 'currency', 'urdu_name', 'demo_mode', 'library_fine_per_day'];
  return Object.fromEntries(keys.map((k) => [k, s[k] ?? '']));
}
