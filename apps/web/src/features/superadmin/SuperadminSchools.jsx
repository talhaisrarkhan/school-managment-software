'use client';

import { useMemo, useState } from 'react';
import { del, get, post, put } from '../../lib/api.js';
import { useApi, useDebounced, useQueryParam } from '../../lib/hooks.js';
import { date, initials, num } from '../../lib/format.js';
import { Badge, Card, ErrorBox, Loading, PageHeader, SearchBox, Tabs, useAction, useUi } from '../../components/ui.jsx';
import DataTable from '../../components/DataTable.jsx';
import Icon from '../../components/Icon.jsx';
import { CredentialsModal, RejectModal, SCHOOL_TYPES, SchoolFormModal, SchoolInspectModal } from './SchoolFormModal.jsx';

export default function SuperadminSchools() {
  const { confirm } = useUi();
  const [run, busy] = useAction();
  const [status, setStatus] = useQueryParam('status', 'All');
  const [city, setCity] = useQueryParam('city', 'All');
  const [type, setType] = useQueryParam('type', 'All');
  const [q, setQ] = useState('');
  const dq = useDebounced(q);

  const { data, loading, error, reload } = useApi('/superadmin/schools');
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [inspectDetail, setInspectDetail] = useState(null);
  const [creds, setCreds] = useState(null);

  const allRows = data?.rows || [];
  const cities = data?.cities || [];

  const counts = useMemo(() => {
    const c = { All: allRows.length, Pending: 0, Approved: 0, Suspended: 0, Rejected: 0 };
    for (const r of allRows) c[r.status] = (c[r.status] || 0) + 1;
    return c;
  }, [allRows]);

  const rows = useMemo(() => {
    const needle = dq.trim().toLowerCase();
    return allRows.filter((r) => {
      if (status !== 'All' && r.status !== status) return false;
      if (city !== 'All' && r.city !== city) return false;
      if (type !== 'All' && r.type !== type) return false;
      if (!needle) return true;
      return [r.name, r.city, r.admin_name, r.admin_username, r.email, r.phone, r.type]
        .filter(Boolean)
        .some((v) => v.toLowerCase().includes(needle));
    });
  }, [allRows, status, city, type, dq]);

  async function approve(school) {
    const out = await run(() => post(`/superadmin/schools/${school.id}/approve`, {}), `${school.name} approved.`);
    if (out?.credentials) setCreds({ schoolName: school.name, credentials: out.credentials });
    reload();
  }

  async function toggleStatus(school, nextStatus) {
    await run(() => put(`/superadmin/schools/${school.id}`, { status: nextStatus }), `${school.name} set to ${nextStatus}.`);
    reload();
  }

  async function remove(school) {
    const ok = await confirm({
      title: `Delete ${school.name}?`,
      message: `This permanently deletes ${school.name} (${school.city}), its marketplace listing, inquiries, and school-linked login accounts.`,
      confirmLabel: 'Delete institution',
      danger: true,
    });
    if (!ok) return;
    await run(() => del(`/superadmin/schools/${school.id}`), `${school.name} deleted.`);
    reload();
  }

  async function inspect(school) {
    const detail = await get(`/superadmin/schools/${school.id}`);
    setInspectDetail(detail);
  }

  const columns = [
    {
      key: 'name',
      label: 'Institution',
      render: (r) => (
        <div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
          <div className="school-crest" style={{ width: 38, height: 38, borderRadius: 11, fontSize: (r.short_name || '').length > 4 ? 9.5 : 12, letterSpacing: '-0.02em', background: r.logo_color || '#1d6b2a' }}>
            {r.short_name || initials(r.name)}
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="cell-title">{r.name} {r.is_featured ? <Badge tone="primary">Featured</Badge> : null}</div>
            <div className="cell-sub">{r.type} · {r.city}{r.website ? ` · ${r.website}` : ''}</div>
          </div>
        </div>
      ),
    },
    {
      key: 'admin_username',
      label: 'Campus Admin',
      render: (r) => (
        <div>
          <div className="cell-title">{r.admin_name || '—'}</div>
          <div className="cell-sub mono">{r.admin_username ? `@${r.admin_username}` : 'No login'}</div>
        </div>
      ),
    },
    { key: 'student_count', label: 'Students', align: 'right', render: (r) => num(r.student_count) },
    { key: 'inquiry_count', label: 'Inquiries', align: 'right', render: (r) => num(r.inquiry_count) },
    { key: 'status', label: 'Status', render: (r) => <Badge dot>{r.status}</Badge> },
    { key: 'created_at', label: 'Registered', render: (r) => date(r.created_at) },
  ];

  return (
    <>
      <PageHeader
        title="Schools & Academies"
        subtitle="Approve registration requests, add new institutions, edit details, or manage marketplace status"
        actions={(
          <button type="button" className="btn btn-primary" onClick={() => setAddOpen(true)}>
            <Icon name="plus" /> Add School / Academy
          </button>
        )}
      />

      <Tabs
        value={status}
        onChange={setStatus}
        tabs={[
          { value: 'All', label: `All (${counts.All})` },
          { value: 'Pending', label: `Pending (${counts.Pending})` },
          { value: 'Approved', label: `Approved (${counts.Approved})` },
          { value: 'Suspended', label: `Suspended (${counts.Suspended})` },
          { value: 'Rejected', label: `Rejected (${counts.Rejected})` },
        ]}
      />

      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Search institution, city, admin…" />
        <div className="field">
          <select value={city} onChange={(e) => setCity(e.target.value)} aria-label="Filter by city">
            <option value="All">All Cities</option>
            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="field">
          <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Filter by type">
            <option value="All">All Types</option>
            {SCHOOL_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      </div>

      {error && <div style={{ marginBottom: 14 }}><ErrorBox error={error} onRetry={reload} /></div>}

      <Card flush>
        {loading && !data ? <Loading /> : (
          <DataTable
            columns={columns}
            rows={rows}
            onRowClick={inspect}
            empty="No institutions match the selected filters"
            actions={(r) => (
              <div className="row" style={{ gap: 4, justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                {r.status === 'Pending' && (
                  <>
                    <button type="button" className="btn btn-success btn-sm" disabled={busy} onClick={() => approve(r)} title="Approve">
                      <Icon name="check" /> Approve
                    </button>
                    <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => setRejecting(r)} title="Decline">
                      Decline
                    </button>
                  </>
                )}
                {r.status === 'Approved' && (
                  <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => toggleStatus(r, 'Suspended')} title="Suspend">
                    Suspend
                  </button>
                )}
                {(r.status === 'Suspended' || r.status === 'Rejected') && (
                  <button type="button" className="btn btn-soft btn-sm" disabled={busy} onClick={() => approve(r)} title="Approve / Reactivate">
                    Activate
                  </button>
                )}
                <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Inspect ${r.name}`} title="Inspect" onClick={() => inspect(r)}>
                  <Icon name="eye" />
                </button>
                <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Edit ${r.name}`} title="Edit" onClick={() => setEditing(r)}>
                  <Icon name="edit" />
                </button>
                <button type="button" className="btn btn-ghost btn-sm btn-icon" aria-label={`Delete ${r.name}`} title="Delete" onClick={() => remove(r)} style={{ color: 'var(--color-danger-600)' }}>
                  <Icon name="trash" />
                </button>
              </div>
            )}
          />
        )}
      </Card>

      {addOpen && (
        <SchoolFormModal
          onClose={() => setAddOpen(false)}
          onSaved={(res) => {
            setAddOpen(false);
            if (res?.credentials) setCreds({ schoolName: res.school?.name || 'New Institution', credentials: res.credentials });
            reload();
          }}
        />
      )}
      {editing && (
        <SchoolFormModal
          school={editing}
          onClose={() => setEditing(null)}
          onSaved={(res) => {
            setEditing(null);
            if (res?.credentials) setCreds({ schoolName: res.school?.name || editing.name, credentials: res.credentials });
            reload();
          }}
        />
      )}
      {rejecting && (
        <RejectModal
          school={rejecting}
          onClose={() => setRejecting(null)}
          onRejected={() => { setRejecting(null); reload(); }}
        />
      )}
      {inspectDetail && (
        <SchoolInspectModal
          detail={inspectDetail}
          onClose={() => setInspectDetail(null)}
          onApprove={approve}
          onReject={(s) => setRejecting(s)}
          onEdit={(s) => setEditing(s)}
        />
      )}
      {creds && <CredentialsModal credentials={creds.credentials} schoolName={creds.schoolName} onClose={() => setCreds(null)} />}
    </>
  );
}
