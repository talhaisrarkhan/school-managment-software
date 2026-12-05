'use client';

import { useState } from 'react';
import { useApi } from '../../lib/hooks.js';
import { post } from '../../lib/api.js';
import { date } from '../../lib/format.js';
import { PageHeader, Card, Field, ErrorBox, Loading, Empty, Badge, useUi } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import './comm.css';

const CATEGORIES = ['Academic', 'Fee', 'Transport', 'Discipline', 'Facility', 'Teacher', 'Other'];
const STATUS_TONE = { Open: 'warning', 'In Progress': 'info', Resolved: 'success' };

export default function Complaints() {
  const { data, loading, error, reload } = useApi('/complaints/mine');
  const { toast } = useUi();
  const [form, setForm] = useState({ category: 'Academic', description: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setErrors({}); setFormError(null);
    if (form.description.trim().length < 10) { setErrors({ description: 'Please describe the issue (at least 10 characters)' }); return; }
    setBusy(true);
    try {
      await post('/complaints/mine', form);
      toast('Thank you — your message has been sent to the school.');
      setForm((f) => ({ ...f, description: '' }));
      reload();
    } catch (err) { setFormError(err); setErrors(err.details || {}); } finally { setBusy(false); }
  }

  const rows = data?.rows || [];
  return (
    <>
      <PageHeader title="Complaints & feedback" subtitle="Tell the school about a problem or share a suggestion" />
      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <Card title="New complaint or suggestion">
          {formError && <div style={{ marginBottom: 12 }}><ErrorBox error={formError} /></div>}
          <form onSubmit={submit} noValidate>
            <Field label="About" required htmlFor="cp-cat">
              <select id="cp-cat" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Details" required error={errors.description} help="Include the date, class and anything that will help the school look into it." htmlFor="cp-desc">
              <textarea id="cp-desc" dir="auto" rows={5} maxLength={2000} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </Field>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Sending…' : 'Send to school'}</button>
          </form>
        </Card>
        <Card title="My messages" flush>
          {error ? <div style={{ padding: 16 }}><ErrorBox error={error} onRetry={reload} /></div> : loading && !data ? <Loading /> : rows.length ? (
            <ul className="list">
              {rows.map((c) => (
                <li key={c.id} style={{ alignItems: 'flex-start' }}>
                  <span className="icon-dot" aria-hidden="true"><Icon name="inbox" /></span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="row" style={{ gap: 8 }}><span className="cell-title">{c.category}</span><span className="cell-sub">{date(c.date)}</span></div>
                    <p className="small" style={{ color: 'var(--text-soft)', marginTop: 2, whiteSpace: 'pre-line' }} dir="auto">{c.description}</p>
                    {c.action_taken && (
                      <div className="green-panel" style={{ padding: '10px 12px', marginTop: 8, fontSize: 13 }}>
                        <b>School’s response:</b> {c.action_taken}
                      </div>
                    )}
                  </div>
                  <Badge tone={STATUS_TONE[c.status]}>{c.status}</Badge>
                </li>
              ))}
            </ul>
          ) : <Empty icon="inbox" title="You have not sent any messages yet" />}
        </Card>
      </div>
    </>
  );
}
