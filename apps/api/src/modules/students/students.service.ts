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
   * New admission in one step within the caller's school: parent (re-used by father CNIC within school),
   * student, and optional portal logins.
   */
  async admit(user: AuthUser, { student = {}, parent = {}, createLogins = true }: Row) {
    const schoolId = this.access.schoolId(user);
    const { get, insert } = this.db;
    const result = await this.db.tx(async () => {
      let parentId = int(student.parent_id);
      let parentCreated = false;
      if (!parentId) {
        const p = this.resources.coerce(this.resources.resource('parents'), parent, null);
        const existing = p.father_cnic ? await get('SELECT id FROM parents WHERE school_id = ? AND father_cnic = ?', schoolId, p.father_cnic) : null;
        if (existing) parentId = existing.id;
        else { parentId = await insert('parents', { ...p, school_id: schoolId }); parentCreated = true; }
      }
      const pr = await get('SELECT * FROM parents WHERE id = ? AND school_id = ?', parentId, schoolId);
      if (!pr) throw notFound('Parent not found.');
      const s = this.resources.coerce(this.resources.resource('students'), {
        father_name: pr.father_name, address: pr.address, city: pr.city, phone: pr.father_phone, ...student, parent_id: parentId,
      }, null);
      if (s.section_id && !await get('SELECT 1 FROM sections WHERE id = ? AND school_id = ?', s.section_id, schoolId)) {
        throw bad('Selected section does not belong to your institution.');
      }
      if (s.section_id) await this.access.assertSectionHasRoom(s.section_id, schoolId);
      if (s.route_id && !await get('SELECT 1 FROM routes WHERE id = ? AND school_id = ?', s.route_id, schoolId)) {
        throw bad('Selected route does not belong to your institution.');
      }
      if (s.room_id && !await get('SELECT 1 FROM hostel_rooms WHERE id = ? AND school_id = ?', s.room_id, schoolId)) {
        throw bad('Selected hostel room does not belong to your institution.');
      }
      if (!s.admission_no) s.admission_no = await nextAdmissionNo(this.db, schoolId);
      if (!s.admission_date) s.admission_date = today();
      s.status = 'Active';
      s.school_id = schoolId;
      if (!s.roll_no && s.section_id) {
        const last = await this.db.num("SELECT MAX(to_int(roll_no)) n FROM students WHERE school_id = ? AND section_id = ? AND status = 'Active'", schoolId, s.section_id);
        s.roll_no = String(last + 1);
      }
      const studentId = await insert('students', s);

      const logins: { role: string; username: string; password: string }[] = [];
      if (createLogins) {
        let sUser = s.admission_no.toLowerCase();
        if (await get('SELECT 1 FROM users WHERE username = ?', sUser)) sUser = `${sUser}.s${schoolId}`;
        if (!await get('SELECT 1 FROM users WHERE username = ?', sUser)) {
          const password = randomPassword();
          await insert('users', { username: sUser, password_hash: hashPassword(password), role: 'student', full_name: s.name, phone: s.phone, school_id: schoolId, student_id: studentId });
          logins.push({ role: 'Student', username: sUser, password });
        }
        if (pr.father_cnic && !await get('SELECT 1 FROM users WHERE parent_id = ?', parentId)) {
          let pUser = pr.father_cnic.replace(/\D/g, '');
          if (await get('SELECT 1 FROM users WHERE username = ?', pUser)) pUser = `${pUser}.s${schoolId}`;
          if (!await get('SELECT 1 FROM users WHERE username = ?', pUser)) {
            const password = randomPassword();
            await insert('users', { username: pUser, password_hash: hashPassword(password), role: 'parent', full_name: pr.father_name, phone: pr.father_phone, email: pr.email, school_id: schoolId, parent_id: parentId });
            logins.push({ role: 'Parent', username: pUser, password });
          }
        }
      }
      await this.db.audit(user, 'admission', 'students', studentId, { admission_no: s.admission_no });
      return { studentId, parentId, parentCreated, admission_no: s.admission_no, logins };
    });
    return { ...result, student: await this.access.loadStudent(result.studentId, schoolId) };
  }

  async profile(user: AuthUser, id: number) {
    const schoolId = this.access.schoolId(user);
    const { get, all } = this.db;
    const limitedRule = LIMITED_PROFILE[user.role];
    let s: Row;
    if (limitedRule) {
      s = await this.access.loadStudent(id, schoolId);
      if (!limitedRule(s)) throw forbidden('You can only open students you serve.');
    } else {
      s = await this.access.assertStudentAccess(user, id);
    }
    const library = await all(`SELECT bi.id, b.title, bi.issue_date, bi.due_date, bi.return_date, bi.status, bi.fine FROM book_issues bi
      JOIN books b ON b.id = bi.book_id WHERE bi.student_id = ? AND bi.school_id = ? ORDER BY bi.issue_date DESC LIMIT 10`, s.id, schoolId);
    const transport = s.route_id ? await get('SELECT r.name, r.pickup_time, r.drop_time, r.monthly_fare, v.reg_no, v.driver_name, v.driver_phone FROM routes r LEFT JOIN vehicles v ON v.id = r.vehicle_id WHERE r.id = ? AND r.school_id = ?', s.route_id, schoolId) : null;
    const hostel = s.room_id ? await get('SELECT h.name AS hostel, r.room_no, r.monthly_fee FROM hostel_rooms r JOIN hostels h ON h.id = r.hostel_id WHERE r.id = ? AND r.school_id = ?', s.room_id, schoolId) : null;
    if (limitedRule) {
      return { student: s, limited: true, attendance: null, invoices: [], balance: null, exams: [], siblings: [], library, transport, hostel, logins: [] };
    }
    const family = isFamily(user);
    const attendance = await get(`SELECT COUNT(*) total, SUM((status='P')::int) "P", SUM((status='A')::int) "A", SUM((status='L')::int) "L", SUM((status='Lt')::int) "Lt"
      FROM student_attendance WHERE student_id = ? AND school_id = ? AND date >= COALESCE((SELECT start_date FROM academic_sessions WHERE school_id = ? AND is_current = 1), '1900-01-01')`, s.id, schoolId, schoolId);
    return {
      student: s, limited: false, attendance,
      invoices: await all('SELECT id, challan_no, month, due_date, net, paid, status FROM fee_invoices WHERE student_id = ? AND school_id = ? ORDER BY month DESC LIMIT 12', s.id, schoolId),
      balance: await this.db.num("SELECT COALESCE(SUM(net - paid),0) n FROM fee_invoices WHERE student_id = ? AND school_id = ? AND status IN ('Unpaid','Partial')", s.id, schoolId),
      exams: await all(`SELECT e.id, e.name, e.term, e.is_published, SUM(m.obtained) obtained, SUM(m.total) total
        FROM marks m JOIN exams e ON e.id = m.exam_id WHERE m.student_id = ? AND m.school_id = ? ${family ? 'AND e.is_published = 1' : ''}
        GROUP BY e.id ORDER BY e.start_date DESC`, s.id, schoolId),
      siblings: s.parent_id ? await all(`${STUDENT_SQL} WHERE s.parent_id = ? AND s.school_id = ? AND s.id <> ?`, s.parent_id, schoolId, s.id) : [],
      library, transport, hostel,
      logins: family ? [] : await all('SELECT username, role, last_login, active FROM users WHERE school_id = ? AND (student_id = ? OR (parent_id = ? AND parent_id IS NOT NULL))', schoolId, s.id, s.parent_id),
    };
  }

  /** Move students to another section (annual promotion) or mark them graduated / left. */
  async promote(user: AuthUser, { student_ids = [], to_section_id, status }: Row) {
    const schoolId = this.access.schoolId(user);
    const ids = (Array.isArray(student_ids) ? student_ids : []).map((x) => int(x)).filter(Boolean);
    const target = int(to_section_id);
    if (!ids.length) throw bad('Select at least one student.');
    if (!target && !['Graduated', 'Left'].includes(status)) throw bad('Choose the class / section to promote to.');
    if (target) await this.access.assertSectionHasRoom(target, schoolId, ids.length, ids as number[]);
    const changed = await this.db.tx(async () => {
      let c = 0;
      for (const id of ids) {
        c += Number(target
          ? (await this.db.run('UPDATE students SET section_id = ? WHERE id = ? AND school_id = ?', target, id, schoolId)).changes
          : (await this.db.run('UPDATE students SET status = ?, leaving_date = ? WHERE id = ? AND school_id = ?', status, today(), id, schoolId)).changes);
      }
      await this.db.audit(user, target ? 'promote' : `mark-${status}`, 'students', null, { count: c, to_section_id: target });
      return c;
    });
    return { changed };
  }

  async issueCertificate(user: AuthUser, { type, student_id, remarks, mark_left, override_dues }: Row) {
    const schoolId = this.access.schoolId(user);
    if (!CERTIFICATE_CODES[type]) throw bad('Choose a certificate type.');
    const s = await this.access.loadStudent(int(student_id), schoolId);
    const dues = await this.db.num("SELECT COALESCE(SUM(net - paid),0) n FROM fee_invoices WHERE student_id = ? AND school_id = ? AND status IN ('Unpaid','Partial')", s.id, schoolId);
    if (type === 'School Leaving' && dues > 0 && !(override_dues && user.role === 'admin')) {
      throw bad(`This student has outstanding dues of Rs ${Math.round(dues).toLocaleString()}. Clear the dues first (an admin can override).`);
    }
    const certificate = await this.db.tx(async () => {
      const year = new Date().getFullYear();
      const count = await this.db.num('SELECT COUNT(*) n FROM certificates WHERE school_id = ? AND type = ? AND substr(issued_on,1,4) = ?', schoolId, type, String(year)) + 1;
      const serial = `${CERTIFICATE_CODES[type]}-${year}-${String(count).padStart(4, '0')}`;
      const id = await this.db.insert('certificates', { school_id: schoolId, serial_no: serial, type, student_id: s.id, issued_on: today(), remarks: remarks ? String(remarks).slice(0, 500) : null, issued_by: user.id });
      if (type === 'School Leaving' && mark_left) await this.db.run("UPDATE students SET status = 'Left', leaving_date = ? WHERE id = ? AND school_id = ?", today(), s.id, schoolId);
      await this.db.audit(user, 'issue-certificate', 'certificates', id, { type, serial, ...(type === 'School Leaving' && dues > 0 ? { dues_override: true, outstanding: Math.round(dues) } : {}) });
      return await this.db.get('SELECT * FROM certificates WHERE id = ?', id);
    });
    return { certificate, student: await this.access.loadStudent(s.id, schoolId), school: await this.access.schoolInfo(schoolId), dues };
  }

  async certificate(user: AuthUser, id: number) {
    const schoolId = this.access.schoolId(user);
    const cert = await this.db.get('SELECT * FROM certificates WHERE id = ? AND school_id = ?', id, schoolId);
    if (!cert) throw notFound();
    return { certificate: cert, student: await this.access.loadStudent(cert.student_id, schoolId), school: await this.access.schoolInfo(schoolId) };
  }

  /** Data for ID cards / roll-number slips of a whole section. */
  async cards(user: AuthUser, sectionInput: unknown, examInput: unknown) {
    const schoolId = this.access.schoolId(user);
    const sectionId = int(sectionInput);
    if (!sectionId) throw bad('Choose a section.');
    await this.access.assertSectionAccess(user, sectionId);
    const students = await this.db.all(`${STUDENT_SQL} WHERE s.section_id = ? AND s.school_id = ? AND s.status = 'Active' ORDER BY to_int(s.roll_no), s.name`, sectionId, schoolId);
    const examId = int(examInput);
    const schedule = examId && students[0]
      ? await this.db.all('SELECT es.*, sub.name AS subject FROM exam_schedule es JOIN subjects sub ON sub.id = es.subject_id WHERE es.exam_id = ? AND es.class_id = ? AND es.school_id = ? ORDER BY es.date, es.start_time', examId, students[0].class_id, schoolId)
      : [];
    const exam = examId ? await this.db.get('SELECT * FROM exams WHERE id = ? AND school_id = ?', examId, schoolId) ?? null : null;
    return { students, school: await this.access.schoolInfo(schoolId), exam, schedule, session: (await this.db.get('SELECT name FROM academic_sessions WHERE school_id = ? AND is_current = 1', schoolId))?.name || '' };
  }
}
