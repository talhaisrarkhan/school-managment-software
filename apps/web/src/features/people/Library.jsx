'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { post } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { date, today, pkr } from '../../lib/format.js';
import { PageHeader, Card, Stat, Field, Badge, Tabs, ErrorBox, SearchBox, useUi, useAction } from '../../components/ui.jsx';
import { RefSelect } from '../../components/FormFields.jsx';
import DataTable from '../../components/DataTable.jsx';
import ResourcePage from '../../components/ResourcePage.jsx';
import Icon from '../../components/Icon.jsx';
import './people.css';

function addDays(d, n) {
  const x = new Date(`${d}T00:00:00`);
  x.setDate(x.getDate() + n);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
const daysLate = (due) => Math.max(0, Math.round((new Date(`${today()}T00:00:00`) - new Date(`${due}T00:00:00`)) / 86400000));

function IssueForm({ onIssued }) {
  const { toast } = useUi();
  const [form, setForm] = useState({ book_id: '', borrower_type: 'Student', student_id: '', staff_id: '', due_date: addDays(today(), 14) });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      await post('/library/issue', form);
      toast('Book issued.');
      setForm((f) => ({ ...f, book_id: '', student_id: '', staff_id: '' }));
      onIssued();
    } catch (err) { setError(err); } finally { setBusy(false); }
  }
  const ready = form.book_id && (form.borrower_type === 'Student' ? form.student_id : form.staff_id);
  return (
    <Card title="Issue a book">
      <form onSubmit={submit}>
        {error && <div style={{ marginBottom: 12 }}><ErrorBox error={error} /></div>}
        <Field label="Book" required htmlFor="lb-book" help="Title and accession number"><RefSelect id="lb-book" resource="books" value={form.book_id} onChange={set('book_id')} /></Field>
        <div className="seg" role="group" aria-label="Borrower type">
          {['Student', 'Staff'].map((t) => <button key={t} type="button" aria-pressed={form.borrower_type === t} onClick={() => set('borrower_type')(t)}>{t}</button>)}
        </div>
        {form.borrower_type === 'Student'
          ? <Field label="Student" required htmlFor="lb-stu"><RefSelect id="lb-stu" resource="students" value={form.student_id} onChange={set('student_id')} /></Field>
          : <Field label="Staff member" required htmlFor="lb-stf"><RefSelect id="lb-stf" resource="staff" value={form.staff_id} onChange={set('staff_id')} /></Field>}
        <Field label="Due date" htmlFor="lb-due" help="Two weeks by default · up to 3 books per borrower">
          <input id="lb-due" type="date" min={today()} value={form.due_date} onChange={(e) => set('due_date')(e.target.value)} />
        </Field>
        <button type="submit" className="btn btn-success btn-block" disabled={busy || !ready}><Icon name="book" /> {busy ? 'Issuing…' : 'Issue book'}</button>
      </form>
    </Card>
  );
}

export default function Library() {
  const { confirm } = useUi();
  const [run] = useAction();
  const [tab, setTab] = useState('issued');
  const [q, setQ] = useState('');
  const { data, loading, error, reload } = useApi('/r/book_issues', { f_status: 'Issued', pageSize: 1000 });
  const rows = useMemo(() => {
    const all = (data?.rows || []).map((r) => ({ ...r, late: daysLate(r.due_date) }));
    const s = q.trim().toLowerCase();
    return s ? all.filter((r) => [r.book_id__label, r.student_id__label, r.staff_id__label].some((v) => v?.toLowerCase().includes(s))) : all;
  }, [data, q]);
  const overdue = (data?.rows || []).filter((r) => daysLate(r.due_date) > 0).length;

  async function giveBack(r, lost) {
    const ok = await confirm({
      title: lost ? 'Mark book as lost?' : 'Return this book?',
      message: lost
        ? `“${r.book_id__label}” will be removed from stock and the lost-book fine added${r.late ? `, plus ${r.late} day${r.late === 1 ? '' : 's'} late fine` : ''}.`
        : r.late ? `It is ${r.late} day${r.late === 1 ? '' : 's'} late — the late fine will be calculated.` : 'Returned on time — no fine.',
      confirmLabel: lost ? 'Mark lost' : 'Return',
      danger: lost,
    });
    if (!ok) return;
    await run(() => post(`/library/return/${r.id}`, { lost }), (out) => (out.fine ? `${lost ? 'Marked lost' : 'Returned'} · fine ${pkr(out.fine)} to collect.` : 'Book returned.'));
    reload();
  }

  return (
    <>
      <PageHeader
        title="Library"
        subtitle="Issue and return books, track overdue copies and fines"
        actions={<Link href="/m/books" className="btn btn-secondary"><Icon name="library" /> Books catalogue</Link>}
      />
      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <Stat label="Issued now" value={data ? data.total : '—'} hint="Books out with borrowers" tone="primary" icon="book" />
        <Stat label="Overdue" value={data ? overdue : '—'} hint={overdue ? 'Past their due date' : 'Nothing overdue'} tone={overdue ? 'danger' : 'success'} icon="alert" />
        <Stat label="Due today" value={data ? (data.rows || []).filter((r) => r.due_date === today()).length : '—'} hint="Expected back today" tone="warning" icon="calendar" />
      </div>
      <div className="grid grid-main" style={{ alignItems: 'start' }}>
        <div style={{ minWidth: 0 }}>
          <Tabs tabs={[{ value: 'issued', label: 'Issued now' }, { value: 'history', label: 'All issues & returns' }]} value={tab} onChange={setTab} />
          {tab === 'issued' ? (
            <Card flush>
              <div className="toolbar" style={{ padding: '14px 16px 0' }}><SearchBox value={q} onChange={setQ} placeholder="Search book or borrower…" /></div>
              {error ? <div style={{ padding: 16 }}><ErrorBox error={error} onRetry={reload} /></div> : (
                <DataTable
                  loading={loading}
                  rows={rows}
                  empty={q ? 'No issued books match your search' : 'No books are out right now'}
                  columns={[
                    { key: 'book', label: 'Book', render: (r) => <span className="cell-title">{r.book_id__label}</span> },
                    { key: 'borrower', label: 'Borrower', render: (r) => <><div>{r.student_id__label || r.staff_id__label}</div><div className="cell-sub">{r.borrower_type}</div></> },
                    { key: 'issue_date', label: 'Issued', render: (r) => date(r.issue_date) },
                    { key: 'due_date', label: 'Due', render: (r) => (r.late ? <Badge tone="danger">Overdue {r.late}d · {date(r.due_date)}</Badge> : r.due_date === today() ? <Badge tone="warning">Due today</Badge> : date(r.due_date)) },
                  ]}
                  actions={(r) => (
                    <div className="row" style={{ gap: 4, flexWrap: 'nowrap', justifyContent: 'flex-end' }}>
                      <button type="button" className="btn btn-soft btn-sm" onClick={() => giveBack(r, false)}><Icon name="return" /> Return</button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => giveBack(r, true)}>Lost</button>
                    </div>
                  )}
                />
              )}
            </Card>
          ) : <ResourcePage res="book_issues" embedded />}
        </div>
        <IssueForm onIssued={reload} />
      </div>
    </>
  );
}
