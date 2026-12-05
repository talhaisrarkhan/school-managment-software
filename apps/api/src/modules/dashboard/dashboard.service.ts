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

/** Role-specific home screen: stat cards, chart series and short lists. */
@Injectable()
export class DashboardService {
  constructor(private readonly db: DatabaseService, private readonly access: AccessService) {}

  private collectionSeries(months = 6) {
    return lastMonths(months).map((m) => ({
      label: monthLabel(m),
      value: this.db.num('SELECT COALESCE(SUM(amount),0) n FROM fee_payments WHERE substr(paid_on,1,7) = ?', m),
      value2: this.db.num('SELECT COALESCE(SUM(amount),0) n FROM expenses WHERE substr(date,1,7) = ?', m),
    }));
  }

  private attendanceTrend(days = 7, sectionIds: number[] | null = null) {
    const out: { label: string; value: number }[] = [];
    const filter = sectionIds ? `AND section_id IN (${sectionIds.join(',') || 0})` : '';
    for (let i = days - 1; i >= 0; i--) {
      const d = addDays(today(), -i);
      const row = this.db.get(`SELECT COUNT(*) total, SUM(status IN ('P','Lt')) present FROM student_attendance WHERE date = ? ${filter}`, d);
      if (row.total) out.push({ label: `${WEEKDAYS[new Date(`${d}T00:00:00`).getDay()]} ${d.slice(8)}`, value: Math.round((row.present / row.total) * 100) });
    }
    return out;
  }

  private noticesFor(role: Role) {
    const aud = role === 'student' ? ['All', 'Students'] : role === 'parent' ? ['All', 'Parents']
      : role === 'teacher' ? ['All', 'Staff', 'Teachers'] : ['All', 'Staff', 'Teachers', 'Students', 'Parents'];
    return this.db.all(`SELECT id, title, body, audience, publish_date, is_pinned FROM notices
       WHERE audience IN (${aud.map(() => '?').join(',')}) AND publish_date <= ? AND (expires_on IS NULL OR expires_on >= ?)
       ORDER BY is_pinned DESC, publish_date DESC LIMIT 5`, ...aud, today(), today());
  }

  private feeMonth(m: string) {
    const row = this.db.get("SELECT COALESCE(SUM(net),0) invoiced, COALESCE(SUM(paid),0) paid FROM fee_invoices WHERE month = ? AND status <> 'Cancelled'", m);
    return { ...row, outstanding: this.db.num("SELECT COALESCE(SUM(net - paid),0) n FROM fee_invoices WHERE status IN ('Unpaid','Partial')") };
  }

  private defaulterCount() {
    return this.db.num(`SELECT COUNT(*) n FROM (SELECT i.student_id FROM fee_invoices i WHERE i.status IN ('Unpaid','Partial') GROUP BY i.student_id HAVING SUM(${OVERDUE_SQL}) > 0)`, today());
  }

  private recentPayments(limit: number) {
    return this.db.all(`SELECT p.receipt_no, p.amount, p.method, p.paid_on, st.name AS student, i.month FROM fee_payments p
      JOIN fee_invoices i ON i.id = p.invoice_id JOIN students st ON st.id = i.student_id ORDER BY p.id DESC LIMIT ?`, limit);
  }

  forUser(u: AuthUser) {
    const { num, get, all } = this.db;
    const t = today();
    const m = thisMonth();
    const out: { role: Role; cards: Card[]; series: Record<string, unknown>; lists: Record<string, Row[]>; events: Row[]; notices: Row[] } = {
      role: u.role, cards: [], series: {}, lists: {},
      events: all('SELECT id, title, type, start_date, end_date FROM events WHERE COALESCE(end_date, start_date) >= ? ORDER BY start_date LIMIT 6', t),
      notices: this.noticesFor(u.role),
    };

    if (MANAGEMENT.includes(u.role)) {
      const students = num("SELECT COUNT(*) n FROM students WHERE status = 'Active'");
      const girls = num("SELECT COUNT(*) n FROM students WHERE status = 'Active' AND gender = 'Female'");
      const staff = num("SELECT COUNT(*) n FROM staff WHERE status IN ('Active','On Leave')");
      const teachers = num("SELECT COUNT(*) n FROM staff WHERE status IN ('Active','On Leave') AND staff_type = 'Teaching'");
      const att = get("SELECT COUNT(*) total, SUM(status IN ('P','Lt')) present FROM student_attendance WHERE date = ?", t);
      const satt = get("SELECT COUNT(*) total, SUM(status IN ('P','Lt')) present FROM staff_attendance WHERE date = ?", t);
      const fee = this.feeMonth(m);
      out.cards = [
        { label: 'Active students', value: students.toLocaleString(), hint: `${students - girls} boys · ${girls} girls`, tone: 'primary', icon: 'students' },
        { label: 'Staff', value: staff, hint: `${teachers} teaching · ${staff - teachers} support`, tone: 'neutral', icon: 'staff' },
        { label: "Today's attendance", value: att.total ? `${Math.round((att.present / att.total) * 100)}%` : '—', hint: att.total ? `${att.present} of ${att.total} present` : 'Not marked yet', tone: 'success', icon: 'attendance' },
        { label: 'Staff present today', value: satt.total ? `${satt.present}/${satt.total}` : '—', hint: satt.total ? 'Marked today' : 'Not marked yet', tone: 'neutral', icon: 'staff' },
        { label: `Fee collected (${monthLabel(m)})`, value: pkr(fee.paid), hint: `of ${pkr(fee.invoiced)} billed`, tone: 'success', icon: 'fees' },
        { label: 'Outstanding dues', value: pkr(fee.outstanding), hint: `${this.defaulterCount()} defaulters`, tone: 'danger', icon: 'alert' },
        { label: 'New enquiries', value: num(`SELECT COUNT(*) n FROM enquiries WHERE ${OPEN_ENQUIRY}`), hint: 'Open admission leads', tone: 'neutral', icon: 'enquiry' },
        { label: 'Pending approvals', value: num("SELECT COUNT(*) n FROM leave_requests WHERE status = 'Pending'") + num("SELECT COUNT(*) n FROM complaints WHERE status <> 'Resolved'"), hint: 'Leaves + open complaints', tone: 'warning', icon: 'inbox' },
      ];
      out.series.collection = this.collectionSeries(6);
      out.series.attendance = this.attendanceTrend(7);
      out.lists.strength = all(`SELECT c.name AS label, COUNT(s.id) AS value FROM classes c LEFT JOIN sections sec ON sec.class_id = c.id
        LEFT JOIN students s ON s.section_id = sec.id AND s.status = 'Active' GROUP BY c.id ORDER BY c.sort_order`);
      out.lists.recentPayments = this.recentPayments(6);
      out.lists.pendingLeaves = all("SELECT id, applicant_name, applicant_type, leave_type, from_date, to_date FROM leave_requests WHERE status = 'Pending' ORDER BY created_at LIMIT 5");
    } else if (u.role === 'teacher') {
      const ids = this.access.teacherSectionIds(u.staff_id);
      const list = ids.join(',') || '0';
      const dayName = WEEKDAYS[new Date().getDay()];
      out.lists.mySections = all(`SELECT sec.id, c.name || ' – ' || sec.name AS label, sec.class_teacher_id = ? AS is_class_teacher,
          (SELECT COUNT(*) FROM students s WHERE s.section_id = sec.id AND s.status = 'Active') AS strength,
          (SELECT COUNT(*) FROM student_attendance a WHERE a.section_id = sec.id AND a.date = ?) AS marked_today
        FROM sections sec JOIN classes c ON c.id = sec.class_id WHERE sec.id IN (${list}) ORDER BY c.sort_order, sec.name`, u.staff_id, t);
      out.lists.todayPeriods = all(`SELECT tt.period, tt.start_time, tt.end_time, tt.room, sub.name AS subject, c.name || ' – ' || sec.name AS section
        FROM timetable tt JOIN sections sec ON sec.id = tt.section_id JOIN classes c ON c.id = sec.class_id
        LEFT JOIN subjects sub ON sub.id = tt.subject_id WHERE tt.teacher_id = ? AND tt.day = ? ORDER BY tt.period`, u.staff_id, dayName);
      out.cards = [
        { label: 'My classes', value: out.lists.mySections.length, hint: `${out.lists.mySections.reduce((a, s) => a + s.strength, 0)} students`, tone: 'primary', icon: 'classes' },
        { label: 'Periods today', value: out.lists.todayPeriods.length, hint: dayName === 'Sun' ? 'Sunday – no classes' : dayName, tone: 'neutral', icon: 'timetable' },
        { label: 'Homework posted (7 days)', value: num('SELECT COUNT(*) n FROM homework WHERE teacher_id = ? AND date >= ?', u.staff_id, addDays(t, -7)), hint: 'Diary entries', tone: 'neutral', icon: 'homework' },
        { label: 'Attendance to mark', value: out.lists.mySections.filter((s) => s.is_class_teacher && !s.marked_today).length, hint: 'Class-teacher sections', tone: 'warning', icon: 'attendance' },
      ];
      out.series.attendance = this.attendanceTrend(7, ids);
    } else if (u.role === 'accountant') {
      const fee = this.feeMonth(m);
      out.cards = [
        { label: `Billed (${monthLabel(m)})`, value: pkr(fee.invoiced), tone: 'primary', icon: 'fees' },
        { label: `Collected (${monthLabel(m)})`, value: pkr(fee.paid), tone: 'success', icon: 'fees' },
        { label: "Today's collection", value: pkr(num('SELECT COALESCE(SUM(amount),0) n FROM fee_payments WHERE paid_on = ?', t)), tone: 'success', icon: 'cash' },
        { label: 'Total outstanding', value: pkr(fee.outstanding), hint: `${this.defaulterCount()} defaulters`, tone: 'danger', icon: 'alert' },
        { label: `Expenses (${monthLabel(m)})`, value: pkr(num('SELECT COALESCE(SUM(amount),0) n FROM expenses WHERE substr(date,1,7) = ?', m)), tone: 'neutral', icon: 'expense' },
        { label: 'Salaries unpaid', value: num("SELECT COUNT(*) n FROM payroll WHERE status = 'Unpaid'"), hint: 'Payroll slips', tone: 'warning', icon: 'staff' },
      ];
      out.series.collection = this.collectionSeries(6);
      out.lists.recentPayments = this.recentPayments(8);
    } else if (u.role === 'librarian') {
      out.cards = [
        { label: 'Titles', value: num('SELECT COUNT(*) n FROM books'), hint: `${num('SELECT COALESCE(SUM(copies),0) n FROM books')} copies`, tone: 'primary', icon: 'library' },
        { label: 'Issued now', value: num("SELECT COUNT(*) n FROM book_issues WHERE status = 'Issued'"), tone: 'neutral', icon: 'library' },
        { label: 'Overdue', value: num("SELECT COUNT(*) n FROM book_issues WHERE status = 'Issued' AND due_date < ?", t), tone: 'danger', icon: 'alert' },
        { label: 'Fines collected', value: pkr(num('SELECT COALESCE(SUM(fine),0) n FROM book_issues')), tone: 'success', icon: 'cash' },
      ];
      out.lists.overdue = all(`SELECT bi.id, b.title, COALESCE(s.name, st.name) AS borrower, bi.due_date FROM book_issues bi JOIN books b ON b.id = bi.book_id
        LEFT JOIN students s ON s.id = bi.student_id LEFT JOIN staff st ON st.id = bi.staff_id WHERE bi.status = 'Issued' AND bi.due_date < ? ORDER BY bi.due_date LIMIT 8`, t);
    } else if (u.role === 'receptionist') {
      out.cards = [
        { label: "Today's visitors", value: num('SELECT COUNT(*) n FROM visitors WHERE date = ?', t), tone: 'primary', icon: 'visitor' },
        { label: 'Open enquiries', value: num(`SELECT COUNT(*) n FROM enquiries WHERE ${OPEN_ENQUIRY}`), tone: 'neutral', icon: 'enquiry' },
        { label: 'Follow-ups due', value: num(`SELECT COUNT(*) n FROM enquiries WHERE follow_up_date <= ? AND ${OPEN_ENQUIRY}`, t), tone: 'warning', icon: 'alert' },
        { label: 'Open complaints', value: num("SELECT COUNT(*) n FROM complaints WHERE status <> 'Resolved'"), tone: 'danger', icon: 'inbox' },
      ];
      out.lists.followUps = all(`SELECT id, student_name, father_name, phone, class_sought, follow_up_date, status FROM enquiries WHERE ${OPEN_ENQUIRY} ORDER BY follow_up_date LIMIT 8`);
    } else if (u.role === 'transport') {
      out.cards = [
        { label: 'Vehicles', value: num('SELECT COUNT(*) n FROM vehicles'), hint: `${num("SELECT COUNT(*) n FROM vehicles WHERE status = 'In Workshop'")} in workshop`, tone: 'primary', icon: 'bus' },
        { label: 'Routes', value: num('SELECT COUNT(*) n FROM routes'), tone: 'neutral', icon: 'route' },
        { label: 'Students using transport', value: num("SELECT COUNT(*) n FROM students WHERE route_id IS NOT NULL AND status = 'Active'"), tone: 'success', icon: 'students' },
      ];
      out.lists.routes = all(`SELECT r.name AS label, COUNT(s.id) AS value, v.capacity FROM routes r LEFT JOIN vehicles v ON v.id = r.vehicle_id
        LEFT JOIN students s ON s.route_id = r.id AND s.status = 'Active' GROUP BY r.id ORDER BY r.name`);
    } else if (u.role === 'warden') {
      out.cards = [
        { label: 'Hostels', value: num('SELECT COUNT(*) n FROM hostels'), tone: 'primary', icon: 'hostel' },
        { label: 'Beds', value: num('SELECT COALESCE(SUM(capacity),0) n FROM hostel_rooms'), tone: 'neutral', icon: 'hostel' },
        { label: 'Residents', value: num("SELECT COUNT(*) n FROM students WHERE room_id IS NOT NULL AND status = 'Active'"), tone: 'success', icon: 'students' },
      ];
      out.lists.rooms = all(`SELECT h.name || ' – ' || r.room_no AS label, COUNT(s.id) AS value, r.capacity FROM hostel_rooms r JOIN hostels h ON h.id = r.hostel_id
        LEFT JOIN students s ON s.room_id = r.id AND s.status = 'Active' GROUP BY r.id ORDER BY h.name, r.room_no`);
    }
    return out;
  }
}
