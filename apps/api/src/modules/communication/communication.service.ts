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

/** {name} → recipient name, {dues} → outstanding dues (defaulters only). */
const personalise = (text: string, r: Recipient) =>
  text.replaceAll('{name}', r.greet || r.recipient || 'Parent').replaceAll('{dues}', r.dues != null ? pkr(r.dues) : '');

@Injectable()
export class CommunicationService {
  constructor(private readonly db: DatabaseService, private readonly access: AccessService) {}

  /**
   * SMS delivery. Messages are logged with status "Sent (simulated)";
   * connect a Pakistani SMS gateway here to send them for real.
   */
  private deliver(r: Recipient, message: string, category: string, userId: number) {
    this.db.insert('sms_log', { recipient: r.recipient, phone: r.phone, message, category, sent_by: userId });
  }

  /** Who receives a broadcast. Parent lists are de-duplicated by phone (siblings get one SMS). */
  private recipientsFor({ audience, class_id, section_id, phones }: Row = {}): Recipient[] {
    const { all } = this.db;
    const parentSql = (extra: string) => `SELECT COALESCE(p.father_name, s.name) AS recipient, COALESCE(p.father_phone, s.phone) AS phone
      FROM students s LEFT JOIN parents p ON p.id = s.parent_id LEFT JOIN sections sec ON sec.id = s.section_id
      WHERE s.status = 'Active' ${extra} GROUP BY COALESCE(p.father_phone, s.phone)`;
    switch (audience) {
      case 'all_parents': return all(parentSql(''));
      case 'class': if (!int(class_id)) throw bad('Choose the class.'); return all(parentSql('AND sec.class_id = ?'), int(class_id));
      case 'section': if (!int(section_id)) throw bad('Choose the section.'); return all(parentSql('AND s.section_id = ?'), int(section_id));
      case 'defaulters':
        return all(`SELECT COALESCE(p.father_name, s.name) AS recipient, COALESCE(p.father_phone, s.phone) AS phone, SUM(${OVERDUE_SQL}) AS dues
          FROM fee_invoices i JOIN students s ON s.id = i.student_id LEFT JOIN parents p ON p.id = s.parent_id
          WHERE i.status IN ('Unpaid','Partial') AND s.status = 'Active'
          GROUP BY COALESCE(p.father_phone, s.phone) HAVING dues > 0`, today());
      case 'staff': return all("SELECT name AS recipient, phone FROM staff WHERE status IN ('Active','On Leave') GROUP BY phone");
      case 'teachers': return all("SELECT name AS recipient, phone FROM staff WHERE status IN ('Active','On Leave') AND staff_type = 'Teaching' GROUP BY phone");
      case 'custom': {
        // Split on commas / semicolons / new lines; a chunk that is not one number may be several separated by spaces.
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

  smsPreview(query: Row) {
    let rows: Recipient[] = [];
    let error: string | null = null;
    try { rows = this.recipientsFor(query); } catch (e) {
      if (!(e instanceof AppException) || e.getStatus() !== 400) throw e;
      error = (e.getResponse() as any).error;
    }
    const withPhone = rows.filter((r) => r.phone);
    return { count: withPhone.length, signature: this.db.getSetting('sms_signature', ''), sample: withPhone.slice(0, 3).map((r) => r.recipient), error };
  }

  sendSms(user: AuthUser, body: Row) {
    const text = String(body.message || '').trim();
    if (text.length < 3) throw bad('Write the message first.', { message: 'Required' });
    if (text.length > 480) throw bad('Message is too long (max 480 characters, about 3 SMS).', { message: 'Too long' });
    const rows = this.recipientsFor(body);
    const signature = this.db.getSetting('sms_signature', '');
    const message = signature && !text.endsWith(signature) ? `${text} - ${signature}` : text;
    const category = ({ custom: 'Custom', defaulters: 'Fee Reminder' } as Record<string, string>)[body.audience] || 'Broadcast';
    const sent = this.db.tx(() => {
      let c = 0;
      for (const r of rows) if (r.phone) { this.deliver(r, personalise(message, r), category, user.id); c++; }
      this.db.audit(user, 'sms', 'sms_log', null, { audience: body.audience, count: c });
      return c;
    });
    return { sent };
  }

  noticeFeed(user: AuthUser) {
    const aud = noticeAudience(user.role);
    const rows = this.db.all(`SELECT n.id, n.title, n.body, n.audience, n.publish_date, n.is_pinned, u.full_name AS posted_by
      FROM notices n LEFT JOIN users u ON u.id = n.posted_by
      WHERE n.audience IN (${aud.map(() => '?').join(',')}) AND n.publish_date <= ? AND (n.expires_on IS NULL OR n.expires_on >= ?)
      ORDER BY n.is_pinned DESC, n.publish_date DESC LIMIT 50`, ...aud, today(), today());
    return { rows };
  }

  myLeaves(user: AuthUser) {
    return { rows: this.db.all('SELECT * FROM leave_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 50', user.id) };
  }

  /** Staff apply for themselves; parents and students apply for the child. */
  applyLeave(user: AuthUser, { leave_type = 'Casual', from_date, to_date, reason, student_id }: Row) {
    if (!isDate(from_date) || !isDate(to_date) || to_date < from_date) throw bad('Enter valid From and To dates.');
    if (!LEAVE_TYPES.includes(leave_type)) throw bad('Invalid leave type.');
    if (!String(reason || '').trim()) throw bad('Write a reason for the leave.', { reason: 'Required' });
    let applicantType = 'Staff'; let applicant = user.full_name; let sid: number | null = null;
    if (isFamily(user)) {
      const s = this.access.assertStudentAccess(user, int(student_id) || user.student_id);
      applicantType = 'Student'; applicant = s.name; sid = s.id;
    } else if (!STAFF_ROLES.includes(user.role)) throw forbidden();
    const id = this.db.insert('leave_requests', {
      user_id: user.id, applicant_name: applicant, applicant_type: applicantType, student_id: sid,
      leave_type, from_date, to_date, reason: String(reason).trim().slice(0, 1000),
    });
    this.db.audit(user, 'apply-leave', 'leave_requests', id);
    return this.db.get('SELECT * FROM leave_requests WHERE id = ?', id);
  }

  allLeaves(statusInput?: string) {
    const status = ['Pending', 'Approved', 'Rejected'].includes(statusInput || '') ? statusInput : null;
    return {
      rows: this.db.all(`SELECT lr.*, u.username, u.role AS applicant_role, rv.full_name AS reviewed_by_name,
          c.name || ' – ' || sec.name AS class_section, st.designation
        FROM leave_requests lr JOIN users u ON u.id = lr.user_id LEFT JOIN users rv ON rv.id = lr.reviewed_by
        LEFT JOIN students s ON s.id = lr.student_id LEFT JOIN sections sec ON sec.id = s.section_id LEFT JOIN classes c ON c.id = sec.class_id
        LEFT JOIN staff st ON st.id = u.staff_id
        ${status ? 'WHERE lr.status = ?' : ''}
        ORDER BY CASE lr.status WHEN 'Pending' THEN 0 ELSE 1 END, lr.created_at DESC LIMIT 300`, ...(status ? [status] : [])),
    };
  }

  reviewLeave(user: AuthUser, id: number, { status, remarks }: Row) {
    if (!['Approved', 'Rejected'].includes(status)) throw bad('Choose Approve or Reject.');
    const lr = this.db.get('SELECT * FROM leave_requests WHERE id = ?', id);
    if (!lr) throw notFound();
    this.db.tx(() => {
      const note = String(remarks || '').trim().slice(0, 500) || null;
      this.db.run('UPDATE leave_requests SET status = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP, review_remarks = ? WHERE id = ?', status, user.id, note, id);
      // Approved student leave is reflected in the attendance register as "L" (Sundays skipped).
      if (status === 'Approved' && lr.student_id) {
        const sec = this.db.get('SELECT section_id FROM students WHERE id = ?', lr.student_id)?.section_id;
        for (let d = new Date(`${lr.from_date}T00:00:00`); d <= new Date(`${lr.to_date}T00:00:00`); d.setDate(d.getDate() + 1)) {
          if (d.getDay() === 0) continue;
          this.db.run(`INSERT INTO student_attendance (student_id, section_id, date, status, remarks, marked_by) VALUES (?, ?, ?, 'L', 'Approved leave', ?)
            ON CONFLICT(student_id, date) DO UPDATE SET status = 'L', remarks = 'Approved leave'`, lr.student_id, sec, today(d), user.id);
        }
      }
      this.db.audit(user, `leave-${String(status).toLowerCase()}`, 'leave_requests', id);
    });
    return this.db.get('SELECT * FROM leave_requests WHERE id = ?', id);
  }

  myComplaints(user: AuthUser) {
    return { rows: this.db.all('SELECT * FROM complaints WHERE user_id = ? ORDER BY date DESC, id DESC', user.id) };
  }

  fileComplaint(user: AuthUser, { category = 'Other', description }: Row) {
    const text = String(description || '').trim();
    if (text.length < 10) throw bad('Please describe the issue (at least 10 characters).', { description: 'Too short' });
    const type = user.role === 'parent' ? 'Parent' : user.role === 'student' ? 'Student' : 'Staff';
    const { get } = this.db;
    const phone = user.phone
      || (user.parent_id && get('SELECT father_phone AS p FROM parents WHERE id = ?', user.parent_id)?.p)
      || (user.student_id && get('SELECT phone AS p FROM students WHERE id = ?', user.student_id)?.p)
      || (user.staff_id && get('SELECT phone AS p FROM staff WHERE id = ?', user.staff_id)?.p) || null;
    const id = this.db.insert('complaints', {
      date: today(), complainant: user.full_name, complainant_type: type, phone,
      category: String(category).slice(0, 40), description: text.slice(0, 2000), user_id: user.id,
    });
    this.db.audit(user, 'complaint', 'complaints', id);
    return this.db.get('SELECT * FROM complaints WHERE id = ?', id);
  }
}
