'use client';

// Shared finance pieces: month picker, amount in words, print portal, and the printable
// documents (3-part bank challan, fee receipt, salary slip).
import { useCallback, useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../../lib/auth.jsx';
import { pkr, date, monthLabel, thisMonth, addMonths, today } from '../../lib/format.js';
import { Field } from '../../components/ui.jsx';
import { DocPage, Letterhead, Signatures } from '../../components/Print.jsx';
import './finance.css';

export const METHODS = ['Cash', 'Bank Deposit', 'JazzCash', 'Easypaisa', '1Bill / Kuickpay', 'Cheque', 'Online Transfer'];
export const SALARY_METHODS = ['Bank Deposit', 'Online Transfer', 'Cheque', 'Cash'];
export const COLLECT_ROLES = ['admin', 'accountant'];

/** Months from `back` months ago to `fwd` months ahead, newest first. */
export function monthOptions(back = 12, fwd = 1) {
  const now = thisMonth();
  const out = [];
  for (let k = fwd; k >= -back; k--) {
    const m = addMonths(now, k);
    out.push({ value: m, label: monthLabel(m) });
  }
  return out;
}

export function MonthSelect({ label = 'Month', value, onChange, back, fwd, allowAll, className }) {
  const id = useId();
  return (
    <Field label={label} htmlFor={id} className={className}>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {allowAll && <option value="">All months</option>}
        {monthOptions(back, fwd).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

// ── Amount in words (Pakistani usage: thousand / lakh / crore) ──
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen',
  'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
function upto99(n) { return n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`; }
function upto999(n) {
  const h = Math.floor(n / 100);
  const r = n % 100;
  return [h ? `${ONES[h]} Hundred` : '', r ? upto99(r) : ''].filter(Boolean).join(' ');
}
export function amountInWords(amount) {
  let n = Math.round(Math.abs(Number(amount) || 0));
  if (n === 0) return 'Rupees Zero Only';
  const parts = [];
  const crore = Math.floor(n / 10000000); n %= 10000000;
  const lakh = Math.floor(n / 100000); n %= 100000;
  const thousand = Math.floor(n / 1000); n %= 1000;
  if (crore) parts.push(`${upto999(crore)} Crore`);
  if (lakh) parts.push(`${upto99(lakh)} Lakh`);
  if (thousand) parts.push(`${upto99(thousand)} Thousand`);
  if (n) parts.push(upto999(n));
  return `Rupees ${parts.join(' ')} Only`;
}

/**
 * Print a document on its own: renders `node` into a hidden portal, hides the app while printing,
 * then cleans up. Returns [portalElement, printNode(node)].
 */
export function usePrintDoc() {
  const [node, setNode] = useState(null);
  useEffect(() => {
    if (!node) return undefined;
    const done = () => { document.body.classList.remove('printing'); setNode(null); };
    window.addEventListener('afterprint', done, { once: true });
    const t = setTimeout(() => {
      document.body.classList.add('printing');
      window.print();
      // Browsers that block in print() have finished here; afterprint covers the rest.
      setTimeout(done, 300);
    }, 60);
    return () => { clearTimeout(t); window.removeEventListener('afterprint', done); };
  }, [node]);
  const portal = node ? createPortal(<div className="fin-print-root">{node}</div>, document.body) : null;
  const print = useCallback((n) => setNode(n), []);
  return [portal, print];
}

/** Letterhead + title that only appear on paper, for list reports printed straight from the page. */
export function PrintHeader({ title, subtitle }) {
  return (
    <div className="print-only" style={{ marginBottom: 12 }}>
      <Letterhead subtitle={subtitle} />
      <div className="doc-title">{title}</div>
    </div>
  );
}

// ── 3-part bank challan ──
function ChallanCopy({ copy, invoice: inv, items, school: s }) {
  const late = inv.late_fine > 0 && ['Unpaid', 'Partial'].includes(inv.status);
  return (
    <div className="challan-copy">
      <div className="challan-head">
        <img src="/icon.svg" alt="" />
        <div className="t">
          <b>{s.school_name}</b>
          <span>{[s.address, s.city].filter(Boolean).join(', ')}{s.phone ? ` · ${s.phone}` : ''}</span>
        </div>
        <span className="challan-copy-label">{copy}</span>
      </div>
      <div className="challan-grid">
        <div>
          <dl>
            <dt>Bank</dt><dd>{s.bank_name || '—'}</dd>
            <dt>Branch</dt><dd>{s.bank_branch || '—'}</dd>
            <dt>A/C title</dt><dd>{s.bank_account_title || s.school_name}</dd>
            <dt>A/C no.</dt><dd className="mono">{s.bank_account_no || '—'}</dd>
          </dl>
          {inv.consumer_no && (
            <div className="challan-consumer">
              <div style={{ fontSize: 9.5, color: '#17532a' }}>1Bill / Kuickpay consumer no.</div>
              <b>{inv.consumer_no}</b>
              <div style={{ fontSize: 9, color: '#555' }}>Pay in JazzCash, Easypaisa or any banking app</div>
            </div>
          )}
        </div>
        <div>
          <dl>
            <dt>Challan #</dt><dd className="mono">{inv.challan_no}</dd>
            <dt>Fee month</dt><dd>{inv.month_name || monthLabel(inv.month)}</dd>
            <dt>Issued</dt><dd>{date(inv.issue_date)}</dd>
            <dt>Due date</dt><dd>{date(inv.due_date)}</dd>
            <dt>Student</dt><dd>{inv.student}</dd>
            <dt>Father</dt><dd>{inv.father_name || '—'}</dd>
            <dt>Adm. #</dt><dd>{inv.admission_no}{inv.roll_no ? ` · Roll ${inv.roll_no}` : ''}</dd>
            <dt>Class</dt><dd>{inv.class_section}</dd>
          </dl>
        </div>
        <div>
          <table className="challan-items">
            <tbody>
              {items.map((it, i) => <tr key={i}><td>{it.label}</td><td>{pkr(it.amount)}</td></tr>)}
              {inv.paid > 0 && <tr><td>Less: already paid</td><td>{pkr(-inv.paid)}</td></tr>}
              <tr className="total"><td>Payable by {date(inv.due_date)}</td><td>{pkr(inv.payable_by_due)}</td></tr>
              {late && <tr className="after"><td>After due date (incl. late fine {pkr(inv.late_fine)})</td><td>{pkr(inv.payable_after_due)}</td></tr>}
            </tbody>
          </table>
          <div className="fin-words" style={{ fontSize: 9.5, marginTop: 4 }}>{amountInWords(inv.payable_by_due)}</div>
        </div>
      </div>
      <div className="challan-foot">
        <div>
          {inv.status === 'Paid' ? <span className="challan-paid-mark">PAID</span> : 'Cash, pay-order or online transfer accepted. Fine applies after the due date.'}
        </div>
        <div className="stamp">Bank officer stamp &amp; signature</div>
      </div>
    </div>
  );
}

/** One sheet = Bank, School and Student copies of a challan (from GET /fees/invoices/:id). */
export function ChallanSheet({ detail }) {
  const copies = ['Bank copy', 'School copy', 'Student copy'];
  return (
    <div className="challan-sheet">
      {copies.map((c, i) => (
        <div key={c}>
          <ChallanCopy copy={c} invoice={detail.invoice} items={detail.items} school={detail.school} />
          {i < copies.length - 1 && <div className="challan-cut"><span>cut here</span></div>}
        </div>
      ))}
    </div>
  );
}

function ReceiptHalf({ copy, payment, invoice: inv, school: s }) {
  return (
    <div className="fin-half">
      <Letterhead school={s} />
      <div className="row between" style={{ marginBottom: 10 }}>
        <div className="doc-title" style={{ margin: 0 }}>Fee receipt</div>
        <span className="challan-copy-label">{copy}</span>
      </div>
      <div className="fin-two">
        <table>
          <tbody>
            <tr><th>Receipt #</th><td className="mono">{payment.receipt_no}</td></tr>
            <tr><th>Date</th><td>{date(payment.paid_on)}</td></tr>
            <tr><th>Student</th><td>{inv.student} ({inv.admission_no})</td></tr>
            <tr><th>Father</th><td>{inv.father_name || '—'}</td></tr>
            <tr><th>Class</th><td>{inv.class_section}</td></tr>
          </tbody>
        </table>
        <table>
          <tbody>
            <tr><th>Challan #</th><td className="mono">{inv.challan_no}</td></tr>
            <tr><th>Fee month</th><td>{inv.month_name || monthLabel(inv.month)}</td></tr>
            <tr><th>Method</th><td>{payment.method}{payment.reference ? ` · ${payment.reference}` : ''}</td></tr>
            <tr><th>Challan balance</th><td>{pkr(Math.max(0, inv.net - inv.paid))} ({inv.status})</td></tr>
            <tr><th>Received by</th><td>{payment.received_by_name || '—'}</td></tr>
          </tbody>
        </table>
      </div>
      <div style={{ marginTop: 12 }}>
        Amount received: <span className="fin-amount">{pkr(payment.amount)}</span>
        <div className="fin-words">{amountInWords(payment.amount)}</div>
      </div>
      <Signatures items={['Cashier', 'Parent / depositor']} />
    </div>
  );
}

/** Fee receipt (from GET /fees/receipt/:no): office and parent halves on one page. */
export function ReceiptDoc({ data }) {
  return (
    <div className="doc doc-page">
      <ReceiptHalf copy="Parent copy" payment={data.payment} invoice={data.invoice} school={data.school} />
      <ReceiptHalf copy="Office copy" payment={data.payment} invoice={data.invoice} school={data.school} />
    </div>
  );
}

export const deductionsOf = (p) => (p.absent_deduction || 0) + (p.eobi || 0) + (p.income_tax || 0) + (p.advance || 0);

/** Salary slip (from GET /payroll/:id/slip). */
export function PayslipDoc({ slip: p, school }) {
  const { school: current } = useAuth();
  const s = school || current;
  const ded = deductionsOf(p);
  return (
    <DocPage title={`Salary slip — ${monthLabel(p.month)}`} school={s}>
      <div className="fin-two" style={{ marginBottom: 14 }}>
        <table>
          <tbody>
            <tr><th>Employee</th><td>{p.name}</td></tr>
            <tr><th>Employee #</th><td>{p.employee_no}</td></tr>
            <tr><th>Designation</th><td>{p.designation}</td></tr>
            <tr><th>Department</th><td>{p.department || '—'}</td></tr>
          </tbody>
        </table>
        <table>
          <tbody>
            <tr><th>CNIC</th><td>{p.cnic || '—'}</td></tr>
            <tr><th>EOBI #</th><td>{p.eobi_no || 'Not registered'}</td></tr>
            <tr><th>Bank</th><td>{p.bank_name || '—'}</td></tr>
            <tr><th>Account</th><td className="mono">{p.account_no || '—'}</td></tr>
          </tbody>
        </table>
      </div>
      <div className="fin-two">
        <table>
          <thead><tr><th>Earnings</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
          <tbody>
            <tr><td>Basic salary</td><td className="num">{pkr(p.basic)}</td></tr>
            <tr><td>Allowances (house rent, medical, conveyance)</td><td className="num">{pkr(p.allowances)}</td></tr>
            <tr><td>Bonus / arrears</td><td className="num">{pkr(p.bonus)}</td></tr>
            <tr><th>Gross salary</th><th className="num">{pkr(p.gross)}</th></tr>
          </tbody>
        </table>
        <table>
          <thead><tr><th>Deductions</th><th style={{ textAlign: 'right' }}>Amount</th></tr></thead>
          <tbody>
            <tr><td>Absent days ({p.absent_days || 0})</td><td className="num">{pkr(p.absent_deduction)}</td></tr>
            <tr><td>EOBI (employee share)</td><td className="num">{pkr(p.eobi)}</td></tr>
            <tr><td>Income tax (withheld u/s 149)</td><td className="num">{pkr(p.income_tax)}</td></tr>
            <tr><td>Advance recovery</td><td className="num">{pkr(p.advance)}</td></tr>
            <tr><th>Total deductions</th><th className="num">{pkr(ded)}</th></tr>
          </tbody>
        </table>
      </div>
      <div style={{ marginTop: 16 }}>
        Net salary: <span className="fin-amount">{pkr(p.net)}</span>
        <div className="fin-words">{amountInWords(p.net)}</div>
        <div style={{ marginTop: 6 }}>
          Status: <b>{p.status}</b>{p.status === 'Paid' ? ` on ${date(p.paid_on)} via ${p.method || '—'}` : ''}
        </div>
      </div>
      <Signatures items={['Accountant', 'Principal', 'Employee']} />
      <div className="small" style={{ marginTop: 10, color: '#666' }}>Computer-generated slip · printed {date(today())}</div>
    </DocPage>
  );
}
