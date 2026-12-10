'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth.jsx';
import { post, isNative, serverUrl, setToken } from '../lib/api.js';
import { ROLE_LABEL, date } from '../lib/format.js';
import { PageHeader, Card, KV, Field, ErrorBox, useUi, Avatar } from '../components/ui.jsx';
import { ServerSettings } from './Login.jsx';
import Icon from '../components/Icon.jsx';

export default function Account() {
  const { user, profile, school, logout } = useAuth();
  const { toast, confirm } = useUi();
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [serverOpen, setServerOpen] = useState(false);

  useEffect(() => {
    if (window.location.hash === '#password') document.getElementById('cur-pw')?.focus();
  }, []);

  async function signOutEverywhere() {
    const ok = await confirm({ title: 'Sign out everywhere?', message: 'Every phone, computer and app signed in to your account, including this one, will be signed out.', confirmLabel: 'Sign out everywhere', cancelLabel: 'Cancel', danger: true });
    if (!ok) return;
    try { await post('/auth/logout-all'); logout(); } catch (err) { toast(err.message, 'error'); }
  }

  async function submit(e) {
    e.preventDefault();
    setErrors({}); setError(null);
    if (form.next !== form.confirm) { setErrors({ confirm: 'Passwords do not match' }); return; }
    setBusy(true);
    try {
      const out = await post('/auth/change-password', { current: form.current, next: form.next });
      // Changing the password signs out every other device; this one continues with the fresh token.
      if (out?.token) setToken(out.token);
      toast('Password changed. Other devices have been signed out.');
      setForm({ current: '', next: '', confirm: '' });
    } catch (err) { setErrors(err.details || {}); setError(err); } finally { setBusy(false); }
  }

  const staff = profile.staff;
  const student = profile.student;
  const parent = profile.parent;
  return (
    <>
      <PageHeader title="My account" subtitle="Your profile and sign-in details" />
      <div className="grid grid-2">
        <Card title="Profile">
          <div className="row" style={{ marginBottom: 16 }}>
            <Avatar name={user.full_name} size="lg" />
            <div><h2>{user.full_name}</h2><div className="muted">@{user.username} · {ROLE_LABEL[user.role]}</div></div>
          </div>
          <KV items={[
            staff && ['Employee #', staff.employee_no], staff && ['Designation', staff.designation], staff && ['Department', staff.department],
            student && ['Admission #', student.admission_no], student && ['Class', student.class_section || student.section_label],
            parent && ['Father CNIC', parent.father_cnic], parent && ['Children', (profile.children || []).map((c) => c.name).join(', ')],
            ['Mobile', staff?.phone || parent?.father_phone || user.phone], ['Email', staff?.email || parent?.email || user.email],
            ['Last sign-in', user.last_login ? date(user.last_login) : '—'], ['School', school.school_name],
          ]} />
        </Card>
        <Card title="Change password" id="password">
          {error && <div style={{ marginBottom: 12 }}><ErrorBox error={error} /></div>}
          <form onSubmit={submit}>
            <Field label="Current password" error={errors.current} htmlFor="cur-pw"><input id="cur-pw" type="password" autoComplete="current-password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} required /></Field>
            <Field label="New password" error={errors.next} help="At least 8 characters, with a letter and a number" htmlFor="new-pw"><input id="new-pw" type="password" autoComplete="new-password" value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} required /></Field>
            <Field label="Confirm new password" error={errors.confirm} htmlFor="conf-pw"><input id="conf-pw" type="password" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} required /></Field>
            <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Change password'}</button>
          </form>
        </Card>
      </div>
      <div className="row" style={{ marginTop: 16 }}>
        {isNative() && <button type="button" className="btn btn-secondary" onClick={() => setServerOpen(true)}><Icon name="server" /> Server: {serverUrl()}</button>}
        <button type="button" className="btn btn-secondary" onClick={logout}><Icon name="logout" /> Sign out</button>
        <button type="button" className="btn btn-ghost" onClick={signOutEverywhere}><Icon name="shield" /> Sign out everywhere</button>
      </div>
      {serverOpen && <ServerSettings onClose={() => setServerOpen(false)} />}
    </>
  );
}
