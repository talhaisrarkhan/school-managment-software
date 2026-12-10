import { Injectable } from '@nestjs/common';
import { DatabaseService, type Row } from '../../database/database.service.js';
import { AccessService } from '../access/access.service.js';
import { AppException, bad, forbidden, notFound } from '../../common/errors.js';
import { MANAGEMENT, STAFF_ROLES, isFamily, type AuthUser, type Role } from '../../common/roles.js';
import { isDate, today } from '../../common/utils/dates.js';
import { int, pkr } from '../../common/utils/numbers.js';
import { pkMobile } from '../../common/utils/patterns.js';
import { OVERDUE_SQL } from '../fees/fees.constants.js';

interface Recipient { recipient: string; phone: string | null; dues?: number; greet?: string }

const LEAVE_TYPES = ['Casual', 'Sick', 'Earned', 'Maternity', 'Other'];

/** Notice audiences each role may read. */
export function noticeAudience(role: Role): string[] {
  if (role === 'student') return ['All', 'Students'];
  if (role === 'parent') return ['All', 'Parents'];
  if (role === 'teacher') return ['All', 'Staff', 'Teachers'];
  if (MANAGEMENT.includes(role)) return ['All', 'Staff', 'Teachers', 'Students', 'Parents'];
  return ['All', 'Staff'];
}

const personalise = (text: string, r: Recipient) =>
  text.replaceAll('{name}', r.greet || r.recipient || 'Parent').replaceAll('{dues}', r.dues != null ? pkr(r.dues) : '');

@Injectable()
export class CommunicationService {
  constructor(private readonly db: DatabaseService, private readonly access: AccessService) {}

  private async deliver(schoolId: number, r: Recipient, message: string, category: string, userId: number) {
    await this.db.insert('sms_log', { school_id: schoolId, recipient: r.recipient, phone: r.phone, message, category, sent_by: userId });
  }

  private async recipientsFor(schoolId: number, { audience, class_id, section_id, phones }: Row = {}): Promise<Recipient[]> {
    const { all } = this.db;
    const parentSql = (extra: string) => `SELECT MIN(COALESCE(p.father_name, s.name)) AS recipient, COALESCE(p.father_phone, s.phone) AS phone
      FROM students s LEFT JOIN parents p ON p.id = s.parent_id LEFT JOIN sections sec ON sec.id = s.section_id
      WHERE s.school_id = ? AND s.status = 'Active' ${extra} GROUP BY COALESCE(p.father_phone, s.phone)`;
    switch (audience) {
      case 'all_parents': return await all(parentSql(''), schoolId);
      case 'class': if (!int(class_id)) throw bad('Choose the class.'); return await all(parentSql('AND sec.class_id = ?'), schoolId, int(class_id));
      case 'section': if (!int(section_id)) throw bad('Choose the section.'); return await all(parentSql('AND s.section_id = ?'), schoolId, int(section_id));
      case 'defaulters':
        return await all(`SELECT * FROM (SELECT MIN(COALESCE(p.father_name, s.name)) AS recipient, COALESCE(p.father_phone, s.phone) AS phone, SUM(${OVERDUE_SQL}) AS dues
          FROM fee_invoices i JOIN students s ON s.id = i.student_id LEFT JOIN parents p ON p.id = s.parent_id
          WHERE i.school_id = ? AND i.status IN ('Unpaid','Partial') AND s.status = 'Active'
          GROUP BY COALESCE(p.father_phone, s.phone)) d WHERE dues > 0`, today(), schoolId);
      case 'staff': return await all("SELECT MIN(name) AS recipient, phone FROM staff WHERE school_id = ? AND status IN ('Active','On Leave') GROUP BY phone", schoolId);
      case 'teachers': return await all("SELECT MIN(name) AS recipient, phone FROM staff WHERE school_id = ? AND status IN ('Active','On Leave') AND staff_type = 'Teaching' GROUP BY phone", schoolId);
      case 'custom': {
        const list = String(phones || '').split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean)
          .flatMap((x) => (pkMobile(x) ? [x] : x.split(/\s+/).filter(Boolean)));
        if (!list.length) throw bad('Enter at least one mobile number.', { phones: 'Required' });
        const invalid = list.filter((p) => !pkMobile(p));
        if (invalid.length) throw bad(`Not valid Pakistani mobile numbers: ${invalid.slice(0, 5).join(', ')}`, { phones: 'Use the format 0300-1234567' });
        return [...new Set(list.map((p) => pkMobile(p)!))].map((p) => ({ recipient: p, phone: p, greet: 'Sir / Madam' }));
      }
      default: throw bad('Choose who should receive the SMS.');
    }
  }

  async smsPreview(user: AuthUser, query: Row) {
    const sid = this.access.schoolId(user);
    let rows: Recipient[] = [];
    let error: string | null = null;
    try { rows = await this.recipientsFor(sid, query); } catch (e) {
      if (!(e instanceof AppException) || e.getStatus() !== 400) throw e;
      error = (e.getResponse() as any).error;
    }
    const withPhone = rows.filter((r) => r.phone);
    return { count: withPhone.length, signature: await this.db.getSetting('sms_signature', '', sid), sample: withPhone.slice(0, 3).map((r) => r.recipient), error };
  }

  async sendSms(user: AuthUser, body: Row) {
    const sid = this.access.schoolId(user);
    const text = String(body.message || '').trim();
    if (text.length < 3) throw bad('Write the message first.', { message: 'Required' });
    if (text.length > 480) throw bad('Message is too long (max 480 characters, about 3 SMS).', { message: 'Too long' });
    const rows = await this.recipientsFor(sid, body);
    const signature = await this.db.getSetting('sms_signature', '', sid);
    const message = signature && !text.endsWith(signature) ? `${text} - ${signature}` : text;
    const category = ({ custom: 'Custom', defaulters: 'Fee Reminder' } as Record<string, string>)[body.audience] || 'Broadcast';
    const sent = await this.db.tx(async () => {
      let c = 0;
      for (const r of rows) if (r.phone) { await this.deliver(sid, r, personalise(message, r), category, user.id); c++; }
      await this.db.audit(user, 'sms', 'sms_log', null, { audience: body.audience, count: c });
      return c;
    });
    return { sent };
  }

  async noticeFeed(user: AuthUser) {
    if (user.role === 'superadmin') return { rows: [] };
    const sid = this.access.schoolId(user);
    const aud = noticeAudience(user.role);
    const rows = await this.db.all(`SELECT n.id, n.title, n.body, n.audience, n.publish_date, n.is_pinned, u.full_name AS posted_by
      FROM notices n LEFT JOIN users u ON u.id = n.posted_by
      WHERE n.school_id = ? AND n.audience IN (${aud.map(() => '?').join(',')}) AND n.publish_date <= ? AND (n.expires_on IS NULL OR n.expires_on >= ?)
      ORDER BY n.is_pinned DESC, n.publish_date DESC LIMIT 50`, sid, ...aud, today(), today());
    return { rows };
  }

  async myLeaves(user: AuthUser) {
    const sid = this.access.schoolId(user);
    return { rows: await this.db.all('SELECT * FROM leave_requests WHERE school_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT 50', sid, user.id) };
  }

  async applyLeave(user: AuthUser, { leave_type = 'Casual', from_date, to_date, reason, student_id }: Row) {
    const schoolId = this.access.schoolId(user);
    if (!isDate(from_date) || !isDate(to_date) || to_date < from_date) throw bad('Enter valid From and To dates.');
    if (!LEAVE_TYPES.includes(leave_type)) throw bad('Invalid leave type.');
    if (!String(reason || '').trim()) throw bad('Write a reason for the leave.', { reason: 'Required' });
    let applicantType = 'Staff'; let applicant = user.full_name; let sid: number | null = null;
    if (isFamily(user)) {
      const s = await this.access.assertStudentAccess(user, int(student_id) || user.student_id);
      applicantType = 'Student'; applicant = s.name; sid = s.id;
    } else if (!STAFF_ROLES.includes(user.role)) throw forbidden();
    const id = await this.db.insert('leave_requests', {
      school_id: schoolId, user_id: user.id, applicant_name: applicant, applicant_type: applicantType, student_id: sid,
      leave_type, from_date, to_date, reason: String(reason).trim().slice(0, 1000),
    });
    await this.db.audit(user, 'apply-leave', 'leave_requests', id);
    return await this.db.get('SELECT * FROM leave_requests WHERE id = ?', id);
  }

  async allLeaves(user: AuthUser, statusInput?: string) {
    const sid = this.access.schoolId(user);
    const status = ['Pending', 'Approved', 'Rejected'].includes(statusInput || '') ? statusInput : null;
    return {
      rows: await this.db.all(`SELECT lr.*, u.username, u.role AS applicant_role, rv.full_name AS reviewed_by_name,
          c.name || ' – ' || sec.name AS class_section, st.designation
        FROM leave_requests lr JOIN users u ON u.id = lr.user_id LEFT JOIN users rv ON rv.id = lr.reviewed_by
        LEFT JOIN students s ON s.id = lr.student_id LEFT JOIN sections sec ON sec.id = s.section_id LEFT JOIN classes c ON c.id = sec.class_id
        LEFT JOIN staff st ON st.id = u.staff_id
        WHERE lr.school_id = ? ${status ? 'AND lr.status = ?' : ''}
        ORDER BY CASE lr.status WHEN 'Pending' THEN 0 ELSE 1 END, lr.created_at DESC LIMIT 300`, sid, ...(status ? [status] : [])),
    };
  }

  async reviewLeave(user: AuthUser, id: number, { status, remarks }: Row) {
    const sid = this.access.schoolId(user);
    if (!['Approved', 'Rejected'].includes(status)) throw bad('Choose Approve or Reject.');
    const lr = await this.db.get('SELECT * FROM leave_requests WHERE id = ? AND school_id = ?', id, sid);
    if (!lr) throw notFound();
    if (lr.status !== 'Pending') throw bad(`This request was already ${lr.status.toLowerCase()}.`);
    await this.db.tx(async () => {
      const note = String(remarks || '').trim().slice(0, 500) || null;
      await this.db.run('UPDATE leave_requests SET status = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP, review_remarks = ? WHERE id = ? AND school_id = ?', status, user.id, note, id, sid);
      if (status === 'Approved' && lr.student_id) {
        const sec = (await this.db.get('SELECT section_id FROM students WHERE id = ? AND school_id = ?', lr.student_id, sid))?.section_id;
        for (let d = new Date(`${lr.from_date}T00:00:00`); d <= new Date(`${lr.to_date}T00:00:00`); d.setDate(d.getDate() + 1)) {
          if (d.getDay() === 0) continue;
          await this.db.run(`INSERT INTO student_attendance (school_id, student_id, section_id, date, status, remarks, marked_by) VALUES (?, ?, ?, ?, 'L', 'Approved leave', ?)
            ON CONFLICT(student_id, date) DO UPDATE SET status = 'L', remarks = 'Approved leave'`, sid, lr.student_id, sec, today(d), user.id);
        }
      }
      if (status === 'Approved' && lr.applicant_type === 'Staff') {
        const staffId = (await this.db.get('SELECT staff_id FROM users WHERE id = ? AND school_id = ?', lr.user_id, sid))?.staff_id;
        if (staffId) {
          for (let d = new Date(`${lr.from_date}T00:00:00`); d <= new Date(`${lr.to_date}T00:00:00`); d.setDate(d.getDate() + 1)) {
            if (d.getDay() === 0) continue;
            await this.db.run(`INSERT INTO staff_attendance (school_id, staff_id, date, status) VALUES (?, ?, ?, 'L')
              ON CONFLICT(staff_id, date) DO UPDATE SET status = 'L'`, sid, staffId, today(d));
          }
        }
      }
      await this.db.audit(user, `leave-${String(status).toLowerCase()}`, 'leave_requests', id);
    });
    return await this.db.get('SELECT * FROM leave_requests WHERE id = ?', id);
  }

  async myComplaints(user: AuthUser) {
    const sid = this.access.schoolId(user);
    return { rows: await this.db.all('SELECT * FROM complaints WHERE school_id = ? AND user_id = ? ORDER BY date DESC, id DESC', sid, user.id) };
  }

  async fileComplaint(user: AuthUser, { category = 'Other', description }: Row) {
    const sid = this.access.schoolId(user);
    const text = String(description || '').trim();
    if (text.length < 10) throw bad('Please describe the issue (at least 10 characters).', { description: 'Too short' });
    const type = user.role === 'parent' ? 'Parent' : user.role === 'student' ? 'Student' : 'Staff';
    const { get } = this.db;
    const phone = user.phone
      || (user.parent_id && (await get('SELECT father_phone AS p FROM parents WHERE id = ? AND school_id = ?', user.parent_id, sid))?.p)
      || (user.student_id && (await get('SELECT phone AS p FROM students WHERE id = ? AND school_id = ?', user.student_id, sid))?.p)
      || (user.staff_id && (await get('SELECT phone AS p FROM staff WHERE id = ? AND school_id = ?', user.staff_id, sid))?.p) || null;
    const id = await this.db.insert('complaints', {
      school_id: sid, date: today(), complainant: user.full_name, complainant_type: type, phone,
      category: String(category).slice(0, 40), description: text.slice(0, 2000), user_id: user.id,
    });
    await this.db.audit(user, 'complaint', 'complaints', id);
    return await this.db.get('SELECT * FROM complaints WHERE id = ?', id);
  }
}
