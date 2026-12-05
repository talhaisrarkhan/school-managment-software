'use client';

import { useState } from 'react';
import { useAuth } from '../../lib/auth.jsx';
import { useApi } from '../../lib/hooks.js';
import { post } from '../../lib/api.js';
import { date, today } from '../../lib/format.js';
import { PageHeader, Card, Field, ErrorBox, Loading, Empty, Badge, useUi } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import { usePortal } from '../portal/usePortal.jsx';
import { schoolDays } from './leaveDays.js';
import './comm.css';

const STAFF_TYPES = ['Casual', 'Sick', 'Earned', 'Maternity', 'Other'];
const FAMILY_TYPES = [['Sick', 'Sick / medical'], ['Casual', 'Family / urgent work'], ['Other', 'Other']];


function ApplyForm({ onDone }) {
  const { user } = useAuth();
  const family = ['student', 'parent'].includes(user.role);
  const portal = usePortal();
  const { toast } = useUi();
  const [form, setForm] = useState({ leave_type: family ? 'Sick' : 'Casual', from_date: today(), to_date: today(), reason: '', student_id: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const studentId = form.student_id || portal.child?.id || '';
  const days = schoolDays(form.from_date, form.to_date);

  async function submit(e) {
    e.preventDefault();
    setErrors({}); setError(null);
    if (form.to_date < form.from_date) { setErrors({ to_date: 'Must be on or after the start date' }); return; }
    setBusy(true);
    try {
      await post('/leaves', { ...form, student_id: family ? studentId : undefined });
      toast('Leave application submitted.');
      setForm((f) => ({ ...f, reason: '' }));
      onDone();
    } catch (err) { setError(err); setErrors(err.details || {}); } finally { setBusy(false); }
  }

  return (
    <Card title="Apply for leave" sub={family ? 'The class teacher and principal are notified' : 'Sent to the principal for approval'}>
      {error && <div style={{ marginBottom: 12 }}><ErrorBox error={error} /></div>}
      <form onSubmit={submit} noValidate>
        <div className="form-grid">
          {user.role === 'parent' && (
            <Field label="Child" required className="full" htmlFor="lv-child">
              <select id="lv-child" value={studentId} onChange={set('student_id')} disabled={portal.loading}>
                {portal.children.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.class_section}</option>)}
              </select>
            </Field>
          )}
          <Field label="Type of leave" required className="full" htmlFor="lv-type">
            <select id="lv-type" value={form.leave_type} onChange={set('leave_type')}>
              {family ? FAMILY_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>) : STAFF_TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="From" required error={errors.from_date} htmlFor="lv-from">
            <input id="lv-from" type="date" value={form.from_date} onChange={(e) => setForm((f) => ({ ...f, from_date: e.target.value, to_date: f.to_date < e.target.value ? e.target.value : f.to_date }))} />
          </Field>
          <Field label="To" required error={errors.to_date} htmlFor="lv-to">
            <input id="lv-to" type="date" value={form.to_date} min={form.from_date} onChange={set('to_date')} />
          </Field>
          <Field label="Reason" required error={errors.reason} className="full" htmlFor="lv-reason" help={family ? 'e.g. fever, family wedding out of city' : undefined}>
            <textarea id="lv-reason" value={form.reason} onChange={set('reason')} rows={3} maxLength={1000} />
          </Field>
        </div>
        <div className="row between">
          <span className="leave-days">{days} school day{days === 1 ? '' : 's'}</span>
          <button type="submit" className="btn btn-primary" disabled={busy || (user.role === 'parent' && !studentId)}>{busy ? 'Submitting…' : 'Submit application'}</button>
        </div>
      </form>
    </Card>
  );
}

export default function Leaves() {
  const { data, loading, error, reload } = useApi('/leaves/mine');
  const rows = data?.rows || [];
  return (
    <>
      <PageHeader title="Leave" subtitle="Apply for leave and track approval" />
      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <ApplyForm onDone={reload} />
        <Card title="My applications" flush>
          {error ? <div style={{ padding: 16 }}><ErrorBox error={error} onRetry={reload} /></div> : loading && !data ? <Loading /> : rows.length ? (
            <ul className="list">
              {rows.map((r) => (
                <li key={r.id} style={{ alignItems: 'flex-start' }}>
                  <span className="icon-dot" aria-hidden="true"><Icon name="calendarcheck" /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="cell-title">{r.leave_type} leave{r.applicant_type === 'Student' ? ` — ${r.applicant_name}` : ''}</div>
                    <div className="cell-sub">
                      {date(r.from_date)}{r.to_date !== r.from_date ? ` – ${date(r.to_date)}` : ''} · {schoolDays(r.from_date, r.to_date)} day{schoolDays(r.from_date, r.to_date) === 1 ? '' : 's'}
                    </div>
                    {r.reason && <div className="small" style={{ color: 'var(--text-soft)', marginTop: 2 }}>{r.reason}</div>}
                    <div className="cell-sub" style={{ marginTop: 2 }}>Applied {date(r.created_at)}{r.reviewed_at ? ` · ${r.status.toLowerCase()} ${date(r.reviewed_at)}` : ''}</div>
                    {r.review_remarks && <div className="small" style={{ marginTop: 2 }}><b>School’s remarks:</b> {r.review_remarks}</div>}
                  </div>
                  <Badge>{r.status}</Badge>
                </li>
              ))}
            </ul>
          ) : <Empty icon="calendarcheck" title="No leave applications yet" />}
        </Card>
      </div>
    </>
  );
}
