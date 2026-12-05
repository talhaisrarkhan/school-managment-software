'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { get, post } from '../../lib/api.js';
import { useApi, useOptions, useQueryParam } from '../../lib/hooks.js';
import { PageHeader, Card, Field, Alert, ErrorBox, Loading, Empty, Badge, useUi } from '../../components/ui.jsx';
import { RefSelect } from '../../components/FormFields.jsx';
import Icon from '../../components/Icon.jsx';
import './academics.css';

const r1 = (x) => Math.round(x * 10) / 10;

export default function MarksEntry() {
  const { toast } = useUi();
  const exams = useApi('/r/exams', { pageSize: 100 });
  const sections = useOptions('sections');
  const [exam, setExam] = useQueryParam('exam');
  const [section, setSection] = useQueryParam('section');
  const [subject, setSubject] = useQueryParam('subject');
  const examId = exam || (exams.data?.rows?.find((e) => !e.is_published)?.id ?? exams.data?.rows?.[0]?.id ?? '');
  const sectionId = section || (sections?.[0]?.id ? String(sections[0].id) : '');
  const subjects = useApi(sectionId ? '/marks/subjects' : null, { section_id: sectionId });
  // Ignore the previous section's subjects while the new list loads, so we never request a stale combination.
  const subjectRows = subjects.loading ? null : subjects.data?.rows;
  const subjectId = subject && subjectRows?.some((s) => String(s.id) === String(subject)) ? subject : (subjectRows?.[0]?.id ?? '');

  const [sheet, setSheet] = useState(null);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(100);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [serverErrors, setServerErrors] = useState({});
  const [nonce, setNonce] = useState(0);
  const inputs = useRef({});

  useEffect(() => {
    if (!examId || !sectionId || !subjectId) { setSheet(null); return undefined; }
    const ctrl = new AbortController();
    setLoading(true); setError(null); setServerErrors({});
    get('/marks/sheet', { exam_id: examId, section_id: sectionId, subject_id: subjectId }, { signal: ctrl.signal })
      .then((d) => {
        setSheet(d);
        setTotal(d.total);
        setRows(d.students.map((s) => ({ ...s, obtained: s.obtained ?? '', is_absent: !!s.is_absent })));
        setDirty(false);
        setLoading(false);
      })
      .catch((e) => { if (e.name !== 'AbortError') { setError(e); setSheet(null); setLoading(false); } });
    return () => ctrl.abort();
  }, [examId, sectionId, subjectId, nonce]);

  const tot = Number(total);
  const pass = sheet?.passMark ?? 40;
  const totalValid = tot > 0 && tot <= 1000;
  const errorFor = (r) => {
    if (serverErrors[r.id]) return serverErrors[r.id];
    if (r.is_absent || r.obtained === '') return null;
    const o = Number(r.obtained);
    if (!Number.isFinite(o) || o < 0) return 'Enter a number of 0 or more';
    if (totalValid && o > tot) return `Cannot exceed ${tot}`;
    return null;
  };
  const invalid = rows.filter(errorFor).length;
  const stats = useMemo(() => {
    const vals = rows.filter((r) => !r.is_absent && r.obtained !== '' && Number.isFinite(Number(r.obtained))).map((r) => Number(r.obtained));
    const absent = rows.filter((r) => r.is_absent).length;
    return {
      entered: vals.length + absent, absent,
      avg: vals.length ? r1(vals.reduce((a, b) => a + b, 0) / vals.length) : null,
      high: vals.length ? Math.max(...vals) : null,
      passed: totalValid ? vals.filter((v) => (v / tot) * 100 >= pass).length : 0,
    };
  }, [rows, tot, totalValid, pass]);

  const update = (id, patch) => {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    setServerErrors((e) => { const n = { ...e }; delete n[id]; return n; });
    setDirty(true);
  };
  const focusNext = (i) => {
    const next = rows.slice(i + 1).find((r) => !r.is_absent);
    if (next) inputs.current[next.id]?.focus();
  };

  async function save() {
    if (!totalValid) { toast('Total marks must be between 1 and 1000.', 'error'); return; }
    if (invalid) { toast(`Fix ${invalid} mark${invalid === 1 ? '' : 's'} that are out of range.`, 'error'); return; }
    setSaving(true);
    try {
      const res = await post('/marks/sheet', {
        exam_id: Number(examId), section_id: Number(sectionId), subject_id: Number(subjectId), total: tot,
        records: rows.map((r) => ({ student_id: r.id, obtained: r.is_absent ? null : r.obtained, is_absent: r.is_absent })),
      });
      toast(`Marks saved for ${res.count} students.`);
      setDirty(false);
    } catch (e) {
      setServerErrors(e.details || {});
      toast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  const examRow = exams.data?.rows?.find((e) => String(e.id) === String(examId));
  const subjectRow = subjects.data?.rows?.find((s) => String(s.id) === String(subjectId));
  const locked = sheet?.locked;

  return (
    <>
      <PageHeader
        title="Marks entry"
        subtitle={sheet ? `${examRow?.name || sheet.exam.name} · ${subjectRow?.name || ''}` : 'Enter subject marks for an exam'}
        actions={<Link href={`/exams/results${examId ? `?exam=${examId}` : ''}${sectionId ? `${examId ? '&' : '?'}section=${sectionId}` : ''}`} className="btn btn-secondary"><Icon name="award" /> Results</Link>}
      />

      <Card style={{ marginBottom: 16 }}>
        <div className="ac-toolbar">
          <Field label="Exam" htmlFor="mk-exam">
            <select id="mk-exam" value={examId} onChange={(e) => setExam(e.target.value)} disabled={!exams.data}>
              {!exams.data && <option value="">Loading…</option>}
              {(exams.data?.rows || []).map((e) => <option key={e.id} value={e.id}>{e.name}{e.is_published ? ' (published)' : ''}</option>)}
            </select>
          </Field>
          <Field label="Class / section" htmlFor="mk-section">
            <RefSelect id="mk-section" resource="sections" value={sectionId} onChange={(v) => { setSection(v ? String(v) : ''); setSubject(''); }} />
          </Field>
          <Field label="Subject" htmlFor="mk-subject">
            <select id="mk-subject" value={subjectId} onChange={(e) => setSubject(e.target.value)} disabled={!subjects.data?.rows?.length}>
              {!subjects.data && <option value="">Loading…</option>}
              {subjects.data && !subjects.data.rows.length && <option value="">No subjects assigned</option>}
              {(subjects.data?.rows || []).map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
            </select>
          </Field>
          <Field label="Total marks" htmlFor="mk-total" error={!totalValid ? '1 – 1000' : undefined}>
            <input id="mk-total" type="number" min="1" max="1000" value={total} disabled={locked || !sheet} onChange={(e) => { setTotal(e.target.value); setDirty(true); }} style={{ maxWidth: 120 }} />
          </Field>
        </div>
      </Card>

      {(error || exams.error || subjects.error) && <ErrorBox error={error || exams.error || subjects.error} onRetry={() => setNonce((n) => n + 1)} />}
      {subjects.data && !subjects.data.rows.length && (
        <Card><Empty icon="book" title="No subjects to enter for this section">You can enter marks only for subjects you teach. Ask the principal to update subject allocation.</Empty></Card>
      )}
      {loading && !sheet ? <Loading /> : sheet && (
        <div className="stack">
          {locked && <Alert tone="warning">Results for this exam are published, so marks are locked. Ask the principal to un-publish the result before making changes.</Alert>}
          <Card
            flush
            title={`${rows.length} students`}
            sub={`Out of ${totalValid ? tot : '—'} marks · Enter moves to the next student`}
            actions={dirty ? <span className="ac-dirty">Unsaved changes</span> : null}
            footer={!locked && rows.length > 0 && (
              <div className="row between" style={{ width: '100%' }}>
                <span className="small muted">{invalid ? <span className="ac-fail">{invalid} mark{invalid === 1 ? '' : 's'} need fixing</span> : `${stats.entered} of ${rows.length} entered`}</span>
                <button type="button" className="btn btn-success" onClick={save} disabled={saving || !dirty}>
                  <Icon name="check" /> {saving ? 'Saving…' : 'Save marks'}
                </button>
              </div>
            )}
          >
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
              <div className="ac-summary">
                <span className="ac-pill"><b>{stats.entered}</b> / {rows.length} entered</span>
                <span className="ac-pill"><b>{stats.absent}</b> absent</span>
                <span className="ac-pill">Average <b>{stats.avg ?? '—'}</b></span>
                <span className="ac-pill">Highest <b>{stats.high ?? '—'}</b></span>
                <span className="ac-pill"><b>{stats.passed}</b> passing ({pass}%+)</span>
              </div>
            </div>
            {rows.length ? (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr><th scope="col">Roll</th><th scope="col">Student</th><th scope="col" className="num">Marks</th><th scope="col">Absent</th><th scope="col" className="num">%</th></tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => {
                      const err = errorFor(r);
                      const p = !r.is_absent && r.obtained !== '' && totalValid && !err ? r1((Number(r.obtained) / tot) * 100) : null;
                      return (
                        <tr key={r.id}>
                          <td className="muted nowrap">{r.roll_no || '—'}</td>
                          <td><div className="cell-title">{r.name}</div><div className="cell-sub">{r.admission_no}</div></td>
                          <td className="num">
                            <input
                              ref={(el) => { inputs.current[r.id] = el; }}
                              className="input ac-marks-input" type="number" inputMode="decimal" min="0" max={totalValid ? tot : undefined} step="0.5"
                              value={r.is_absent ? '' : r.obtained} disabled={locked || r.is_absent}
                              placeholder={r.is_absent ? 'Abs' : ''} aria-label={`Marks for ${r.name}`} aria-invalid={err ? 'true' : undefined}
                              onChange={(e) => update(r.id, { obtained: e.target.value })}
                              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); focusNext(i); } }}
                            />
                            {err && <span className="ac-cell-sub ac-fail" role="alert">{err}</span>}
                          </td>
                          <td>
                            <label className="check">
                              <input type="checkbox" checked={r.is_absent} disabled={locked} onChange={(e) => update(r.id, { is_absent: e.target.checked })} />
                              <span className="sr-only">Absent: {r.name}</span>
                              <span aria-hidden="true">Absent</span>
                            </label>
                          </td>
                          <td className="num">
                            {r.is_absent ? <Badge tone="danger">Absent</Badge> : p == null ? <span className="muted">—</span> : (
                              <span className={p < pass ? 'ac-fail' : undefined}>{p}%{p < pass ? ' · below pass' : ''}</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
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
