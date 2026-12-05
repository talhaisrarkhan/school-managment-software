'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { get, post } from '../../lib/api.js';
import { useOptions, useQueryParam } from '../../lib/hooks.js';
import { today, date as fmtDate, ATT_LABEL } from '../../lib/format.js';
import { PageHeader, Card, Field, Alert, ErrorBox, Loading, Empty, useUi } from '../../components/ui.jsx';
import { RefSelect } from '../../components/FormFields.jsx';
import Icon from '../../components/Icon.jsx';
import './academics.css';

export const STATUSES = ['P', 'A', 'L', 'Lt'];

/** P / A / L / Lt segmented control. Each button carries its full name for screen readers. */
export function AttToggle({ value, onChange, name }) {
  return (
    <div className="att-toggle" role="radiogroup" aria-label={`Attendance for ${name}`}>
      {STATUSES.map((s) => (
        <button
          key={s} type="button" role="radio" aria-checked={value === s}
          className={value === s ? `on-${s}` : ''} title={ATT_LABEL[s]} aria-label={ATT_LABEL[s]}
          onClick={() => onChange(s)}
        >
          {s}
        </button>
      ))}
    </div>
  );
}

export function Counts({ list }) {
  const c = { P: 0, A: 0, L: 0, Lt: 0 };
  for (const r of list) if (c[r.status] !== undefined) c[r.status]++;
  const total = list.length;
  const present = c.P + c.Lt;
  return (
    <div className="ac-summary" aria-live="polite">
      <span className="ac-pill"><b>{total}</b> total</span>
      <span className="ac-pill"><span className="ac-mark P" aria-hidden="true">P</span><b>{c.P}</b> present</span>
      <span className="ac-pill"><span className="ac-mark A" aria-hidden="true">A</span><b>{c.A}</b> absent</span>
      <span className="ac-pill"><span className="ac-mark L" aria-hidden="true">L</span><b>{c.L}</b> leave</span>
      <span className="ac-pill"><span className="ac-mark Lt" aria-hidden="true">Lt</span><b>{c.Lt}</b> late</span>
      {total > 0 && <span className="ac-pill"><b>{Math.round((present / total) * 100)}%</b> attendance</span>}
    </div>
  );
}

export default function Attendance() {
  const { toast } = useUi();
  const sections = useOptions('sections');
  const [section, setSection] = useQueryParam('section');
  const [day, setDay] = useQueryParam('date', today());
  const sectionId = section || (sections?.[0]?.id ? String(sections[0].id) : '');
  const [sheet, setSheet] = useState(null);
  const [rows, setRows] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [notify, setNotify] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!sectionId || !day) return undefined;
    const ctrl = new AbortController();
    setLoading(true); setError(null);
    get('/attendance/sheet', { section_id: sectionId, date: day }, { signal: ctrl.signal })
      .then((d) => {
        setSheet(d);
        // An unmarked day starts with everyone present; the teacher only changes the exceptions.
        setRows(d.students.map((s) => ({ ...s, status: s.status || 'P', remarks: s.remarks || '' })));
        setDirty(!d.marked);
        setLoading(false);
      })
      .catch((e) => { if (e.name !== 'AbortError') { setError(e); setLoading(false); } });
    return () => ctrl.abort();
  }, [sectionId, day, nonce]);

  const update = (id, patch) => { setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r))); setDirty(true); };
  const markAll = (status) => { setRows((rs) => rs.map((r) => ({ ...r, status }))); setDirty(true); };
  const absentees = useMemo(() => rows.filter((r) => r.status === 'A').length, [rows]);
  const future = day > today();

  async function save() {
    setSaving(true);
    try {
      const res = await post('/attendance/sheet', {
        section_id: Number(sectionId), date: day, notifyAbsentees: notify && absentees > 0,
        records: rows.map((r) => ({ student_id: r.id, status: r.status, remarks: r.remarks || null })),
      });
      toast(`Attendance saved for ${res.count} students${res.sms ? ` · ${res.sms} SMS sent to parents` : ''}.`);
      setDirty(false);
      setSheet((s) => ({ ...s, marked: true }));
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Mark attendance"
        subtitle={sheet?.section ? `${sheet.section.label} · ${fmtDate(day, { withDay: true })}` : 'Daily class attendance'}
        actions={<Link href={`/attendance/report${sectionId ? `?section=${sectionId}` : ''}`} className="btn btn-secondary"><Icon name="list" /> Monthly register</Link>}
      />

      <Card style={{ marginBottom: 16 }}>
        <div className="ac-toolbar">
          <Field label="Class / section" htmlFor="att-section">
            <RefSelect id="att-section" resource="sections" value={sectionId} onChange={(v) => setSection(v ? String(v) : '')} />
          </Field>
          <Field label="Date" htmlFor="att-date">
            <input id="att-date" type="date" value={day} max={today()} onChange={(e) => setDay(e.target.value || today())} />
          </Field>
          <div className="grow" />
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn btn-soft" onClick={() => markAll('P')} disabled={!rows.length}><Icon name="check" /> Mark all present</button>
          </div>
        </div>
      </Card>

      {error && <ErrorBox error={error} onRetry={() => setNonce((n) => n + 1)} />}
      {!sectionId && sections && !sections.length && <Card><Empty icon="students" title="No classes assigned to you">Ask the principal to assign you as a class or subject teacher.</Empty></Card>}
      {loading && !sheet ? <Loading /> : sheet && !error && (
        <div className="stack">
          {future && <Alert tone="warning">Attendance cannot be marked for a future date.</Alert>}
          {sheet.holiday && <Alert tone="info">{fmtDate(day)} is a holiday ({sheet.holiday.title}). You can still record attendance if the class was held.</Alert>}
          {sheet.marked && !dirty && <Alert tone="success">Attendance for this day is already saved. Change any status and save again to update it.</Alert>}
          {!sheet.marked && rows.length > 0 && <Alert tone="info">Not marked yet. Everyone starts as <b>Present</b> — change only the absent, leave and late students, then save.</Alert>}

          <Card
            flush
            title={`${sheet.section.label} — ${rows.length} students`}
            actions={dirty ? <span className="ac-dirty">Unsaved changes</span> : null}
            footer={rows.length > 0 && (
              <div className="row between" style={{ width: '100%' }}>
                <label className="check">
                  <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
                  SMS parents of absent students{absentees ? ` (${absentees})` : ''}
                </label>
                <button type="button" className="btn btn-success" onClick={save} disabled={saving || future || !rows.length}>
                  <Icon name="check" /> {saving ? 'Saving…' : sheet.marked ? 'Update attendance' : 'Save attendance'}
                </button>
              </div>
            )}
          >
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)' }}><Counts list={rows} /></div>
            {rows.length ? (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr><th scope="col">Roll</th><th scope="col">Student</th><th scope="col">Status</th><th scope="col">Remarks</th></tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id} className="ac-att-row">
                        <td className="nowrap muted">{r.roll_no || '—'}</td>
                        <td>
                          <div className="cell-title">{r.name}</div>
                          <div className="cell-sub">{r.father_name ? `${r.gender === 'Female' ? 'd/o' : 's/o'} ${r.father_name}` : r.admission_no}</div>
                        </td>
                        <td><AttToggle value={r.status} name={r.name} onChange={(s) => update(r.id, { status: s })} /></td>
                        <td>
                          <input
                            className="ac-remarks" value={r.remarks} placeholder="Optional"
                            aria-label={`Remarks for ${r.name}`} onChange={(e) => update(r.id, { remarks: e.target.value })}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <Empty icon="students" title="No active students in this section" />}
          </Card>
        </div>
      )}
    </>
  );
}
