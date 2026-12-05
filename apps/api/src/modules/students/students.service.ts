import { Injectable } from '@nestjs/common';
import { DatabaseService, type Row } from '../../database/database.service.js';
import { AccessService, STUDENT_SQL } from '../access/access.service.js';
import { ResourcesService } from '../resources/resources.service.js';
import { nextAdmissionNo } from '../resources/resource.definitions.js';
import { bad, forbidden, notFound } from '../../common/errors.js';
import { isFamily, type AuthUser } from '../../common/roles.js';
import { today } from '../../common/utils/dates.js';
import { int } from '../../common/utils/numbers.js';
import { hashPassword, randomPassword } from '../../common/utils/passwords.js';

const CERTIFICATE_CODES: Record<string, string> = { 'School Leaving': 'SLC', Character: 'CC', Bonafide: 'BC', Provisional: 'PC' };

/** Transport, hostel and library staff may open the basic profile of the students they serve. */
const LIMITED_PROFILE: Partial<Record<string, (s: Row) => boolean>> = {
  transport: (s) => !!s.route_id,
  warden: (s) => !!s.room_id,
  librarian: () => true,
};

@Injectable()
export class StudentsService {
  constructor(private readonly db: DatabaseService, private readonly access: AccessService, private readonly resources: ResourcesService) {}

  /**
   * New admission in one step: parent (re-used when the father's CNIC is already on file,
   * so siblings share one parent login), student, and optional portal logins.
   */
  admit(user: AuthUser, { student = {}, parent = {}, createLogins = true }: Row) {
    const { get, insert } = this.db;
    const result = this.db.tx(() => {
      let parentId = int(student.parent_id);
      let parentCreated = false;
      if (!parentId) {
        const p = this.resources.coerce(this.resources.resource('parents'), parent, null);
        const existing = p.father_cnic ? get('SELECT id FROM parents WHERE father_cnic = ?', p.father_cnic) : null;
        if (existing) parentId = existing.id;
        else { parentId = insert('parents', p); parentCreated = true; }
      }
      const pr = get('SELECT * FROM parents WHERE id = ?', parentId);
      if (!pr) throw notFound('Parent not found.');
      const s = this.resources.coerce(this.resources.resource('students'), {
        father_name: pr.father_name, address: pr.address, city: pr.city, phone: pr.father_phone, ...student, parent_id: parentId,
      }, null);
      if (!s.admission_no) s.admission_no = nextAdmissionNo(this.db);
      if (!s.admission_date) s.admission_date = today();
      s.status = 'Active';
      if (!s.roll_no && s.section_id) {
        const last = this.db.num("SELECT MAX(CAST(roll_no AS INTEGER)) n FROM students WHERE section_id = ? AND status = 'Active'", s.section_id);
        s.roll_no = String(last + 1);
      }
      const studentId = insert('students', s);

      const logins: { role: string; username: string; password: string }[] = [];
      if (createLogins) {
        const sUser = s.admission_no.toLowerCase();
        if (!get('SELECT 1 FROM users WHERE username = ?', sUser)) {
          const password = randomPassword();
          insert('users', { username: sUser, password_hash: hashPassword(password), role: 'student', full_name: s.name, phone: s.phone, student_id: studentId });
          logins.push({ role: 'Student', username: sUser, password });
        }
        if (pr.father_cnic && !get('SELECT 1 FROM users WHERE parent_id = ?', parentId)) {
          const pUser = pr.father_cnic.replace(/\D/g, '');
          if (!get('SELECT 1 FROM users WHERE username = ?', pUser)) {
            const password = randomPassword();
            insert('users', { username: pUser, password_hash: hashPassword(password), role: 'parent', full_name: pr.father_name, phone: pr.father_phone, email: pr.email, parent_id: parentId });
            logins.push({ role: 'Parent', username: pUser, password });
          }
        }
      }
      this.db.audit(user, 'admission', 'students', studentId, { admission_no: s.admission_no });
      return { studentId, parentId, parentCreated, admission_no: s.admission_no, logins };
    });
    return { ...result, student: this.access.loadStudent(result.studentId) };
  }

  profile(user: AuthUser, id: number) {
    const { get, all } = this.db;
    const limitedRule = LIMITED_PROFILE[user.role];
    let s: Row;
    if (limitedRule) {
      s = this.access.loadStudent(id);
      if (!limitedRule(s)) throw forbidden('You can only open students you serve.');
    } else {
      s = this.access.assertStudentAccess(user, id);
    }
    const library = all(`SELECT bi.id, b.title, bi.issue_date, bi.due_date, bi.return_date, bi.status, bi.fine FROM book_issues bi
      JOIN books b ON b.id = bi.book_id WHERE bi.student_id = ? ORDER BY bi.issue_date DESC LIMIT 10`, s.id);
    const transport = s.route_id ? get('SELECT r.name, r.pickup_time, r.drop_time, r.monthly_fare, v.reg_no, v.driver_name, v.driver_phone FROM routes r LEFT JOIN vehicles v ON v.id = r.vehicle_id WHERE r.id = ?', s.route_id) : null;
    const hostel = s.room_id ? get('SELECT h.name AS hostel, r.room_no, r.monthly_fee FROM hostel_rooms r JOIN hostels h ON h.id = r.hostel_id WHERE r.id = ?', s.room_id) : null;
    if (limitedRule) {
      return { student: s, limited: true, attendance: null, invoices: [], balance: null, exams: [], siblings: [], library, transport, hostel, logins: [] };
    }
    const family = isFamily(user);
    const attendance = get(`SELECT COUNT(*) total, SUM(status='P') P, SUM(status='A') A, SUM(status='L') L, SUM(status='Lt') Lt
      FROM student_attendance WHERE student_id = ? AND date >= COALESCE((SELECT start_date FROM academic_sessions WHERE is_current = 1), '1900-01-01')`, s.id);
    return {
      student: s, limited: false, attendance,
      invoices: all('SELECT id, challan_no, month, due_date, net, paid, status FROM fee_invoices WHERE student_id = ? ORDER BY month DESC LIMIT 12', s.id),
      balance: this.db.num("SELECT COALESCE(SUM(net - paid),0) n FROM fee_invoices WHERE student_id = ? AND status IN ('Unpaid','Partial')", s.id),
      exams: all(`SELECT e.id, e.name, e.term, e.is_published, SUM(m.obtained) obtained, SUM(m.total) total
        FROM marks m JOIN exams e ON e.id = m.exam_id WHERE m.student_id = ? ${family ? 'AND e.is_published = 1' : ''}
        GROUP BY e.id ORDER BY e.start_date DESC`, s.id),
      siblings: s.parent_id ? all(`${STUDENT_SQL} WHERE s.parent_id = ? AND s.id <> ?`, s.parent_id, s.id) : [],
      library, transport, hostel,
      logins: family ? [] : all('SELECT username, role, last_login, active FROM users WHERE student_id = ? OR (parent_id = ? AND parent_id IS NOT NULL)', s.id, s.parent_id),
    };
  }

  /** Move students to another section (annual promotion) or mark them graduated / left. */
  promote(user: AuthUser, { student_ids = [], to_section_id, status }: Row) {
    const ids = (Array.isArray(student_ids) ? student_ids : []).map((x) => int(x)).filter(Boolean);
    const target = int(to_section_id);
    if (!ids.length) throw bad('Select at least one student.');
    if (!target && !['Graduated', 'Left'].includes(status)) throw bad('Choose the class / section to promote to.');
    if (target && !this.db.get('SELECT 1 FROM sections WHERE id = ?', target)) throw notFound('Section not found.');
    const changed = this.db.tx(() => {
      let c = 0;
      for (const id of ids) {
        c += Number(target
          ? this.db.run('UPDATE students SET section_id = ? WHERE id = ?', target, id).changes
          : this.db.run('UPDATE students SET status = ?, leaving_date = ? WHERE id = ?', status, today(), id).changes);
      }
      this.db.audit(user, target ? 'promote' : `mark-${status}`, 'students', null, { count: c, to_section_id: target });
      return c;
    });
    return { changed };
  }

  issueCertificate(user: AuthUser, { type, student_id, remarks, mark_left, override_dues }: Row) {
    if (!CERTIFICATE_CODES[type]) throw bad('Choose a certificate type.');
    const s = this.access.loadStudent(int(student_id));
    const dues = this.db.num("SELECT COALESCE(SUM(net - paid),0) n FROM fee_invoices WHERE student_id = ? AND status IN ('Unpaid','Partial')", s.id);
    // Common practice (and Punjab's 2020 directive): no leaving certificate while fee dues are outstanding.
    if (type === 'School Leaving' && dues > 0 && !(override_dues && user.role === 'admin')) {
      throw bad(`This student has outstanding dues of Rs ${Math.round(dues).toLocaleString()}. Clear the dues first (an admin can override).`);
    }
    const certificate = this.db.tx(() => {
      const year = new Date().getFullYear();
      const count = this.db.num('SELECT COUNT(*) n FROM certificates WHERE type = ? AND substr(issued_on,1,4) = ?', type, String(year)) + 1;
      const serial = `${CERTIFICATE_CODES[type]}-${year}-${String(count).padStart(4, '0')}`;
      const id = this.db.insert('certificates', { serial_no: serial, type, student_id: s.id, issued_on: today(), remarks: remarks ? String(remarks).slice(0, 500) : null, issued_by: user.id });
      if (type === 'School Leaving' && mark_left) this.db.run("UPDATE students SET status = 'Left', leaving_date = ? WHERE id = ?", today(), s.id);
      this.db.audit(user, 'issue-certificate', 'certificates', id, { type, serial, ...(type === 'School Leaving' && dues > 0 ? { dues_override: true, outstanding: Math.round(dues) } : {}) });
      return this.db.get('SELECT * FROM certificates WHERE id = ?', id);
    });
    return { certificate, student: this.access.loadStudent(s.id), school: this.access.schoolInfo(), dues };
  }

  certificate(id: number) {
    const cert = this.db.get('SELECT * FROM certificates WHERE id = ?', id);
    if (!cert) throw notFound();
    return { certificate: cert, student: this.access.loadStudent(cert.student_id), school: this.access.schoolInfo() };
  }

  /** Data for ID cards / roll-number slips of a whole section. */
  cards(user: AuthUser, sectionInput: unknown, examInput: unknown) {
    const sectionId = int(sectionInput);
    if (!sectionId) throw bad('Choose a section.');
    if (user.role === 'teacher') this.access.assertSectionAccess(user, sectionId);
    const students = this.db.all(`${STUDENT_SQL} WHERE s.section_id = ? AND s.status = 'Active' ORDER BY CAST(s.roll_no AS INTEGER), s.name`, sectionId);
    const examId = int(examInput);
    const schedule = examId && students[0]
      ? this.db.all('SELECT es.*, sub.name AS subject FROM exam_schedule es JOIN subjects sub ON sub.id = es.subject_id WHERE es.exam_id = ? AND es.class_id = ? ORDER BY es.date, es.start_time', examId, students[0].class_id)
      : [];
    const exam = examId ? this.db.get('SELECT * FROM exams WHERE id = ?', examId) ?? null : null;
    return { students, school: this.access.schoolInfo(), exam, schedule, session: this.db.get('SELECT name FROM academic_sessions WHERE is_current = 1')?.name || '' };
  }
}
