'use client';

import { useCallback, useId, useMemo, useState } from 'react';
import { useAuth } from '../../lib/auth.jsx';
import { useApi, useQueryParam } from '../../lib/hooks.js';
import { get, post, put } from '../../lib/api.js';
import { pkr, date, monthLabel, thisMonth, today } from '../../lib/format.js';
import { PageHeader, Card, Stat, Badge, Modal, Field, Alert, ErrorBox, Loading, Empty, SearchBox, useUi, useAction } from '../../components/ui.jsx';
import DataTable from '../../components/DataTable.jsx';
import { PrintButton } from '../../components/Print.jsx';
import Icon from '../../components/Icon.jsx';
import { MonthSelect, PayslipDoc, PrintHeader, SALARY_METHODS, deductionsOf, usePrintDoc } from './shared.jsx';

const PAY_ROLES = ['admin', 'accountant'];
const EDITABLE = [
  ['allowances', 'Allowances', 'House rent, medical and conveyance'],
  ['bonus', 'Bonus / arrears', 'Added to gross salary'],
  ['absent_deduction', 'Absent deduction', null],
  ['eobi', 'EOBI (employee share)', 'Zero if not registered with EOBI'],
  ['income_tax', 'Income tax', 'Withholding per the salaried tax slabs in Settings'],
  ['advance', 'Advance recovery', 'Instalment of a salary advance'],
];

function EditSlip({ slip, onSaved, onCancel }) {
  const [v, setV] = useState(() => Object.fromEntries(EDITABLE.map(([k]) => [k, String(slip[k] ?? 0)])));
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const baseId = useId();
  const n = (k) => Number(v[k]) || 0;
  const gross = slip.basic + n('allowances') + n('bonus');
  const net = gross - n('absent_deduction') - n('eobi') - n('income_tax') - n('advance');

  async function submit(e) {
    e.preventDefault();
    setError(null);
    if (EDITABLE.some(([k]) => !(Number(v[k]) >= 0))) { setError(new Error('Amounts must be zero or more.')); return; }
    if (net < 0) { setError(new Error('Deductions are more than the gross salary.')); return; }
    setBusy(true);
    try { onSaved(await put(`/payroll/${slip.id}`, Object.fromEntries(EDITABLE.map(([k]) => [k, n(k)])))); } catch (err) { setError(err); } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} noValidate>
      <p className="muted" style={{ marginBottom: 14 }}>{slip.name} · {slip.designation} · basic salary {pkr(slip.basic)}</p>
      {error && <div style={{ marginBottom: 12 }}><ErrorBox error={error} /></div>}
      <div className="form-grid">
        {EDITABLE.map(([k, label, help]) => (
          <Field key={k} label={`${label} (Rs)`} htmlFor={`${baseId}-${k}`} help={k === 'absent_deduction' ? `${slip.absent_days || 0} absent day(s) this month` : help}>
            <input id={`${baseId}-${k}`} type="number" min="0" step="1" inputMode="decimal" value={v[k]} onChange={(e) => setV((s) => ({ ...s, [k]: e.target.value }))} />
          </Field>
        ))}
      </div>
      <div className="fin-summary" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        <div><div className="k">Gross</div><div className="v">{pkr(gross)}</div></div>
        <div><div className="k">Net pay</div><div className="v" style={{ color: net < 0 ? 'var(--color-danger-700)' : 'var(--color-accent-700)' }}>{pkr(net)}</div></div>
      </div>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save slip'}</button>
      </div>
    </form>
  );
}

function PayForm({ slip, count, total, onDone, onCancel, month }) {
  const [method, setMethod] = useState('Bank Deposit');
  const [paidOn, setPaidOn] = useState(today());
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const ids = { m: useId(), d: useId() };
  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const out = slip ? await post(`/payroll/${slip.id}/pay`, { method, paid_on: paidOn }) : await post('/payroll/pay-all', { month, method });
      onDone(out);
    } catch (err) { setError(err); setBusy(false); }
  }
  return (
    <form onSubmit={submit}>
      {error && <div style={{ marginBottom: 12 }}><ErrorBox error={error} /></div>}
      <p style={{ marginBottom: 14 }}>
        {slip ? <>Pay <b>{pkr(slip.net)}</b> to <b>{slip.name}</b>{slip.account_no ? <> ({slip.bank_name}, <span className="mono">{slip.account_no}</span>)</> : null}.</>
          : <>Pay <b>{count}</b> unpaid salar{count === 1 ? 'y' : 'ies'} totalling <b>{pkr(total)}</b> for {monthLabel(month)}.</>}
        {' '}Each payment is also recorded as a salary expense.
      </p>
      <div className="form-grid">
        <Field label="Payment method" htmlFor={ids.m}>
          <select id={ids.m} value={method} onChange={(e) => setMethod(e.target.value)}>{SALARY_METHODS.map((m) => <option key={m}>{m}</option>)}</select>
        </Field>
        {slip ? (
          <Field label="Paid on" htmlFor={ids.d}><input id={ids.d} type="date" value={paidOn} max={today()} onChange={(e) => setPaidOn(e.target.value)} /></Field>
        ) : <Field label="Paid on" help="Today’s date is used for a bulk payment"><input value={date(today())} disabled aria-label="Paid on" /></Field>}
      </div>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-success" disabled={busy}><Icon name="check" /> {busy ? 'Paying…' : slip ? 'Mark as paid' : `Pay ${count} salaries`}</button>
      </div>
    </form>
  );
}

export default function Payroll() {
  const { user } = useAuth();
  const { toast, confirm } = useUi();
  const [run, generating] = useAction();
  const canPay = PAY_ROLES.includes(user.role);
  const [month, setMonth] = useQueryParam('month', thisMonth());
  const [q, setQ] = useState('');
  const [modal, setModal] = useState(null); // {type:'edit'|'pay'|'payall', slip}
  const closeModal = useCallback(() => setModal(null), []);
  const [portal, print] = usePrintDoc();
  const { data, loading, error, reload } = useApi('/payroll', { month });

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return !data ? null : !t ? data.rows : data.rows.filter((r) => [r.name, r.employee_no, r.designation, r.department].some((x) => String(x || '').toLowerCase().includes(t)));
  }, [data, q]);
  const unpaid = (data?.rows || []).filter((r) => r.status !== 'Paid');
  const unpaidTotal = unpaid.reduce((a, r) => a + r.net, 0);

  async function generate() {
    const ok = await confirm({ title: `Generate payroll for ${monthLabel(month)}?`, message: 'Salary slips are created for all active staff: basic + allowances, deductions for absent days from staff attendance, EOBI and income tax. Existing slips are kept.', confirmLabel: 'Generate' });
    if (!ok) return;
    await run(() => post('/payroll/generate', { month }), (o) => `${o.created} salary slip${o.created === 1 ? '' : 's'} created${o.skipped ? `, ${o.skipped} already existed` : ''}.`).then(reload).catch(() => {});
  }
  async function printSlip(id) {
    try { const d = await get(`/payroll/${id}/slip`); print(<PayslipDoc slip={d.slip} school={d.school} />); } catch (e) { toast(e.message, 'error'); }
  }

  const columns = [
    { key: 'name', label: 'Employee', render: (r) => <><span className="cell-title">{r.name}</span><div className="cell-sub">{r.employee_no} · {r.designation}</div></> },
    { key: 'basic', label: 'Basic', align: 'right', render: (r) => pkr(r.basic) },
    { key: 'allowances', label: 'Allowances', align: 'right', render: (r) => <>{pkr(r.allowances)}{r.bonus ? <div className="cell-sub">+ bonus {pkr(r.bonus)}</div> : null}</> },
    { key: 'gross', label: 'Gross', align: 'right', render: (r) => pkr(r.gross) },
    { key: 'deductions', label: 'Deductions', align: 'right', render: (r) => <>{pkr(deductionsOf(r))}<div className="cell-sub">{[r.absent_days ? `${r.absent_days} absent` : null, r.eobi ? 'EOBI' : null, r.income_tax ? 'tax' : null, r.advance ? 'advance' : null].filter(Boolean).join(' · ') || 'none'}</div></> },
    { key: 'net', label: 'Net pay', align: 'right', render: (r) => <b>{pkr(r.net)}</b> },
    { key: 'status', label: 'Status', render: (r) => <><Badge>{r.status}</Badge>{r.status === 'Paid' ? <div className="cell-sub">{date(r.paid_on)} · {r.method}</div> : null}</> },
  ];

  return (
    <>
      <PrintHeader title={`Payroll register — ${monthLabel(month)}`} />
      <PageHeader
        title="Payroll"
        subtitle={`Salaries for ${monthLabel(month)}`}
        actions={(
          <>
            {data?.rows.length > 0 && <PrintButton label="Print register" />}
            {canPay && data?.rows.length > 0 && unpaid.length > 0 && <button type="button" className="btn btn-success" onClick={() => setModal({ type: 'payall' })}><Icon name="check" /> Pay all ({unpaid.length})</button>}
            {canPay && <button type="button" className="btn btn-primary" onClick={generate} disabled={generating}><Icon name="refresh" /> {generating ? 'Generating…' : 'Generate payroll'}</button>}
          </>
        )}
      />

      <div className="toolbar no-print">
        <MonthSelect label="Salary month" value={month} onChange={setMonth} back={12} fwd={0} />
        <SearchBox value={q} onChange={setQ} placeholder="Name, employee # or designation" />
      </div>

      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && (data.rows.length === 0 ? (
        <Card>
          <Empty icon="card" title={`No payroll for ${monthLabel(month)} yet`}>
            {canPay ? 'Generate the payroll to create salary slips for all active staff.' : 'The accountant has not generated this month’s payroll yet.'}
          </Empty>
          {canPay && <div className="center"><button type="button" className="btn btn-primary" onClick={generate} disabled={generating}><Icon name="refresh" /> Generate payroll for {monthLabel(month)}</button></div>}
        </Card>
      ) : (
        <div className="stack">
          <div className="grid grid-4 keep-2">
            <Stat label="Staff on payroll" value={data.rows.length} tone="primary" icon="staff" />
            <Stat label="Gross salaries" value={pkr(data.totals.gross)} tone="neutral" icon="card" />
            <Stat label="Net payable" value={pkr(data.totals.net)} hint={`Paid ${pkr(data.totals.paid)}`} tone="success" icon="cash" />
            <Stat label="Unpaid" value={unpaid.length} hint={unpaid.length ? pkr(unpaidTotal) : 'All salaries paid'} tone={unpaid.length ? 'warning' : 'success'} icon="alert" />
          </div>
          <Card flush>
            <DataTable
              columns={columns} rows={rows} loading={loading} empty="No staff match your search"
              actions={(r) => (
                <div className="row no-print" style={{ gap: 4, justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                  <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => printSlip(r.id)} title="Print payslip" aria-label={`Print payslip for ${r.name}`}><Icon name="printer" /></button>
                  {canPay && r.status !== 'Paid' && <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setModal({ type: 'edit', slip: r })} title="Edit slip" aria-label={`Edit salary slip for ${r.name}`}><Icon name="edit" /></button>}
                  {canPay && r.status !== 'Paid' && <button type="button" className="btn btn-success btn-sm" onClick={() => setModal({ type: 'pay', slip: r })}>Pay</button>}
                </div>
              )}
              footer={rows?.length ? (
                <tr>
                  <td>Total ({rows.length})</td>
                  <td className="num">{pkr(rows.reduce((a, r) => a + r.basic, 0))}</td>
                  <td className="num">{pkr(rows.reduce((a, r) => a + r.allowances + r.bonus, 0))}</td>
                  <td className="num">{pkr(rows.reduce((a, r) => a + r.gross, 0))}</td>
                  <td className="num">{pkr(rows.reduce((a, r) => a + deductionsOf(r), 0))}</td>
                  <td className="num">{pkr(rows.reduce((a, r) => a + r.net, 0))}</td>
                  <td /><td className="no-print" />
                </tr>
              ) : null}
            />
          </Card>
          <Alert tone="info">EOBI employee share and income-tax slabs are set in Settings. Absent days come from staff attendance for the month.</Alert>
        </div>
      ))}

      {modal?.type === 'edit' && (
        <Modal title="Edit salary slip" onClose={closeModal}>
          <EditSlip slip={modal.slip} onCancel={closeModal} onSaved={() => { toast('Salary slip updated.'); closeModal(); reload(); }} />
        </Modal>
      )}
      {(modal?.type === 'pay' || modal?.type === 'payall') && (
        <Modal title={modal.type === 'pay' ? 'Pay salary' : 'Pay all unpaid salaries'} onClose={closeModal} size="sm">
          <PayForm
            slip={modal.slip} count={unpaid.length} total={unpaidTotal} month={month} onCancel={closeModal}
            onDone={(out) => { toast(modal.type === 'pay' ? `Salary paid to ${modal.slip.name}.` : `${out.paid} salaries paid.`); closeModal(); reload(); }}
          />
        </Modal>
      )}
      {portal}
    </>
  );
}
