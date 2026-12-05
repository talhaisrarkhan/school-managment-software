'use client';

import { useState } from 'react';
import { useApi } from '../../lib/hooks.js';
import { post } from '../../lib/api.js';
import { date } from '../../lib/format.js';
import { PageHeader, Card, ErrorBox, Loading, Empty, Badge, Tabs, Avatar, Modal, Field, useUi } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import { schoolDays } from './leaveDays.js';
import './comm.css';

const TABS = [{ value: 'Pending', label: 'Pending' }, { value: 'Approved', label: 'Approved' }, { value: 'Rejected', label: 'Rejected' }, { value: '', label: 'All' }];

export default function LeavesReview() {
  const [status, setStatus] = useState('Pending');
  const { data, loading, error, reload } = useApi('/leaves/all', { status });
  const pending = useApi('/leaves/all', { status: 'Pending' });
  const { toast } = useUi();
  const [busyId, setBusyId] = useState(null);
  const [deciding, setDeciding] = useState(null); // { r, next }
  const [remarks, setRemarks] = useState('');

  function review(r, next) { setRemarks(''); setDeciding({ r, next }); }

  async function submitReview() {
    const { r, next } = deciding;
    setBusyId(r.id);
    try {
      await post(`/leaves/${r.id}/review`, { status: next, remarks });
      toast(`Leave ${next.toLowerCase()}.`);
      setDeciding(null);
      reload(); pending.reload();
    } catch (e) { toast(e.message, 'error'); } finally { setBusyId(null); }
  }

  const rows = data?.rows || [];
  const nPending = pending.data?.rows?.length;
  return (
    <>
      <PageHeader title="Leave requests" subtitle={nPending ? `${nPending} waiting for your decision` : 'Staff and student leave applications'} />
      <Tabs tabs={TABS.map((t) => (t.value === 'Pending' && nPending ? { ...t, label: `Pending (${nPending})` } : t))} value={status} onChange={setStatus} />
      <Card flush>
        {error ? <div style={{ padding: 16 }}><ErrorBox error={error} onRetry={reload} /></div> : loading && !data ? <Loading /> : rows.length ? (
          <div style={{ opacity: loading ? 0.6 : 1 }}>
            {rows.map((r) => {
              const days = schoolDays(r.from_date, r.to_date);
              return (
                <article key={r.id} className="req-card">
                  <Avatar name={r.applicant_name} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="row" style={{ gap: 8 }}>
                      <span className="cell-title">{r.applicant_name}</span>
                      <Badge tone={r.applicant_type === 'Student' ? 'info' : 'neutral'}>{r.applicant_type === 'Student' ? `Student · ${r.class_section || ''}` : r.designation || 'Staff'}</Badge>
                    </div>
                    <div className="cell-sub" style={{ marginTop: 2 }}>
                      <b style={{ color: 'var(--text)' }}>{r.leave_type}</b> · {date(r.from_date, { withDay: true })}{r.to_date !== r.from_date ? ` – ${date(r.to_date, { withDay: true })}` : ''} · <span className="leave-days">{days} day{days === 1 ? '' : 's'}</span>
                    </div>
                    {r.reason && <p className="small" style={{ marginTop: 6, color: 'var(--text-soft)' }}>“{r.reason}”</p>}
                    <div className="cell-sub" style={{ marginTop: 4 }}>
                      Applied {date(r.created_at)}{r.applicant_type === 'Student' && r.applicant_role === 'parent' ? ' by parent' : ''}
                      {r.reviewed_at ? ` · ${r.status} by ${r.reviewed_by_name || 'management'} on ${date(r.reviewed_at)}` : ''}
                    </div>
                    {r.review_remarks && <div className="small" style={{ marginTop: 4 }}><b>Remarks:</b> {r.review_remarks}</div>}
                  </div>
                  {r.status === 'Pending' ? (
                    <div className="actions">
                      <button type="button" className="btn btn-success btn-sm" disabled={busyId === r.id} onClick={() => review(r, 'Approved')}><Icon name="check" /> Approve</button>
                      <button type="button" className="btn btn-secondary btn-sm" disabled={busyId === r.id} onClick={() => review(r, 'Rejected')}><Icon name="x" /> Reject</button>
                    </div>
                  ) : <Badge>{r.status}</Badge>}
                </article>
              );
            })}
          </div>
        ) : <Empty icon="checkcircle" title={status === 'Pending' ? 'No pending requests — all caught up' : 'No leave requests here'} />}
      </Card>
      {deciding && (
        <Modal
          title={`${deciding.next === 'Approved' ? 'Approve' : 'Reject'} leave for ${deciding.r.applicant_name}?`}
          size="sm" onClose={() => setDeciding(null)}
          footer={(
            <>
              <button type="button" className="btn btn-secondary" onClick={() => setDeciding(null)}>Cancel</button>
              <button type="button" className={`btn ${deciding.next === 'Approved' ? 'btn-success' : 'btn-danger'}`} disabled={busyId === deciding.r.id} onClick={submitReview}>
                {deciding.next === 'Approved' ? 'Approve' : 'Reject'}
              </button>
            </>
          )}
        >
          <p style={{ marginBottom: 14 }}>
            {deciding.r.leave_type} leave, {date(deciding.r.from_date)}{deciding.r.to_date !== deciding.r.from_date ? ` – ${date(deciding.r.to_date)}` : ''}.
            {deciding.next === 'Approved' && deciding.r.student_id ? ' The days will be marked as Leave (L) in the attendance register.' : ''}
          </p>
          <Field label="Remarks (optional)" help="Shown to the applicant" htmlFor="lv-remarks">
            <textarea id="lv-remarks" rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} maxLength={500} />
          </Field>
        </Modal>
      )}
    </>
  );
}
