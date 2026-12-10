'use client';

import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../../lib/auth.jsx';
import { useApi, useDebounced, useQueryParam } from '../../lib/hooks.js';
import { get, post, newIdempotencyKey } from '../../lib/api.js';
import { pkr, date, monthLabel, today, thisMonth } from '../../lib/format.js';
import { PageHeader, Card, Stat, Badge, Modal, Field, Alert, ErrorBox, Loading, SearchBox, useUi } from '../../components/ui.jsx';
import DataTable, { Pagination } from '../../components/DataTable.jsx';
import { RefSelect } from '../../components/FormFields.jsx';
import Icon from '../../components/Icon.jsx';
import { METHODS, COLLECT_ROLES, MonthSelect, ChallanSheet, ReceiptDoc, usePrintDoc, amountInWords } from './shared.jsx';

const STATUSES = ['Unpaid', 'Partial', 'Paid', 'Carried Forward', 'Cancelled'];
const OPEN = ['Unpaid', 'Partial'];

/** Record a payment against an open challan. */
function PaymentForm({ invoice: inv, onPaid, onCancel }) {
  const [paidOn, setPaidOn] = useState(today());
  const [waive, setWaive] = useState(false);
  const [method, setMethod] = useState('Cash');
  const [reference, setReference] = useState('');
  const [amount, setAmount] = useState('');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const ids = { amount: useId(), method: useId(), ref: useId(), date: useId(), waive: useId() };
  // One key per open dialog: a double click or a retry after a dropped connection cannot take the money twice.
  const [idemKey] = useState(newIdempotencyKey);

  const lateApplies = paidOn > inv.due_date && inv.fine === 0 && inv.late_fine > 0;
  const fine = lateApplies && !waive ? inv.late_fine : 0;
  const due = Math.round((inv.net - inv.paid + fine) * 100) / 100;
  useEffect(() => { if (!touched) setAmount(String(due)); }, [due, touched]);

  async function submit(e) {
    e.preventDefault();
    setError(null);
    const amt = Number(amount);
    if (!(amt > 0)) { setError(new Error('Enter the amount received.')); return; }
    if (amt > due) { setError(new Error(`Amount is more than the payable ${pkr(due)}.`)); return; }
    if (method !== 'Cash' && !reference.trim()) { setError(new Error('Enter the deposit slip, cheque or transaction reference.')); return; }
    setBusy(true);
    try {
      const out = await post(`/fees/invoices/${inv.id}/pay`, { amount: amt, method, reference: reference.trim() || undefined, paid_on: paidOn, waive_fine: waive || undefined }, { headers: { 'Idempotency-Key': idemKey } });
      onPaid(out);
    } catch (err) { setError(err); } finally { setBusy(false); }
  }

  return (
    <form className="fin-pay-panel" onSubmit={submit} noValidate>
      <h3 style={{ marginBottom: 12, color: 'var(--color-accent-800)' }}>Receive payment</h3>
      {error && <div style={{ marginBottom: 12 }}><ErrorBox error={error} /></div>}
      <div className="form-grid">
        <Field label="Payment date" htmlFor={ids.date} required>
          <input id={ids.date} type="date" value={paidOn} max={today()} onChange={(e) => setPaidOn(e.target.value)} required />
        </Field>
        <Field label="Amount received (Rs)" htmlFor={ids.amount} required help={`Payable now: ${pkr(due)} · ${amountInWords(Number(amount) || 0)}`}>
          <input id={ids.amount} type="number" inputMode="decimal" min="1" step="1" max={due} value={amount} onChange={(e) => { setTouched(true); setAmount(e.target.value); }} required />
        </Field>
        <Field label="Method" htmlFor={ids.method} required>
          <select id={ids.method} value={method} onChange={(e) => setMethod(e.target.value)}>
            {METHODS.map((m) => <option key={m}>{m}</option>)}
          </select>
        </Field>
        <Field label="Reference" htmlFor={ids.ref} required={method !== 'Cash'} help={method === 'Cash' ? 'Optional for cash' : 'Deposit slip, cheque or transaction ID'}>
          <input id={ids.ref} value={reference} onChange={(e) => setReference(e.target.value)} autoComplete="off" />
        </Field>
      </div>
      {lateApplies && (
        <div style={{ marginBottom: 12 }}>
          <Alert tone="warning">
            Paid after the due date ({date(inv.due_date)}): a late fine of {pkr(inv.late_fine)} will be added.
            <div style={{ marginTop: 6 }}>
              <label className="check" htmlFor={ids.waive}>
                <input id={ids.waive} type="checkbox" checked={waive} onChange={(e) => { setWaive(e.target.checked); setTouched(false); }} /> Waive the late fine
              </label>
            </div>
          </Alert>
        </div>
      )}
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-success" disabled={busy}><Icon name="check" /> {busy ? 'Saving…' : `Receive ${pkr(Number(amount) || 0)}`}</button>
      </div>
    </form>
  );
}

/** Admin only: reverse a payment recorded by mistake. The reason is stored with the original receipt. */
function ReverseForm({ payment, onDone, onCancel }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const rid = useId();
  async function submit(e) {
    e.preventDefault();
    setError(null); setBusy(true);
    try { onDone(await post(`/fees/receipt/${encodeURIComponent(payment.receipt_no)}/reverse`, { reason: reason.trim() })); }
    catch (err) { setError(err); } finally { setBusy(false); }
  }
  return (
    <form className="fin-pay-panel" onSubmit={submit} noValidate>
      <h3 style={{ marginBottom: 8 }}>Reverse receipt <span className="mono">{payment.receipt_no}</span> ({pkr(payment.amount)})</h3>
      <p className="muted" style={{ marginBottom: 12 }}>The amount goes back onto this challan's balance. The receipt is kept in the reversal record and the audit log with your reason.</p>
      {error && <div style={{ marginBottom: 12 }}><ErrorBox error={error} /></div>}
      <Field label="Reason" htmlFor={rid} required help="For example: cheque bounced, wrong amount typed, posted to the wrong student">
        <textarea id={rid} rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} required />
      </Field>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Keep payment</button>
        <button type="submit" className="btn btn-danger" disabled={busy || reason.trim().length < 5}>{busy ? 'Reversing…' : 'Reverse payment'}</button>
      </div>
    </form>
  );
}

function InvoiceDetail({ id, canCollect, onChanged, onClose, print }) {
  const { user } = useAuth();
  const [reversing, setReversing] = useState(null);
  const { data: loaded, loading, error, reload } = useApi(`/fees/invoices/${id}`);
  const [data, setData] = useState(null);
  const [paying, setPaying] = useState(false);
  const [lastReceipt, setLastReceipt] = useState(null);
  const { toast, confirm } = useUi();
  useEffect(() => { if (loaded) setData(loaded); }, [loaded]);

  const printReceipt = useCallback(async (no) => {
    try { print(<ReceiptDoc data={await get(`/fees/receipt/${no}`)} />); } catch (e) { toast(e.message, 'error'); }
  }, [print, toast]);

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (loading || !data) return <Loading />;
  const inv = data.invoice;
  const open = OPEN.includes(inv.status);
  const overdue = open && inv.due_date < today();

  async function cancel() {
    const ok = await confirm({ title: 'Cancel this challan?', message: `Challan ${inv.challan_no} for ${inv.student} will be cancelled. Any arrears it carried are returned to the earlier challans.`, confirmLabel: 'Cancel challan', cancelLabel: 'Keep', danger: true });
    if (!ok) return;
    try { await post(`/fees/invoices/${inv.id}/cancel`); toast('Challan cancelled.'); onChanged(); onClose(); } catch (e) { toast(e.message, 'error'); }
  }

  return (
    <>
      <div className="row between" style={{ marginBottom: 14, alignItems: 'flex-start' }}>
        <div>
          <div className="cell-title" style={{ fontSize: 16 }}>{inv.student}</div>
          <div className="cell-sub">{inv.admission_no} · {inv.class_section} · Father: {inv.father_name || '—'}{inv.father_phone ? ` · ${inv.father_phone}` : ''}</div>
          <div className="cell-sub">Challan <span className="mono">{inv.challan_no}</span> · {inv.month_name}{inv.consumer_no ? <> · 1Bill/Kuickpay <span className="mono">{inv.consumer_no}</span></> : null}</div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <Badge>{inv.status}</Badge>
          {overdue && <Badge tone="danger">Overdue</Badge>}
        </div>
      </div>

      {lastReceipt && (
        <div style={{ marginBottom: 14 }}>
          <Alert tone="success">
            Payment of {pkr(lastReceipt.amount)} received. Receipt <b className="mono">{lastReceipt.receipt_no}</b>{lastReceipt.fine_applied ? ` (late fine ${pkr(lastReceipt.fine_applied)} added)` : ''}.
            <button type="button" className="btn btn-sm btn-secondary" style={{ marginLeft: 8 }} onClick={() => printReceipt(lastReceipt.receipt_no)}><Icon name="printer" /> Print receipt</button>
          </Alert>
        </div>
      )}

      <div className="fin-summary">
        <div><div className="k">Net payable</div><div className="v">{pkr(inv.net)}</div></div>
        <div><div className="k">Paid</div><div className="v">{pkr(inv.paid)}</div></div>
        <div><div className="k">Balance</div><div className="v" style={{ color: inv.balance > 0 ? 'var(--color-danger-700)' : undefined }}>{pkr(inv.balance)}</div></div>
        <div><div className="k">Due date</div><div className="v" style={{ fontSize: 14 }}>{date(inv.due_date)}</div></div>
      </div>

      <div className="table-wrap" style={{ border: '1px solid var(--border)', borderRadius: 14 }}>
        <table className="table compact">
          <thead><tr><th>Fee head</th><th className="num">Amount</th></tr></thead>
          <tbody>
            {data.items.map((it, i) => <tr key={i}><td>{it.label}</td><td className="num">{pkr(it.amount)}</td></tr>)}
          </tbody>
          <tfoot>
            <tr><td>Total</td><td className="num">{pkr(inv.net)}</td></tr>
            {open && inv.late_fine > 0 && <tr><td style={{ fontWeight: 500 }}>Payable after due date (with late fine {pkr(inv.late_fine)})</td><td className="num">{pkr(inv.payable_after_due)}</td></tr>}
          </tfoot>
        </table>
      </div>

      {data.payments.length > 0 && (
        <>
          <h3 style={{ margin: '18px 0 8px' }}>Payments</h3>
          <div className="table-wrap" style={{ border: '1px solid var(--border)', borderRadius: 14 }}>
            <table className="table compact">
              <thead><tr><th>Receipt</th><th>Date</th><th>Method</th><th>Received by</th><th className="num">Amount</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {data.payments.map((p) => (
                  <tr key={p.receipt_no}>
                    <td className="mono">{p.receipt_no}</td>
                    <td className="nowrap">{date(p.paid_on)}</td>
                    <td>{p.method}{p.reference ? <div className="cell-sub">{p.reference}</div> : null}</td>
                    <td>{p.received_by || '—'}</td>
                    <td className="num">{pkr(p.amount)}</td>
                    <td className="actions">
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => printReceipt(p.receipt_no)} aria-label={`Print receipt ${p.receipt_no}`}><Icon name="printer" /> Receipt</button>
                      {user?.role === 'admin' && ['Paid', 'Partial'].includes(inv.status) && (
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReversing(p)} aria-label={`Reverse receipt ${p.receipt_no}`}><Icon name="x" /> Reverse</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {reversing && (
        <ReverseForm
          payment={reversing}
          onCancel={() => setReversing(null)}
          onDone={(out) => { toast(`Receipt ${out.receipt_no} reversed.`); setReversing(null); setLastReceipt(null); reload(); onChanged(); }}
        />
      )}

      {data.reversals?.length > 0 && (
        <>
          <h3 style={{ margin: '18px 0 8px' }}>Reversed payments</h3>
          <div className="table-wrap" style={{ border: '1px solid var(--border)', borderRadius: 14 }}>
            <table className="table compact">
              <thead><tr><th>Receipt</th><th>Paid on</th><th>Reversed</th><th>By</th><th>Reason</th><th className="num">Amount</th></tr></thead>
              <tbody>
                {data.reversals.map((r) => (
                  <tr key={r.receipt_no}>
                    <td className="mono">{r.receipt_no}</td><td className="nowrap">{date(r.paid_on)}</td><td className="nowrap">{date(r.reversed_at)}</td>
                    <td>{r.reversed_by || '—'}</td><td>{r.reason}</td><td className="num">{pkr(r.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {inv.status === 'Carried Forward' && <div style={{ marginTop: 14 }}><Alert tone="info">The unpaid balance of this challan was carried into a later month’s challan as arrears. Collect it there.</Alert></div>}

      {paying && open && canCollect ? (
        <PaymentForm
          invoice={inv}
          onCancel={() => setPaying(false)}
          onPaid={(out) => {
            setData({ invoice: out.invoice, items: out.items, payments: out.payments, reversals: out.reversals, school: out.school });
            setLastReceipt({ receipt_no: out.receipt_no, amount: out.amount, fine_applied: out.fine_applied });
            setPaying(false);
            toast(`Received ${pkr(out.amount)} · ${out.receipt_no}`);
            onChanged();
          }}
        />
      ) : (
        <div className="row" style={{ justifyContent: 'flex-end', marginTop: 18 }}>
          {canCollect && inv.status === 'Unpaid' && inv.paid === 0 && <button type="button" className="btn btn-ghost" onClick={cancel}><Icon name="x" /> Cancel challan</button>}
          {inv.status !== 'Cancelled' && <button type="button" className="btn btn-secondary" onClick={() => print(<ChallanSheet detail={data} />)}><Icon name="printer" /> Print challan</button>}
          {canCollect && open && <button type="button" className="btn btn-success" onClick={() => setPaying(true)}><Icon name="wallet" /> Receive payment</button>}
        </div>
      )}
    </>
  );
}

/** Fetch details for many challans with a small concurrency limit. */
async function fetchDetails(ids, onProgress) {
  const out = new Array(ids.length);
  let next = 0; let done = 0;
  async function worker() {
    while (next < ids.length) {
      const i = next++;
      out[i] = await get(`/fees/invoices/${ids[i]}`);
      onProgress(++done);
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, ids.length) }, worker));
  return out;
}

export default function FeeChallans() {
  const { user } = useAuth();
  const { toast, confirm } = useUi();
  const canCollect = COLLECT_ROLES.includes(user.role);
  const [q, setQ] = useQueryParam('q');
  const [month, setMonth] = useQueryParam('month', thisMonth());
  const [status, setStatus] = useQueryParam('status');
  const [classId, setClassId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);
  const [bulk, setBulk] = useState(null);
  const [portal, print] = usePrintDoc();
  const dq = useDebounced(q);
  const ids = { status: useId(), cls: useId(), sec: useId() };
  useEffect(() => { setPage(1); }, [dq, month, status, classId, sectionId]);

  const filters = useMemo(() => ({ q: dq, month, status, class_id: classId, section_id: sectionId }), [dq, month, status, classId, sectionId]);
  const { data, loading, error, reload } = useApi('/fees/invoices', { ...filters, page, pageSize: 50 });
  const closeDetail = useCallback(() => setOpenId(null), []);
  const totals = data?.totals;

  async function printAll() {
    const narrowed = classId || sectionId || dq;
    if (!narrowed) { toast('Choose a class, section or student first, then print their challans.', 'error'); return; }
    try {
      setBulk({ done: 0, total: 0 });
      const list = await get('/fees/invoices', { ...filters, pageSize: 300 });
      const printable = list.rows.filter((r) => !['Cancelled', 'Carried Forward'].includes(r.status));
      if (!printable.length) { setBulk(null); toast('No challans to print for these filters.', 'error'); return; }
      if (printable.length > 80) {
        const ok = await confirm({ title: `Print ${printable.length} challans?`, message: 'This prints one A4 sheet (bank, school and student copies) per challan.', confirmLabel: 'Prepare' });
        if (!ok) { setBulk(null); return; }
      }
      setBulk({ done: 0, total: printable.length });
      const details = await fetchDetails(printable.map((r) => r.id), (done) => setBulk({ done, total: printable.length }));
      setBulk(null);
      print(<>{details.map((d) => <ChallanSheet key={d.invoice.id} detail={d} />)}</>);
    } catch (e) { setBulk(null); toast(e.message, 'error'); }
  }

  const columns = [
    { key: 'challan_no', label: 'Challan', render: (r) => <><span className="mono">{r.challan_no}</span><div className="cell-sub">{monthLabel(r.month, false)}</div></> },
    { key: 'student', label: 'Student', render: (r) => <><span className="cell-title">{r.student}</span><div className="cell-sub">{r.admission_no} · {r.class_section}</div></> },
    { key: 'due_date', label: 'Due', render: (r) => <span className="nowrap">{date(r.due_date)}</span> },
    { key: 'net', label: 'Net', align: 'right', render: (r) => pkr(r.net) },
    { key: 'paid', label: 'Paid', align: 'right', render: (r) => pkr(r.paid) },
    { key: 'balance', label: 'Balance', align: 'right', render: (r) => (r.balance > 0 && OPEN.includes(r.status) ? <b>{pkr(r.balance)}</b> : pkr(r.balance)) },
    { key: 'status', label: 'Status', render: (r) => <div className="row" style={{ gap: 4 }}><Badge>{r.status}</Badge>{OPEN.includes(r.status) && r.due_date < today() && <Badge tone="danger">Overdue</Badge>}</div> },
  ];

  return (
    <>
      <PageHeader
        title="Fee challans"
        subtitle={month ? `Challans for ${monthLabel(month)}` : 'All months'}
        actions={(
          <>
            <Link href="/fees/defaulters" className="btn btn-secondary"><Icon name="alert" /> Defaulters</Link>
            {canCollect && <Link href="/fees/generate" className="btn btn-primary"><Icon name="receipt" /> Generate challans</Link>}
          </>
        )}
      />

      {totals && (
        <div className="grid grid-4 keep-2" style={{ marginBottom: 16 }}>
          <Stat label="Challans" value={totals.n.toLocaleString()} hint="Excluding cancelled & carried forward" tone="primary" icon="receipt" />
          <Stat label="Billed" value={pkr(totals.net)} tone="neutral" icon="fees" />
          <Stat label="Collected" value={pkr(totals.paid)} hint={totals.net ? `${Math.round((totals.paid / totals.net) * 100)}% of billed` : undefined} tone="success" icon="cash" />
          <Stat label="Outstanding" value={pkr(totals.net - totals.paid)} tone="danger" icon="alert" />
        </div>
      )}

      <Card flush>
        <div className="toolbar" style={{ padding: '14px 16px 0' }}>
          <SearchBox value={q} onChange={setQ} placeholder="Student, admission # or challan #" />
          <MonthSelect value={month} onChange={setMonth} allowAll back={18} fwd={1} />
          <Field label="Class" htmlFor={ids.cls}>
            <RefSelect id={ids.cls} resource="classes" value={classId} onChange={(v) => { setClassId(v); setSectionId(''); }} placeholder="All classes" />
          </Field>
          <Field label="Section" htmlFor={ids.sec}>
            <RefSelect id={ids.sec} resource="sections" filter={classId ? { class_id: classId } : undefined} value={sectionId} onChange={setSectionId} placeholder="All sections" />
          </Field>
          <Field label="Status" htmlFor={ids.status}>
            <select id={ids.status} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <div className="grow" />
          <div className="field">
            <button type="button" className="btn btn-secondary" onClick={printAll} disabled={!!bulk} title="Print the challans that match these filters">
              <Icon name="printer" /> {bulk ? `Preparing ${bulk.done}/${bulk.total || '…'}` : 'Print challans'}
            </button>
          </div>
        </div>
        {error ? <div style={{ padding: 16 }}><ErrorBox error={error} onRetry={reload} /></div> : (
          <DataTable
            columns={columns} rows={data?.rows} loading={loading} onRowClick={(r) => setOpenId(r.id)}
            empty={dq || status || classId ? 'No challans match these filters' : `No challans for ${monthLabel(month)} yet`}
            actions={(r) => (
              <div className="row" style={{ gap: 4, justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                {canCollect && OPEN.includes(r.status)
                  ? <button type="button" className="btn btn-success btn-sm" onClick={() => setOpenId(r.id)}><Icon name="wallet" /> Collect</button>
                  : <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpenId(r.id)}><Icon name="eye" /> View</button>}
              </div>
            )}
          />
        )}
        {data && <Pagination page={data.page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
      </Card>

      {!loading && data && data.total === 0 && month && !dq && !status && !classId && canCollect && (
        <div style={{ marginTop: 16 }}>
          <Alert tone="info">No challans have been generated for {monthLabel(month)}. <Link href={`/fees/generate?month=${month}`}>Generate them now</Link>.</Alert>
        </div>
      )}

      {openId && (
        <Modal title="Fee challan" onClose={closeDetail} size="lg">
          <InvoiceDetail id={openId} canCollect={canCollect} onChanged={reload} onClose={closeDetail} print={print} />
        </Modal>
      )}
      {portal}
    </>
  );
}
