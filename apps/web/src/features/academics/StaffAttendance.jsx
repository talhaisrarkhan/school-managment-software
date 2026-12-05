'use client';

import { useEffect, useMemo, useState } from 'react';
import { get, post } from '../../lib/api.js';
import { useQueryParam } from '../../lib/hooks.js';
import { today, date as fmtDate } from '../../lib/format.js';
import { PageHeader, Card, Field, Alert, ErrorBox, Loading, Empty, SearchBox, useUi } from '../../components/ui.jsx';
import Icon from '../../components/Icon.jsx';
import { AttToggle, Counts } from './Attendance.jsx';
import './academics.css';

export default function StaffAttendance() {
  const { toast } = useUi();
  const [day, setDay] = useQueryParam('date', today());
  const [data, setData] = useState(null);
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [dept, setDept] = useState('');
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true); setError(null);
    get('/attendance/staff', { date: day }, { signal: ctrl.signal })
      .then((d) => {
        setData(d);
        const marked = d.staff.some((s) => s.status);
        setRows(d.staff.map((s) => ({ ...s, status: s.status || 'P', check_in: s.check_in || '', check_out: s.check_out || '' })));
        setDirty(!marked);
        setLoading(false);
      })
      .catch((e) => { if (e.name !== 'AbortError') { setError(e); setLoading(false); } });
    return () => ctrl.abort();
  }, [day, nonce]);

  const marked = data?.staff.some((s) => s.status);
  const departments = useMemo(() => [...new Set(rows.map((r) => r.department).filter(Boolean))].sort(), [rows]);
  const visible = rows.filter((r) => (!dept || r.department === dept)
    && (!q || `${r.name} ${r.employee_no} ${r.designation}`.toLowerCase().includes(q.toLowerCase())));
  const update = (id, patch) => { setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r))); setDirty(true); };
  const future = day > today();

  async function save() {
    setSaving(true);
    try {
      const res = await post('/attendance/staff', {
        date: day,
        records: rows.map((r) => ({ staff_id: r.id, status: r.status, check_in: r.status === 'A' || r.status === 'L' ? null : r.check_in || null, check_out: r.status === 'A' || r.status === 'L' ? null : r.check_out || null })),
      });
      toast(`Staff attendance saved (${res.count}).`);
      setDirty(false);
      setData((d) => ({ ...d, staff: d.staff.map((s) => ({ ...s, status: s.status || 'P' })) }));
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title="Staff attendance" subtitle={fmtDate(day, { withDay: true })} />
      <Card style={{ marginBottom: 16 }}>
        <div className="ac-toolbar">
          <Field label="Date" htmlFor="sa-date">
            <input id="sa-date" type="date" value={day} max={today()} onChange={(e) => setDay(e.target.value || today())} />
          </Field>
          <Field label="Department" htmlFor="sa-dept">
            <select id="sa-dept" value={dept} onChange={(e) => setDept(e.target.value)}>
              <option value="">All departments</option>
              {departments.map((d) => <option key={d}>{d}</option>)}
            </select>
          </Field>
          <SearchBox value={q} onChange={setQ} placeholder="Search staff…" />
          <div className="grow" />
          <button type="button" className="btn btn-soft" onClick={() => { setRows((rs) => rs.map((r) => ({ ...r, status: 'P' }))); setDirty(true); }} disabled={!rows.length}>
            <Icon name="check" /> Mark all present
          </button>
        </div>
      </Card>

      {error && <ErrorBox error={error} onRetry={() => setNonce((n) => n + 1)} />}
      {loading && !data ? <Loading /> : data && !error && (
        <div className="stack">
          {future && <Alert tone="warning">Attendance cannot be marked for a future date.</Alert>}
          {data.holiday && <Alert tone="info">{fmtDate(day)} is a holiday ({data.holiday.title}).</Alert>}
          {marked && !dirty && <Alert tone="success">Staff attendance for this day is saved.</Alert>}
          {!marked && <Alert tone="info">Not marked yet. Everyone starts as <b>Present</b> — change the exceptions and save.</Alert>}
          <Card
            flush
            title={`${visible.length} of ${rows.length} staff`}
            actions={dirty ? <span className="ac-dirty">Unsaved changes</span> : null}
            footer={(
              <button type="button" className="btn btn-success" onClick={save} disabled={saving || future || !rows.length}>
                <Icon name="check" /> {saving ? 'Saving…' : marked ? 'Update attendance' : 'Save attendance'}
              </button>
            )}
          >
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)' }}><Counts list={rows} /></div>
            {visible.length ? (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr><th scope="col">Staff member</th><th scope="col">Status</th><th scope="col">Time in</th><th scope="col">Time out</th></tr>
                  </thead>
                  <tbody>
                    {visible.map((r) => {
                      const off = r.status === 'A' || r.status === 'L';
                      return (
                        <tr key={r.id} className="ac-att-row">
                          <td>
                            <div className="cell-title">{r.name}</div>
                            <div className="cell-sub">{r.employee_no} · {r.designation}{r.department ? ` · ${r.department}` : ''}</div>
                          </td>
                          <td><AttToggle value={r.status} name={r.name} onChange={(s) => update(r.id, { status: s })} /></td>
                          <td><input type="time" className="ac-remarks" style={{ minWidth: 110 }} value={off ? '' : r.check_in} disabled={off} aria-label={`Time in for ${r.name}`} onChange={(e) => update(r.id, { check_in: e.target.value })} /></td>
                          <td><input type="time" className="ac-remarks" style={{ minWidth: 110 }} value={off ? '' : r.check_out} disabled={off} aria-label={`Time out for ${r.name}`} onChange={(e) => update(r.id, { check_out: e.target.value })} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : <Empty icon="users" title="No staff match your search" />}
          </Card>
        </div>
      )}
    </>
  );
}
