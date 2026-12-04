import { Router } from 'express';
import { all, get, run, tx, audit, getSetting } from '../db.js';
import { requireRole, MANAGEMENT } from '../auth.js';
import { assertStudentAccess, schoolInfo } from '../access.js';
import { bad, int, isDate, isMonth, today, round, notFound, forbidden } from '../util.js';

const router = Router();
const FIN = ['admin', 'principal', 'accountant'];
const COLLECT = ['admin', 'accountant'];
const METHODS = ['Cash', 'Bank Deposit', 'JazzCash', 'Easypaisa', '1Bill / Kuickpay', 'Cheque', 'Online Transfer'];

/** Overdue part of an open challan: everything once past due, otherwise only carried-in arrears. */
export const OVERDUE_SQL = 'CASE WHEN i.due_date < ? THEN i.net - i.paid ELSE MAX(MIN(i.arrears, i.net) - i.paid, 0) END';

const monthName = (m) => new Date(`${m}-01T00:00:00`).toLocaleString('en-US', { month: 'long', year: 'numeric' });

/** Late fine: flat amount, capped at a % of the month's own dues (regulators cap fines). */
export function lateFineFor(inv) {
  const flat = Number(getSetting('late_fee', '0')) || 0;
  const capPct = Number(getSetting('late_fee_cap_percent', '10')) || 0;
  const base = Math.max(inv.gross - inv.concession, 0);
  return round(capPct > 0 ? Math.min(flat, (base * capPct) / 100) : flat);
}

function consumerNo(challanNo) {
  const prefix = getSetting('kuickpay_prefix', '');
  return prefix ? `${prefix}${challanNo.replace(/\D/g, '')}` : '';
}

export function generateChallans({ month, due_date, class_id, section_id, student_id, user }) {
  if (!isMonth(month)) throw bad('Choose the fee month.');
  const due = due_date || `${month}-${String(getSetting('fee_due_day', '10')).padStart(2, '0')}`;
  if (!isDate(due)) throw bad('Invalid due date.');
  const monthNo = Number(month.slice(5, 7));
  let where = "s.status = 'Active'";
  const params = [];
  if (int(student_id)) { where += ' AND s.id = ?'; params.push(int(student_id)); }
  else if (int(section_id)) { where += ' AND s.section_id = ?'; params.push(int(section_id)); }
  else if (int(class_id)) { where += ' AND sec.class_id = ?'; params.push(int(class_id)); }
  const students = all(`SELECT s.*, sec.class_id FROM students s JOIN sections sec ON sec.id = s.section_id WHERE ${where}`, ...params);
  const structures = all('SELECT fs.*, fh.name, fh.frequency, fh.concession_applies FROM fee_structures fs JOIN fee_heads fh ON fh.id = fs.fee_head_id');
  const transportHead = get("SELECT id FROM fee_heads WHERE name = 'Transport Fee'")?.id ?? null;
  const hostelHead = get("SELECT id FROM fee_heads WHERE name = 'Hostel Fee'")?.id ?? null;
  const issueDate = month < today().slice(0, 7) ? `${month}-01` : today();

  return tx(() => {
    let created = 0; let skipped = 0; let total = 0;
    for (const s of students) {
      if (get('SELECT 1 FROM fee_invoices WHERE student_id = ? AND month = ?', s.id, month)) { skipped++; continue; }
      if ((s.admission_date || '').slice(0, 7) > month) { skipped++; continue; } // not yet admitted that month
      const items = [];
      for (const fs of structures.filter((x) => x.class_id === s.class_id)) {
        const charge = fs.frequency === 'Monthly'
          || (fs.frequency === 'Annual' && fs.due_month === monthNo)
          || (fs.frequency === 'One-time' && (s.admission_date || '').slice(0, 7) === month);
        if (charge && fs.amount > 0) items.push({ head: fs.fee_head_id, label: fs.name, amount: fs.amount, concession: fs.concession_applies });
      }
      if (s.route_id) {
        const r = get('SELECT name, monthly_fare FROM routes WHERE id = ?', s.route_id);
        if (r?.monthly_fare) items.push({ head: transportHead, label: `Transport Fee (${r.name})`, amount: r.monthly_fare, concession: 0 });
      }
      if (s.room_id) {
        const r = get('SELECT monthly_fee FROM hostel_rooms WHERE id = ?', s.room_id);
        if (r?.monthly_fee) items.push({ head: hostelHead, label: 'Hostel Fee', amount: r.monthly_fee, concession: 0 });
      }
      const gross = round(items.reduce((a, i) => a + i.amount, 0));
      const concession = round(items.filter((i) => i.concession).reduce((a, i) => a + i.amount, 0) * (s.concession_percent || 0) / 100);
      const previous = all("SELECT id, net, paid FROM fee_invoices WHERE student_id = ? AND status IN ('Unpaid','Partial') AND month < ?", s.id, month);
      const arrears = round(previous.reduce((a, p) => a + (p.net - p.paid), 0));
      if (gross === 0 && arrears === 0) { skipped++; continue; }
      const net = round(gross - concession + arrears);
      const challan = `${month.replace('-', '').slice(2)}${String(s.id).padStart(5, '0')}`;
      // A fully waived challan (e.g. 100% orphan concession) is settled on creation.
      const invId = Number(run(`INSERT INTO fee_invoices (challan_no, student_id, month, issue_date, due_date, gross, concession, arrears, net, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, challan, s.id, month, issueDate, due, gross, concession, arrears, net, net <= 0 ? 'Paid' : 'Unpaid').lastInsertRowid);
      for (const i of items) run('INSERT INTO fee_invoice_items (invoice_id, fee_head_id, label, amount) VALUES (?, ?, ?, ?)', invId, i.head, i.label, i.amount);
      if (concession) run('INSERT INTO fee_invoice_items (invoice_id, fee_head_id, label, amount) VALUES (?, NULL, ?, ?)', invId, `Concession ${s.concession_percent}%${s.concession_reason ? ` (${s.concession_reason})` : ''}`, -concession);
      if (arrears) {
        run('INSERT INTO fee_invoice_items (invoice_id, fee_head_id, label, amount) VALUES (?, NULL, ?, ?)', invId, 'Arrears (previous dues)', arrears);
        for (const p of previous) run("UPDATE fee_invoices SET status = 'Carried Forward', carried_to = ? WHERE id = ?", invId, p.id);
      }
      created++; total += net;
    }
    audit(user, 'generate-challans', 'fee_invoices', null, { month, created, skipped });
    return { created, skipped, total: round(total) };
  });
}

/**
 * Generate monthly challans. Monthly heads every month, annual heads in their
 * due month, one-time heads (admission fee) in the student's admission month,
 * plus transport fare, hostel rent, sibling/Hafiz/staff concession and arrears.
 */
router.post('/fees/generate', requireRole(COLLECT), (req, res) => {
  res.json(generateChallans({ ...(req.body || {}), user: req.user }));
});

/** How many challans a generate run would create for this month and scope (nothing is written). */
router.get('/fees/generate/preview', requireRole(COLLECT), (req, res) => {
  const month = req.query.month;
  if (!isMonth(month)) throw bad('Choose the fee month.');
  let where = "s.status = 'Active'";
  const params = [];
  if (int(req.query.section_id)) { where += ' AND s.section_id = ?'; params.push(int(req.query.section_id)); }
  else if (int(req.query.class_id)) { where += ' AND sec.class_id = ?'; params.push(int(req.query.class_id)); }
  const row = get(`SELECT COUNT(*) AS students,
      COALESCE(SUM(EXISTS (SELECT 1 FROM fee_invoices i WHERE i.student_id = s.id AND i.month = ?)), 0) AS already,
      COALESCE(SUM(substr(COALESCE(s.admission_date, ''), 1, 7) > ?), 0) AS not_admitted,
      COALESCE(SUM(NOT EXISTS (SELECT 1 FROM fee_invoices i WHERE i.student_id = s.id AND i.month = ?) AND substr(COALESCE(s.admission_date, ''), 1, 7) <= ?), 0) AS eligible
    FROM students s JOIN sections sec ON sec.id = s.section_id WHERE ${where}`, month, month, month, month, ...params);
  res.json({ month, due_date: `${month}-${String(getSetting('fee_due_day', '10')).padStart(2, '0')}`, ...row });
});

const INVOICE_LIST_SQL = `SELECT i.*, ROUND(i.net - i.paid, 2) AS balance, s.name AS student, s.admission_no, s.roll_no, s.father_name,
  c.name || ' – ' || sec.name AS class_section, p.father_phone
  FROM fee_invoices i JOIN students s ON s.id = i.student_id
  LEFT JOIN sections sec ON sec.id = s.section_id LEFT JOIN classes c ON c.id = sec.class_id
  LEFT JOIN parents p ON p.id = s.parent_id`;

router.get('/fees/invoices', requireRole(FIN), (req, res) => {
  const parts = ['1=1']; const params = [];
  if (isMonth(req.query.month)) { parts.push('i.month = ?'); params.push(req.query.month); }
  if (req.query.status) { parts.push('i.status = ?'); params.push(req.query.status); }
  if (int(req.query.class_id)) { parts.push('sec.class_id = ?'); params.push(int(req.query.class_id)); }
  if (int(req.query.section_id)) { parts.push('s.section_id = ?'); params.push(int(req.query.section_id)); }
  if (int(req.query.student_id)) { parts.push('i.student_id = ?'); params.push(int(req.query.student_id)); }
  const q = String(req.query.q || '').trim();
  if (q) { parts.push('(s.name LIKE ? OR s.admission_no LIKE ? OR i.challan_no LIKE ? OR s.father_name LIKE ?)'); params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`); }
  const where = parts.join(' AND ');
  const pageSize = Math.min(int(req.query.pageSize, 50), 2000);
  const page = Math.max(int(req.query.page, 1), 1);
  const base = 'FROM fee_invoices i JOIN students s ON s.id = i.student_id LEFT JOIN sections sec ON sec.id = s.section_id';
  const totals = get(`SELECT COUNT(*) n, COALESCE(SUM(i.net),0) net, COALESCE(SUM(i.paid),0) paid ${base} WHERE ${where} AND i.status NOT IN ('Cancelled','Carried Forward')`, ...params);
  const total = get(`SELECT COUNT(*) n ${base} WHERE ${where}`, ...params).n;
  const rows = all(`${INVOICE_LIST_SQL} WHERE ${where} ORDER BY i.month DESC, c.sort_order, sec.name, CAST(s.roll_no AS INTEGER) LIMIT ? OFFSET ?`, ...params, pageSize, (page - 1) * pageSize);
  res.json({ rows, total, page, pageSize, totals });
});

export function invoiceDetail(id) {
  const inv = get(`${INVOICE_LIST_SQL} WHERE i.id = ?`, id);
  if (!inv) throw notFound('Challan not found.');
  const items = all('SELECT label, amount FROM fee_invoice_items WHERE invoice_id = ? ORDER BY amount < 0, id', id);
  const payments = all('SELECT p.receipt_no, p.amount, p.method, p.reference, p.paid_on, u.full_name AS received_by FROM fee_payments p LEFT JOIN users u ON u.id = p.received_by WHERE p.invoice_id = ? ORDER BY p.id', id);
  const fineAfterDue = inv.fine > 0 || ['Paid', 'Cancelled'].includes(inv.status) ? 0 : lateFineFor(inv);
  return {
    invoice: { ...inv, month_name: monthName(inv.month), consumer_no: consumerNo(inv.challan_no), payable_by_due: round(inv.net - inv.paid), payable_after_due: round(inv.net - inv.paid + fineAfterDue), late_fine: fineAfterDue },
    items, payments, school: { ...schoolInfo(), kuickpay_prefix: getSetting('kuickpay_prefix', '') },
  };
}

router.get('/fees/invoices/:id', (req, res) => {
  const id = int(req.params.id);
  const inv = get('SELECT student_id FROM fee_invoices WHERE id = ?', id);
  if (!inv) throw notFound('Challan not found.');
  if (!FIN.includes(req.user.role)) {
    if (!['student', 'parent'].includes(req.user.role)) throw forbidden();
    assertStudentAccess(req.user, inv.student_id);
  }
  res.json(invoiceDetail(id));
});

export function recordPayment({ invoiceId, amount, method = 'Cash', reference, paid_on, waive_fine, user }) {
  const id = invoiceId;
  const date = paid_on || today();
  if (!isDate(date)) throw bad('Invalid payment date.');
  if (!METHODS.includes(method)) throw bad('Invalid payment method.');
  return tx(() => {
    const inv = get('SELECT * FROM fee_invoices WHERE id = ?', id);
    if (!inv) throw notFound('Challan not found.');
    if (!['Unpaid', 'Partial'].includes(inv.status)) throw bad(`This challan is ${inv.status.toLowerCase()} and cannot accept payments.`);
    let fine = inv.fine;
    if (date > inv.due_date && inv.fine === 0 && !waive_fine) {
      fine = lateFineFor(inv);
      if (fine > 0) {
        run('UPDATE fee_invoices SET fine = ?, net = net + ? WHERE id = ?', fine, fine, id);
        run("INSERT INTO fee_invoice_items (invoice_id, fee_head_id, label, amount) VALUES (?, (SELECT id FROM fee_heads WHERE name = 'Late Payment Fine'), ?, ?)", id, 'Late payment fine', fine);
      }
    }
    const fresh = get('SELECT * FROM fee_invoices WHERE id = ?', id);
    const balance = round(fresh.net - fresh.paid);
    const amt = round(amount ?? balance);
    if (!(amt > 0)) throw bad('Enter the amount received.');
    if (amt > balance) throw bad(`Amount is more than the balance of Rs ${balance.toLocaleString()}.`);
    const seq = get('SELECT COUNT(*) n FROM fee_payments').n + 1;
    const receipt = `RCP-${String(seq).padStart(6, '0')}`;
    run('INSERT INTO fee_payments (receipt_no, invoice_id, amount, method, reference, paid_on, received_by) VALUES (?, ?, ?, ?, ?, ?, ?)', receipt, id, amt, method, reference || null, date, user?.id ?? null);
    const paid = round(fresh.paid + amt);
    run('UPDATE fee_invoices SET paid = ?, status = ? WHERE id = ?', paid, paid >= fresh.net ? 'Paid' : 'Partial', id);
    audit(user, 'collect-fee', 'fee_invoices', id, { receipt, amount: amt, method });
    return { receipt_no: receipt, amount: amt, fine_applied: fine !== inv.fine ? fine : 0 };
  });
}

router.post('/fees/invoices/:id/pay', requireRole(COLLECT), (req, res) => {
  const id = int(req.params.id);
  const out = recordPayment({ ...(req.body || {}), invoiceId: id, user: req.user });
  res.json({ ...out, ...invoiceDetail(id) });
});

router.post('/fees/invoices/:id/cancel', requireRole(COLLECT), (req, res) => {
  const id = int(req.params.id);
  tx(() => {
    const inv = get('SELECT * FROM fee_invoices WHERE id = ?', id);
    if (!inv) throw notFound();
    if (inv.paid > 0) throw bad('A challan with payments cannot be cancelled.');
    if (!['Unpaid'].includes(inv.status)) throw bad(`A ${inv.status.toLowerCase()} challan cannot be cancelled.`);
    run("UPDATE fee_invoices SET status = 'Cancelled' WHERE id = ?", id);
    // Give back any dues this challan had carried forward, so they are not lost.
    run("UPDATE fee_invoices SET status = CASE WHEN paid > 0 THEN 'Partial' ELSE 'Unpaid' END, carried_to = NULL WHERE carried_to = ?", id);
    audit(req.user, 'cancel-challan', 'fee_invoices', id);
  });
  res.json({ ok: true });
});

router.get('/fees/receipt/:receiptNo', (req, res) => {
  const p = get(`SELECT p.*, u.full_name AS received_by_name FROM fee_payments p LEFT JOIN users u ON u.id = p.received_by WHERE p.receipt_no = ?`, String(req.params.receiptNo));
  if (!p) throw notFound('Receipt not found.');
  const inv = get('SELECT student_id FROM fee_invoices WHERE id = ?', p.invoice_id);
  if (!FIN.includes(req.user.role)) assertStudentAccess(req.user, inv.student_id);
  res.json({ payment: p, ...invoiceDetail(p.invoice_id) });
});

router.get('/fees/defaulters', requireRole(FIN, 'receptionist'), (req, res) => {
  const params = [today()];
  let extra = '';
  if (int(req.query.class_id)) { extra = ' AND sec.class_id = ?'; params.push(int(req.query.class_id)); }
  const rows = all(`SELECT s.id, s.name, s.admission_no, s.roll_no, s.father_name, c.name || ' – ' || sec.name AS class_section,
      COALESCE(p.father_phone, s.phone) AS phone, COUNT(i.id) AS challans, ROUND(SUM(${OVERDUE_SQL}), 2) AS overdue,
      ROUND(SUM(i.net - i.paid), 2) AS balance, MIN(i.due_date) AS oldest_due, MAX(i.id) AS latest_invoice_id
    FROM fee_invoices i JOIN students s ON s.id = i.student_id LEFT JOIN sections sec ON sec.id = s.section_id
    LEFT JOIN classes c ON c.id = sec.class_id LEFT JOIN parents p ON p.id = s.parent_id
    WHERE i.status IN ('Unpaid','Partial') ${extra}
    GROUP BY s.id HAVING overdue > 0 ORDER BY overdue DESC`, ...params);
  res.json({ rows, total: round(rows.reduce((a, r) => a + r.overdue, 0)) });
});

router.post('/fees/defaulters/remind', requireRole(COLLECT), (req, res) => {
  const school = getSetting('sms_signature', getSetting('school_short', 'School'));
  const classId = int(req.body?.class_id);
  const rows = all(`SELECT s.name, COALESCE(p.father_phone, s.phone) AS phone, p.father_name, ROUND(SUM(${OVERDUE_SQL})) AS balance
    FROM fee_invoices i JOIN students s ON s.id = i.student_id LEFT JOIN parents p ON p.id = s.parent_id
    LEFT JOIN sections sec ON sec.id = s.section_id
    WHERE i.status IN ('Unpaid','Partial') ${classId ? 'AND sec.class_id = ?' : ''} GROUP BY s.id HAVING balance > 0`, today(), ...(classId ? [classId] : []));
  const count = tx(() => {
    let c = 0;
    for (const r of rows) {
      if (!r.phone) continue;
      run("INSERT INTO sms_log (recipient, phone, message, category, sent_by) VALUES (?, ?, ?, 'Fee Reminder', ?)", r.father_name || r.name, r.phone,
        `Dear Parent, fee dues of Rs ${Number(r.balance).toLocaleString()} for ${r.name} are outstanding. Kindly clear them at the earliest to avoid late fine. - ${school}`, req.user.id);
      c++;
    }
    audit(req.user, 'fee-reminders', 'sms_log', null, { count: c, class_id: classId || null });
    return c;
  });
  res.json({ sent: count });
});

router.get('/fees/collection', requireRole(FIN), (req, res) => {
  const from = isDate(req.query.from) ? req.query.from : today();
  const to = isDate(req.query.to) ? req.query.to : from;
  const rows = all(`SELECT p.receipt_no, p.amount, p.method, p.reference, p.paid_on, i.challan_no, i.month, s.name AS student, s.admission_no,
      c.name || ' – ' || sec.name AS class_section, u.full_name AS received_by
    FROM fee_payments p JOIN fee_invoices i ON i.id = p.invoice_id JOIN students s ON s.id = i.student_id
    LEFT JOIN sections sec ON sec.id = s.section_id LEFT JOIN classes c ON c.id = sec.class_id LEFT JOIN users u ON u.id = p.received_by
    WHERE p.paid_on BETWEEN ? AND ? ORDER BY p.paid_on, p.id`, from, to);
  const byMethod = all('SELECT method, COUNT(*) count, ROUND(SUM(amount), 2) amount FROM fee_payments WHERE paid_on BETWEEN ? AND ? GROUP BY method ORDER BY amount DESC', from, to);
  const byDay = all('SELECT paid_on AS day, ROUND(SUM(amount), 2) amount, COUNT(*) count FROM fee_payments WHERE paid_on BETWEEN ? AND ? GROUP BY paid_on ORDER BY paid_on', from, to);
  res.json({ from, to, rows, byMethod, byDay, total: round(rows.reduce((a, r) => a + r.amount, 0)) });
});

router.get('/fees/summary', requireRole(FIN), (req, res) => {
  const month = isMonth(req.query.month) ? req.query.month : today().slice(0, 7);
  const byClass = all(`SELECT c.name AS class, COUNT(i.id) challans, ROUND(SUM(i.net), 2) billed, ROUND(SUM(i.paid), 2) collected,
      ROUND(SUM(i.net - i.paid), 2) balance, SUM(i.status = 'Paid') paid_count
    FROM fee_invoices i JOIN students s ON s.id = i.student_id JOIN sections sec ON sec.id = s.section_id JOIN classes c ON c.id = sec.class_id
    WHERE i.month = ? AND i.status NOT IN ('Cancelled','Carried Forward') GROUP BY c.id ORDER BY c.sort_order`, month);
  res.json({ month, byClass });
});

export default router;
