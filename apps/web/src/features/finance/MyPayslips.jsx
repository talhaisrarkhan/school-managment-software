'use client';

import { useApi } from '../../lib/hooks.js';
import { get } from '../../lib/api.js';
import { pkr, date, monthLabel } from '../../lib/format.js';
import { PageHeader, Card, Badge, ErrorBox, Loading, Empty, useUi } from '../../components/ui.jsx';
import DataTable from '../../components/DataTable.jsx';
import Icon from '../../components/Icon.jsx';
import { PayslipDoc, deductionsOf, usePrintDoc, amountInWords } from './shared.jsx';

export default function MyPayslips() {
  const { toast } = useUi();
  const { data, loading, error, reload } = useApi('/me/payslips');
  const [portal, print] = usePrintDoc();
  const latest = data?.rows?.[0];

  async function printSlip(id) {
    try { const d = await get(`/payroll/${id}/slip`); print(<PayslipDoc slip={d.slip} school={d.school} />); } catch (e) { toast(e.message, 'error'); }
  }

  const columns = [
    { key: 'month', label: 'Month', render: (r) => <span className="cell-title">{monthLabel(r.month)}</span> },
    { key: 'gross', label: 'Gross', align: 'right', render: (r) => pkr(r.gross) },
    { key: 'deductions', label: 'Deductions', align: 'right', render: (r) => pkr(deductionsOf(r)) },
    { key: 'net', label: 'Net pay', align: 'right', render: (r) => <b>{pkr(r.net)}</b> },
    { key: 'status', label: 'Status', render: (r) => <><Badge>{r.status}</Badge>{r.status === 'Paid' ? <div className="cell-sub">{date(r.paid_on)} · {r.method}</div> : null}</> },
  ];

  return (
    <>
      <PageHeader title="My payslips" subtitle="Your monthly salary slips for the last two years" />
      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && (
        data.rows.length === 0 ? <Card><Empty icon="card" title="No payslips yet">Your salary slips appear here once the accountant runs payroll.</Empty></Card> : (
          <div className="stack">
            <div className="hero-card">
              <div className="row between" style={{ position: 'relative', zIndex: 1, alignItems: 'flex-end' }}>
                <div>
                  <span className="badge">{monthLabel(latest.month)}</span>
                  <div style={{ fontSize: 30, fontWeight: 800, marginTop: 8, letterSpacing: '-0.02em' }}>{pkr(latest.net)}</div>
                  <p>{amountInWords(latest.net)} · {latest.status === 'Paid' ? `paid on ${date(latest.paid_on)}` : 'not paid yet'}</p>
                </div>
                <button type="button" className="btn btn-success" onClick={() => printSlip(latest.id)}><Icon name="printer" /> Print latest slip</button>
              </div>
            </div>
            <Card flush title="All payslips">
              <DataTable
                columns={columns} rows={data.rows}
                actions={(r) => <button type="button" className="btn btn-ghost btn-sm" onClick={() => printSlip(r.id)} aria-label={`Print payslip for ${monthLabel(r.month)}`}><Icon name="printer" /> Print</button>}
              />
            </Card>
          </div>
        )
      )}
      {portal}
    </>
  );
}
