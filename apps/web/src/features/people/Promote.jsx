'use client';

import { useEffect, useMemo, useState } from 'react';
import { get, post } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { PageHeader, Card, Field, Alert, Badge, Empty, Loading, ErrorBox, useUi, useAction } from '../../components/ui.jsx';
import { RefSelect } from '../../components/FormFields.jsx';
import Icon from '../../components/Icon.jsx';
import './people.css';

const ACTIONS = [
  { value: 'promote', label: 'Promote to a class' },
  { value: 'Graduated', label: 'Mark as graduated' },
  { value: 'Left', label: 'Mark as left' },
];

export default function Promote() {
  const { confirm } = useUi();
  const [run, busy] = useAction();
  const [from, setFrom] = useState('');
  const [examId, setExamId] = useState('');
  const [action, setAction] = useState('promote');
  const [to, setTo] = useState('');
  const [selected, setSelected] = useState(new Set());
  const [results, setResults] = useState(null);
  const { data, loading, error, reload } = useApi(from ? '/r/students' : null, { f_section_id: from, f_status: 'Active', pageSize: 500 });
  const students = useMemo(() => data?.rows || [], [data]);

  // Default: everyone selected; with an exam chosen, only students who passed it.
  useEffect(() => {
    if (!students.length) { setSelected(new Set()); return; }
    if (!results) { setSelected(new Set(students.map((s) => s.id))); return; }
    setSelected(new Set(students.filter((s) => (results[s.id] || 'No marks') !== 'Fail').map((s) => s.id)));
  }, [students, results]);

  useEffect(() => {
    setResults(null);
    if (!from || !examId) return;
    get('/results', { exam_id: examId, section_id: from })
      .then((d) => setResults(Object.fromEntries(d.students.map((s) => [s.id, s.result.startsWith('Fail') ? 'Fail' : s.result]))))
      .catch(() => setResults({}));
  }, [from, examId]);

  const toggle = (id) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allOn = students.length > 0 && selected.size === students.length;

  async function submit() {
    if (action === 'promote' && !to) return;
    const verb = action === 'promote' ? 'Move' : `Mark ${action.toLowerCase()} for`;
    const ok = await confirm({
      title: action === 'promote' ? 'Promote students?' : `Mark students as ${action.toLowerCase()}?`,
      message: `${verb} ${selected.size} student${selected.size === 1 ? '' : 's'}. Attendance, results and fee history stay with each student.`,
      confirmLabel: action === 'promote' ? 'Promote' : 'Confirm',
    });
    if (!ok) return;
    const body = { student_ids: [...selected], ...(action === 'promote' ? { to_section_id: to } : { status: action }) };
    await run(() => post('/students/promote', body), (out) => `${out.changed} student${out.changed === 1 ? '' : 's'} updated.`);
    setExamId('');
    reload();
  }

  return (
    <>
      <PageHeader title="Promote students" subtitle="Move a section to the next class at the end of the session, or mark leavers and graduates" crumbs={[{ label: 'Students', to: '/students' }, { label: 'Promote' }]} />
      <div className="grid grid-main">
        <Card title="Students" sub={from ? `${selected.size} of ${students.length} selected` : 'Choose a section first'} flush
          actions={students.length > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSelected(allOn ? new Set() : new Set(students.map((s) => s.id)))}>{allOn ? 'Select none' : 'Select all'}</button>}
        >
          {!from ? <Empty icon="students" title="Pick the section to promote from" />
            : error ? <div style={{ padding: 16 }}><ErrorBox error={error} onRetry={reload} /></div>
              : loading && !data ? <Loading />
                : !students.length ? <Empty icon="students" title="No active students in this section" />
                  : (
                    <div className="pick-list">
                      {students.map((s) => {
                        const r = results?.[s.id];
                        return (
                          <label key={s.id}>
                            <input type="checkbox" checked={selected.has(s.id)} onChange={() => toggle(s.id)} />
                            <span className="badge badge-neutral" style={{ minWidth: 36, justifyContent: 'center' }}>{s.roll_no || '–'}</span>
                            <span style={{ flex: 1, minWidth: 0 }}><span className="cell-title">{s.name}</span><span className="cell-sub" style={{ display: 'block' }}>{s.admission_no} · {s.father_name}</span></span>
                            {r && <Badge tone={r === 'Pass' ? 'success' : r === 'Fail' ? 'danger' : 'neutral'}>{r}</Badge>}
                          </label>
                        );
                      })}
                    </div>
                  )}
        </Card>

        <Card title="Promotion">
          <Field label="From class / section" htmlFor="from"><RefSelect id="from" resource="sections" value={from} onChange={(v) => { setFrom(v); setExamId(''); }} /></Field>
          <Field label="Pre-select by exam result" help="Optional — students who failed this exam start unticked" htmlFor="exam">
            <RefSelect id="exam" resource="exams" value={examId} onChange={setExamId} placeholder="No — select everyone" disabled={!from} />
          </Field>
          <fieldset>
            <legend>Action</legend>
            {ACTIONS.map((a) => (
              <label className="check" key={a.value} style={{ display: 'flex', marginBottom: 10 }}>
                <input type="radio" name="action" value={a.value} checked={action === a.value} onChange={() => setAction(a.value)} />
                {a.label}
              </label>
            ))}
          </fieldset>
          {action === 'promote' && (
            <Field label="To class / section" htmlFor="to"><RefSelect id="to" resource="sections" value={to} onChange={setTo} /></Field>
          )}
          {action === 'promote' && to && String(to) === String(from) && <div style={{ marginBottom: 12 }}><Alert tone="warning">The target is the same section.</Alert></div>}
          <button
            type="button" className="btn btn-success btn-block btn-lg"
            disabled={busy || !selected.size || (action === 'promote' && (!to || String(to) === String(from)))}
            onClick={submit}
          >
            <Icon name="graduation" /> {busy ? 'Saving…' : action === 'promote' ? `Promote ${selected.size || ''} student${selected.size === 1 ? '' : 's'}` : `Mark ${selected.size || ''} as ${action.toLowerCase()}`}
          </button>
          <p className="small muted" style={{ marginTop: 10 }}>Roll numbers are kept; renumber them from the student list if needed. Promote before generating next month’s fee challans.</p>
        </Card>
      </div>
    </>
  );
}
