'use client';

import { useState } from 'react';
import { post, put } from '../../lib/api.js';
import { date, initials, num } from '../../lib/format.js';
import { Alert, Badge, ErrorBox, Field, Modal, useUi } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';

export const SCHOOL_TYPES = ['School', 'Academy', 'College', 'School & College', 'Coaching Center'];
export const SCHOOL_STATUSES = ['Approved', 'Pending', 'Suspended', 'Rejected'];
export const PROVINCES = ['Punjab', 'Sindh', 'Khyber Pakhtunkhwa', 'Balochistan', 'Islamabad (ICT)', 'Gilgit-Baltistan', 'Azad Kashmir'];
const COLORS = ['#4fc34a', '#1d6b2a', '#24402a', '#3fb9a5', '#ffa657', '#262626', '#9b9a9a'];

export function SchoolFormModal({ school, onClose, onSaved }) {
  const isEdit = !!school;
  const { toast } = useUi();
  const [form, setForm] = useState({
    name: school?.name || '',
    short_name: school?.short_name || '',
    type: school?.type || 'School',
    city: school?.city || '',
    province: school?.province || 'Punjab',
    address: school?.address || '',
    phone: school?.phone || '',
    email: school?.email || '',
    website: school?.website || '',
    principal_name: school?.principal_name || '',
    affiliation: school?.affiliation || '',
    emis_code: school?.emis_code || '',
    established: school?.established || '',
    levels: school?.levels || '',
    fee_range: school?.fee_range || '',
    student_count: school?.student_count ?? 0,
    staff_count: school?.staff_count ?? 0,
    tagline: school?.tagline || '',
    description: school?.description || '',
    logo_color: school?.logo_color || '#1d6b2a',
    status: school?.status || 'Approved',
    is_featured: Boolean(school?.is_featured),
    logo_url: school?.logo_url || '',
    cover_image_url: school?.cover_image_url || '',
    gallery: (school?.gallery || []).join('\n'),
    source_url: school?.source_url || '',
    is_claimed: school ? Boolean(school.is_claimed) : true,
    admin_name: school?.admin_name || '',
    admin_username: school?.admin_username || '',
    admin_phone: school?.admin_phone || '',
    admin_email: school?.admin_email || '',
    password: '',
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((s) => ({ ...s, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      const payload = {
        ...form,
        student_count: Number(form.student_count || 0),
        staff_count: Number(form.staff_count || 0),
        is_featured: Boolean(form.is_featured),
        is_claimed: Boolean(form.is_claimed),
        gallery: form.gallery.split(/\s+/).map((u) => u.trim()).filter(Boolean),
      };
      if (isEdit && !payload.password) delete payload.password;
      const res = isEdit
        ? await put(`/superadmin/schools/${school.id}`, payload)
        : await post('/superadmin/schools', payload);
      toast(isEdit ? `${form.name} updated.` : `${form.name} added.`);
      onSaved(res);
    } catch (err) {
      setErrors(err.details || {});
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={isEdit ? `Edit ${school.name}` : 'Add School or Academy'}
      size="lg"
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="superadmin-school-form" className="btn btn-primary" disabled={busy}>
            <Icon name="check" /> {busy ? 'Saving…' : isEdit ? 'Save changes' : 'Create institution'}
          </button>
        </>
      )}
    >
      <form id="superadmin-school-form" onSubmit={submit}>
        {error && <div style={{ marginBottom: 14 }}><ErrorBox error={error} /></div>}
        <div className="form-grid">
          <Field label="Institution Name" required error={errors.name} className="full">
            <input value={form.name} onChange={set('name')} required />
          </Field>
          <Field label="Short Name" error={errors.short_name}>
            <input value={form.short_name} onChange={set('short_name')} placeholder="e.g. CMSC" />
          </Field>
          <Field label="Type" required error={errors.type}>
            <select value={form.type} onChange={set('type')}>
              {SCHOOL_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="City" required error={errors.city}>
            <input value={form.city} onChange={set('city')} placeholder="Lahore, Karachi, Islamabad…" required />
          </Field>
          <Field label="Province" error={errors.province}>
            <select value={form.province} onChange={set('province')}>
              {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </Field>
          <Field label="Status" error={errors.status}>
            <select value={form.status} onChange={set('status')}>
              {SCHOOL_STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
          </Field>
          <Field label="Principal / Director" error={errors.principal_name}>
            <input value={form.principal_name} onChange={set('principal_name')} />
          </Field>
          <Field label="Official Website" error={errors.website}>
            <input value={form.website} onChange={set('website')} placeholder="https://..." />
          </Field>
          <Field label="Official Phone" error={errors.phone}>
            <input value={form.phone} onChange={set('phone')} />
          </Field>
          <Field label="Official Email" error={errors.email}>
            <input type="email" value={form.email} onChange={set('email')} />
          </Field>
          <Field label="Established Year" error={errors.established}>
            <input value={form.established} onChange={set('established')} />
          </Field>
          <Field label="Campus Address" error={errors.address} className="full">
            <input value={form.address} onChange={set('address')} />
          </Field>
          <Field label="Programs / Levels" error={errors.levels}>
            <input value={form.levels} onChange={set('levels')} placeholder="Playgroup – Matric, FSc" />
          </Field>
          <Field label="Monthly Fee Range" error={errors.fee_range}>
            <input value={form.fee_range} onChange={set('fee_range')} placeholder="Rs 4,500 – 12,000 / mo" />
          </Field>
          <Field label="Affiliation / Board" error={errors.affiliation}>
            <input value={form.affiliation} onChange={set('affiliation')} />
          </Field>
          <Field label="EMIS / Reg #" error={errors.emis_code}>
            <input value={form.emis_code} onChange={set('emis_code')} />
          </Field>
          <Field label="Students" error={errors.student_count}>
            <input type="number" min="0" value={form.student_count} onChange={set('student_count')} />
          </Field>
          <Field label="Staff" error={errors.staff_count}>
            <input type="number" min="0" value={form.staff_count} onChange={set('staff_count')} />
          </Field>
          <Field label="Tagline" error={errors.tagline} className="full">
            <input value={form.tagline} onChange={set('tagline')} />
          </Field>
          <Field label="Description" error={errors.description} className="full">
            <textarea value={form.description} onChange={set('description')} />
          </Field>
          <Field label="Crest Color" className="full">
            <div className="row" style={{ gap: 8 }}>
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setForm((s) => ({ ...s, logo_color: c }))}
                  aria-label={`Color ${c}`}
                  style={{
                    width: 26, height: 26, borderRadius: 8, background: c,
                    border: form.logo_color === c ? '3px solid var(--text)' : '2px solid transparent', cursor: 'pointer',
                  }}
                />
              ))}
              <label className="check" style={{ marginLeft: 'auto' }}>
                <input
                  type="checkbox"
                  checked={form.is_featured}
                  onChange={(e) => setForm((s) => ({ ...s, is_featured: e.target.checked }))}
                />
                Feature on Marketplace
              </label>
            </div>
          </Field>
        </div>

        <fieldset style={{ marginTop: 10 }}>
          <legend>Marketplace Pictures &amp; Listing</legend>
          <div className="form-grid">
            <Field label="Cover Photo (https://)" error={errors.cover_image_url}>
              <input value={form.cover_image_url} onChange={set('cover_image_url')} placeholder="https://school.edu.pk/campus.jpg" />
            </Field>
            <Field label="Logo (https://)" error={errors.logo_url}>
              <input value={form.logo_url} onChange={set('logo_url')} placeholder="https://school.edu.pk/logo.png" />
            </Field>
            <Field label="Gallery Photos — one https:// address per line (max 12)" error={errors.gallery} className="full">
              <textarea value={form.gallery} onChange={set('gallery')} rows={3} />
            </Field>
            <Field label="Information Source (https://)" error={errors.source_url}>
              <input value={form.source_url} onChange={set('source_url')} placeholder="Official page the listing was made from" />
            </Field>
            <Field label="Listing">
              <label className="check">
                <input type="checkbox" checked={form.is_claimed} onChange={(e) => setForm((s) => ({ ...s, is_claimed: e.target.checked }))} />
                Claimed by the institution (enables the Taleem360 contact form)
              </label>
            </Field>
          </div>
        </fieldset>

        <fieldset style={{ marginTop: 10 }}>
          <legend>Campus Admin Login</legend>
          <div className="form-grid">
            <Field label="Admin Full Name" error={errors.admin_name}>
              <input value={form.admin_name} onChange={set('admin_name')} placeholder="Optional" />
            </Field>
            <Field label="Admin Username" error={errors.admin_username}>
              <input value={form.admin_username} onChange={set('admin_username')} placeholder="e.g. school_admin" autoCapitalize="off" />
            </Field>
            <Field
              label={isEdit ? 'Set New Admin Password (optional)' : 'Admin Password (optional — auto-generated if blank)'}
              error={errors.password}
              className="full"
            >
              <input type="password" value={form.password} onChange={set('password')} placeholder="8+ characters, a letter and a number" />
            </Field>
          </div>
        </fieldset>
      </form>
    </Modal>
  );
}

export function RejectModal({ school, onClose, onRejected }) {
  const { toast } = useUi();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await post(`/superadmin/schools/${school.id}/reject`, { reason: reason.trim() || 'Declined by Superadmin.' });
      toast(`${school.name} marked as Rejected.`);
      onRejected();
    } catch (err) {
      toast(err.message || 'Could not reject request.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      title={`Decline ${school.name}`}
      size="sm"
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" form="reject-school-form" className="btn btn-danger" disabled={busy}>
            {busy ? 'Declining…' : 'Decline Request'}
          </button>
        </>
      )}
    >
      <form id="reject-school-form" onSubmit={submit}>
        <p className="muted small" style={{ marginBottom: 12 }}>
          Provide a reason for declining this registration request. The applicant will see this note if they attempt to sign in.
        </p>
        <Field label="Reason">
          <textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Incomplete contact verification or duplicate campus" />
        </Field>
      </form>
    </Modal>
  );
}

export function CredentialsModal({ credentials, schoolName, onClose }) {
  const { toast } = useUi();
  if (!credentials) return null;
  const copy = (val) => navigator.clipboard?.writeText(val).then(() => toast('Copied.'), () => {});
  return (
    <Modal
      title={`Admin Login Ready — ${schoolName}`}
      size="sm"
      onClose={onClose}
      footer={<button type="button" className="btn btn-primary" onClick={onClose}>Done</button>}
    >
      <div className="stack" style={{ gap: 10 }}>
        <Alert tone="success">The institution is now Approved and live on the Marketplace. Share these credentials with the campus administrator.</Alert>
        <div className="credential">
          <div style={{ flex: 1 }}><div className="small muted">Username</div><code>{credentials.username}</code></div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => copy(credentials.username)}><Icon name="copy" /> Copy</button>
        </div>
        <div className="credential">
          <div style={{ flex: 1 }}><div className="small muted">Password</div><code>{credentials.password}</code></div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => copy(credentials.password)}><Icon name="copy" /> Copy</button>
        </div>
      </div>
    </Modal>
  );
}

export function SchoolInspectModal({ detail, onClose, onApprove, onReject, onEdit }) {
  if (!detail) return null;
  const { school, inquiries = [], users = [] } = detail;
  const site = school.website && /^https?:\/\//i.test(school.website) ? school.website : school.website ? `https://${school.website}` : null;

  return (
    <Modal
      title={school.name}
      size="lg"
      onClose={onClose}
      footer={(
        <>
          {site && <a href={site} target="_blank" rel="noopener noreferrer" className="btn btn-secondary"><Icon name="external" /> Official Site</a>}
          <button type="button" className="btn btn-secondary" onClick={() => { onClose(); onEdit(school); }}><Icon name="edit" /> Edit</button>
          {school.status === 'Pending' && (
            <>
              <button type="button" className="btn btn-danger" onClick={() => { onClose(); onReject(school); }}>Decline</button>
              <button type="button" className="btn btn-success" onClick={() => { onClose(); onApprove(school); }}><Icon name="check" /> Approve</button>
            </>
          )}
        </>
      )}
    >
      <div className="row" style={{ gap: 14, marginBottom: 16 }}>
        <div className="school-crest" style={{ background: school.logo_color || '#1d6b2a' }}>
          {school.short_name || initials(school.name)}
        </div>
        <div style={{ flex: 1 }}>
          <div className="row" style={{ gap: 8 }}>
            <Badge dot>{school.status}</Badge>
            <Badge tone="primary">{school.type}</Badge>
            <Badge tone="neutral">{school.city}{school.province ? `, ${school.province}` : ''}</Badge>
            {school.is_featured ? <Badge tone="success">Featured</Badge> : null}
          </div>
          {school.tagline && <div className="muted small" style={{ marginTop: 6 }}>{school.tagline}</div>}
        </div>
      </div>

      {school.rejection_reason && (
        <div style={{ marginBottom: 14 }}><Alert tone="danger"><b>Decline reason:</b> {school.rejection_reason}</Alert></div>
      )}

      <div className="school-facts" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', padding: 14, marginBottom: 16 }}>
        <div><span className="k">Admin Name</span><strong>{school.admin_name || '—'}</strong></div>
        <div><span className="k">Admin Username</span><strong className="mono">{school.admin_username || '—'}</strong></div>
        <div><span className="k">Principal</span><strong>{school.principal_name || '—'}</strong></div>
        <div><span className="k">Students / Staff</span><strong>{num(school.student_count)} / {num(school.staff_count)}</strong></div>
        <div><span className="k">Phone</span><strong>{school.phone || '—'}</strong></div>
        <div><span className="k">Email</span><strong>{school.email || '—'}</strong></div>
        <div><span className="k">Programs</span><strong>{school.levels || '—'}</strong></div>
        <div><span className="k">Fee Range</span><strong>{school.fee_range || '—'}</strong></div>
        <div><span className="k">Registered On</span><strong>{date(school.created_at)}</strong></div>
      </div>

      {school.description && <p className="muted small" style={{ marginBottom: 16 }}>{school.description}</p>}

      <div className="grid grid-2">
        <div>
          <h3 style={{ marginBottom: 8 }}>Linked Accounts ({users.length})</h3>
          {users.length ? (
            <ul className="list" style={{ border: '1px solid var(--border)', borderRadius: 12 }}>
              {users.slice(0, 5).map((u) => (
                <li key={u.id} style={{ padding: '8px 12px' }}>
                  <div style={{ flex: 1 }}><div className="cell-title">{u.full_name}</div><div className="cell-sub mono">@{u.username} · {u.role}</div></div>
                  <Badge tone={u.active ? 'success' : 'danger'}>{u.active ? 'Active' : 'Disabled'}</Badge>
                </li>
              ))}
            </ul>
          ) : <div className="muted small">No user accounts created yet.</div>}
        </div>
        <div>
          <h3 style={{ marginBottom: 8 }}>Recent Inquiries ({inquiries.length})</h3>
          {inquiries.length ? (
            <ul className="list" style={{ border: '1px solid var(--border)', borderRadius: 12 }}>
              {inquiries.slice(0, 5).map((q) => (
                <li key={q.id} style={{ padding: '8px 12px' }}>
                  <div style={{ flex: 1 }}><div className="cell-title">{q.sender_name}</div><div className="cell-sub">{q.sender_phone} · {q.program_sought || 'General'}</div></div>
                  <Badge>{q.status}</Badge>
                </li>
              ))}
            </ul>
          ) : <div className="muted small">No inquiries yet.</div>}
        </div>
      </div>
    </Modal>
  );
}
