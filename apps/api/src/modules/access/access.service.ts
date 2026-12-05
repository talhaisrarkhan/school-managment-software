import { Injectable } from '@nestjs/common';
import { DatabaseService, type Row } from '../../database/database.service.js';
import { forbidden, notFound } from '../../common/errors.js';
import { MANAGEMENT, type AuthUser } from '../../common/roles.js';

/** Student row with class, section and parent details joined in. */
export const STUDENT_SQL = `
  SELECT s.*, sec.name AS section_name, c.name AS class_name, c.level AS class_level, c.id AS class_id,
         c.name || ' – ' || sec.name AS class_section,
         p.father_name AS parent_name, p.father_phone, p.father_cnic, p.mother_name, p.email AS parent_email,
         p.address AS parent_address
  FROM students s
  LEFT JOIN sections sec ON sec.id = s.section_id
  LEFT JOIN classes c ON c.id = sec.class_id
  LEFT JOIN parents p ON p.id = s.parent_id`;

const SCHOOL_KEYS = ['school_name', 'school_short', 'tagline', 'address', 'city', 'phone', 'email', 'website', 'principal_name',
  'established', 'affiliation', 'emis_code', 'bank_name', 'bank_account_title', 'bank_account_no', 'bank_branch',
  'late_fee', 'fee_due_day', 'currency', 'urdu_name', 'demo_mode', 'library_fine_per_day'];

/** Row-level access rules shared by every module. */
@Injectable()
export class AccessService {
  constructor(private readonly db: DatabaseService) {}

  /** Sections a teacher is class teacher of, is allocated to, or has periods in. */
  teacherSectionIds(staffId: number | null | undefined): number[] {
    if (!staffId) return [];
    return this.db.all<{ id: number }>(
      `SELECT id FROM sections WHERE class_teacher_id = ?
       UNION SELECT section_id FROM allocations WHERE teacher_id = ?
       UNION SELECT section_id FROM timetable WHERE teacher_id = ?`,
      staffId, staffId, staffId,
    ).map((r) => r.id);
  }

  loadStudent(id: number | null): Row {
    const s = this.db.get(`${STUDENT_SQL} WHERE s.id = ?`, id);
    if (!s) throw notFound('Student not found.');
    return s;
  }

  /**
   * Who may see one student's records:
   *  - the student themself, their parent, management, and the office roles;
   *  - a teacher only for sections they teach or are in charge of.
   */
  assertStudentAccess(user: AuthUser, studentId: number | null, { allowOffice = true } = {}): Row {
    const s = this.loadStudent(studentId);
    const ok =
      (user.role === 'student' && user.student_id === s.id) ||
      (user.role === 'parent' && !!user.parent_id && user.parent_id === s.parent_id) ||
      MANAGEMENT.includes(user.role) ||
      (allowOffice && ['accountant', 'receptionist'].includes(user.role)) ||
      (user.role === 'teacher' && this.teacherSectionIds(user.staff_id).includes(s.section_id));
    if (!ok) throw forbidden();
    return s;
  }

  assertSectionAccess(user: AuthUser, sectionId: number | null) {
    if (MANAGEMENT.includes(user.role)) return;
    if (user.role === 'teacher' && this.teacherSectionIds(user.staff_id).includes(Number(sectionId))) return;
    throw forbidden('You can only work with your own classes.');
  }

  /** Public school profile used on printouts and the sign-in page. */
  schoolInfo(): Record<string, string> {
    const s = this.db.allSettings();
    return Object.fromEntries(SCHOOL_KEYS.map((k) => [k, s[k] ?? '']));
  }
}
