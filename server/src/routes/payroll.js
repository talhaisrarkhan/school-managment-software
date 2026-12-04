import { Router } from 'express';
import { all, get, run, tx, audit, getSetting } from '../db.js';
import { requireRole } from '../auth.js';
import { schoolInfo } from '../access.js';
import { bad, int, isDate, isMonth, today, round, notFound, forbidden } from '../util.js';

const router = Router();
const PAY = ['admin', 'accountant'];
const VIEW = ['admin', 'principal', 'accountant'];

/**
 * Salaried income-tax slabs (annual, PKR). Stored as an editable JSON setting
 * because they change with every Finance Act; the default follows Tax Year 2026.
 */
function taxSlabs() {
  try {
    const parsed = JSON.parse(getSetting('income_tax_slabs', '[]'));
    if (Array.isArray(parsed) && parsed.length) return parsed;
  } catch { /* fall through to default */ }
  return [
    { upto: 600000, fixed: 0, rate: 0 },
    { upto: 1200000, fixed: 0, rate: 0.01 },
    { upto: 2200000, fixed: 6000, rate: 0.11 },
    { upto: 3200000, fixed: 116000, rate: 0.23 },
    { upto: 4100000, fixed: 346000, rate: 0.30 },
    { upto: null, fixed: 616000, rate: 0.35 },
  ];
}

export function monthlyIncomeTax(monthlyTaxable) {
  const annual = monthlyTaxable * 12;
  let lower = 0;
  for (const s of taxSlabs()) {
    if (s.upto == null || annual <= s.upto) return round((s.fixed + (annual - lower) * s.rate) / 12);
    lower = s.upto;
  }
  return 0;
}

function compute(p) {
  const gross = round(p.basic + p.allowances + p.bonus);
  const net = round(gross - p.absent_deduction - p.eobi - p.income_tax - p.advance);
  return { gross, net };
}

export function generatePayroll(month, user) {
  if (!isMonth(month)) throw bad('Choose the salary month.');
  const eobi = Number(getSetting('eobi_employee_share', '400')) || 0;
  const staff = all("SELECT * FROM staff WHERE status IN ('Active','On Leave')");
  return tx(() => {
    let created = 0; let skipped = 0;
    for (const s of staff) {
      if (get('SELECT 1 FROM payroll WHERE staff_id = ? AND month = ?', s.id, month)) { skipped++; continue; }
      const absentDays = get("SELECT COUNT(*) n FROM staff_attendance WHERE staff_id = ? AND substr(date,1,7) = ? AND status = 'A'", s.id, month).n;
      const allowances = round(s.house_rent + s.medical + s.conveyance);
      const absentDeduction = round((s.basic_salary / 30) * absentDays);
      const p = {
        basic: s.basic_salary, allowances, bonus: 0, absent_days: absentDays, absent_deduction: absentDeduction,
        eobi: s.eobi_no ? eobi : 0, income_tax: monthlyIncomeTax(s.basic_salary + allowances), advance: 0,
      };
      const { gross, net } = compute(p);
      run(`INSERT INTO payroll (staff_id, month, basic, allowances, bonus, absent_days, absent_deduction, eobi, income_tax, advance, gross, net)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, s.id, month, p.basic, p.allowances, 0, absentDays, absentDeduction, p.eobi, p.income_tax, 0, gross, net);
      created++;
    }
    audit(user, 'generate-payroll', 'payroll', null, { month, created });
    return { created, skipped };
  });
}

router.post('/payroll/generate', requireRole(PAY), (req, res) => {
  res.json(generatePayroll(req.body?.month, req.user));
});

const LIST_SQL = `SELECT p.*, s.name, s.employee_no, s.designation, s.department, s.bank_name, s.account_no, s.cnic, s.eobi_no
  FROM payroll p JOIN staff s ON s.id = p.staff_id`;

router.get('/payroll', requireRole(VIEW), (req, res) => {
  const month = isMonth(req.query.month) ? req.query.month : today().slice(0, 7);
  const rows = all(`${LIST_SQL} WHERE p.month = ? ORDER BY s.staff_type, s.name`, month);
  const totals = rows.reduce((a, r) => ({ gross: a.gross + r.gross, net: a.net + r.net, paid: a.paid + (r.status === 'Paid' ? r.net : 0) }), { gross: 0, net: 0, paid: 0 });
  res.json({ month, rows, totals });
});

router.put('/payroll/:id', requireRole(PAY), (req, res) => {
  const id = int(req.params.id);
  const p = get('SELECT * FROM payroll WHERE id = ?', id);
  if (!p) throw notFound();
  if (p.status === 'Paid') throw bad('This salary is already paid and cannot be edited.');
  const next = { ...p };
  for (const k of ['allowances', 'bonus', 'advance', 'income_tax', 'eobi', 'absent_deduction']) {
    if (k in (req.body || {})) {
      const v = Number(req.body[k]);
      if (!Number.isFinite(v) || v < 0) throw bad(`${k.replace('_', ' ')} must be zero or more.`);
      next[k] = round(v);
    }
  }
  const { gross, net } = compute(next);
  if (net < 0) throw bad('Deductions are more than the gross salary.');
  run('UPDATE payroll SET allowances = ?, bonus = ?, advance = ?, income_tax = ?, eobi = ?, absent_deduction = ?, gross = ?, net = ? WHERE id = ?',
    next.allowances, next.bonus, next.advance, next.income_tax, next.eobi, next.absent_deduction, gross, net, id);
  audit(req.user, 'update', 'payroll', id);
  res.json(get(`${LIST_SQL} WHERE p.id = ?`, id));
});

export function paySalary(p, method, date, user) {
  run("UPDATE payroll SET status = 'Paid', paid_on = ?, method = ? WHERE id = ?", date, method, p.id);
  const s = get('SELECT name, employee_no FROM staff WHERE id = ?', p.staff_id);
  run('INSERT INTO expenses (voucher_no, date, category, description, amount, paid_to, method, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    `SAL-${p.month}-${s.employee_no}`, date, 'Salaries', `Salary ${p.month}`, p.net, s.name, method, user.id);
}

router.post('/payroll/:id/pay', requireRole(PAY), (req, res) => {
  const id = int(req.params.id);
  const method = req.body?.method || 'Bank Deposit';
  const date = req.body?.paid_on || today();
  if (!isDate(date)) throw bad('Invalid date.');
  tx(() => {
    const p = get('SELECT * FROM payroll WHERE id = ?', id);
    if (!p) throw notFound();
    if (p.status === 'Paid') throw bad('Already paid.');
    paySalary(p, method, date, req.user);
    audit(req.user, 'pay-salary', 'payroll', id);
  });
  res.json(get(`${LIST_SQL} WHERE p.id = ?`, id));
});

router.post('/payroll/pay-all', requireRole(PAY), (req, res) => {
  const { month, method = 'Bank Deposit' } = req.body || {};
  if (!isMonth(month)) throw bad('Choose the month.');
  const count = tx(() => {
    const rows = all("SELECT * FROM payroll WHERE month = ? AND status = 'Unpaid'", month);
    for (const p of rows) paySalary(p, method, today(), req.user);
    audit(req.user, 'pay-all-salaries', 'payroll', null, { month, count: rows.length });
    return rows.length;
  });
  res.json({ paid: count });
});

router.get('/payroll/:id/slip', (req, res) => {
  const p = get(`${LIST_SQL} WHERE p.id = ?`, int(req.params.id));
  if (!p) throw notFound();
  if (!VIEW.includes(req.user.role) && req.user.staff_id !== p.staff_id) throw forbidden();
  res.json({ slip: p, school: schoolInfo() });
});

router.get('/me/payslips', (req, res) => {
  if (!req.user.staff_id) return res.json({ rows: [] });
  res.json({ rows: all(`${LIST_SQL} WHERE p.staff_id = ? ORDER BY p.month DESC LIMIT 24`, req.user.staff_id) });
});

export default router;
