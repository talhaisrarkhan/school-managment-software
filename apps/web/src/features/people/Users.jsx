'use client';

import { useState } from 'react';
import { useAuth } from '../../lib/auth.jsx';
import { post } from '../../lib/api.js';
import { ROLE_LABEL, today } from '../../lib/format.js';
import { Card, Modal, Alert, useUi, useAction } from '../../components/ui.jsx';
import ResourcePage from '../../components/ResourcePage.jsx';
import DataTable from '../../components/DataTable.jsx';
import { DocPage, PrintButton } from '../../components/Print.jsx';
import Icon from '../../components/Icon.jsx';
import './people.css';

const TYPES = [
  { value: 'students', label: 'Students', help: 'Username = admission number (e.g. adm-2026-0042)' },
  { value: 'parents', label: 'Parents', help: 'Username = father’s CNIC, digits only. One login covers all siblings.' },
  { value: 'staff', label: 'Staff', help: 'Username = employee number. Role follows the designation (teacher, accountant, librarian…).' },
];

function Credential({ label, value }) {
  const { toast } = useUi();
  return (
    <div className="credential">
      <div style={{ flex: 1 }}><div className="small muted">{label}</div><code>{value}</code></div>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard?.writeText(value).then(() => toast('Copied.'), () => {})} aria-label={`Copy ${label.toLowerCase()}`}><Icon name="copy" /> Copy</button>
    </div>
  );
}

function downloadCsv(rows, type) {
  const esc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const csv = [['Name', 'Role', 'Username', 'Password'], ...rows.map((r) => [r.name, ROLE_LABEL[r.role] || r.role, r.username, r.password])].map((r) => r.map(esc).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `taleem360-${type}-logins-${today()}.csv` });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export default function Users() {
  const { user, school } = useAuth();
  const { confirm } = useUi();
  const [run, busy] = useAction();
  const [reset, setReset] = useState(null); // { username, password }
  const [genOpen, setGenOpen] = useState(false);
  const [genType, setGenType] = useState('students');
  const [created, setCreated] = useState(null); // { type, rows }
  const [listKey, setListKey] = useState(0);

  async function resetPassword(r) {
    if (r.id === user.id) return;
    const ok = await confirm({ title: `Reset password for ${r.username}?`, message: `${r.full_name} will need the new password to sign in. Their current password stops working immediately.`, confirmLabel: 'Reset password', danger: true });
    if (!ok) return;
    const out = await run(() => post(`/users/${r.id}/reset-password`, {}));
    setReset(out);
  }

  async function generate() {
    const out = await run(() => post('/users/generate', { type: genType }), (o) => (o.created.length ? `${o.created.length} login${o.created.length === 1 ? '' : 's'} created.` : 'Everyone already has a login.'));
    setGenOpen(false);
    setCreated({ type: genType, rows: out.created });
    setListKey((k) => k + 1);
  }

  return (
    <>
      <div className="no-print">
        {created && (
          <div style={{ marginBottom: 16 }}>
            <Card
              title={`New ${created.type} logins`}
              sub="Passwords are shown only now — print or download them before leaving this page"
              flush
              actions={created.rows.length > 0 && (
                <div className="row" style={{ gap: 6 }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => downloadCsv(created.rows, created.type)}><Icon name="download" /> CSV</button>
                  <PrintButton className="btn btn-primary btn-sm" />
                  <button type="button" className="btn btn-ghost btn-sm btn-icon" onClick={() => setCreated(null)} aria-label="Dismiss"><Icon name="x" /></button>
                </div>
              )}
            >
              <DataTable
                compact rowKey="username" rows={created.rows}
                empty={`Every active ${created.type === 'staff' ? 'staff member' : created.type.slice(0, -1)} already has a login`}
                columns={[
                  { key: 'name', label: 'Name', render: (r) => <span className="cell-title">{r.name}</span> },
                  { key: 'role', label: 'Role', render: (r) => ROLE_LABEL[r.role] || r.role },
                  { key: 'username', label: 'Username', render: (r) => <span className="mono">{r.username}</span> },
                  { key: 'password', label: 'Password', render: (r) => <span className="mono">{r.password}</span> },
                ]}
              />
            </Card>
          </div>
        )}
        <ResourcePage
          key={listKey}
          res="users"
          subtitle="Every portal login — staff, students and parents"
          intro={<Alert tone="info">Students sign in with their admission number, parents with the father’s CNIC (digits only) and staff with their employee number. Use <b>Generate logins</b> to create them in bulk.</Alert>}
          headerActions={<button type="button" className="btn btn-secondary" onClick={() => setGenOpen(true)}><Icon name="users" /> Generate logins</button>}
          extraActions={(r) => r.id !== user.id && (
            <button type="button" className="btn btn-ghost btn-sm btn-icon" title="Reset password" aria-label={`Reset password for ${r.username}`} onClick={() => resetPassword(r)}><Icon name="key" /></button>
          )}
        />
      </div>

      {created?.rows.length > 0 && (
        <div className="print-only cred-print">
          <DocPage title={`Portal logins — ${created.type}`} school={school} subtitle={`Generated on ${today()} · keep confidential`}>
            <table>
              <thead><tr><th>#</th><th>Name</th><th>Role</th><th>Username</th><th>Password</th></tr></thead>
              <tbody>{created.rows.map((r, i) => <tr key={r.username}><td>{i + 1}</td><td>{r.name}</td><td>{ROLE_LABEL[r.role] || r.role}</td><td>{r.username}</td><td>{r.password}</td></tr>)}</tbody>
            </table>
            <p style={{ marginTop: 10, fontSize: 11 }}>Sign in on the school portal or the Taleem360 app and change the password after the first sign-in.</p>
          </DocPage>
        </div>
      )}

      {reset && (
        <Modal title="New password" size="sm" onClose={() => setReset(null)} footer={<button type="button" className="btn btn-primary" onClick={() => setReset(null)}>Done</button>}>
          <div className="stack" style={{ gap: 10 }}>
            <Credential label="Username" value={reset.username} />
            <Credential label="New password" value={reset.password} />
            <Alert tone="warning">This password is shown only once. Share it privately and ask the user to change it after signing in.</Alert>
          </div>
        </Modal>
      )}

      {genOpen && (
        <Modal
          title="Generate portal logins" onClose={() => setGenOpen(false)}
          footer={<><button type="button" className="btn btn-secondary" onClick={() => setGenOpen(false)}>Cancel</button><button type="button" className="btn btn-success" disabled={busy} onClick={generate}>{busy ? 'Generating…' : 'Generate logins'}</button></>}
        >
          <p className="muted" style={{ marginBottom: 14 }}>Creates a login with a random password for everyone in the group who does not have one yet. Existing logins are not changed.</p>
          <fieldset>
            <legend>Who needs logins?</legend>
            {TYPES.map((t) => (
              <label key={t.value} className="check" style={{ display: 'flex', alignItems: 'flex-start', marginBottom: 12 }}>
                <input type="radio" name="gen-type" value={t.value} checked={genType === t.value} onChange={() => setGenType(t.value)} style={{ marginTop: 2 }} />
                <span><b>{t.label}</b><span className="help" style={{ display: 'block', fontWeight: 400, color: 'var(--text-muted)', fontSize: 12 }}>{t.help}</span></span>
              </label>
            ))}
          </fieldset>
        </Modal>
      )}
    </>
  );
}
