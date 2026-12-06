'use client';

import { useMemo, useState } from 'react';
import { put } from '../../lib/api.js';
import { useApi, useDebounced } from '../../lib/hooks.js';
import { date } from '../../lib/format.js';
import { Badge, Card, ErrorBox, Loading, PageHeader, SearchBox, Tabs, useAction } from '../../components/ui.jsx';
import DataTable from '../../components/DataTable.jsx';

const STATUSES = ['All', 'New', 'Contacted', 'Resolved'];

export default function InquiriesManager({ scope = 'superadmin' }) {
  const endpoint = scope === 'superadmin' ? '/superadmin/inquiries' : '/school-inquiries';
  const { data, loading, error, reload } = useApi(endpoint);
  const [run, busy] = useAction();
  const [status, setStatus] = useState('All');
  const [q, setQ] = useState('');
  const dq = useDebounced(q);

  const list = data || [];
  const counts = useMemo(() => {
    const c = { All: list.length, New: 0, Contacted: 0, Resolved: 0 };
    for (const r of list) c[r.status] = (c[r.status] || 0) + 1;
    return c;
  }, [list]);

  const rows = useMemo(() => {
    const needle = dq.trim().toLowerCase();
    return list.filter((r) => {
      if (status !== 'All' && r.status !== status) return false;
      if (!needle) return true;
      return [r.sender_name, r.sender_phone, r.sender_email, r.program_sought, r.message, r.school_name, r.school_city]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(needle));
    });
  }, [list, status, dq]);

  async function changeStatus(row, nextStatus) {
    await run(() => put(`${endpoint}/${row.id}`, { status: nextStatus }), `Inquiry marked as ${nextStatus}.`);
    reload();
  }

  const columns = [
    {
      key: 'sender_name',
      label: 'Sender',
      render: (r) => (
        <div>
          <div className="cell-title">{r.sender_name}</div>
          <div className="cell-sub">{r.sender_phone}{r.sender_email ? ` · ${r.sender_email}` : ''}</div>
        </div>
      ),
    },
    ...(scope === 'superadmin'
      ? [{
          key: 'school_name',
          label: 'Institution',
          render: (r) => (
            <div>
              <div className="cell-title">{r.school_name}</div>
              <div className="cell-sub">{r.school_type} · {r.school_city}</div>
            </div>
          ),
        }]
      : []),
    {
      key: 'message',
      label: 'Inquiry Details',
      render: (r) => (
        <div style={{ maxWidth: 420 }}>
          {r.program_sought && <div className="small" style={{ fontWeight: 600, color: 'var(--color-primary-700)' }}>Program: {r.program_sought}</div>}
          <div className="small" style={{ color: 'var(--text-soft)', whiteSpace: 'normal' }}>{r.message}</div>
        </div>
      ),
    },
    { key: 'status', label: 'Status', render: (r) => <Badge dot>{r.status}</Badge> },
    { key: 'created_at', label: 'Received', render: (r) => date(r.created_at) },
  ];

  return (
    <>
      <PageHeader
        title="Marketplace Inquiries"
        subtitle={scope === 'superadmin' ? 'Prospective student & parent inquiries submitted across all listed institutions' : 'Direct inquiries sent to your campus from the Taleem360 Marketplace'}
      />

      <Tabs
        value={status}
        onChange={setStatus}
        tabs={STATUSES.map((st) => ({ value: st, label: `${st} (${counts[st] ?? 0})` }))}
      />

      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Search sender, phone, program, institution…" />
      </div>

      {error && <div style={{ marginBottom: 14 }}><ErrorBox error={error} onRetry={reload} /></div>}

      <Card flush>
        {loading && !data ? <Loading /> : (
          <DataTable
            columns={columns}
            rows={rows}
            empty="No marketplace inquiries yet"
            actions={(r) => (
              <select
                className="input"
                style={{ width: 130, height: 32, fontSize: 12.5 }}
                value={r.status}
                disabled={busy}
                aria-label={`Status for ${r.sender_name}`}
                onChange={(e) => changeStatus(r, e.target.value)}
              >
                <option value="New">New</option>
                <option value="Contacted">Contacted</option>
                <option value="Resolved">Resolved</option>
              </select>
            )}
          />
        )}
      </Card>
    </>
  );
}
