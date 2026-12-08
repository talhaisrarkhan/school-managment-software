import { Injectable } from '@nestjs/common';
import { DatabaseService, type Row } from '../../database/database.service.js';
import { AccessService } from '../access/access.service.js';
import { bad, forbidden, notFound } from '../../common/errors.js';
import { FINANCE, isFamily, type AuthUser } from '../../common/roles.js';
import { isDate, isMonth, monthName, today } from '../../common/utils/dates.js';
import { int, round } from '../../common/utils/numbers.js';
import { OVERDUE_SQL, PAYMENT_METHODS } from './fees.constants.js';

type Q = Record<string, string | undefined>;

export interface GenerateChallansInput { month: string; due_date?: string; class_id?: unknown; section_id?: unknown; student_id?: unknown }
export interface PaymentInput { amount?: number | null; method?: string; reference?: string | null; paid_on?: string; waive_fine?: boolean }

const INVOICE_LIST_SQL = `SELECT i.*, ROUND(i.net - i.paid, 2) AS balance, s.name AS student, s.admission_no, s.roll_no, s.father_name,
  c.name || ' – ' || sec.name AS class_section, p.father_phone
  FROM fee_invoices i JOIN students s ON s.id = i.student_id
  LEFT JOIN sections sec ON sec.id = s.section_id LEFT JOIN classes c ON c.id = sec.class_id
  LEFT JOIN parents p ON p.id = s.parent_id`;

@Injectable()
export class FeesService {
  constructor(private readonly db: DatabaseService, private readonly access: AccessService) {}

  async lateFineFor(inv: Row, schoolId: number): Promise<number> {
    const flat = Number(await this.db.getSetting('late_fee', '0', schoolId)) || 0;
    const capPct = Number(await this.db.getSetting('late_fee_cap_percent', '10', schoolId)) || 0;
    const base = Math.max(inv.gross - inv.concession, 0);
    return round(capPct > 0 ? Math.min(flat, (base * capPct) / 100) : flat);
  }

  private async consumerNo(challanNo: string, schoolId: number) {
    const prefix = await this.db.getSetting('kuickpay_prefix', '', schoolId);
    return prefix ? `${prefix}${challanNo.replace(/\D/g, '')}` : '';
  }

  private async defaultDueDate(month: string, schoolId: number) {
    return `${month}-${String(await this.db.getSetting('fee_due_day', '10', schoolId)).padStart(2, '0')}`;
  }

  async generateChallans({ month, due_date, class_id, section_id, student_id }: GenerateChallansInput, user: AuthUser) {
    const sid = this.access.schoolId(user);
    const { all, get, run, insert } = this.db;
    if (!isMonth(month)) throw bad('Choose the fee month.');
    const due = due_date || await this.defaultDueDate(month, sid);
    if (!isDate(due)) throw bad('Invalid due date.');
    const monthNo = Number(month.slice(5, 7));
    let where = "s.school_id = ? AND s.status = 'Active'";
    const params: unknown[] = [sid];
    if (int(student_id)) { where += ' AND s.id = ?'; params.push(int(student_id)); }
    else if (int(section_id)) { where += ' AND s.section_id = ?'; params.push(int(section_id)); }
    else if (int(class_id)) { where += ' AND sec.class_id = ?'; params.push(int(class_id)); }
    const students = await all(`SELECT s.*, sec.class_id FROM students s JOIN sections sec ON sec.id = s.section_id WHERE ${where}`, ...params);
    const structures = await all('SELECT fs.*, fh.name, fh.frequency, fh.concession_applies FROM fee_structures fs JOIN fee_heads fh ON fh.id = fs.fee_head_id WHERE fs.school_id = ?', sid);
    const transportHead = (await get("SELECT id FROM fee_heads WHERE school_id = ? AND name = 'Transport Fee'", sid))?.id ?? null;
    const hostelHead = (await get("SELECT id FROM fee_heads WHERE school_id = ? AND name = 'Hostel Fee'", sid))?.id ?? null;
    const issueDate = month < today().slice(0, 7) ? `${month}-01` : today();

    return await this.db.tx(async () => {
      let created = 0; let skipped = 0; let total = 0;
      for (const s of students) {
        if (await get('SELECT 1 FROM fee_invoices WHERE student_id = ? AND month = ?', s.id, month)) { skipped++; continue; }
        if ((s.admission_date || '').slice(0, 7) > month) { skipped++; continue; }
        const items: { head: number | null; label: string; amount: number; concession: number }[] = [];
        for (const fs of structures.filter((x) => x.class_id === s.class_id)) {
          const charge = fs.frequency === 'Monthly'
            || (fs.frequency === 'Annual' && fs.due_month === monthNo)
            || (fs.frequency === 'One-time' && (s.admission_date || '').slice(0, 7) === month);
          if (charge && fs.amount > 0) items.push({ head: fs.fee_head_id, label: fs.name, amount: fs.amount, concession: fs.concession_applies });
        }
        if (s.route_id) {
          const r = await get('SELECT name, monthly_fare FROM routes WHERE id = ? AND school_id = ?', s.route_id, sid);
          if (r?.monthly_fare) items.push({ head: transportHead, label: `Transport Fee (${r.name})`, amount: r.monthly_fare, concession: 0 });
        }
        if (s.room_id) {
          const r = await get('SELECT monthly_fee FROM hostel_rooms WHERE id = ? AND school_id = ?', s.room_id, sid);
          if (r?.monthly_fee) items.push({ head: hostelHead, label: 'Hostel Fee', amount: r.monthly_fee, concession: 0 });
        }
        const gross = round(items.reduce((a, i) => a + i.amount, 0));
        const concession = round(items.filter((i) => i.concession).reduce((a, i) => a + i.amount, 0) * (s.concession_percent || 0) / 100);
        const previous = await all("SELECT id, net, paid FROM fee_invoices WHERE student_id = ? AND school_id = ? AND status IN ('Unpaid','Partial') AND month < ?", s.id, sid, month);
        const arrears = round(previous.reduce((a, p) => a + (p.net - p.paid), 0));
        if (gross === 0 && arrears === 0) { skipped++; continue; }
        const net = round(gross - concession + arrears);
        const challan = `${month.replace('-', '').slice(2)}${String(s.id).padStart(5, '0')}`;
        const invId = await insert('fee_invoices', {
          school_id: sid, challan_no: challan, student_id: s.id, month, issue_date: issueDate, due_date: due,
          gross, concession, arrears, net, status: net <= 0 ? 'Paid' : 'Unpaid',
        });
        const addItem = (head: number | null, label: string, amount: number) => insert('fee_invoice_items', { invoice_id: invId, fee_head_id: head, label, amount });
        for (const i of items) await addItem(i.head, i.label, i.amount);
        if (concession) await addItem(null, `Concession ${s.concession_percent}%${s.concession_reason ? ` (${s.concession_reason})` : ''}`, -concession);
        if (arrears) {
          await addItem(null, 'Arrears (previous dues)', arrears);
          for (const p of previous) await run("UPDATE fee_invoices SET status = 'Carried Forward', carried_to = ? WHERE id = ? AND school_id = ?", invId, p.id, sid);
        }
        created++; total += net;
      }
      await this.db.audit(user, 'generate-challans', 'fee_invoices', null, { month, created, skipped });
      return { created, skipped, total: round(total) };
    });
  }

  async previewGeneration(user: AuthUser, q: Q) {
    const sid = this.access.schoolId(user);
    const month = q.month;
    if (!isMonth(month)) throw bad('Choose the fee month.');
    let where = "s.school_id = ? AND s.status = 'Active'";
    const params: unknown[] = [sid];
    if (int(q.section_id)) { where += ' AND s.section_id = ?'; params.push(int(q.section_id)); }
    else if (int(q.class_id)) { where += ' AND sec.class_id = ?'; params.push(int(q.class_id)); }
    const row = await this.db.get(`SELECT COUNT(*) AS students,
        COALESCE(SUM((EXISTS (SELECT 1 FROM fee_invoices i WHERE i.student_id = s.id AND i.month = ?))::int), 0) AS already,
        COALESCE(SUM((substr(COALESCE(s.admission_date, ''), 1, 7) > ?)::int), 0) AS not_admitted,
        COALESCE(SUM((NOT EXISTS (SELECT 1 FROM fee_invoices i WHERE i.student_id = s.id AND i.month = ?) AND substr(COALESCE(s.admission_date, ''), 1, 7) <= ?)::int), 0) AS eligible
      FROM students s JOIN sections sec ON sec.id = s.section_id WHERE ${where}`, month, month, month, month, ...params);
    return { month, due_date: await this.defaultDueDate(month, sid), ...row };
  }

  async listInvoices(user: AuthUser, q: Q) {
    const sid = this.access.schoolId(user);
    const parts = ['i.school_id = ?']; const params: unknown[] = [sid];
    if (isMonth(q.month)) { parts.push('i.month = ?'); params.push(q.month); }
    if (q.status) { parts.push('i.status = ?'); params.push(q.status); }
    if (int(q.class_id)) { parts.push('sec.class_id = ?'); params.push(int(q.class_id)); }
    if (int(q.section_id)) { parts.push('s.section_id = ?'); params.push(int(q.section_id)); }
    if (int(q.student_id)) { parts.push('i.student_id = ?'); params.push(int(q.student_id)); }
    const search = String(q.q || '').trim();
    if (search) {
      parts.push('(s.name ILIKE ? OR s.admission_no ILIKE ? OR i.challan_no ILIKE ? OR s.father_name ILIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }
    const where = parts.join(' AND ');
    const pageSize = Math.min(int(q.pageSize, 50)!, 2000);
    const page = Math.max(int(q.page, 1)!, 1);
    const base = 'FROM fee_invoices i JOIN students s ON s.id = i.student_id LEFT JOIN sections sec ON sec.id = s.section_id';
    const totals = await this.db.get(`SELECT COUNT(*) n, COALESCE(SUM(i.net),0) net, COALESCE(SUM(i.paid),0) paid ${base} WHERE ${where} AND i.status NOT IN ('Cancelled','Carried Forward')`, ...params);
    const total = await this.db.num(`SELECT COUNT(*) n ${base} WHERE ${where}`, ...params);
    const rows = await this.db.all(`${INVOICE_LIST_SQL} WHERE ${where} ORDER BY i.month DESC, c.sort_order, sec.name, to_int(s.roll_no) LIMIT ? OFFSET ?`, ...params, pageSize, (page - 1) * pageSize);
    return { rows, total, page, pageSize, totals };
  }

  async invoiceDetail(user: AuthUser, id: number) {
    const sid = this.access.schoolId(user);
    const { get, all } = this.db;
    const inv = await get(`${INVOICE_LIST_SQL} WHERE i.id = ? AND i.school_id = ?`, id, sid);
    if (!inv) throw notFound('Challan not found.');
    const items = await all('SELECT label, amount FROM fee_invoice_items WHERE invoice_id = ? ORDER BY amount < 0, id', id);
    const payments = await all('SELECT p.receipt_no, p.amount, p.method, p.reference, p.paid_on, u.full_name AS received_by FROM fee_payments p LEFT JOIN users u ON u.id = p.received_by WHERE p.invoice_id = ? AND p.school_id = ? ORDER BY p.id', id, sid);
    const fineAfterDue = inv.fine > 0 || ['Paid', 'Cancelled'].includes(inv.status) ? 0 : await this.lateFineFor(inv, sid);
    return {
      invoice: {
        ...inv, month_name: monthName(inv.month), consumer_no: await this.consumerNo(inv.challan_no, sid),
        payable_by_due: round(inv.net - inv.paid), payable_after_due: round(inv.net - inv.paid + fineAfterDue), late_fine: fineAfterDue,
      },
      items, payments, school: { ...await this.access.schoolInfo(sid), kuickpay_prefix: await this.db.getSetting('kuickpay_prefix', '', sid) },
    };
  }

  async invoiceFor(user: AuthUser, id: number) {
    const sid = this.access.schoolId(user);
    const inv = await this.db.get('SELECT student_id FROM fee_invoices WHERE id = ? AND school_id = ?', id, sid);
    if (!inv) throw notFound('Challan not found.');
    if (!FINANCE.includes(user.role)) {
      if (!isFamily(user)) throw forbidden();
      await this.access.assertStudentAccess(user, inv.student_id);
    }
    return await this.invoiceDetail(user, id);
  }

  async recordPayment(invoiceId: number, { amount, method = 'Cash', reference, paid_on, waive_fine }: PaymentInput, user: AuthUser) {
    const sid = this.access.schoolId(user);
    const { get, run } = this.db;
    const date = paid_on || today();
    if (!isDate(date)) throw bad('Invalid payment date.');
    if (!PAYMENT_METHODS.includes(method)) throw bad('Invalid payment method.');
    return await this.db.tx(async () => {
      const inv = await get('SELECT * FROM fee_invoices WHERE id = ? AND school_id = ?', invoiceId, sid);
      if (!inv) throw notFound('Challan not found.');
      if (!['Unpaid', 'Partial'].includes(inv.status)) throw bad(`This challan is ${inv.status.toLowerCase()} and cannot accept payments.`);
      let fine = inv.fine;
      if (date > inv.due_date && inv.fine === 0 && !waive_fine) {
        fine = await this.lateFineFor(inv, sid);
        if (fine > 0) {
          await run('UPDATE fee_invoices SET fine = ?, net = net + ? WHERE id = ? AND school_id = ?', fine, fine, invoiceId, sid);
          await run("INSERT INTO fee_invoice_items (invoice_id, fee_head_id, label, amount) VALUES (?, (SELECT id FROM fee_heads WHERE school_id = ? AND name = 'Late Payment Fine'), ?, ?)", invoiceId, sid, 'Late payment fine', fine);
        }
      }
      const fresh = await get('SELECT * FROM fee_invoices WHERE id = ? AND school_id = ?', invoiceId, sid);
      const balance = round(fresh.net - fresh.paid);
      const amt = round(amount ?? balance);
      if (!(amt > 0)) throw bad('Enter the amount received.');
      if (amt > balance) throw bad(`Amount is more than the balance of Rs ${balance.toLocaleString()}.`);
      const seq = await this.db.num('SELECT COUNT(*) n FROM fee_payments WHERE school_id = ?', sid) + 1;
      const receipt = `RCP-${String(seq).padStart(6, '0')}`;
      await this.db.insert('fee_payments', { school_id: sid, receipt_no: receipt, invoice_id: invoiceId, amount: amt, method, reference: reference || null, paid_on: date, received_by: user.id });
      const paid = round(fresh.paid + amt);
      await run('UPDATE fee_invoices SET paid = ?, status = ? WHERE id = ? AND school_id = ?', paid, paid >= fresh.net ? 'Paid' : 'Partial', invoiceId, sid);
      await this.db.audit(user, 'collect-fee', 'fee_invoices', invoiceId, { receipt, amount: amt, method });
      return { receipt_no: receipt, amount: amt, fine_applied: fine !== inv.fine ? fine : 0 };
    });
  }

  async cancelInvoice(user: AuthUser, id: number) {
    const sid = this.access.schoolId(user);
    await this.db.tx(async () => {
      const inv = await this.db.get('SELECT * FROM fee_invoices WHERE id = ? AND school_id = ?', id, sid);
      if (!inv) throw notFound();
      if (inv.paid > 0) throw bad('A challan with payments cannot be cancelled.');
      if (inv.status !== 'Unpaid') throw bad(`A ${inv.status.toLowerCase()} challan cannot be cancelled.`);
      await this.db.run("UPDATE fee_invoices SET status = 'Cancelled' WHERE id = ? AND school_id = ?", id, sid);
      await this.db.run("UPDATE fee_invoices SET status = CASE WHEN paid > 0 THEN 'Partial' ELSE 'Unpaid' END, carried_to = NULL WHERE carried_to = ? AND school_id = ?", id, sid);
      await this.db.audit(user, 'cancel-challan', 'fee_invoices', id);
    });
    return { ok: true };
  }

  async receipt(user: AuthUser, receiptNo: string) {
    const sid = this.access.schoolId(user);
    const p = await this.db.get('SELECT p.*, u.full_name AS received_by_name FROM fee_payments p LEFT JOIN users u ON u.id = p.received_by WHERE p.receipt_no = ? AND p.school_id = ?', receiptNo, sid);
    if (!p) throw notFound('Receipt not found.');
    const inv = await this.db.get('SELECT student_id FROM fee_invoices WHERE id = ? AND school_id = ?', p.invoice_id, sid);
    if (!FINANCE.includes(user.role)) await this.access.assertStudentAccess(user, inv.student_id);
    return { payment: p, ...await this.invoiceDetail(user, p.invoice_id) };
  }

  async defaulters(user: AuthUser, q: Q) {
    const sid = this.access.schoolId(user);
    const params: unknown[] = [today(), sid];
    let extra = '';
    if (int(q.class_id)) { extra = ' AND sec.class_id = ?'; params.push(int(q.class_id)); }
    const rows = await this.db.all(`SELECT * FROM (SELECT s.id, s.name, s.admission_no, s.roll_no, s.father_name, c.name || ' – ' || sec.name AS class_section,
        COALESCE(p.father_phone, s.phone) AS phone, COUNT(i.id) AS challans, ROUND(SUM(${OVERDUE_SQL}), 2) AS overdue,
        ROUND(SUM(i.net - i.paid), 2) AS balance, MIN(i.due_date) AS oldest_due, MAX(i.id) AS latest_invoice_id
      FROM fee_invoices i JOIN students s ON s.id = i.student_id LEFT JOIN sections sec ON sec.id = s.section_id
      LEFT JOIN classes c ON c.id = sec.class_id LEFT JOIN parents p ON p.id = s.parent_id
      WHERE i.school_id = ? AND i.status IN ('Unpaid','Partial') ${extra}
      GROUP BY s.id, c.id, sec.id, p.id) d WHERE overdue > 0 ORDER BY overdue DESC`, ...params);
    return { rows, total: round(rows.reduce((a, r) => a + r.overdue, 0)) };
  }

  async remindDefaulters(user: AuthUser, classIdInput: unknown) {
    const sid = this.access.schoolId(user);
    const school = await this.db.getSetting('sms_signature', (await this.access.schoolInfo(sid)).school_short || 'School', sid);
    const classId = int(classIdInput);
    const rows = await this.db.all(`SELECT * FROM (SELECT s.name, COALESCE(p.father_phone, s.phone) AS phone, p.father_name, ROUND(SUM(${OVERDUE_SQL})) AS balance
      FROM fee_invoices i JOIN students s ON s.id = i.student_id LEFT JOIN parents p ON p.id = s.parent_id
      LEFT JOIN sections sec ON sec.id = s.section_id
      WHERE i.school_id = ? AND i.status IN ('Unpaid','Partial') ${classId ? 'AND sec.class_id = ?' : ''} GROUP BY s.id, p.id) d WHERE balance > 0`, today(), sid, ...(classId ? [classId] : []));
    const sent = await this.db.tx(async () => {
      let c = 0;
      for (const r of rows) {
        if (!r.phone) continue;
        await this.db.insert('sms_log', {
          school_id: sid, recipient: r.father_name || r.name, phone: r.phone, category: 'Fee Reminder', sent_by: user.id,
          message: `Dear Parent, fee dues of Rs ${Number(r.balance).toLocaleString()} for ${r.name} are outstanding. Kindly clear them at the earliest to avoid late fine. - ${school}`,
        });
        c++;
      }
      await this.db.audit(user, 'fee-reminders', 'sms_log', null, { count: c, class_id: classId || null });
      return c;
    });
    return { sent };
  }

  async collection(user: AuthUser, q: Q) {
    const sid = this.access.schoolId(user);
    const from = isDate(q.from) ? q.from : today();
    const to = isDate(q.to) ? q.to : from;
    const { all } = this.db;
    const rows = await all(`SELECT p.receipt_no, p.amount, p.method, p.reference, p.paid_on, i.challan_no, i.month, s.name AS student, s.admission_no,
        c.name || ' – ' || sec.name AS class_section, u.full_name AS received_by
      FROM fee_payments p JOIN fee_invoices i ON i.id = p.invoice_id JOIN students s ON s.id = i.student_id
      LEFT JOIN sections sec ON sec.id = s.section_id LEFT JOIN classes c ON c.id = sec.class_id LEFT JOIN users u ON u.id = p.received_by
      WHERE p.school_id = ? AND p.paid_on BETWEEN ? AND ? ORDER BY p.paid_on, p.id`, sid, from, to);
    const byMethod = await all('SELECT method, COUNT(*) count, ROUND(SUM(amount), 2) amount FROM fee_payments WHERE school_id = ? AND paid_on BETWEEN ? AND ? GROUP BY method ORDER BY amount DESC', sid, from, to);
    const byDay = await all('SELECT paid_on AS day, ROUND(SUM(amount), 2) amount, COUNT(*) count FROM fee_payments WHERE school_id = ? AND paid_on BETWEEN ? AND ? GROUP BY paid_on ORDER BY paid_on', sid, from, to);
    return { from, to, rows, byMethod, byDay, total: round(rows.reduce((a, r) => a + r.amount, 0)) };
  }

  async summary(user: AuthUser, q: Q) {
    const sid = this.access.schoolId(user);
    const month = isMonth(q.month) ? q.month : today().slice(0, 7);
    const byClass = await this.db.all(`SELECT c.name AS class, COUNT(i.id) challans, ROUND(SUM(i.net), 2) billed, ROUND(SUM(i.paid), 2) collected,
        ROUND(SUM(i.net - i.paid), 2) balance, SUM((i.status = 'Paid')::int) paid_count
      FROM fee_invoices i JOIN students s ON s.id = i.student_id JOIN sections sec ON sec.id = s.section_id JOIN classes c ON c.id = sec.class_id
      WHERE i.school_id = ? AND i.month = ? AND i.status NOT IN ('Cancelled','Carried Forward') GROUP BY c.id ORDER BY c.sort_order`, sid, month);
    return { month, byClass };
  }
}
