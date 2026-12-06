'use client';

import { useState } from 'react';
import Link from 'next/link';
import { download, get, post } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { date, num, today } from '../../lib/format.js';
import { Badge, Card, Empty, ErrorBox, Loading, PageHeader, Stat, useAction } from '../../components/ui.jsx';
import { BarChart, HBarList } from '../../components/Charts.jsx';
import Icon from '../../components/Icon.jsx';
import { CredentialsModal, RejectModal, SchoolFormModal, SchoolInspectModal } from './SchoolFormModal.jsx';

export default function SuperadminDashboard() {
  const { data, loading, error, reload } = useApi('/superadmin/dashboard');
  const [run, busy] = useAction();
  const [runBackup, backingUp] = useAction();
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [inspectDetail, setInspectDetail] = useState(null);
  const [creds, setCreds] = useState(null);

  const s = data?.summary || {};
  const series = data?.series || {};
  const pending = data?.pendingRequests || [];
  const inquiries = data?.recentInquiries || [];
  const audit = data?.recentAudit || [];

  async function approve(school) {
    const out = await run(() => post(`/superadmin/schools/${school.id}/approve`, {}), `${school.name} approved and published to Marketplace.`);
    if (out?.credentials) setCreds({ schoolName: school.name, credentials: out.credentials });
    reload();
  }

  async function inspect(school) {
    const detail = await get(`/superadmin/schools/${school.id}`);
    setInspectDetail(detail);
  }

  return (
    <>
      <PageHeader
        title="Superadmin Command Center"
        subtitle="Platform-wide analytics, school registration approvals, and marketplace governance"
        actions={(
          <div className="row">
            <Link href="/" className="btn btn-secondary"><Icon name="compass" /> Live Marketplace</Link>
            <button type="button" className="btn btn-secondary" disabled={backingUp} onClick={() => runBackup(() => download('/admin/backup', `taleem360-backup-${today()}.db`), 'Platform backup downloaded. Keep it private: it holds every school\'s data.')}>
              <Icon name="download" /> {backingUp ? 'Preparing…' : 'Backup'}
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setAddOpen(true)}><Icon name="plus" /> Add School / Academy</button>
          </div>
        )}
      />

      <div className="hero-card" style={{ marginBottom: 16 }}>
        <div className="row between" style={{ alignItems: 'flex-end', position: 'relative', zIndex: 1 }}>
          <div>
            <span className="badge">Taleem360 Platform HQ</span>
            <h2 style={{ fontSize: 25, fontWeight: 800, marginTop: 10, letterSpacing: '-0.025em' }}>
              {s.pendingSchools ? `${s.pendingSchools} institution registration${s.pendingSchools === 1 ? '' : 's'} awaiting your approval` : 'All registration requests reviewed'}
            </h2>
            <p style={{ marginTop: 4 }}>
              Monitoring {num(s.totalSchools)} institutions across {num(s.totalCities)} cities · {num(s.totalStudents)} students on network
            </p>
          </div>
          <div className="row">
            <Link href="/superadmin/schools?status=Pending" className="btn btn-success btn-lg">
              <Icon name="building" /> Review Queue ({s.pendingSchools ?? 0})
            </Link>
          </div>
        </div>
      </div>

      <div className="tiles" style={{ marginBottom: 16 }}>
        <Link href="/superadmin/schools" className="tile blue"><Icon name="building" />All Schools</Link>
        <Link href="/superadmin/schools?status=Pending" className="tile"><Icon name="checkcircle" />Approvals ({s.pendingSchools ?? 0})</Link>
        <Link href="/superadmin/reports" className="tile blue"><Icon name="chart" />Analytics Reports</Link>
        <Link href="/superadmin/inquiries" className="tile"><Icon name="inbox" />Inquiries ({s.newInquiries ?? 0})</Link>
        <Link href="/m/audit_log" className="tile blue"><Icon name="shield" />Audit Log</Link>
        <Link href="/" className="tile"><Icon name="compass" />Marketplace</Link>
      </div>

      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && (
        <div className="stack">
          <div className="grid grid-4 keep-2">
            <Stat label="Total Institutions" value={num(s.totalSchools)} hint={`${num(s.approvedSchools)} live · ${num(s.pendingSchools)} pending`} tone="primary" icon="building" to="/superadmin/schools" />
            <Stat label="Pending Approvals" value={num(s.pendingSchools)} hint={s.pendingSchools ? 'Action required' : 'Queue clear'} tone={s.pendingSchools ? 'warning' : 'success'} icon="inbox" to="/superadmin/schools?status=Pending" />
            <Stat label="Cities Covered" value={num(s.totalCities)} hint={`${num(s.featuredSchools)} featured listings`} tone="success" icon="mappin" to="/superadmin/reports" />
            <Stat label="Marketplace Inquiries" value={num(s.totalInquiries)} hint={`${num(s.newInquiries)} new leads`} tone="neutral" icon="send" to="/superadmin/inquiries" />
            <Stat label="Network Students" value={num(s.totalStudents)} hint="Across approved institutions" tone="neutral" icon="students" to="/superadmin/reports" />
            <Stat label="Network Faculty" value={num(s.totalStaff)} hint="Teachers & campus staff" tone="neutral" icon="staff" to="/superadmin/reports" />
            <Stat label="Approval Rate" value={`${s.approvalRate ?? 0}%`} hint={`${num(s.suspendedSchools)} suspended · ${num(s.rejectedSchools)} declined`} tone="success" icon="award" to="/superadmin/reports" />
            <Stat label="Portal Accounts" value={num(s.totalUsers)} hint="Active campus users" tone="neutral" icon="users" to="/superadmin/schools" />
          </div>

          <div className="grid grid-main">
            <Card title="Platform Growth & Inquiries" sub="New school registrations vs marketplace inquiries (last 6 months)">
              <BarChart
                data={series.trend || []}
                series={[{ key: 'value', label: 'School Registrations' }, { key: 'value2', label: 'Marketplace Inquiries' }]}
                labelHeader="Month"
              />
            </Card>
            <Card title="Institutions by Type" sub="Schools, academies & colleges">
              {series.byType?.length ? <HBarList data={series.byType} /> : <Empty title="No institutions yet" />}
            </Card>
          </div>

          <div className="grid grid-2">
            <Card
              title="Pending Registration Requests"
              sub="Approve to publish on Marketplace and activate Campus Admin login"
              flush
              actions={<Link href="/superadmin/schools?status=Pending" className="btn btn-ghost btn-sm">Manage all</Link>}
            >
              {pending.length ? (
                <ul className="list">
                  {pending.map((r) => (
                    <li key={r.id}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="cell-title">{r.name}</div>
                        <div className="cell-sub">{r.type} · {r.city} · Admin: <span className="mono">{r.admin_username || '—'}</span> · {date(r.created_at)}</div>
                      </div>
                      <div className="row" style={{ gap: 6, flexShrink: 0 }}>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => inspect(r)}>Inspect</button>
                        <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => setRejecting(r)}>Decline</button>
                        <button type="button" className="btn btn-success btn-sm" disabled={busy} onClick={() => approve(r)}><Icon name="check" /> Approve</button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : <Empty icon="checkcircle" title="No pending registration requests" />}
            </Card>

            <Card title="City-wise Institution Density" sub="Registered schools & academies per city" actions={<Link href="/superadmin/reports" className="btn btn-ghost btn-sm">Full report</Link>}>
              {series.byCity?.length ? <HBarList data={series.byCity} /> : <Empty title="No city data yet" />}
            </Card>
          </div>

          <div className="grid grid-2">
            <Card title="Recent Marketplace Inquiries" flush actions={<Link href="/superadmin/inquiries" className="btn btn-ghost btn-sm">View all</Link>}>
              {inquiries.length ? (
                <ul className="list">
                  {inquiries.map((q) => (
                    <li key={q.id}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="cell-title">{q.sender_name} → {q.school_name}</div>
                        <div className="cell-sub">{q.school_city} · {q.sender_phone}{q.program_sought ? ` · ${q.program_sought}` : ''}</div>
                      </div>
                      <Badge>{q.status}</Badge>
                    </li>
                  ))}
                </ul>
              ) : <Empty title="No marketplace inquiries yet" />}
            </Card>

            <Card title="Recent Platform Activity" flush actions={<Link href="/m/audit_log" className="btn btn-ghost btn-sm">Audit log</Link>}>
              {audit.length ? (
                <ul className="list">
                  {audit.map((a) => (
                    <li key={a.id}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="cell-title">{a.action} · {a.entity || 'system'}</div>
                        <div className="cell-sub">{a.username || 'public'} · {a.at}</div>
                      </div>
                      {a.entity_id ? <Badge tone="neutral">#{a.entity_id}</Badge> : null}
                    </li>
                  ))}
                </ul>
              ) : <Empty title="No recent activity" />}
            </Card>
          </div>
        </div>
      )}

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
