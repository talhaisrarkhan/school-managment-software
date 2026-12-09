import { Injectable } from '@nestjs/common';
import { DatabaseService, type Row } from '../../database/database.service.js';
import { AccessService } from '../access/access.service.js';
import { bad } from '../../common/errors.js';
import type { AuthUser } from '../../common/roles.js';
import { isDate, isMonth, today } from '../../common/utils/dates.js';
import { int } from '../../common/utils/numbers.js';

const STATUSES = ['P', 'A', 'L', 'Lt'];

@Injectable()
export class AttendanceService {
  constructor(private readonly db: DatabaseService, private readonly access: AccessService) {}

  private async sectionLabel(id: number | null, schoolId: number) {
    return await this.db.get("SELECT sec.id, c.name || ' – ' || sec.name AS label, sec.class_teacher_id FROM sections sec JOIN classes c ON c.id = sec.class_id WHERE sec.id = ? AND sec.school_id = ?", id, schoolId);
  }

  private async holidayOn(date: string, schoolId: number) {
    return await this.db.get("SELECT title FROM events WHERE school_id = ? AND type = 'Holiday' AND start_date <= ? AND COALESCE(end_date, start_date) >= ?", schoolId, date, date) ?? null;
  }

  async sheet(user: AuthUser, sectionInput: unknown, dateInput?: string) {
    const sid = this.access.schoolId(user);
    const sectionId = int(sectionInput);
    const date = dateInput || today();
    if (!sectionId || !isDate(date)) throw bad('Choose a section and a valid date.');
    await this.access.assertSectionAccess(user, sectionId);
    const students = await this.db.all(`SELECT s.id, s.name, s.father_name, s.roll_no, s.admission_no, s.gender, a.status, a.remarks
      FROM students s LEFT JOIN student_attendance a ON a.student_id = s.id AND a.date = ?
      WHERE s.section_id = ? AND s.school_id = ? AND s.status = 'Active' ORDER BY to_int(s.roll_no), s.name`, date, sectionId, sid);
    return { section: await this.sectionLabel(sectionId, sid), date, students, marked: students.some((s) => s.status), holiday: await this.holidayOn(date, sid) };
  }

  async saveSheet(user: AuthUser, { section_id, date, records = [], notifyAbsentees }: Row) {
    const sid = this.access.schoolId(user);
    const sectionId = int(section_id);
    if (!sectionId || !isDate(date)) throw bad('Choose a section and a valid date.');
    if (date > today()) throw bad('Attendance cannot be marked for a future date.');
    await this.access.assertSectionAccess(user, sectionId);
    const valid = new Set((await this.db.all("SELECT id FROM students WHERE section_id = ? AND school_id = ? AND status = 'Active'", sectionId, sid)).map((r) => r.id));
    const school = await this.db.getSetting('sms_signature', (await this.access.schoolInfo(sid)).school_short || 'School', sid);
    // Status already saved for this day: re-saving a sheet must not text the same parents again.
    const before = new Map((await this.db.all('SELECT student_id, status FROM student_attendance WHERE school_id = ? AND section_id = ? AND date = ?', sid, sectionId, date)).map((r) => [r.student_id, r.status]));
    return await this.db.tx(async () => {
      let count = 0; let sms = 0;
      for (const r of Array.isArray(records) ? records : []) {
        const studentId = int(r.student_id);
        if (!valid.has(studentId) || !STATUSES.includes(r.status)) continue;
        await this.db.run(`INSERT INTO student_attendance (school_id, student_id, section_id, date, status, remarks, marked_by) VALUES (?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(student_id, date) DO UPDATE SET status = excluded.status, remarks = excluded.remarks, marked_by = excluded.marked_by, section_id = excluded.section_id`,
        sid, studentId, sectionId, date, r.status, r.remarks ? String(r.remarks).slice(0, 200) : null, user.id);
        count++;
        if (notifyAbsentees && r.status === 'A' && before.get(studentId) !== 'A') {
          const p = await this.db.get('SELECT s.name, COALESCE(p.father_phone, s.phone) AS phone, p.father_name FROM students s LEFT JOIN parents p ON p.id = s.parent_id WHERE s.id = ? AND s.school_id = ?', studentId, sid);
          if (p?.phone) {
            await this.db.insert('sms_log', {
              school_id: sid, recipient: p.father_name || p.name, phone: p.phone, category: 'Attendance', sent_by: user.id,
              message: `Dear Parent, ${p.name} was absent from school today (${date}). Please contact the class teacher if this is unexpected. - ${school}`,
            });
            sms++;
          }
        }
      }
      await this.db.audit(user, 'mark-attendance', 'student_attendance', sectionId, { date, count, sms });
      return { count, sms };
    });
  }

  /** Monthly register for one section. */
  async report(user: AuthUser, sectionInput: unknown, monthInput?: string) {
    const sid = this.access.schoolId(user);
    const sectionId = int(sectionInput);
    const month = monthInput || today().slice(0, 7);
    if (!sectionId || !isMonth(month)) throw bad('Choose a section and month.');
    await this.access.assertSectionAccess(user, sectionId);
    const students = await this.db.all("SELECT id, name, roll_no, father_name FROM students WHERE section_id = ? AND school_id = ? AND status = 'Active' ORDER BY to_int(roll_no), name", sectionId, sid);
    const rows = await this.db.all('SELECT student_id, date, status FROM student_attendance WHERE section_id = ? AND school_id = ? AND substr(date,1,7) = ?', sectionId, sid, month);
    const days = [...new Set(rows.map((r) => r.date))].sort();
    const byStudent = new Map<number, Row>(students.map((s) => [s.id, { ...s, marks: {}, P: 0, A: 0, L: 0, Lt: 0 }]));
    for (const r of rows) {
      const s = byStudent.get(r.student_id);
      if (!s) continue;
      s.marks[r.date] = r.status;
      s[r.status]++;
    }
    const out = [...byStudent.values()].map((s) => {
      const total = s.P + s.A + s.L + s.Lt;
      return { ...s, pct: total ? Math.round(((s.P + s.Lt) / total) * 100) : null };
    });
    return { section: await this.sectionLabel(sectionId, sid), month, days, students: out };
  }

  async staffSheet(user: AuthUser, dateInput?: string) {
    const sid = this.access.schoolId(user);
    const date = dateInput || today();
    if (!isDate(date)) throw bad('Invalid date.');
    const staff = await this.db.all(`SELECT s.id, s.employee_no, s.name, s.designation, s.department, a.status, a.check_in, a.check_out
      FROM staff s LEFT JOIN staff_attendance a ON a.staff_id = s.id AND a.date = ?
      WHERE s.school_id = ? AND s.status IN ('Active','On Leave') ORDER BY s.staff_type, s.name`, date, sid);
    return { date, staff, holiday: await this.holidayOn(date, sid) };
  }

  async saveStaffSheet(user: AuthUser, { date, records = [] }: Row) {
    const sid = this.access.schoolId(user);
    if (!isDate(date)) throw bad('Invalid date.');
    if (date > today()) throw bad('Attendance cannot be marked for a future date.');
    const valid = new Set((await this.db.all('SELECT id FROM staff WHERE school_id = ?', sid)).map((r) => r.id));
    const count = await this.db.tx(async () => {
      let c = 0;
      for (const r of Array.isArray(records) ? records : []) {
        const staffId = int(r.staff_id);
        if (!valid.has(staffId) || !STATUSES.includes(r.status)) continue;
        await this.db.run(`INSERT INTO staff_attendance (school_id, staff_id, date, status, check_in, check_out) VALUES (?, ?, ?, ?, ?, ?)
             ON CONFLICT(staff_id, date) DO UPDATE SET status = excluded.status, check_in = excluded.check_in, check_out = excluded.check_out`,
        sid, staffId, date, r.status, r.check_in || null, r.check_out || null);
        c++;
      }
      await this.db.audit(user, 'mark-staff-attendance', 'staff_attendance', null, { date, count: c });
      return c;
    });
    return { count };
  }
}
