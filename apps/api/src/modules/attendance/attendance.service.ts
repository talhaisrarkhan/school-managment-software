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

  private sectionLabel(id: number | null) {
    return this.db.get("SELECT sec.id, c.name || ' – ' || sec.name AS label, sec.class_teacher_id FROM sections sec JOIN classes c ON c.id = sec.class_id WHERE sec.id = ?", id);
  }

  private holidayOn(date: string) {
    return this.db.get("SELECT title FROM events WHERE type = 'Holiday' AND start_date <= ? AND COALESCE(end_date, start_date) >= ?", date, date) ?? null;
  }

  sheet(user: AuthUser, sectionInput: unknown, dateInput?: string) {
    const sectionId = int(sectionInput);
    const date = dateInput || today();
    if (!sectionId || !isDate(date)) throw bad('Choose a section and a valid date.');
    this.access.assertSectionAccess(user, sectionId);
    const students = this.db.all(`SELECT s.id, s.name, s.father_name, s.roll_no, s.admission_no, s.gender, a.status, a.remarks
      FROM students s LEFT JOIN student_attendance a ON a.student_id = s.id AND a.date = ?
      WHERE s.section_id = ? AND s.status = 'Active' ORDER BY CAST(s.roll_no AS INTEGER), s.name`, date, sectionId);
    return { section: this.sectionLabel(sectionId), date, students, marked: students.some((s) => s.status), holiday: this.holidayOn(date) };
  }

  saveSheet(user: AuthUser, { section_id, date, records = [], notifyAbsentees }: Row) {
    const sectionId = int(section_id);
    if (!sectionId || !isDate(date)) throw bad('Choose a section and a valid date.');
    if (date > today()) throw bad('Attendance cannot be marked for a future date.');
    this.access.assertSectionAccess(user, sectionId);
    const valid = new Set(this.db.all("SELECT id FROM students WHERE section_id = ? AND status = 'Active'", sectionId).map((r) => r.id));
    const school = this.db.getSetting('sms_signature', this.db.getSetting('school_short', 'School'));
    return this.db.tx(() => {
      let count = 0; let sms = 0;
      for (const r of Array.isArray(records) ? records : []) {
        const sid = int(r.student_id);
        if (!valid.has(sid) || !STATUSES.includes(r.status)) continue;
        this.db.run(`INSERT INTO student_attendance (student_id, section_id, date, status, remarks, marked_by) VALUES (?, ?, ?, ?, ?, ?)
             ON CONFLICT(student_id, date) DO UPDATE SET status = excluded.status, remarks = excluded.remarks, marked_by = excluded.marked_by, section_id = excluded.section_id`,
        sid, sectionId, date, r.status, r.remarks ? String(r.remarks).slice(0, 200) : null, user.id);
        count++;
        if (notifyAbsentees && r.status === 'A') {
          const p = this.db.get('SELECT s.name, COALESCE(p.father_phone, s.phone) AS phone, p.father_name FROM students s LEFT JOIN parents p ON p.id = s.parent_id WHERE s.id = ?', sid);
          if (p?.phone) {
            this.db.insert('sms_log', {
              recipient: p.father_name || p.name, phone: p.phone, category: 'Attendance', sent_by: user.id,
              message: `Dear Parent, ${p.name} was absent from school today (${date}). Please contact the class teacher if this is unexpected. - ${school}`,
            });
            sms++;
          }
        }
      }
      this.db.audit(user, 'mark-attendance', 'student_attendance', sectionId, { date, count, sms });
      return { count, sms };
    });
  }

  /** Monthly register for one section. */
  report(user: AuthUser, sectionInput: unknown, monthInput?: string) {
    const sectionId = int(sectionInput);
    const month = monthInput || today().slice(0, 7);
    if (!sectionId || !isMonth(month)) throw bad('Choose a section and month.');
    this.access.assertSectionAccess(user, sectionId);
    const students = this.db.all("SELECT id, name, roll_no, father_name FROM students WHERE section_id = ? AND status = 'Active' ORDER BY CAST(roll_no AS INTEGER), name", sectionId);
    const rows = this.db.all('SELECT student_id, date, status FROM student_attendance WHERE section_id = ? AND substr(date,1,7) = ?', sectionId, month);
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
    return { section: this.sectionLabel(sectionId), month, days, students: out };
  }

  staffSheet(dateInput?: string) {
    const date = dateInput || today();
    if (!isDate(date)) throw bad('Invalid date.');
    const staff = this.db.all(`SELECT s.id, s.employee_no, s.name, s.designation, s.department, a.status, a.check_in, a.check_out
      FROM staff s LEFT JOIN staff_attendance a ON a.staff_id = s.id AND a.date = ?
      WHERE s.status IN ('Active','On Leave') ORDER BY s.staff_type, s.name`, date);
    return { date, staff, holiday: this.holidayOn(date) };
  }

  saveStaffSheet(user: AuthUser, { date, records = [] }: Row) {
    if (!isDate(date)) throw bad('Invalid date.');
    if (date > today()) throw bad('Attendance cannot be marked for a future date.');
    const count = this.db.tx(() => {
      let c = 0;
      for (const r of Array.isArray(records) ? records : []) {
        if (!STATUSES.includes(r.status)) continue;
        this.db.run(`INSERT INTO staff_attendance (staff_id, date, status, check_in, check_out) VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(staff_id, date) DO UPDATE SET status = excluded.status, check_in = excluded.check_in, check_out = excluded.check_out`,
        int(r.staff_id), date, r.status, r.check_in || null, r.check_out || null);
        c++;
      }
      this.db.audit(user, 'mark-staff-attendance', 'staff_attendance', null, { date, count: c });
      return c;
    });
    return { count };
  }
}
