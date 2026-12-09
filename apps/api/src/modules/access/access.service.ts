import { Injectable } from '@nestjs/common';
import { DatabaseService, type Row } from '../../database/database.service.js';
import { bad, forbidden, notFound } from '../../common/errors.js';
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

const SCHOOL_KEYS = [
  'school_name', 'school_short', 'tagline', 'address', 'city', 'phone', 'email', 'website', 'principal_name',
  'established', 'affiliation', 'emis_code', 'bank_name', 'bank_account_title', 'bank_account_no', 'bank_branch',
  'late_fee', 'fee_due_day', 'currency', 'urdu_name', 'library_fine_per_day',
];

/** Row-level & multi-tenant access rules shared by every module. */
@Injectable()
export class AccessService {
  constructor(private readonly db: DatabaseService) {}

  /** Strict tenant identifier derived exclusively from the verified JWT user record. */
  schoolId(user: Pick<AuthUser, 'school_id' | 'role'>): number {
    if (!user.school_id) throw forbidden('This action requires an active institution workspace.');
    return user.school_id;
  }

  /** Sections a teacher is class teacher of, is allocated to, or has periods in (within their school). */
  async teacherSectionIds(staffId: number | null | undefined, schoolId: number): Promise<number[]> {
    if (!staffId) return [];
    return (await this.db.all<{ id: number }>(
      `SELECT id FROM sections WHERE school_id = ? AND class_teacher_id = ?
       UNION SELECT section_id FROM allocations WHERE school_id = ? AND teacher_id = ?
       UNION SELECT section_id FROM timetable WHERE school_id = ? AND teacher_id = ?`,
      schoolId, staffId, schoolId, staffId, schoolId, staffId,
    )).map((r) => r.id);
  }

  /**
   * Refuses to put more active students in a section than its capacity (sections.capacity, default 40).
   * `adding` is how many students are about to join; students already in the section are not counted twice.
   */
  async assertSectionHasRoom(sectionId: number, schoolId: number, adding = 1, excludeIds: number[] = []) {
    const sec = await this.db.get("SELECT s.capacity, c.name || ' – ' || s.name AS label FROM sections s JOIN classes c ON c.id = s.class_id WHERE s.id = ? AND s.school_id = ?", sectionId, schoolId);
    if (!sec) throw notFound('Section not found.');
    const ids = excludeIds.filter((n) => Number.isInteger(n) && n > 0);
    const current = await this.db.num(
      `SELECT COUNT(*) n FROM students WHERE school_id = ? AND section_id = ? AND status = 'Active'${ids.length ? ` AND id NOT IN (${ids.join(',')})` : ''}`,
      schoolId, sectionId,
    );
    if (current + adding > Number(sec.capacity)) {
      throw bad(`${sec.label} is full (${current} of ${sec.capacity} seats taken). Raise its capacity in Sections or choose another section.`, { section_id: 'Section is full' });
    }
  }

  async loadStudent(id: number | null, schoolId: number): Promise<Row> {
    const s = await this.db.get(`${STUDENT_SQL} WHERE s.id = ? AND s.school_id = ?`, id, schoolId);
    if (!s) throw notFound('Student not found.');
    return s;
  }

  /**
   * Who may see one student's records (strictly within the user's own school):
   *  - the student themself, their parent, management, and the office roles;
   *  - a teacher only for sections they teach or are in charge of.
   */
  async assertStudentAccess(user: AuthUser, studentId: number | null, { allowOffice = true } = {}): Promise<Row> {
    const sid = this.schoolId(user);
    const s = await this.loadStudent(studentId, sid);
    const ok =
      (user.role === 'student' && user.student_id === s.id) ||
      (user.role === 'parent' && !!user.parent_id && user.parent_id === s.parent_id) ||
      MANAGEMENT.includes(user.role) ||
      (allowOffice && ['accountant', 'receptionist'].includes(user.role)) ||
      (user.role === 'teacher' && (await this.teacherSectionIds(user.staff_id, sid)).includes(s.section_id));
    if (!ok) throw forbidden();
    return s;
  }

  async assertSectionAccess(user: AuthUser, sectionId: number | null) {
    const sid = this.schoolId(user);
    const sec = await this.db.get('SELECT id FROM sections WHERE id = ? AND school_id = ?', Number(sectionId), sid);
    if (!sec) throw notFound('Section not found.');
    if (MANAGEMENT.includes(user.role)) return;
    if (user.role === 'teacher' && (await this.teacherSectionIds(user.staff_id, sid)).includes(Number(sectionId))) return;
    throw forbidden('You can only work with your own classes.');
  }

  /** Public platform info (when schoolId is null) or tenant school profile for printouts and portals. */
  async schoolInfo(schoolId?: number | null): Promise<Record<string, string>> {
    if (!schoolId) {
      return {
        school_name: 'Taleem360 Platform',
        school_short: 'TALEEM360',
        tagline: 'Dual-Nature School Marketplace & Campus Management OS',
      };
    }
    const s = await this.db.allSettings(schoolId);
    const row = await this.db.get<Row>(
      'SELECT name, short_name, city, address, phone, email, website, principal_name, tagline, affiliation, emis_code, established FROM schools WHERE id = ?',
      schoolId,
    );
    const out = Object.fromEntries(SCHOOL_KEYS.map((k) => [k, s[k] ?? '']));
    if (row) {
      out.school_name = out.school_name || row.name || '';
      out.school_short = out.school_short || row.short_name || '';
      out.city = out.city || row.city || '';
      out.address = out.address || row.address || '';
      out.phone = out.phone || row.phone || '';
      out.email = out.email || row.email || '';
      out.website = out.website || row.website || '';
      out.principal_name = out.principal_name || row.principal_name || '';
      out.tagline = out.tagline || row.tagline || '';
      out.affiliation = out.affiliation || row.affiliation || '';
      out.emis_code = out.emis_code || row.emis_code || '';
      out.established = out.established || row.established || '';
    }
    return out;
  }
}
