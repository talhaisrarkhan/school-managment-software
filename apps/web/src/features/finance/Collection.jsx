'use client';

import { useId, useMemo, useState } from 'react';
import { useApi } from '../../lib/hooks.js';
import { get } from '../../lib/api.js';
import { pkr, date, today, monthLabel } from '../../lib/format.js';
import { PageHeader, Card, Stat, Field, ErrorBox, Loading, Empty, useUi } from '../../components/ui.jsx';
import DataTable from '../../components/DataTable.jsx';
import { BarChart, HBarList } from '../../components/Charts.jsx';
import { PrintButton } from '../../components/Print.jsx';
import Icon from '../../components/Icon.jsx';
import { PrintHeader, ReceiptDoc, usePrintDoc } from './shared.jsx';

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function range(kind) {
  const now = new Date(`${today()}T00:00:00`);
  const d = (y, m, day) => iso(new Date(y, m, day));
  const y = now.getFullYear(); const m = now.getMonth();
  switch (kind) {
    case 'today': return [today(), today()];
    case 'yesterday': { const x = d(y, m, now.getDate() - 1); return [x, x]; }
    case 'week': { const dow = (now.getDay() + 6) % 7; return [d(y, m, now.getDate() - dow), today()]; }
    case 'month': return [d(y, m, 1), today()];
    case 'last': return [d(y, m - 1, 1), d(y, m, 0)];
    default: return [d(y, m, 1), today()];
  }
}
const PRESETS = [['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This week'], ['month', 'This month'], ['last', 'Last month']];

export default function Collection() {
  const { toast } = useUi();
  const [[from, to], setRange] = useState(() => range('month'));
  const [preset, setPreset] = useState('month');
  const ids = { from: useId(), to: useId() };
  const { data, loading, error, reload } = useApi(from && to ? '/fees/collection' : null, { from, to });
  const [portal, print] = usePrintDoc();

  const byDay = useMemo(() => (data?.byDay || []).map((d) => ({ label: `${d.day.slice(8)} ${new Date(`${d.day}T00:00:00`).toLocaleString('en-US', { month: 'short' })}`, value: d.amount })), [data]);
  const top = data?.byMethod?.[0];

  async function printReceipt(no) {
    try { print(<ReceiptDoc data={await get(`/fees/receipt/${no}`)} />); } catch (e) { toast(e.message, 'error'); }
  }

  const columns = [
    { key: 'receipt_no', label: 'Receipt', render: (r) => <span className="mono">{r.receipt_no}</span> },
    { key: 'paid_on', label: 'Date', render: (r) => <span className="nowrap">{date(r.paid_on)}</span> },
    { key: 'student', label: 'Student', render: (r) => <><span className="cell-title">{r.student}</span><div className="cell-sub">{r.admission_no} · {r.class_section}</div></> },
    { key: 'month', label: 'Fee month', render: (r) => monthLabel(r.month, false) },
    { key: 'method', label: 'Method', render: (r) => <>{r.method}{r.reference ? <div className="cell-sub">{r.reference}</div> : null}</> },
    { key: 'received_by', label: 'Received by', render: (r) => r.received_by || '—' },
    { key: 'amount', label: 'Amount', align: 'right', render: (r) => pkr(r.amount) },
  ];

  const sameDay = from === to;
  return (
    <>
      <PrintHeader title="Fee collection report" subtitle={sameDay ? date(from) : `${date(from)} to ${date(to)}`} />
      <PageHeader title="Fee collection" subtitle={sameDay ? `Receipts on ${date(from, { withDay: true })}` : `Receipts from ${date(from)} to ${date(to)}`} actions={<PrintButton label="Print report" />} />

      <Card className="no-print" style={{ marginBottom: 16 }}>
        <div className="toolbar" style={{ marginBottom: 0 }}>
          <div className="field" style={{ minWidth: 0 }}>
            <span className="small" style={{ fontWeight: 600, color: 'var(--color-neutral-700)' }}>Quick range</span>
            <div className="chip-group">
              {PRESETS.map(([k, l]) => (
                <button key={k} type="button" className={`chip${preset === k ? ' active' : ''}`} aria-pressed={preset === k} onClick={() => { setPreset(k); setRange(range(k)); }}>{l}</button>
              ))}
            </div>
          </div>
          <Field label="From" htmlFor={ids.from}>
            <input id={ids.from} type="date" value={from} max={to || undefined} onChange={(e) => { setPreset(''); setRange([e.target.value, to]); }} />
          </Field>
          <Field label="To" htmlFor={ids.to}>
            <input id={ids.to} type="date" value={to} min={from || undefined} max={today()} onChange={(e) => { setPreset(''); setRange([from, e.target.value]); }} />
          </Field>
        </div>
      </Card>

      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && (
        <div className="stack">
          <div className="grid grid-4 keep-2">
            <Stat label="Total collected" value={pkr(data.total)} tone="primary" icon="cash" />
            <Stat label="Receipts" value={data.rows.length.toLocaleString()} tone="neutral" icon="receipt" />
            <Stat label="Average receipt" value={data.rows.length ? pkr(data.total / data.rows.length) : '—'} tone="neutral" icon="wallet" />
            <Stat label="Top method" value={top ? top.method : '—'} hint={top ? `${pkr(top.amount)} · ${top.count} receipts` : undefined} tone="success" icon="bank" />
          </div>

          {data.rows.length > 0 && (
            <div className={`grid ${byDay.length > 1 ? 'grid-main' : 'grid-2'}`}>
              {byDay.length > 1 && (
                <Card title="Collection by day" sub="Rs received per day">
                  <BarChart data={byDay} series={[{ key: 'value', label: 'Collected' }]} format={(v) => pkr(v)} labelHeader="Day" />
                </Card>
              )}
              <Card title="By payment method" sub="Cash, bank and mobile wallets">
                <HBarList data={data.byMethod.map((m) => ({ label: `${m.method} (${m.count})`, value: m.amount }))} format={(v) => pkr(v)} />
              </Card>
            </div>
          )}

          <Card title="Receipts" flush sub={`${data.rows.length} receipt${data.rows.length === 1 ? '' : 's'}`}>
            {data.rows.length ? (
              <DataTable
                columns={columns} rows={data.rows} rowKey="receipt_no" compact
                actions={(r) => <button type="button" className="btn btn-ghost btn-sm no-print" onClick={() => printReceipt(r.receipt_no)} aria-label={`Print receipt ${r.receipt_no}`}><Icon name="printer" /></button>}
                footer={<tr><td colSpan={6}>Total</td><td className="num">{pkr(data.total)}</td><td className="no-print" /></tr>}
              />
            ) : <Empty icon="cash" title="No fee received in this period" />}
          </Card>

          {data.reversals?.length > 0 && (
            <Card title="Reversed payments" flush sub="Receipts reversed in this period. They are no longer counted above; check the cash against them.">
              <div className="table-wrap">
                <table className="table compact">
                  <thead><tr><th>Receipt</th><th>Challan</th><th>Student</th><th>Paid on</th><th>Reversed by</th><th>Reason</th><th className="num">Amount</th></tr></thead>
                  <tbody>
                    {data.reversals.map((r) => (
                      <tr key={r.receipt_no}>
                        <td className="mono">{r.receipt_no}</td><td className="mono">{r.challan_no || '—'}</td><td>{r.student || '—'}</td>
                        <td className="nowrap">{r.paid_on}</td><td>{r.reversed_by || '—'}</td><td>{r.reason}</td><td className="num">{pkr(r.amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}
      {portal}
    </>
  );
}
