import { Injectable } from '@nestjs/common';
import { DatabaseService, type Row } from '../../database/database.service.js';
import { AccessService } from '../access/access.service.js';
import { bad, forbidden, notFound } from '../../common/errors.js';
import { FINANCE, type AuthUser } from '../../common/roles.js';
import { isDate, isMonth, today } from '../../common/utils/dates.js';
import { round } from '../../common/utils/numbers.js';

interface TaxSlab { upto: number | null; fixed: number; rate: number }

const DEFAULT_SLABS: TaxSlab[] = [
  { upto: 600000, fixed: 0, rate: 0 },
  { upto: 1200000, fixed: 0, rate: 0.01 },
  { upto: 2200000, fixed: 6000, rate: 0.11 },
  { upto: 3200000, fixed: 116000, rate: 0.23 },
  { upto: 4100000, fixed: 346000, rate: 0.30 },
  { upto: null, fixed: 616000, rate: 0.35 },
];

const EDITABLE = ['allowances', 'bonus', 'advance', 'income_tax', 'eobi', 'absent_deduction'] as const;

const LIST_SQL = `SELECT p.*, s.name, s.employee_no, s.designation, s.department, s.bank_name, s.account_no, s.cnic, s.eobi_no
  FROM payroll p JOIN staff s ON s.id = p.staff_id`;

function compute(p: Row) {
  const gross = round(p.basic + p.allowances + p.bonus);
  const net = round(gross - p.absent_deduction - p.eobi - p.income_tax - p.advance);
  return { gross, net };
}

@Injectable()
export class PayrollService {
  constructor(private readonly db: DatabaseService, private readonly access: AccessService) {}

  private async taxSlabs(schoolId: number): Promise<TaxSlab[]> {
    try {
      const parsed = JSON.parse(await this.db.getSetting('income_tax_slabs', '[]', schoolId));
      if (Array.isArray(parsed) && parsed.length) return parsed;
    } catch { /* fall back to the default slabs */ }
    return DEFAULT_SLABS;
  }

  async monthlyIncomeTax(monthlyTaxable: number, schoolId: number) {
    const annual = monthlyTaxable * 12;
    let lower = 0;
    for (const s of await this.taxSlabs(schoolId)) {
      if (s.upto == null || annual <= s.upto) return round((s.fixed + (annual - lower) * s.rate) / 12);
      lower = s.upto;
    }
    return 0;
  }

  async generate(month: unknown, user: AuthUser) {
    const sid = this.access.schoolId(user);
    if (!isMonth(month)) throw bad('Choose the salary month.');
    const eobi = Number(await this.db.getSetting('eobi_employee_share', '400', sid)) || 0;
    const staff = await this.db.all("SELECT * FROM staff WHERE school_id = ? AND status IN ('Active','On Leave')", sid);
    return await this.db.tx(async () => {
      let created = 0; let skipped = 0;
      for (const s of staff) {
        if (await this.db.get('SELECT 1 FROM payroll WHERE staff_id = ? AND month = ?', s.id, month)) { skipped++; continue; }
        const absentDays = await this.db.num("SELECT COUNT(*) n FROM staff_attendance WHERE staff_id = ? AND school_id = ? AND substr(date,1,7) = ? AND status = 'A'", s.id, sid, month);
        const allowances = round(s.house_rent + s.medical + s.conveyance);
        const p = {
          basic: s.basic_salary, allowances, bonus: 0, absent_days: absentDays, absent_deduction: round((s.basic_salary / 30) * absentDays),
          eobi: s.eobi_no ? eobi : 0, income_tax: await this.monthlyIncomeTax(s.basic_salary + allowances, sid), advance: 0,
        };
        await this.db.insert('payroll', { school_id: sid, staff_id: s.id, month, ...p, ...compute(p) });
        created++;
      }
      await this.db.audit(user, 'generate-payroll', 'payroll', null, { month, created });
      return { created, skipped };
    });
  }

  async list(user: AuthUser, monthInput: unknown) {
    const sid = this.access.schoolId(user);
    const month = isMonth(monthInput) ? monthInput : today().slice(0, 7);
    const rows = await this.db.all(`${LIST_SQL} WHERE p.school_id = ? AND p.month = ? ORDER BY s.staff_type, s.name`, sid, month);
    const totals = rows.reduce((a, r) => ({ gross: a.gross + r.gross, net: a.net + r.net, paid: a.paid + (r.status === 'Paid' ? r.net : 0) }), { gross: 0, net: 0, paid: 0 });
    return { month, rows, totals };
  }

  async update(user: AuthUser, id: number, body: Row) {
    const sid = this.access.schoolId(user);
    const p = await this.db.get('SELECT * FROM payroll WHERE id = ? AND school_id = ?', id, sid);
    if (!p) throw notFound();
    if (p.status === 'Paid') throw bad('This salary is already paid and cannot be edited.');
    const next = { ...p };
    for (const k of EDITABLE) {
      if (k in body) {
        const v = Number(body[k]);
        if (!Number.isFinite(v) || v < 0) throw bad(`${k.replace('_', ' ')} must be zero or more.`);
        next[k] = round(v);
      }
    }
    const { gross, net } = compute(next);
    if (net < 0) throw bad('Deductions are more than the gross salary.');
    await this.db.run('UPDATE payroll SET allowances = ?, bonus = ?, advance = ?, income_tax = ?, eobi = ?, absent_deduction = ?, gross = ?, net = ? WHERE id = ? AND school_id = ?',
      next.allowances, next.bonus, next.advance, next.income_tax, next.eobi, next.absent_deduction, gross, net, id, sid);
    await this.db.audit(user, 'update', 'payroll', id);
    return await this.db.get(`${LIST_SQL} WHERE p.id = ? AND p.school_id = ?`, id, sid);
  }

  async paySalary(p: Row, method: string, date: string, user: AuthUser, schoolId: number) {
    await this.db.run("UPDATE payroll SET status = 'Paid', paid_on = ?, method = ? WHERE id = ? AND school_id = ?", date, method, p.id, schoolId);
    // A zero net salary (no basic salary set, or fully deducted) is marked paid but books no expense.
    if (!(Number(p.net) > 0)) return;
    const s = await this.db.get('SELECT name, employee_no FROM staff WHERE id = ? AND school_id = ?', p.staff_id, schoolId);
    await this.db.insert('expenses', {
      school_id: schoolId, voucher_no: `SAL-${p.month}-${s.employee_no}`, date, category: 'Salaries', description: `Salary ${p.month}`,
      amount: p.net, paid_to: s.name, method, created_by: user.id,
    });
  }

  async pay(user: AuthUser, id: number, method = 'Bank Deposit', date = today()) {
    const sid = this.access.schoolId(user);
    if (!isDate(date)) throw bad('Invalid date.');
    await this.db.tx(async () => {
      const p = await this.db.get('SELECT * FROM payroll WHERE id = ? AND school_id = ?', id, sid);
      if (!p) throw notFound();
      if (p.status === 'Paid') throw bad('Already paid.');
      await this.paySalary(p, method, date, user, sid);
      await this.db.audit(user, 'pay-salary', 'payroll', id);
    });
    return await this.db.get(`${LIST_SQL} WHERE p.id = ? AND p.school_id = ?`, id, sid);
  }

  async payAll(user: AuthUser, month: unknown, method = 'Bank Deposit') {
    const sid = this.access.schoolId(user);
    if (!isMonth(month)) throw bad('Choose the month.');
    const paid = await this.db.tx(async () => {
      const rows = await this.db.all("SELECT * FROM payroll WHERE school_id = ? AND month = ? AND status = 'Unpaid'", sid, month);
      for (const p of rows) await this.paySalary(p, method, today(), user, sid);
      await this.db.audit(user, 'pay-all-salaries', 'payroll', null, { month, count: rows.length });
      return rows.length;
    });
    return { paid };
  }

  async slip(user: AuthUser, id: number) {
    const sid = this.access.schoolId(user);
    const p = await this.db.get(`${LIST_SQL} WHERE p.id = ? AND p.school_id = ?`, id, sid);
    if (!p) throw notFound();
    if (!FINANCE.includes(user.role) && user.staff_id !== p.staff_id) throw forbidden();
    return { slip: p, school: await this.access.schoolInfo(sid) };
  }

  async myPayslips(user: AuthUser) {
    const sid = this.access.schoolId(user);
    if (!user.staff_id) return { rows: [] };
    return { rows: await this.db.all(`${LIST_SQL} WHERE p.staff_id = ? AND p.school_id = ? ORDER BY p.month DESC LIMIT 24`, user.staff_id, sid) };
  }
}
