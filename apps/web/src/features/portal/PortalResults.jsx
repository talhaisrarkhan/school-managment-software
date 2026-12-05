'use client';

import { useState } from 'react';
import { useApi } from '../../lib/hooks.js';
import { date, today } from '../../lib/format.js';
import { Card, ErrorBox, Loading, Empty, Badge, Progress } from '../../components/ui.jsx';
import { DocPage, PrintButton, Signatures } from '../../components/Print.jsx';
import { LineChart } from '../../components/Charts.jsx';
import Icon from '../../components/Icon.jsx';
import { PortalPage } from './usePortal.jsx';

const ordinal = (n) => {
  if (!n) return '—';
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};
const pctOf = (o, t) => (t ? Math.round((o / t) * 1000) / 10 : 0);
const fmt = (n) => (n === null || n === undefined ? '—' : Number(n).toLocaleString('en-PK', { maximumFractionDigits: 2 }));

function ResultCard({ examId, child }) {
  const { data, loading, error, reload } = useApi('/results/card', { exam_id: examId, student_id: child.id });
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (loading || !data) return <Loading label="Preparing result card…" />;
  const { exam, student: s, subjects, totals: t, attendance: att, bands, isUndergraduate: ug } = data;
  const failed = t.result && t.result !== 'Pass';
  const sorted = [...bands].sort((a, b) => b.min_percent - a.min_percent);
  const gpFor = (sub) => (sub.absent ? 0 : sorted.find((b) => sub.pct >= b.min_percent)?.grade_point);
  return (
    <div>
      <div className="row between no-print" style={{ marginBottom: 12 }}>
        <div className="row" style={{ gap: 8 }}>
          <Badge tone={failed ? 'danger' : 'success'}>{t.result}</Badge>
          <span className="muted small">Position {ordinal(t.position)} of {t.of}</span>
        </div>
        <PrintButton label="Print result card" className="btn btn-primary btn-sm" />
      </div>
      <DocPage school={data.school} title="Detailed Marks Certificate">
        <table style={{ marginBottom: 12 }}>
          <tbody>
            <tr><th style={{ width: '18%' }}>Student</th><td>{s.name}</td><th style={{ width: '18%' }}>Admission #</th><td>{s.admission_no}</td></tr>
            <tr><th>Father’s name</th><td>{s.father_name || s.parent_name || '—'}</td><th>Roll #</th><td>{s.roll_no || '—'}</td></tr>
            <tr><th>Class</th><td>{s.class_section}</td><th>Examination</th><td>{exam.name}</td></tr>
          </tbody>
        </table>
        <table>
          <thead>
            <tr>
              <th style={{ width: 32 }}>#</th><th>Subject</th><th className="num" style={{ textAlign: 'right' }}>Max</th><th className="num" style={{ textAlign: 'right' }}>Obtained</th>
              <th className="num" style={{ textAlign: 'right' }}>%</th><th>Grade</th>{ug && <th className="num" style={{ textAlign: 'right' }}>GP</th>}
            </tr>
          </thead>
          <tbody>
            {subjects.map((sub, i) => (
              <tr key={sub.id}>
                <td>{i + 1}</td>
                <td>{sub.name}{sub.code ? <span style={{ color: '#666' }}> ({sub.code})</span> : null}</td>
                <td style={{ textAlign: 'right' }}>{fmt(sub.total)}</td>
                <td style={{ textAlign: 'right', fontWeight: 700 }}>{sub.absent ? 'Absent' : fmt(sub.obtained)}</td>
                <td style={{ textAlign: 'right' }}>{sub.absent ? '—' : `${fmt(sub.pct)}%`}</td>
                <td>{sub.grade || '—'}</td>
                {ug && <td style={{ textAlign: 'right' }}>{fmt(gpFor(sub))}</td>}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr style={{ fontWeight: 800 }}>
              <td colSpan={2}>Total</td>
              <td style={{ textAlign: 'right' }}>{fmt(t.total)}</td>
              <td style={{ textAlign: 'right' }}>{fmt(t.obtained)}</td>
              <td style={{ textAlign: 'right' }}>{fmt(t.pct)}%</td>
              <td>{t.grade}</td>
              {ug && <td style={{ textAlign: 'right' }}>{fmt(t.gpa)}</td>}
            </tr>
          </tfoot>
        </table>
        <table style={{ marginTop: 12 }}>
          <tbody>
            <tr>
              <th>Result</th><td style={{ fontWeight: 800 }}>{t.result}</td>
              <th>Position</th><td>{ordinal(t.position)} of {t.of}</td>
              <th>{ug ? 'GPA' : 'Grade'}</th><td>{ug ? fmt(t.gpa) : t.grade}</td>
            </tr>
            <tr>
              <th>Remarks</th><td colSpan={3}>{t.remarks || '—'}</td>
              <th>Attendance</th><td>{att?.total ? `${att.present}/${att.total} (${Math.round((att.present / att.total) * 100)}%)` : '—'}</td>
            </tr>
          </tbody>
        </table>
        <div style={{ marginTop: 12, fontSize: 11 }} className="avoid-break">
          <b>Grading scheme ({data.scheme})</b> · pass mark {data.passMark}%
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 12px', marginTop: 4, color: '#444' }}>
            {bands.map((b) => <span key={b.id}>{b.grade}: {b.min_percent}%+{b.grade_point != null ? ` (${b.grade_point})` : ''}</span>)}
          </div>
        </div>
        <div style={{ fontSize: 11, color: '#555', marginTop: 8 }}>Issued on {date(today())} · computer-generated result card.</div>
        <Signatures items={['Class Teacher', 'Controller of Examinations', 'Principal']} />
      </DocPage>
    </div>
  );
}

function Results({ child }) {
  const { data, loading, error, reload } = useApi(`/portal/${child.id}/results`);
  const [open, setOpen] = useState(null);
  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (loading && !data) return <Loading />;
  const rows = data?.rows || [];
  if (!rows.length) return <Card><Empty icon="award" title="No results published yet">Results appear here as soon as the school publishes them.</Empty></Card>;
  const selected = open ?? rows[0].id;
  const trend = [...rows].reverse().map((r) => ({ label: r.term || r.name, value: pctOf(r.obtained, r.total) }));

  return (
    <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <div className="grid grid-main no-print" style={{ alignItems: 'start' }}>
        <Card title="Published results" flush>
          {rows.map((r) => {
            const p = pctOf(r.obtained, r.total);
            return (
              <button key={r.id} type="button" className="result-row" aria-pressed={selected === r.id} onClick={() => setOpen(r.id)}>
                <span className="score-ring" style={{ background: `conic-gradient(var(--color-accent-600) ${p * 3.6}deg, var(--color-neutral-100) 0)` }} aria-hidden="true">
                  <span style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--surface)', display: 'grid', placeItems: 'center' }}>{Math.round(p)}%</span>
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="cell-title">{r.name}</div>
                  <div className="cell-sub">{r.obtained} / {r.total} marks · {r.subjects} subjects{r.start_date ? ` · ${date(r.start_date)}` : ''}</div>
                  <div style={{ marginTop: 6 }}><Progress value={p} tone={p < 40 ? 'danger' : 'success'} /></div>
                </div>
                <Icon name="chevronright" size={18} />
              </button>
            );
          })}
        </Card>
        {trend.length > 1 ? (
          <Card title="Progress across exams" sub="Overall percentage">
            <LineChart data={trend} label="Overall" labelHeader="Exam" domain={[0, 100]} />
          </Card>
        ) : (
          <div className="green-panel">
            <h3>Keep it up!</h3>
            <p style={{ marginTop: 4 }}>A progress chart appears once two or more results are published.</p>
          </div>
        )}
      </div>
      <ResultCard key={`${child.id}-${selected}`} examId={selected} child={child} />
    </div>
  );
}

export default function PortalResults() {
  return (
    <PortalPage title="Results" subtitle={(c) => `${c.name} · ${c.class_section}`}>
      {(child) => <Results key={child.id} child={child} />}
    </PortalPage>
  );
}
