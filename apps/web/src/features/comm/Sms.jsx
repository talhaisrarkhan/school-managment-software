'use client';

import { useEffect, useMemo, useState } from 'react';
import { get, post } from '../../lib/api.js';
import { useDebounced } from '../../lib/hooks.js';
import { PageHeader, Card, Field, Alert, useUi, ErrorBox } from '../../components/ui.jsx';
import { RefSelect } from '../../components/FormFields.jsx';
import ResourcePage from '../../components/ResourcePage.jsx';
import Icon from '../../components/Icon.jsx';
import './comm.css';

const AUDIENCES = [
  ['all_parents', 'All parents', 'users'],
  ['class', 'One class', 'layers'],
  ['section', 'One section', 'students'],
  ['defaulters', 'Fee defaulters', 'alert'],
  ['staff', 'All staff', 'briefcase'],
  ['teachers', 'Teachers only', 'staff'],
  ['custom', 'Mobile numbers', 'phone'],
];

const TEMPLATES = [
  ['Absent alert', 'Dear {name}, your child was absent from school today. Please contact the class teacher if this was not expected.'],
  ['Fee reminder', 'Dear {name}, fee dues of {dues} are outstanding. Kindly pay by the due date to avoid a late fine. Use the 1Bill / Kuickpay number on the challan to pay online.'],
  ['Holiday', 'Dear Parents, the school will remain closed on ________ on account of ________. Classes will resume on ________.'],
  ['PTM', 'Dear Parents, a Parent-Teacher Meeting will be held on Saturday ________ from 9:00 am to 12:00 pm. Your presence is requested.'],
  ['Date sheet', 'Dear Parents, the date sheet for the upcoming examinations is now available in the parent portal. Please ensure all dues are cleared before the exams.'],
  ['Result', 'Dear Parents, the result has been published. Please check the parent portal or collect the result card from the class teacher.'],
  ['Urdu: چھٹی', 'محترم والدین! سکول ________ کو ________ کی وجہ سے بند رہے گا۔ کلاسیں ________ سے دوبارہ شروع ہوں گی۔'],
];

// GSM-7 basic + extension characters; anything else (e.g. Urdu) makes the SMS Unicode.
const GSM = '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà';
const GSM_EXT = '^{}\\[~]|€';

function smsInfo(text) {
  const chars = [...text];
  const unicode = chars.some((c) => !GSM.includes(c) && !GSM_EXT.includes(c));
  const length = unicode ? chars.length : chars.reduce((a, c) => a + (GSM_EXT.includes(c) ? 2 : 1), 0);
  const single = unicode ? 70 : 160;
  const multi = unicode ? 67 : 153;
  const parts = length === 0 ? 0 : length <= single ? 1 : Math.ceil(length / multi);
  return { unicode, length, parts, perPart: parts > 1 ? multi : single };
}

export default function Sms() {
  const { toast, confirm } = useUi();
  const [audience, setAudience] = useState('all_parents');
  const [classId, setClassId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [phones, setPhones] = useState('');
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [logKey, setLogKey] = useState(0);

  const dPhones = useDebounced(phones, 400);
  useEffect(() => {
    let alive = true;
    get('/sms/preview', { audience, class_id: classId, section_id: sectionId, phones: dPhones })
      .then((d) => alive && setPreview(d))
      .catch(() => alive && setPreview(null));
    return () => { alive = false; };
  }, [audience, classId, sectionId, dPhones]);

  const signature = preview?.signature || '';
  const full = message.trim() ? `${message.trim()}${signature ? ` - ${signature}` : ''}` : '';
  const info = useMemo(() => smsInfo(full), [full]);
  const count = preview?.count || 0;
  const usesDues = message.includes('{dues}');

  async function send(e) {
    e.preventDefault();
    setError(null); setErrors({});
    if (message.trim().length < 3) { setErrors({ message: 'Write the message first' }); return; }
    if (usesDues && audience !== 'defaulters') { setErrors({ message: '{dues} only works when sending to fee defaulters' }); return; }
    const ok = await confirm({
      title: `Send to ${count.toLocaleString()} recipient${count === 1 ? '' : 's'}?`,
      message: `${info.parts} SMS part${info.parts === 1 ? '' : 's'} each — about ${(count * info.parts).toLocaleString()} messages in total.`,
      confirmLabel: 'Send SMS',
    });
    if (!ok) return;
    setBusy(true);
    try {
      const out = await post('/sms/send', { audience, class_id: classId, section_id: sectionId, phones, message: message.trim() });
      toast(`${out.sent.toLocaleString()} SMS queued and logged.`);
      setMessage('');
      setLogKey((k) => k + 1);
    } catch (err) {
      setError(err); setErrors(err.details || {});
    } finally {
      setBusy(false);
    }
  }

  const sample = full.replaceAll('{name}', preview?.sample?.[0] || 'Ali Raza Khan').replaceAll('{dues}', 'Rs 8,500');
  return (
    <>
      <PageHeader title="SMS alerts" subtitle="Send announcements and reminders to parents and staff" />
      <Alert tone="info">
        Messages are <b>simulated</b> on this installation — each one is recorded in the SMS log below with the status “Sent (simulated)”.
        Connect your SMS provider (e.g. a branded-SMS gateway from Jazz, Telenor or Zong) in <span className="mono">server/src/routes/comm.js</span> to deliver them for real.
      </Alert>
      <div className="grid grid-main" style={{ marginTop: 16, alignItems: 'start' }}>
        <Card title="Compose">
          {error && <div style={{ marginBottom: 12 }}><ErrorBox error={error} /></div>}
          <form onSubmit={send} noValidate>
            <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
              <legend style={{ padding: 0, marginBottom: 6, fontSize: 12.5, fontWeight: 600, color: 'var(--color-neutral-700)' }}>Send to</legend>
              <div className="audience-grid">
                {AUDIENCES.map(([v, l, icon]) => (
                  <label key={v}>
                    <input type="radio" name="audience" value={v} checked={audience === v} onChange={() => setAudience(v)} />
                    <Icon name={icon} size={16} /> {l}
                  </label>
                ))}
              </div>
            </fieldset>
            {audience === 'class' && <Field label="Class" required htmlFor="sms-class"><RefSelect id="sms-class" resource="classes" value={classId} onChange={(v) => setClassId(v)} placeholder="Choose class…" /></Field>}
            {audience === 'section' && <Field label="Section" required htmlFor="sms-sec"><RefSelect id="sms-sec" resource="sections" value={sectionId} onChange={(v) => setSectionId(v)} placeholder="Choose section…" /></Field>}
            {audience === 'custom' && (
              <Field label="Mobile numbers" required error={errors.phones || (dPhones && preview?.error)} help="Separate with commas or new lines, e.g. 0300-1234567, 0321 7654321" htmlFor="sms-phones">
                <textarea id="sms-phones" value={phones} onChange={(e) => setPhones(e.target.value)} rows={3} inputMode="tel" />
              </Field>
            )}

            <div className="field">
              <span id="sms-tpl" style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--color-neutral-700)' }}>Templates</span>
              <div className="chip-group" role="group" aria-labelledby="sms-tpl">
                {TEMPLATES.map(([label, text]) => (
                  <button key={label} type="button" className="chip" onClick={() => { setMessage(text); if (label === 'Fee reminder') setAudience('defaulters'); }}>{label}</button>
                ))}
              </div>
            </div>
            <Field label="Message" required error={errors.message} htmlFor="sms-msg" help="Use {name} for the recipient’s name; {dues} for the outstanding amount (fee defaulters only).">
              <textarea id="sms-msg" dir="auto" value={message} onChange={(e) => setMessage(e.target.value)} rows={5} maxLength={480} />
            </Field>
            <div className="sms-counter" aria-live="polite">
              <span><b>{info.length}</b> characters{signature ? ' incl. signature' : ''}</span>
              <span><b>{info.parts}</b> SMS part{info.parts === 1 ? '' : 's'} ({info.perPart} per part)</span>
              <span>{info.unicode ? 'Unicode / Urdu' : 'Standard (GSM)'}</span>
              <span><b>{message.length}</b>/480</span>
            </div>
            <div className="row between">
              <span className="small muted">
                {preview?.error && audience !== 'custom' ? preview.error : <><b style={{ color: 'var(--text)' }}>{count.toLocaleString()}</b> recipient{count === 1 ? '' : 's'}{preview?.sample?.length ? ` · e.g. ${preview.sample.join(', ')}` : ''}</>}
              </span>
              <button type="submit" className="btn btn-success" disabled={busy || !count || !message.trim()}><Icon name="send" /> {busy ? 'Sending…' : 'Send SMS'}</button>
            </div>
          </form>
        </Card>
        <Card title="Preview" sub="How the first recipient will see it">
          {full ? <div className="sms-preview" dir="auto">{sample}</div> : <p className="muted small">Your message preview appears here.</p>}
          <div className="divider" />
          <div className="small muted">
            Parents of brothers and sisters receive one SMS. Standard SMS hold 160 characters; Urdu messages use Unicode and hold 70 characters per part.
          </div>
        </Card>
      </div>
      <h2 style={{ margin: '24px 0 12px' }}>SMS log</h2>
      <ResourcePage key={logKey} res="sms_log" embedded />
    </>
  );
}
