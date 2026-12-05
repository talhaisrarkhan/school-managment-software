'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '../../lib/auth.jsx';
import { get, post } from '../../lib/api.js';
import { date, thisMonth, today, monthLabel } from '../../lib/format.js';
import { PageHeader, Card, Alert, ErrorBox, Badge, useUi, useAction } from '../../components/ui.jsx';
import { FieldInput } from '../../components/FormFields.jsx';
import { DocPage, PrintButton, Signatures } from '../../components/Print.jsx';
import Icon from '../../components/Icon.jsx';
import './people.css';

const STUDENT_FIELDS = ['name', 'gender', 'dob', 'b_form', 'religion', 'blood_group', 'phone', 'previous_school'];
const CLASS_FIELDS = ['section_id', 'admission_date', 'roll_no'];
const PARENT_FIELDS = ['father_name', 'father_cnic', 'father_phone', 'father_occupation', 'mother_name', 'mother_phone', 'email', 'address', 'city'];
const FEE_FIELDS = ['concession_percent', 'concession_reason', 'route_id', 'room_id'];

const HELP = {
  phone: 'Leave blank to use the father’s mobile',
  roll_no: 'Leave blank to give the next roll number in the section',
  admission_date: 'Defaults to today',
};

function normaliseCnic(v) {
  const d = String(v || '').replace(/\D/g, '');
  return d.length === 13 ? `${d.slice(0, 5)}-${d.slice(5, 12)}-${d.slice(12)}` : String(v || '').trim();
}

function Section({ step, title, sub, children }) {
  return (
    <Card title={<span className="row" style={{ gap: 10 }}><span className="badge badge-primary">{step}</span>{title}</span>} sub={sub}>
      {children}
    </Card>
  );
}

function Success({ result, onAnother }) {
  const { user, school } = useAuth();
  const [run, busy] = useAction();
  const [challan, setChallan] = useState(null);
  const s = result.student;
  async function firstChallan() {
    const out = await run(() => post('/fees/generate', { month: thisMonth(), student_id: s.id }));
    setChallan(out);
  }
  return (
    <>
      <div className="no-print">
        <PageHeader title="Admission confirmed" crumbs={[{ label: 'Students', to: '/students' }, { label: 'New admission' }]} />
        <div className="hero-card" style={{ marginBottom: 16 }}>
          <div className="profile-hero">
            <span className="avatar xl" aria-hidden="true"><Icon name="checkcircle" size={36} /></span>
            <div className="who">
              <Badge>Admitted</Badge>
              <h2 style={{ marginTop: 8 }}>{s.name}</h2>
              <div className="meta"><span className="mono">{result.admission_no}</span><span>{s.class_section}</span><span>Roll # {s.roll_no || '—'}</span></div>
            </div>
            <div className="actions">
              <PrintButton label="Print admission slip" />
              <Link href={`/students/${result.studentId}`} className="btn btn-secondary"><Icon name="user" /> Open profile</Link>
              <button type="button" className="btn btn-success" onClick={onAnother}><Icon name="plus" /> Admit another</button>
            </div>
          </div>
        </div>
        <div className="grid grid-2">
          <Card title="Portal logins" sub="Shown only once — print the slip or note them now">
            {result.logins.length ? (
              <div className="stack" style={{ gap: 10 }}>
                {result.logins.map((l) => (
                  <div className="credential" key={l.username}>
                    <Icon name="key" size={18} />
                    <div style={{ flex: 1 }}><div className="small muted">{l.role}</div><div>Username <code>{l.username}</code></div></div>
                    <div className="small muted">Password</div><code>{l.password}</code>
                  </div>
                ))}
                <Alert tone="info">Parents sign in with the father’s CNIC (digits only). Ask them to change the password after the first sign-in.</Alert>
              </div>
            ) : <p className="muted">No new logins were created{result.parentCreated ? '' : ' — the parent already had a login (sibling), and the student login already existed or was not requested'}.</p>}
          </Card>
          <Card title="Next steps">
            <ul className="list" style={{ margin: '-8px -20px' }}>
              <li><Icon name="wallet" size={18} /><div style={{ flex: 1 }}>
                <div className="cell-title">First fee challan</div>
                {user.role === 'admin' ? (
                  challan ? <div className="cell-sub">{challan.created ? `Challan created for ${monthLabel(thisMonth())}.` : `No new challan — ${monthLabel(thisMonth())} is already billed or has no fee set for this class.`} <Link href={`/fees/challans?q=${encodeURIComponent(result.admission_no)}`}>Open in Collect Fee</Link></div>
                    : <div className="cell-sub">Bills {monthLabel(thisMonth())} for this student’s section; students already billed are skipped.</div>
                ) : <div className="cell-sub">The accounts office will issue the first challan for {monthLabel(thisMonth())}.</div>}
              </div>
                {user.role === 'admin' && !challan && <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={firstChallan}>{busy ? 'Working…' : 'Generate'}</button>}
              </li>
              <li><Icon name="idcard" size={18} /><div style={{ flex: 1 }}><div className="cell-title">Student ID card</div><div className="cell-sub">Print with the rest of the section.</div></div><Link href={`/students/cards?section=${s.section_id}`} className="btn btn-secondary btn-sm">ID cards</Link></li>
            </ul>
          </Card>
        </div>
      </div>

      <div className="print-only">
        <DocPage title="Admission Slip" school={school}>
          <table>
            <tbody>
              {[['Admission #', result.admission_no], ['Admission date', date(s.admission_date)], ['Student name', s.name], ['Father / guardian', s.parent_name || s.father_name],
                ['Class / section', s.class_section], ['Roll #', s.roll_no], ['Gender', s.gender], ['Date of birth', date(s.dob)], ['B-Form / CNIC', s.b_form],
                ['Father CNIC', s.father_cnic], ['Father mobile', s.father_phone], ['Address', [s.address, s.city].filter(Boolean).join(', ')],
                ['Fee concession', s.concession_percent ? `${s.concession_percent}% (${s.concession_reason || '—'})` : 'None'],
              ].map(([k, v]) => <tr key={k}><th style={{ width: '35%' }}>{k}</th><td>{v || '—'}</td></tr>)}
            </tbody>
          </table>
          {result.logins.length > 0 && (
            <>
              <h3 style={{ margin: '16px 0 6px' }}>Parent & student portal logins</h3>
              <table>
                <thead><tr><th>For</th><th>Username</th><th>Password</th></tr></thead>
                <tbody>{result.logins.map((l) => <tr key={l.username}><td>{l.role}</td><td>{l.username}</td><td>{l.password}</td></tr>)}</tbody>
              </table>
              <p style={{ marginTop: 6, fontSize: 11 }}>Sign in on the school website or the Taleem360 app. Please change the password after the first sign-in.</p>
            </>
          )}
          <Signatures items={['Parent / guardian', 'Admission office', 'Principal']} />
        </DocPage>
      </div>
    </>
  );
}

export default function Admission() {
  const { meta } = useAuth();
  const { toast } = useUi();
  const sMeta = meta.students;
  const pMeta = meta.parents;
  const [student, setStudent] = useState({ admission_date: today() });
  const [parent, setParent] = useState({});
  const [linked, setLinked] = useState(null); // existing parent row
  const [lookup, setLookup] = useState('');
  const [matches, setMatches] = useState(null);
  const [createLogins, setCreateLogins] = useState(true);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  if (!sMeta || !pMeta) return <><PageHeader title="New admission" /><ErrorBox error={{ message: 'You do not have access to admissions.' }} /></>;
  if (result) return <Success result={result} onAnother={() => { setResult(null); setStudent({ admission_date: today() }); setParent({}); setLinked(null); setMatches(null); setLookup(''); window.scrollTo(0, 0); }} />;

  const def = (m, name) => {
    const d = m.fields.find((f) => f.name === name);
    return d && HELP[name] ? { ...d, help: HELP[name] } : d;
  };
  const studentInput = (name) => {
    const d = def(sMeta, name);
    return d && <FieldInput key={name} def={d} value={student[name]} error={errors[name]} onChange={(v) => setStudent((s) => ({ ...s, [name]: v }))} />;
  };

  async function find(e) {
    e?.preventDefault();
    const q = normaliseCnic(lookup);
    if (!q) return;
    try {
      const d = await get('/r/parents', { q, pageSize: 6 });
      setMatches(d.rows);
    } catch (err) { toast(err.message, 'error'); }
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setErrors({}); setError(null);
    const body = { student: { ...student, ...(linked ? { parent_id: linked.id } : {}) }, parent: linked ? {} : parent, createLogins };
    try {
      const out = await post('/admissions', body);
      toast(`${out.student.name} admitted as ${out.admission_no}.`);
      setResult(out);
      window.scrollTo(0, 0);
    } catch (err) {
      setErrors(err.details || {});
      setError(err);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally { setBusy(false); }
  }

  return (
    <form onSubmit={submit} noValidate>
      <PageHeader
        title="New admission"
        subtitle="Admit a student, link or register the parent, and create portal logins in one step"
        crumbs={[{ label: 'Students', to: '/students' }, { label: 'New admission' }]}
      />
      {error && <div style={{ marginBottom: 14 }}><ErrorBox error={error} /></div>}
      <div className="stack">
        <Section step="1" title="Student" sub="Details as written on the B-Form">
          <div className="form-grid">{STUDENT_FIELDS.map(studentInput)}</div>
        </Section>

        <Section step="2" title="Class">
          <div className="form-grid">{CLASS_FIELDS.map(studentInput)}</div>
        </Section>

        <Section step="3" title="Parent / guardian" sub="Siblings share one parent record and one parent login">
          {linked ? (
            <div className="match-card">
              <Icon name="checkcircle" size={22} style={{ color: 'var(--color-accent-700)' }} />
              <div className="grow">
                <div className="cell-title">{linked.father_name}</div>
                <div className="cell-sub">{linked.father_cnic || 'No CNIC'} · {linked.father_phone || 'No mobile'} · {linked.children} {linked.children === 1 ? 'child' : 'children'} enrolled</div>
              </div>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setLinked(null)}>Change</button>
            </div>
          ) : (
            <>
              <div className="row" style={{ alignItems: 'flex-end', marginBottom: 6 }}>
                <div className="field" style={{ flex: 1, minWidth: 220, marginBottom: 0 }}>
                  <label htmlFor="cnic-lookup">Already have a child here? Find the parent by father CNIC or mobile</label>
                  <input id="cnic-lookup" value={lookup} onChange={(e) => setLookup(e.target.value)} placeholder="35202-1234567-1" inputMode="numeric" onKeyDown={(e) => { if (e.key === 'Enter') find(e); }} />
                </div>
                <button type="button" className="btn btn-secondary" onClick={find}><Icon name="search" /> Find</button>
              </div>
              {matches && (
                matches.length ? (
                  <ul className="list" style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius)', margin: '10px 0 16px' }}>
                    {matches.map((p) => (
                      <li key={p.id}>
                        <div style={{ flex: 1, minWidth: 0 }}><div className="cell-title">{p.father_name}</div><div className="cell-sub">{p.father_cnic || '—'} · {p.father_phone || '—'} · {p.children} enrolled</div></div>
                        <button type="button" className="btn btn-soft btn-sm" onClick={() => { setLinked(p); setMatches(null); }}>Link as sibling</button>
                      </li>
                    ))}
                  </ul>
                ) : <p className="small muted" style={{ margin: '8px 0 14px' }}>No parent found — fill in the details below to register a new parent.</p>
              )}
              <div className="divider" />
              <div className="form-grid">
                {PARENT_FIELDS.map((name) => {
                  const d = def(pMeta, name);
                  return d && <FieldInput key={name} def={d} value={parent[name]} error={errors[name]} onChange={(v) => setParent((p) => ({ ...p, [name]: v }))} />;
                })}
              </div>
            </>
          )}
        </Section>

        <Section step="4" title="Fee concession & facilities" sub="Optional">
          <div className="form-grid">{FEE_FIELDS.map(studentInput)}</div>
        </Section>

        <Card>
          <div className="row between">
            <label className="check">
              <input type="checkbox" checked={createLogins} onChange={(e) => setCreateLogins(e.target.checked)} />
              Create student and parent portal logins
            </label>
            <div className="row">
              <Link href="/students" className="btn btn-secondary">Cancel</Link>
              <button type="submit" className="btn btn-success btn-lg" disabled={busy}><Icon name="check" /> {busy ? 'Admitting…' : 'Admit student'}</button>
            </div>
          </div>
        </Card>
      </div>
    </form>
  );
}
