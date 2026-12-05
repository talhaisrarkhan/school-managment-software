'use client';

import { useState } from 'react';
import { useAuth } from '../../lib/auth.jsx';
import { get, post } from '../../lib/api.js';
import { useQueryParam } from '../../lib/hooks.js';
import { date } from '../../lib/format.js';
import { PageHeader, Card, Field, Select, Alert, ErrorBox, useUi } from '../../components/ui.jsx';
import { RefSelect } from '../../components/FormFields.jsx';
import ResourcePage from '../../components/ResourcePage.jsx';
import { Letterhead, PrintButton, Signatures } from '../../components/Print.jsx';
import Icon from '../../components/Icon.jsx';
import './people.css';

const TYPES = ['School Leaving', 'Character', 'Bonafide', 'Provisional'];
const HINT = {
  'School Leaving': 'Issued when a student leaves. Blocked while fee dues are outstanding.',
  Character: 'Conduct certificate, usually for university or job applications.',
  Bonafide: 'Confirms the student is currently enrolled (passport, scholarship, bank).',
  Provisional: 'Interim certificate until the board / university issues the original.',
};

// ── date of birth in words, as Pakistani certificates print it ──
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const ORD = { One: 'First', Two: 'Second', Three: 'Third', Five: 'Fifth', Eight: 'Eighth', Nine: 'Ninth', Twelve: 'Twelfth' };
function words(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]}${n % 10 ? `-${ONES[n % 10]}` : ''}`;
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ` and ${words(n % 100)}` : ''}`;
  return `${words(Math.floor(n / 1000))} Thousand${n % 1000 ? `${n % 1000 < 100 ? ' and' : ''} ${words(n % 1000)}` : ''}`;
}
function ordinal(n) {
  const w = words(n);
  const parts = w.split('-');
  const last = parts.pop();
  const o = ORD[last] || (last.endsWith('y') ? `${last.slice(0, -1)}ieth` : `${last}th`);
  return [...parts, o].join('-');
}
function dobInWords(d) {
  if (!d) return '—';
  const x = new Date(`${d}T00:00:00`);
  return `${ordinal(x.getDate())} ${x.toLocaleString('en-US', { month: 'long' })} ${words(x.getFullYear())}`;
}

export function CertificateDoc({ certificate: c, student: s, school }) {
  const he = s.gender === 'Female' ? 'She' : 'He';
  const his = s.gender === 'Female' ? 'her' : 'his';
  const child = s.gender === 'Female' ? 'daughter' : 'son';
  const name = <b>{s.name}</b>;
  const father = <b>{s.parent_name || s.father_name}</b>;
  const cls = <b>{s.class_section}</b>;
  let title; let body;
  if (c.type === 'School Leaving') {
    title = 'School Leaving Certificate';
    body = <>Certified that {name}, {child} of {father}, was a bonafide student of this institution from <b>{date(s.admission_date)}</b> to <b>{date(s.leaving_date || c.issued_on)}</b>. At the time of leaving {he.toLowerCase()} was studying in class {cls}. All dues have been cleared and {his} conduct during the stay was <b>good</b>. We wish {his === 'her' ? 'her' : 'him'} success in life.</>;
  } else if (c.type === 'Character') {
    title = 'Character Certificate';
    body = <>This is to certify that {name}, {child} of {father}, has been a student of this institution since <b>{date(s.admission_date)}</b> and is at present in class {cls}. To the best of my knowledge {he.toLowerCase()} bears a <b>good moral character</b>, has not taken part in any activity against the discipline of the institution, and has always been regular and punctual.</>;
  } else if (c.type === 'Bonafide') {
    title = 'Bonafide Certificate';
    body = <>This is to certify that {name}, {child} of {father}, is a bonafide student of this institution, enrolled in class {cls} under admission number <b>{s.admission_no}</b> for the current academic session. This certificate is issued on {his} request{c.remarks ? <> for <b>{c.remarks}</b></> : ''}.</>;
  } else {
    title = 'Provisional Certificate';
    body = <>This is to certify that {name}, {child} of {father}, admission number <b>{s.admission_no}</b>, has been a student of class {cls} at this institution. This certificate is issued provisionally until the original document is received from the examining body.</>;
  }
  return (
    <div className="cert doc">
      <Letterhead school={school} />
      <div className="cert-meta"><span>Serial # <b>{c.serial_no}</b></span><span>Date: <b>{date(c.issued_on)}</b></span></div>
      <div className="cert-title">{title}</div>
      <p className="cert-body">{body}</p>
      <table>
        <tbody>
          <tr><td>Admission #</td><td>{s.admission_no}</td></tr>
          <tr><td>Date of birth (figures)</td><td>{date(s.dob)}</td></tr>
          <tr><td>Date of birth (words)</td><td>{dobInWords(s.dob)}</td></tr>
          <tr><td>B-Form / CNIC</td><td>{s.b_form || '—'}</td></tr>
          {s.board_reg_no && <tr><td>Board registration #</td><td>{s.board_reg_no}</td></tr>}
          {c.remarks && c.type !== 'Bonafide' && <tr><td>Remarks</td><td>{c.remarks}</td></tr>}
        </tbody>
      </table>
      <Signatures items={['Prepared by', 'Checked by', `Principal${school.principal_name ? ` (${school.principal_name})` : ''}`]} />
    </div>
  );
}

export default function Certificates() {
  const { user } = useAuth();
  const { toast } = useUi();
  const [studentParam] = useQueryParam('student');
  const [form, setForm] = useState({ type: 'Character', student_id: studentParam ? Number(studentParam) : '', remarks: '', mark_left: true, override_dues: false });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(null);
  const [listKey, setListKey] = useState(0);

  async function issue(e) {
    e.preventDefault();
    setBusy(true); setError(null);
    try {
      const out = await post('/certificates', form);
      toast(`${out.certificate.type} certificate ${out.certificate.serial_no} issued.`);
      setPreview(out);
      setListKey((k) => k + 1);
      window.scrollTo(0, 0);
    } catch (err) { setError(err); } finally { setBusy(false); }
  }

  async function openPrint(row) {
    try { setPreview(await get(`/certificates/${row.id}/print`)); window.scrollTo(0, 0); } catch (err) { toast(err.message, 'error'); }
  }

  if (preview) {
    return (
      <>
        <div className="no-print">
          <PageHeader
            title={`${preview.certificate.type} certificate`}
            subtitle={`${preview.certificate.serial_no} · ${preview.student.name}`}
            crumbs={[{ label: 'Certificates', to: '/certificates' }, { label: preview.certificate.serial_no }]}
            actions={<><button type="button" className="btn btn-secondary" onClick={() => setPreview(null)}><Icon name="chevronleft" /> Back</button><PrintButton className="btn btn-primary" /></>}
          />
        </div>
        <div style={{ maxWidth: 820, margin: '0 auto' }}><CertificateDoc {...preview} /></div>
      </>
    );
  }

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <>
      <PageHeader title="Certificates" subtitle="Issue and reprint school leaving, character and bonafide certificates" />
      <div className="grid grid-main" style={{ alignItems: 'start' }}>
        <div style={{ minWidth: 0 }}>
          <h2 style={{ marginBottom: 10 }}>Issued certificates</h2>
          <ResourcePage key={listKey} res="certificates" embedded extraActions={(r) => (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => openPrint(r)}><Icon name="printer" /> Print</button>
          )} />
        </div>
        <Card title="Issue a certificate">
          <form onSubmit={issue}>
            {error && <div style={{ marginBottom: 12 }}><ErrorBox error={error} /></div>}
            <Field label="Certificate" htmlFor="ctype" help={HINT[form.type]}>
              <Select id="ctype" value={form.type} onChange={set('type')} options={TYPES} />
            </Field>
            <Field label="Student" required htmlFor="cstu"><RefSelect id="cstu" resource="students" value={form.student_id} onChange={set('student_id')} /></Field>
            <Field label={form.type === 'Bonafide' ? 'Purpose' : 'Remarks'} htmlFor="crem" help={form.type === 'Bonafide' ? 'e.g. passport application, bank account' : 'Optional'}>
              <input id="crem" value={form.remarks} onChange={(e) => set('remarks')(e.target.value)} maxLength={200} />
            </Field>
            {form.type === 'School Leaving' && (
              <div className="stack" style={{ gap: 10, marginBottom: 14 }}>
                <label className="check"><input type="checkbox" checked={form.mark_left} onChange={(e) => set('mark_left')(e.target.checked)} /> Mark the student as “Left”</label>
                {user.role === 'admin' && (
                  <label className="check"><input type="checkbox" checked={form.override_dues} onChange={(e) => set('override_dues')(e.target.checked)} /> Override outstanding dues (admin)</label>
                )}
                <Alert tone="warning">A leaving certificate is refused while the student has unpaid fee challans{user.role === 'admin' ? ' unless you override' : ''}.</Alert>
              </div>
            )}
            <button type="submit" className="btn btn-success btn-block" disabled={busy || !form.student_id}><Icon name="award" /> {busy ? 'Issuing…' : 'Issue & preview'}</button>
          </form>
        </Card>
      </div>
    </>
  );
}
