'use client';

import { useState } from 'react';
import { useApi } from '../../lib/hooks.js';
import { pkr, date, monthLabel, today } from '../../lib/format.js';
import { Card, Stat, ErrorBox, Loading, Empty, Badge, Alert } from '../../components/ui.jsx';
import { PrintButton } from '../../components/Print.jsx';
import DataTable from '../../components/DataTable.jsx';
import Icon from '../../components/Icon.jsx';
import { PortalPage } from './usePortal.jsx';

const OPEN = ['Unpaid', 'Partial'];

function Copy({ label, d }) {
  const { invoice: inv, items, school: sc } = d;
  const paid = inv.status === 'Paid';
  return (
    <div className="copy">
      <h4>{label}</h4>
      <div className="head">
        <img src="/icon.svg" alt="" />
        <div style={{ minWidth: 0 }}>
          <b>{sc.school_name}</b>
          <span style={{ fontSize: 10.5, color: '#555' }}>{[sc.address, sc.city].filter(Boolean).join(', ')}</span>
        </div>
      </div>
      <div style={{ fontSize: 11, lineHeight: 1.45 }}>
        <div><b>{sc.bank_name}</b> — {sc.bank_branch}</div>
        <div>A/C title: {sc.bank_account_title}</div>
        <div>A/C #: <b>{sc.bank_account_no}</b></div>
      </div>
      {inv.consumer_no && (
        <div style={{ margin: '6px 0', padding: '5px 6px', background: '#f2f6ff', borderRadius: 6 }}>
          <div style={{ fontSize: 10 }}>1Bill / Kuickpay consumer #</div>
          <div className="consumer">{inv.consumer_no}</div>
        </div>
      )}
      <table>
        <tbody>
          <tr><th>Challan #</th><td>{inv.challan_no}</td></tr>
          <tr><th>Month</th><td>{inv.month_name}</td></tr>
          <tr><th>Student</th><td>{inv.student}</td></tr>
          <tr><th>Father</th><td>{inv.father_name || '—'}</td></tr>
          <tr><th>Class</th><td>{inv.class_section} · Roll {inv.roll_no || '—'}</td></tr>
          <tr><th>Adm #</th><td>{inv.admission_no}</td></tr>
          <tr><th>Issue / Due</th><td>{date(inv.issue_date)} / <b>{date(inv.due_date)}</b></td></tr>
        </tbody>
      </table>
      <table>
        <thead><tr><th>Particulars</th><th className="num">Rs</th></tr></thead>
        <tbody>
          {items.map((it, i) => <tr key={i}><td>{it.label}</td><td className="num">{Number(it.amount).toLocaleString('en-PK')}</td></tr>)}
          {inv.arrears > 0 && !items.some((it) => /arrear/i.test(it.label)) && <tr><td>Arrears</td><td className="num">{Number(inv.arrears).toLocaleString('en-PK')}</td></tr>}
          <tr><th>Total payable</th><th className="num">{Number(inv.net).toLocaleString('en-PK')}</th></tr>
          {inv.paid > 0 && <tr><td>Already paid</td><td className="num">−{Number(inv.paid).toLocaleString('en-PK')}</td></tr>}
          {!paid && <tr><th>Payable by due date</th><th className="num">{Number(inv.payable_by_due).toLocaleString('en-PK')}</th></tr>}
          {!paid && inv.late_fine > 0 && <tr><td>Payable after due date</td><td className="num">{Number(inv.payable_after_due).toLocaleString('en-PK')}</td></tr>}
        </tbody>
      </table>
      {paid ? <div className="center" style={{ marginTop: 8 }}><span className="paid-mark">PAID</span></div>
        : <div style={{ fontSize: 10, color: '#555' }}>Pay at any {sc.bank_name || 'bank'} branch, or through 1Bill / Kuickpay in JazzCash, Easypaisa or your banking app using the consumer number.</div>}
      <div className="stamp"><span>Depositor</span><span>Bank stamp &amp; sign</span></div>
    </div>
  );
}

function Challan({ id, onBack }) {
  const { data, loading, error, reload } = useApi(`/fees/invoices/${id}`);
  return (
    <div className="challan-print">
      <div className="row between no-print" style={{ marginBottom: 12 }}>
        <button type="button" className="btn btn-secondary" onClick={onBack}><Icon name="chevronleft" /> All challans</button>
        {data && <PrintButton label="Print challan" className="btn btn-primary" />}
      </div>
      {error ? <ErrorBox error={error} onRetry={reload} /> : loading || !data ? <Loading label="Loading challan…" /> : (
        <>
          <div className="challan-copies">
            <Copy label="Parent copy" d={data} />
            <Copy label="School copy" d={data} />
            <Copy label="Bank copy" d={data} />
          </div>
          {data.payments.length > 0 && (
            <Card title="Payments received" flush className="no-print" style={{ marginTop: 16 }}>
              <ul className="list">
                {data.payments.map((p) => (
                  <li key={p.receipt_no}>
                    <div style={{ flex: 1 }}><div className="cell-title">{p.receipt_no}</div><div className="cell-sub">{date(p.paid_on)} · {p.method}{p.reference ? ` · Ref ${p.reference}` : ''}</div></div>
                    <b className="num">{pkr(p.amount)}</b>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function Fees({ child }) {
  const { data, loading, error, reload } = useApi(`/portal/${child.id}/fees`);
  const [open, setOpen] = useState(null);
  if (open) return <Challan id={open} onBack={() => setOpen(null)} />;
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (loading && !data) return <Loading />;
  const rows = data?.rows || [];
  const openRows = rows.filter((r) => OPEN.includes(r.status));
  const outstanding = openRows.reduce((a, r) => a + r.balance, 0);
  const overdue = openRows.filter((r) => r.due_date < today());
  const nextDue = openRows.map((r) => r.due_date).sort()[0];
  const paidTotal = (data?.payments || []).reduce((a, p) => a + p.amount, 0);

  const cols = [
    { key: 'month', label: 'Month', render: (r) => <span className="cell-title">{monthLabel(r.month)}</span> },
    { key: 'challan_no', label: 'Challan #', render: (r) => <span className="mono">{r.challan_no}</span> },
    { key: 'due_date', label: 'Due date', render: (r) => date(r.due_date) },
    { key: 'net', label: 'Amount', align: 'right', render: (r) => pkr(r.net) },
    { key: 'paid', label: 'Paid', align: 'right', render: (r) => pkr(r.paid) },
    { key: 'balance', label: 'Balance', align: 'right', render: (r) => (r.status === 'Carried Forward' ? <span className="muted small">moved to next challan</span> : <b>{pkr(r.balance)}</b>) },
    { key: 'status', label: 'Status', render: (r) => <Badge tone={r.status === 'Carried Forward' ? 'neutral' : OPEN.includes(r.status) && r.due_date < today() ? 'danger' : undefined}>{OPEN.includes(r.status) && r.due_date < today() ? 'Overdue' : r.status}</Badge> },
  ];

  return (
    <div className="stack">
      <div className="grid grid-3">
        <Stat label="Outstanding" value={outstanding > 0 ? pkr(outstanding) : 'Nil'} hint={outstanding > 0 ? `${openRows.length} open challan${openRows.length === 1 ? '' : 's'}` : 'Nothing to pay'} tone={overdue.length ? 'danger' : outstanding > 0 ? 'warning' : 'success'} icon="wallet" />
        <Stat label={overdue.length ? 'Overdue since' : 'Next due date'} value={nextDue ? date(nextDue) : '—'} hint={overdue.length ? 'A late fine applies after the due date' : nextDue ? 'Pay by this date to avoid a fine' : 'All clear'} tone={overdue.length ? 'danger' : 'neutral'} icon="calendar" />
        <Stat label="Paid so far" value={pkr(paidTotal)} hint={`${data?.payments?.length || 0} payments`} tone="success" icon="receipt" />
      </div>

      {openRows.length > 0 && (
        <Alert tone={overdue.length ? 'warning' : 'info'}>
          Open a challan to print it or to see the <b>1Bill / Kuickpay consumer number</b> — you can pay from JazzCash, Easypaisa or any banking app without visiting the bank.
        </Alert>
      )}

      <Card title="Fee challans" flush>
        <ul className="list fees-list">
          {rows.map((r) => {
            const late = OPEN.includes(r.status) && r.due_date < today();
            return (
              <li key={r.id}>
                <button type="button" className="fee-row" onClick={() => setOpen(r.id)}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="cell-title">{monthLabel(r.month)}</div>
                    <div className="cell-sub">Due {date(r.due_date)} · {r.challan_no}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="num" style={{ fontWeight: 750 }}>{r.status === 'Carried Forward' ? pkr(r.net) : pkr(OPEN.includes(r.status) ? r.balance : r.net)}</div>
                    <Badge tone={r.status === 'Carried Forward' ? 'neutral' : late ? 'danger' : undefined}>{late ? 'Overdue' : r.status}</Badge>
                  </div>
                  <Icon name="chevronright" size={16} />
                </button>
              </li>
            );
          })}
          {!rows.length && <li><Empty icon="receipt" title="No challans issued yet" /></li>}
        </ul>
        <div className="fees-table">
        <DataTable
          columns={cols} rows={rows} empty="No challans issued yet"
          onRowClick={(r) => setOpen(r.id)}
          actions={(r) => <button type="button" className={`btn btn-sm ${OPEN.includes(r.status) ? 'btn-success' : 'btn-secondary'}`} onClick={() => setOpen(r.id)}><Icon name={OPEN.includes(r.status) ? 'wallet' : 'eye'} /> {OPEN.includes(r.status) ? 'Pay / print' : 'View'}</button>}
        />
        </div>
      </Card>

      <Card title="Payment history" flush>
        {data?.payments?.length ? (
          <ul className="list">
            {data.payments.map((p) => (
              <li key={p.receipt_no}>
                <span className="icon-dot" aria-hidden="true"><Icon name="receipt" /></span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="cell-title">{monthLabel(p.month)}</div>
                  <div className="cell-sub">{p.receipt_no} · {date(p.paid_on)} · {p.method}</div>
                </div>
                <b className="num nowrap">{pkr(p.amount)}</b>
              </li>
            ))}
          </ul>
        ) : <Empty icon="receipt" title="No payments yet" />}
      </Card>
    </div>
  );
}

export default function PortalFees() {
  return (
    <PortalPage title="Fee challans" subtitle={(c) => `${c.name} · ${c.class_section}`}>
      {(child) => <Fees key={child.id} child={child} />}
    </PortalPage>
  );
}
