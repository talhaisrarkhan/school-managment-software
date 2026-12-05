'use client';

import { useId, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../../lib/auth.jsx';
import { useApi } from '../../lib/hooks.js';
import { post } from '../../lib/api.js';
import { pkr, date, today } from '../../lib/format.js';
import { PageHeader, Card, Stat, Field, ErrorBox, SearchBox, useUi, useAction } from '../../components/ui.jsx';
import DataTable from '../../components/DataTable.jsx';
import { RefSelect } from '../../components/FormFields.jsx';
import { PrintButton } from '../../components/Print.jsx';
import Icon from '../../components/Icon.jsx';
import { COLLECT_ROLES, PrintHeader } from './shared.jsx';

const daysSince = (d) => Math.max(0, Math.round((new Date(`${today()}T00:00:00`) - new Date(`${d}T00:00:00`)) / 86400000));

export default function Defaulters() {
  const { user } = useAuth();
  const { confirm } = useUi();
  const [run, sending] = useAction();
  const canCollect = COLLECT_ROLES.includes(user.role);
  const [classId, setClassId] = useState('');
  const [q, setQ] = useState('');
  const clsId = useId();
  const { data, loading, error, reload } = useApi('/fees/defaulters', { class_id: classId });

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!data) return null;
    if (!term) return data.rows;
    return data.rows.filter((r) => [r.name, r.admission_no, r.father_name, r.phone, r.class_section].some((v) => String(v || '').toLowerCase().includes(term)));
  }, [data, q]);
  const shownTotal = (rows || []).reduce((a, r) => a + r.overdue, 0);
  const shownBalance = (rows || []).reduce((a, r) => a + r.balance, 0);

  async function remind() {
    const n = data.rows.filter((r) => r.phone).length;
    const ok = await confirm({
      title: 'Send fee reminder SMS?',
      message: `A reminder with the outstanding amount will be sent to ${n} parent${n === 1 ? '' : 's'}${classId ? ' in this class' : ' across all classes'}. Messages are logged in the SMS log.`,
      confirmLabel: 'Send reminders',
    });
    if (!ok) return;
    await run(() => post('/fees/defaulters/remind', classId ? { class_id: classId } : {}), (out) => `${out.sent} reminder${out.sent === 1 ? '' : 's'} sent.`).catch(() => {});
  }

  const columns = [
    { key: 'name', label: 'Student', render: (r) => <><Link href={`/students/${r.id}`} className="cell-title" onClick={(e) => e.stopPropagation()}>{r.name}</Link><div className="cell-sub">{r.admission_no}{r.roll_no ? ` · Roll ${r.roll_no}` : ''}</div></> },
    { key: 'class_section', label: 'Class' },
    { key: 'father_name', label: 'Father / contact', render: (r) => <>{r.father_name || '—'}<div className="cell-sub">{r.phone || 'No mobile'}</div></> },
    { key: 'oldest_due', label: 'Oldest due', render: (r) => <span className="nowrap">{date(r.oldest_due)}{r.oldest_due < today() ? <div className="cell-sub">{daysSince(r.oldest_due)} days ago</div> : <div className="cell-sub">Arrears carried in</div>}</span> },
    { key: 'overdue', label: 'Overdue', align: 'right', render: (r) => <b style={{ color: 'var(--color-danger-700)' }}>{pkr(r.overdue)}</b> },
    { key: 'balance', label: 'Total balance', align: 'right', render: (r) => pkr(r.balance) },
  ];

  return (
    <>
      <PrintHeader title="Fee defaulters" subtitle={`As on ${date(today())}`} />
      <PageHeader
        title="Fee defaulters"
        subtitle="Students with dues past the due date, including arrears carried into the current challan"
        actions={(
          <>
            <PrintButton label="Print list" />
            {canCollect && <button type="button" className="btn btn-primary" onClick={remind} disabled={sending || !data?.rows.length}><Icon name="sms" /> {sending ? 'Sending…' : 'Send SMS reminders'}</button>}
          </>
        )}
      />

      <div className="grid grid-3" style={{ marginBottom: 16 }}>
        <Stat label="Total overdue" value={data ? pkr(data.total) : '—'} hint={classId ? 'Selected class' : 'All classes'} tone="primary" icon="alert" />
        <Stat label="Defaulters" value={data ? data.rows.length : '—'} hint="Students with overdue dues" tone="danger" icon="students" />
        <Stat label="Average overdue" value={data?.rows.length ? pkr(data.total / data.rows.length) : '—'} tone="neutral" icon="wallet" />
      </div>

      <Card flush>
        <div className="toolbar no-print" style={{ padding: '14px 16px 0' }}>
          <SearchBox value={q} onChange={setQ} placeholder="Name, admission #, father or mobile" />
          <Field label="Class" htmlFor={clsId}>
            <RefSelect id={clsId} resource="classes" value={classId} onChange={setClassId} placeholder="All classes" />
          </Field>
        </div>
        {error ? <div style={{ padding: 16 }}><ErrorBox error={error} onRetry={reload} /></div> : (
          <DataTable
            columns={columns} rows={rows} loading={loading}
            empty={q ? 'No defaulters match your search' : 'No overdue fees — every account is clear'}
            actions={canCollect ? (r) => <Link href={`/fees/challans?q=${encodeURIComponent(r.admission_no)}&month=&status=`} className="btn btn-success btn-sm no-print"><Icon name="wallet" /> Collect</Link> : undefined}
            footer={rows?.length ? (
              <tr>
                <td colSpan={4}>{rows.length} student{rows.length === 1 ? '' : 's'}</td>
                <td className="num">{pkr(shownTotal)}</td>
                <td className="num">{pkr(shownBalance)}</td>
                {canCollect && <td />}
              </tr>
            ) : null}
          />
        )}
      </Card>
    </>
  );
}
