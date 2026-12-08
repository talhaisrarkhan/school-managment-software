import { Injectable } from '@nestjs/common';
import { DatabaseService, type Row } from '../../database/database.service.js';
import { AccessService } from '../access/access.service.js';
import { MANAGEMENT, type AuthUser, type Role } from '../../common/roles.js';
import { addDays, lastMonths, thisMonth, today, WEEKDAYS } from '../../common/utils/dates.js';
import { pkr } from '../../common/utils/numbers.js';
import { OVERDUE_SQL } from '../fees/fees.constants.js';

const monthLabel = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleString('en-US', { month: 'short' });
const OPEN_ENQUIRY = "status IN ('New','Follow-up','Test Scheduled')";

interface Card { label: string; value: string | number; hint?: string; tone: string; icon: string }

/** Role-specific home screen scoped strictly to the user's institution (`school_id`). */
@Injectable()
export class DashboardService {
  constructor(private readonly db: DatabaseService, private readonly access: AccessService) {}

  private async collectionSeries(schoolId: number, months = 6) {
    const out: { label: string; value: number; value2: number }[] = [];
    for (const m of lastMonths(months)) {
      out.push({
        label: monthLabel(m),
        value: await this.db.num('SELECT COALESCE(SUM(amount),0) n FROM fee_payments WHERE school_id = ? AND substr(paid_on,1,7) = ?', schoolId, m),
        value2: await this.db.num('SELECT COALESCE(SUM(amount),0) n FROM expenses WHERE school_id = ? AND substr(date,1,7) = ?', schoolId, m),
      });
    }
    return out;
  }

  private async attendanceTrend(schoolId: number, days = 7, sectionIds: number[] | null = null) {
    const out: { label: string; value: number }[] = [];
    const filter = sectionIds ? `AND section_id IN (${sectionIds.join(',') || 0})` : '';
    for (let i = days - 1; i >= 0; i--) {
      const d = addDays(today(), -i);
      const row = await this.db.get(`SELECT COUNT(*) total, SUM((status IN ('P','Lt'))::int) present FROM student_attendance WHERE school_id = ? AND date = ? ${filter}`, schoolId, d);
      if (row.total) out.push({ label: `${WEEKDAYS[new Date(`${d}T00:00:00`).getDay()]} ${d.slice(8)}`, value: Math.round((row.present / row.total) * 100) });
    }
    return out;
  }

  private async noticesFor(schoolId: number, role: Role) {
    const aud = role === 'student' ? ['All', 'Students'] : role === 'parent' ? ['All', 'Parents']
      : role === 'teacher' ? ['All', 'Staff', 'Teachers'] : ['All', 'Staff', 'Teachers', 'Students', 'Parents'];
    return await this.db.all(`SELECT id, title, body, audience, publish_date, is_pinned FROM notices
       WHERE school_id = ? AND audience IN (${aud.map(() => '?').join(',')}) AND publish_date <= ? AND (expires_on IS NULL OR expires_on >= ?)
       ORDER BY is_pinned DESC, publish_date DESC LIMIT 5`, schoolId, ...aud, today(), today());
  }

  private async feeMonth(schoolId: number, m: string) {
    const row = await this.db.get("SELECT COALESCE(SUM(net),0) invoiced, COALESCE(SUM(paid),0) paid FROM fee_invoices WHERE school_id = ? AND month = ? AND status <> 'Cancelled'", schoolId, m);
    return { ...row, outstanding: await this.db.num("SELECT COALESCE(SUM(net - paid),0) n FROM fee_invoices WHERE school_id = ? AND status IN ('Unpaid','Partial')", schoolId) };
  }

  private async defaulterCount(schoolId: number) {
    return await this.db.num(`SELECT COUNT(*) n FROM (SELECT i.student_id FROM fee_invoices i WHERE i.school_id = ? AND i.status IN ('Unpaid','Partial') GROUP BY i.student_id HAVING SUM(${OVERDUE_SQL}) > 0)`, schoolId, today());
  }

  private async recentPayments(schoolId: number, limit: number) {
    return await this.db.all(`SELECT p.receipt_no, p.amount, p.method, p.paid_on, st.name AS student, i.month FROM fee_payments p
      JOIN fee_invoices i ON i.id = p.invoice_id JOIN students st ON st.id = i.student_id WHERE p.school_id = ? ORDER BY p.id DESC LIMIT ?`, schoolId, limit);
  }

  async forUser(u: AuthUser) {
    const sid = this.access.schoolId(u);
    const { num, get, all } = this.db;
    const t = today();
    const m = thisMonth();
    const out: { role: Role; cards: Card[]; series: Record<string, unknown>; lists: Record<string, Row[]>; events: Row[]; notices: Row[]; setup?: Row } = {
      role: u.role, cards: [], series: {}, lists: {},
      events: await all('SELECT id, title, type, start_date, end_date FROM events WHERE school_id = ? AND COALESCE(end_date, start_date) >= ? ORDER BY start_date LIMIT 6', sid, t),
      notices: await this.noticesFor(sid, u.role),
    };

    if (MANAGEMENT.includes(u.role)) {
      const students = await num("SELECT COUNT(*) n FROM students WHERE school_id = ? AND status = 'Active'", sid);
      const girls = await num("SELECT COUNT(*) n FROM students WHERE school_id = ? AND status = 'Active' AND gender = 'Female'", sid);
      const staff = await num("SELECT COUNT(*) n FROM staff WHERE school_id = ? AND status IN ('Active','On Leave')", sid);
      const teachers = await num("SELECT COUNT(*) n FROM staff WHERE school_id = ? AND status IN ('Active','On Leave') AND staff_type = 'Teaching'", sid);
      const att = await get('SELECT COUNT(*) total, SUM((status IN (\'P\',\'Lt\'))::int) present FROM student_attendance WHERE school_id = ? AND date = ?', sid, t);
      const satt = await get('SELECT COUNT(*) total, SUM((status IN (\'P\',\'Lt\'))::int) present FROM staff_attendance WHERE school_id = ? AND date = ?', sid, t);
      const fee = await this.feeMonth(sid, m);
      out.cards = [
        { label: 'Active students', value: students.toLocaleString(), hint: `${students - girls} boys · ${girls} girls`, tone: 'primary', icon: 'students' },
        { label: 'Staff', value: staff, hint: `${teachers} teaching · ${staff - teachers} support`, tone: 'neutral', icon: 'staff' },
        { label: "Today's attendance", value: att.total ? `${Math.round((att.present / att.total) * 100)}%` : '—', hint: att.total ? `${att.present} of ${att.total} present` : 'Not marked yet', tone: 'success', icon: 'attendance' },
        { label: 'Staff present today', value: satt.total ? `${satt.present}/${satt.total}` : '—', hint: satt.total ? 'Marked today' : 'Not marked yet', tone: 'neutral', icon: 'staff' },
        { label: `Fee collected (${monthLabel(m)})`, value: pkr(fee.paid), hint: `of ${pkr(fee.invoiced)} billed`, tone: 'success', icon: 'fees' },
        { label: 'Outstanding dues', value: pkr(fee.outstanding), hint: `${await this.defaulterCount(sid)} defaulters`, tone: 'danger', icon: 'alert' },
        { label: 'New enquiries', value: await num(`SELECT COUNT(*) n FROM enquiries WHERE school_id = ? AND ${OPEN_ENQUIRY}`, sid), hint: 'Open admission leads', tone: 'neutral', icon: 'enquiry' },
        { label: 'Pending approvals', value: await num("SELECT COUNT(*) n FROM leave_requests WHERE school_id = ? AND status = 'Pending'", sid) + await num("SELECT COUNT(*) n FROM complaints WHERE school_id = ? AND status <> 'Resolved'", sid), hint: 'Leaves + open complaints', tone: 'warning', icon: 'inbox' },
      ];
      out.setup = {
        classes: await num('SELECT COUNT(*) n FROM classes WHERE school_id = ?', sid),
        sections: await num('SELECT COUNT(*) n FROM sections WHERE school_id = ?', sid),
        subjects: await num('SELECT COUNT(*) n FROM subjects WHERE school_id = ?', sid),
        staff,
        feeStructures: await num('SELECT COUNT(*) n FROM fee_structures WHERE school_id = ?', sid),
        students,
      };
      out.series.collection = await this.collectionSeries(sid, 6);
      out.series.attendance = await this.attendanceTrend(sid, 7);
      out.lists.strength = await all(`SELECT c.name AS label, COUNT(s.id) AS value FROM classes c LEFT JOIN sections sec ON sec.class_id = c.id
        LEFT JOIN students s ON s.section_id = sec.id AND s.status = 'Active' WHERE c.school_id = ? GROUP BY c.id ORDER BY c.sort_order`, sid);
      out.lists.recentPayments = await this.recentPayments(sid, 6);
      out.lists.pendingLeaves = await all("SELECT id, applicant_name, applicant_type, leave_type, from_date, to_date FROM leave_requests WHERE school_id = ? AND status = 'Pending' ORDER BY created_at LIMIT 5", sid);
    } else if (u.role === 'teacher') {
      const ids = await this.access.teacherSectionIds(u.staff_id, sid);
      const list = ids.join(',') || '0';
      const dayName = WEEKDAYS[new Date().getDay()];
      out.lists.mySections = await all(`SELECT sec.id, c.name || ' – ' || sec.name AS label, sec.class_teacher_id = ? AS is_class_teacher,
          (SELECT COUNT(*) FROM students s WHERE s.section_id = sec.id AND s.status = 'Active') AS strength,
          (SELECT COUNT(*) FROM student_attendance a WHERE a.section_id = sec.id AND a.date = ?) AS marked_today
        FROM sections sec JOIN classes c ON c.id = sec.class_id WHERE sec.school_id = ? AND sec.id IN (${list}) ORDER BY c.sort_order, sec.name`, u.staff_id, t, sid);
      out.lists.todayPeriods = await all(`SELECT tt.period, tt.start_time, tt.end_time, tt.room, sub.name AS subject, c.name || ' – ' || sec.name AS section
        FROM timetable tt JOIN sections sec ON sec.id = tt.section_id JOIN classes c ON c.id = sec.class_id
        LEFT JOIN subjects sub ON sub.id = tt.subject_id WHERE tt.school_id = ? AND tt.teacher_id = ? AND tt.day = ? ORDER BY tt.period`, sid, u.staff_id, dayName);
      out.cards = [
        { label: 'My classes', value: out.lists.mySections.length, hint: `${out.lists.mySections.reduce((a, s) => a + s.strength, 0)} students`, tone: 'primary', icon: 'classes' },
        { label: 'Periods today', value: out.lists.todayPeriods.length, hint: dayName === 'Sun' ? 'Sunday – no classes' : dayName, tone: 'neutral', icon: 'timetable' },
        { label: 'Homework posted (7 days)', value: await num('SELECT COUNT(*) n FROM homework WHERE school_id = ? AND teacher_id = ? AND date >= ?', sid, u.staff_id, addDays(t, -7)), hint: 'Diary entries', tone: 'neutral', icon: 'homework' },
        { label: 'Attendance to mark', value: out.lists.mySections.filter((s) => s.is_class_teacher && !s.marked_today).length, hint: 'Class-teacher sections', tone: 'warning', icon: 'attendance' },
      ];
      out.series.attendance = await this.attendanceTrend(sid, 7, ids);
    } else if (u.role === 'accountant') {
      const fee = await this.feeMonth(sid, m);
      out.cards = [
        { label: `Billed (${monthLabel(m)})`, value: pkr(fee.invoiced), tone: 'primary', icon: 'fees' },
        { label: `Collected (${monthLabel(m)})`, value: pkr(fee.paid), tone: 'success', icon: 'fees' },
        { label: "Today's collection", value: pkr(await num('SELECT COALESCE(SUM(amount),0) n FROM fee_payments WHERE school_id = ? AND paid_on = ?', sid, t)), tone: 'success', icon: 'cash' },
        { label: 'Total outstanding', value: pkr(fee.outstanding), hint: `${await this.defaulterCount(sid)} defaulters`, tone: 'danger', icon: 'alert' },
        { label: `Expenses (${monthLabel(m)})`, value: pkr(await num('SELECT COALESCE(SUM(amount),0) n FROM expenses WHERE school_id = ? AND substr(date,1,7) = ?', sid, m)), tone: 'neutral', icon: 'expense' },
        { label: 'Salaries unpaid', value: await num("SELECT COUNT(*) n FROM payroll WHERE school_id = ? AND status = 'Unpaid'", sid), hint: 'Payroll slips', tone: 'warning', icon: 'staff' },
      ];
      out.series.collection = await this.collectionSeries(sid, 6);
      out.lists.recentPayments = await this.recentPayments(sid, 8);
    } else if (u.role === 'librarian') {
      out.cards = [
        { label: 'Titles', value: await num('SELECT COUNT(*) n FROM books WHERE school_id = ?', sid), hint: `${await num('SELECT COALESCE(SUM(copies),0) n FROM books WHERE school_id = ?', sid)} copies`, tone: 'primary', icon: 'library' },
        { label: 'Issued now', value: await num("SELECT COUNT(*) n FROM book_issues WHERE school_id = ? AND status = 'Issued'", sid), tone: 'neutral', icon: 'library' },
        { label: 'Overdue', value: await num("SELECT COUNT(*) n FROM book_issues WHERE school_id = ? AND status = 'Issued' AND due_date < ?", sid, t), tone: 'danger', icon: 'alert' },
        { label: 'Fines collected', value: pkr(await num('SELECT COALESCE(SUM(fine),0) n FROM book_issues WHERE school_id = ?', sid)), tone: 'success', icon: 'cash' },
      ];
      out.lists.overdue = await all(`SELECT bi.id, b.title, COALESCE(s.name, st.name) AS borrower, bi.due_date FROM book_issues bi JOIN books b ON b.id = bi.book_id
        LEFT JOIN students s ON s.id = bi.student_id LEFT JOIN staff st ON st.id = bi.staff_id WHERE bi.school_id = ? AND bi.status = 'Issued' AND bi.due_date < ? ORDER BY bi.due_date LIMIT 8`, sid, t);
    } else if (u.role === 'receptionist') {
      out.cards = [
        { label: "Today's visitors", value: await num('SELECT COUNT(*) n FROM visitors WHERE school_id = ? AND date = ?', sid, t), tone: 'primary', icon: 'visitor' },
        { label: 'Open enquiries', value: await num(`SELECT COUNT(*) n FROM enquiries WHERE school_id = ? AND ${OPEN_ENQUIRY}`, sid), tone: 'neutral', icon: 'enquiry' },
        { label: 'Follow-ups due', value: await num(`SELECT COUNT(*) n FROM enquiries WHERE school_id = ? AND follow_up_date <= ? AND ${OPEN_ENQUIRY}`, sid, t), tone: 'warning', icon: 'alert' },
        { label: 'Open complaints', value: await num("SELECT COUNT(*) n FROM complaints WHERE school_id = ? AND status <> 'Resolved'", sid), tone: 'danger', icon: 'inbox' },
      ];
      out.lists.followUps = await all(`SELECT id, student_name, father_name, phone, class_sought, follow_up_date, status FROM enquiries WHERE school_id = ? AND ${OPEN_ENQUIRY} ORDER BY follow_up_date LIMIT 8`, sid);
    } else if (u.role === 'transport') {
      out.cards = [
        { label: 'Vehicles', value: await num('SELECT COUNT(*) n FROM vehicles WHERE school_id = ?', sid), hint: `${await num("SELECT COUNT(*) n FROM vehicles WHERE school_id = ? AND status = 'In Workshop'", sid)} in workshop`, tone: 'primary', icon: 'bus' },
        { label: 'Routes', value: await num('SELECT COUNT(*) n FROM routes WHERE school_id = ?', sid), tone: 'neutral', icon: 'route' },
        { label: 'Students using transport', value: await num("SELECT COUNT(*) n FROM students WHERE school_id = ? AND route_id IS NOT NULL AND status = 'Active'", sid), tone: 'success', icon: 'students' },
      ];
      out.lists.routes = await all(`SELECT r.name AS label, COUNT(s.id) AS value, v.capacity FROM routes r LEFT JOIN vehicles v ON v.id = r.vehicle_id
        LEFT JOIN students s ON s.route_id = r.id AND s.status = 'Active' WHERE r.school_id = ? GROUP BY r.id, v.id ORDER BY r.name`, sid);
    } else if (u.role === 'warden') {
      out.cards = [
        { label: 'Hostels', value: await num('SELECT COUNT(*) n FROM hostels WHERE school_id = ?', sid), tone: 'primary', icon: 'hostel' },
        { label: 'Beds', value: await num('SELECT COALESCE(SUM(capacity),0) n FROM hostel_rooms WHERE school_id = ?', sid), tone: 'neutral', icon: 'hostel' },
        { label: 'Residents', value: await num("SELECT COUNT(*) n FROM students WHERE school_id = ? AND room_id IS NOT NULL AND status = 'Active'", sid), tone: 'success', icon: 'students' },
      ];
      out.lists.rooms = await all(`SELECT h.name || ' – ' || r.room_no AS label, COUNT(s.id) AS value, r.capacity FROM hostel_rooms r JOIN hostels h ON h.id = r.hostel_id
        LEFT JOIN students s ON s.room_id = r.id AND s.status = 'Active' WHERE r.school_id = ? GROUP BY r.id, h.id ORDER BY h.name, r.room_no`, sid);
    }
    return out;
  }
}
