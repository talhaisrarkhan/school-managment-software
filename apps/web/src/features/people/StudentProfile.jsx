'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useAuth } from '../../lib/auth.jsx';
import { useApi } from '../../lib/hooks.js';
import { pkr, date, monthLabel, pct, time } from '../../lib/format.js';
import { PageHeader, Card, Stat, Badge, Tabs, KV, Avatar, Loading, ErrorBox, Empty, Modal, Progress } from '../../components/ui.jsx';
import { ResourceForm } from '../../components/ResourcePage.jsx';
import DataTable from '../../components/DataTable.jsx';
import { DocPage, PrintButton, Signatures } from '../../components/Print.jsx';
import Icon from '../../components/Icon.jsx';
import './people.css';

const ATT_ROWS = [['P', 'Present', 'success'], ['Lt', 'Late', 'warning'], ['L', 'Leave', undefined], ['A', 'Absent', 'danger']];

function AttendanceTab({ att }) {
  if (!att?.total) return <Empty icon="attendance" title="No attendance marked this session" />;
  return (
    <div className="att-breakdown">
      {ATT_ROWS.map(([k, label, tone]) => (
        <div className="row" key={k}>
          <span><Badge tone={tone || 'info'}>{label}</Badge></span>
          <Progress value={pct(att[k] || 0, att.total)} tone={tone} />
          <span className="num"><b>{att[k] || 0}</b> <span className="muted small">/ {att.total}</span></span>
        </div>
      ))}
      <p className="small muted">Counted from the start of the current academic session. “Late” counts as present.</p>
    </div>
  );
}

function ResultsTab({ exams, canOpenResults }) {
  if (!exams.length) return <Empty icon="award" title="No exam marks yet" />;
  return (
    <>
      {canOpenResults && <div className="row" style={{ padding: '14px 16px', justifyContent: 'flex-end' }}><Link href="/exams/results" className="btn btn-secondary btn-sm"><Icon name="award" /> Results & DMC</Link></div>}
      <DataTable
      rowKey="id"
      columns={[
        { key: 'name', label: 'Exam', render: (r) => <span className="cell-title">{r.name}</span> },
        { key: 'term', label: 'Term' },
        { key: 'obtained', label: 'Marks', align: 'right', render: (r) => `${r.obtained ?? 0} / ${r.total}` },
        { key: 'pct', label: 'Percentage', render: (r) => <div className="row" style={{ gap: 8, flexWrap: 'nowrap', minWidth: 150 }}><Progress value={pct(r.obtained, r.total)} /><b className="num">{pct(r.obtained, r.total)}%</b></div> },
        { key: 'is_published', label: 'Result', render: (r) => (r.is_published ? <Badge tone="success">Published</Badge> : <Badge tone="neutral">Not published</Badge>) },
      ]}
      rows={exams}
      />
    </>
  );
}

function FeesTab({ invoices, balance, student, canCollect }) {
  return (
    <>
      <div className="row between" style={{ padding: '14px 16px' }}>
        <div>
          <div className="small muted">Outstanding balance</div>
          <div style={{ fontSize: 20, fontWeight: 800, color: balance > 0 ? 'var(--color-danger-700)' : 'var(--color-accent-700)' }}>{pkr(balance)}</div>
        </div>
        {canCollect && <Link href={`/fees/challans?q=${encodeURIComponent(student.admission_no)}`} className="btn btn-success"><Icon name="wallet" /> Collect fee</Link>}
      </div>
      <DataTable
        empty="No fee challans yet"
        columns={[
          { key: 'challan_no', label: 'Challan #', render: (r) => <span className="mono">{r.challan_no}</span> },
          { key: 'month', label: 'Month', render: (r) => monthLabel(r.month) },
          { key: 'due_date', label: 'Due', render: (r) => date(r.due_date) },
          { key: 'net', label: 'Payable', align: 'right', render: (r) => pkr(r.net) },
          { key: 'paid', label: 'Paid', align: 'right', render: (r) => pkr(r.paid) },
          { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
        ]}
        rows={invoices}
      />
    </>
  );
}

function LibraryTab({ library }) {
  return (
    <DataTable
      empty="No books borrowed"
      columns={[
        { key: 'title', label: 'Book', render: (r) => <span className="cell-title">{r.title}</span> },
        { key: 'issue_date', label: 'Issued', render: (r) => date(r.issue_date) },
        { key: 'due_date', label: 'Due', render: (r) => date(r.due_date) },
        { key: 'return_date', label: 'Returned', render: (r) => date(r.return_date) },
        { key: 'fine', label: 'Fine', align: 'right', render: (r) => (r.fine ? pkr(r.fine) : '—') },
        { key: 'status', label: 'Status', render: (r) => <Badge>{r.status}</Badge> },
      ]}
      rows={library}
    />
  );
}

function CertificatesTab({ studentId }) {
  const { data, loading, error } = useApi('/r/certificates', { f_student_id: studentId, pageSize: 50 });
  if (error) return <div style={{ padding: 16 }}><ErrorBox error={error} /></div>;
  return (
    <>
      <div className="row" style={{ padding: '14px 16px', justifyContent: 'flex-end' }}>
        <Link href={`/certificates?student=${studentId}`} className="btn btn-primary"><Icon name="award" /> Issue certificate</Link>
      </div>
      <DataTable
        loading={loading}
        empty="No certificates issued"
        columns={[
          { key: 'serial_no', label: 'Serial #', render: (r) => <span className="mono">{r.serial_no}</span> },
          { key: 'type', label: 'Certificate' },
          { key: 'issued_on', label: 'Issued on', render: (r) => date(r.issued_on) },
          { key: 'remarks', label: 'Remarks' },
        ]}
        rows={data?.rows}
      />
    </>
  );
}

export default function StudentProfile() {
  const { id } = useParams();
  const { user, meta } = useAuth();
  const { data, loading, error, reload } = useApi(`/students/${id}/profile`);
  const [tab, setTab] = useState('profile');
  const [editing, setEditing] = useState(false);

  if (loading && !data) return <Loading />;
  if (error) {
    return (
      <>
        <PageHeader title="Student profile" crumbs={[{ label: 'Students', to: '/students' }, { label: 'Profile' }]} />
        <ErrorBox error={error} onRetry={reload} />
      </>
    );
  }
  if (!data) return null;

  const s = data.student;
  const limited = data.limited;
  const role = user.role;
  const canEdit = !!meta.students?.canWrite;
  const canCollect = ['admin', 'accountant'].includes(role);
  const canCerts = ['admin', 'principal', 'receptionist'].includes(role);
  const att = data.attendance;
  const attPct = att?.total ? pct((att.P || 0) + (att.Lt || 0), att.total) : null;
  const lastExam = data.exams?.[0];
  const issued = (data.library || []).filter((b) => b.status === 'Issued').length;

  const tabs = [
    { value: 'profile', label: 'Profile' },
    !limited && { value: 'attendance', label: 'Attendance' },
    !limited && { value: 'results', label: 'Results' },
    !limited && { value: 'fees', label: 'Fees' },
    { value: 'library', label: 'Library' },
    canCerts && { value: 'certificates', label: 'Certificates' },
  ].filter(Boolean);

  return (
    <>
      <div className="no-print">
        <PageHeader title={s.name} crumbs={[{ label: 'Students', to: '/students' }, { label: s.admission_no }]} />
        <div className="hero-card" style={{ marginBottom: 16 }}>
          <div className="profile-hero">
            <Avatar name={s.name} size="xl" />
            <div className="who">
              <Badge>{s.status}</Badge>
              <h2 style={{ marginTop: 8 }}>{s.name}</h2>
              <div className="meta">
                <span>{s.gender === 'Female' ? 'D/o' : 'S/o'} {s.father_name || s.parent_name || '—'}</span>
                <span>{s.class_section || 'No class'}</span>
                {s.roll_no && <span>Roll # {s.roll_no}</span>}
                <span className="mono">{s.admission_no}</span>
              </div>
            </div>
            <div className="actions">
              {canEdit && <button type="button" className="btn btn-success" onClick={() => setEditing(true)}><Icon name="edit" /> Edit</button>}
              <PrintButton label="Print record" />
            </div>
          </div>
        </div>

        {!limited && (
          <div className="grid grid-4 keep-2" style={{ marginBottom: 16 }}>
            <Stat label="Attendance this session" value={attPct === null ? '—' : `${attPct}%`} hint={att?.total ? `${(att.P || 0) + (att.Lt || 0)} of ${att.total} days` : 'Not marked yet'} tone="success" icon="attendance" />
            <Stat label="Outstanding dues" value={pkr(data.balance)} hint={data.balance > 0 ? 'Unpaid challans' : 'All clear'} tone={data.balance > 0 ? 'danger' : 'neutral'} icon="wallet" />
            <Stat label="Latest exam" value={lastExam ? `${pct(lastExam.obtained, lastExam.total)}%` : '—'} hint={lastExam?.name || 'No marks yet'} tone="warning" icon="award" />
            <Stat label="Library books" value={issued} hint={issued === 1 ? 'Book with student' : 'Books with student'} tone="neutral" icon="book" />
          </div>
        )}

        <Tabs tabs={tabs} value={tab} onChange={setTab} />

        {tab === 'profile' && (
          <div className="grid grid-2">
            <Card title="Student">
              <KV items={[
                ['Admission #', <span className="mono">{s.admission_no}</span>], ['Admission date', date(s.admission_date)],
                ['Class / section', s.class_section], ['Roll #', s.roll_no], ['Gender', s.gender], ['Date of birth', date(s.dob)],
                ['B-Form / CNIC', s.b_form], ['Religion', s.religion], ['Blood group', s.blood_group], ['Contact mobile', s.phone],
                ['Address', [s.address, s.city].filter(Boolean).join(', ') || '—'], ['Previous school', s.previous_school],
                ['Board reg. #', s.board_reg_no], !limited && ['Fee concession', s.concession_percent ? `${s.concession_percent}% (${s.concession_reason || '—'})` : 'None'],
                s.leaving_date && ['Leaving date', date(s.leaving_date)],
              ]} />
            </Card>
            <div className="stack">
              <Card title="Parent / guardian">
                <KV items={[
                  ['Father / guardian', s.parent_name || s.father_name], ['Father CNIC', s.father_cnic], ['Father mobile', s.father_phone],
                  ['Mother', s.mother_name], ['Email', s.parent_email], ['Address', s.parent_address],
                ]} />
                {data.siblings?.length > 0 && (
                  <>
                    <div className="divider" />
                    <div className="small muted" style={{ marginBottom: 6 }}>Siblings in this school</div>
                    <div className="chip-group">
                      {data.siblings.map((x) => <Link key={x.id} className="chip" href={`/students/${x.id}`}>{x.name} · {x.class_section}</Link>)}
                    </div>
                  </>
                )}
              </Card>
              {(data.transport || data.hostel) && (
                <Card title="Transport & hostel">
                  <KV items={[
                    data.transport && ['Route', data.transport.name], data.transport && ['Pick-up / drop', `${time(data.transport.pickup_time)} / ${time(data.transport.drop_time)}`],
                    data.transport && ['Vehicle', data.transport.reg_no], data.transport && ['Driver', [data.transport.driver_name, data.transport.driver_phone].filter(Boolean).join(' · ')],
                    data.hostel && ['Hostel', `${data.hostel.hostel} – Room ${data.hostel.room_no}`], data.hostel && !limited && ['Hostel fee', pkr(data.hostel.monthly_fee)],
                  ]} />
                </Card>
              )}
              {data.logins?.length > 0 && (
                <Card title="Portal logins">
                  <ul className="list" style={{ margin: '-8px -20px' }}>
                    {data.logins.map((l) => (
                      <li key={l.username}>
                        <Icon name="key" size={16} />
                        <div style={{ flex: 1 }}><div className="cell-title mono">{l.username}</div><div className="cell-sub" style={{ textTransform: 'capitalize' }}>{l.role} · last sign-in {l.last_login ? date(l.last_login) : 'never'}</div></div>
                        <Badge tone={l.active ? 'success' : 'neutral'}>{l.active ? 'Active' : 'Disabled'}</Badge>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}
            </div>
          </div>
        )}
        {tab === 'attendance' && <Card title="Attendance this session"><AttendanceTab att={att} /></Card>}
        {tab === 'results' && <Card title="Exam results" flush><ResultsTab exams={data.exams} canOpenResults={['admin', 'principal', 'teacher'].includes(role)} /></Card>}
        {tab === 'fees' && <Card title="Fee challans" sub="Last 12 months" flush><FeesTab invoices={data.invoices} balance={data.balance} student={s} canCollect={canCollect} /></Card>}
        {tab === 'library' && <Card title="Library" flush><LibraryTab library={data.library} /></Card>}
        {tab === 'certificates' && <Card title="Certificates" flush><CertificatesTab studentId={s.id} /></Card>}
      </div>

      <div className="print-only">
        <DocPage title="Student Record">
          <table>
            <tbody>
              {[['Name', s.name], ['Father / guardian', s.parent_name || s.father_name], ['Admission #', s.admission_no], ['Admission date', date(s.admission_date)],
                ['Class / section', s.class_section], ['Roll #', s.roll_no], ['Gender', s.gender], ['Date of birth', date(s.dob)], ['B-Form / CNIC', s.b_form],
                ['Blood group', s.blood_group], ['Father CNIC', s.father_cnic], ['Father mobile', s.father_phone], ['Address', [s.address, s.city].filter(Boolean).join(', ')],
                ['Status', s.status], !limited && ['Attendance this session', attPct === null ? '—' : `${attPct}%`], !limited && ['Outstanding dues', pkr(data.balance)],
              ].filter(Boolean).map(([k, v]) => <tr key={k}><th style={{ width: '35%' }}>{k}</th><td>{v || '—'}</td></tr>)}
            </tbody>
          </table>
          <Signatures items={['Class teacher', 'Principal']} />
        </DocPage>
      </div>

      {editing && meta.students && (
        <Modal title="Edit student" onClose={() => setEditing(false)} size="lg">
          <ResourceForm meta={meta.students} initial={s} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); reload(); }} />
        </Modal>
      )}
    </>
  );
}
