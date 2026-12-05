'use client';

import { useMemo, useState } from 'react';
import { useApi, useOptions, useQueryParam } from '../../lib/hooks.js';
import { thisMonth, addMonths, monthLabel, ATT_LABEL } from '../../lib/format.js';
import { PageHeader, Card, Field, Stat, Badge, ErrorBox, Loading, Empty } from '../../components/ui.jsx';
import { RefSelect } from '../../components/FormFields.jsx';
import { Letterhead, PrintButton, Signatures } from '../../components/Print.jsx';
import Icon from '../../components/Icon.jsx';
import './academics.css';

const pctTone = (p) => (p == null ? 'neutral' : p >= 90 ? 'success' : p >= 75 ? 'warning' : 'danger');

export default function AttendanceReport() {
  const sections = useOptions('sections');
  const [section, setSection] = useQueryParam('section');
  const [month, setMonth] = useQueryParam('month', thisMonth());
  const [sort, setSort] = useState('roll');
  const sectionId = section || (sections?.[0]?.id ? String(sections[0].id) : '');
  const { data, loading, error, reload } = useApi(sectionId ? '/attendance/report' : null, { section_id: sectionId, month });

  const students = useMemo(() => {
    const list = [...(data?.students || [])];
    if (sort === 'pct') list.sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101));
    return list;
  }, [data, sort]);
  const days = data?.days || [];
  const withData = students.filter((s) => s.pct != null);
  const avg = withData.length ? Math.round(withData.reduce((a, s) => a + s.pct, 0) / withData.length) : null;
  const below = withData.filter((s) => s.pct < 75).length;
  const totalAbsent = students.reduce((a, s) => a + s.A, 0);

  return (
    <>
      <div className="no-print">
        <PageHeader
          title="Attendance register"
          subtitle={data?.section ? `${data.section.label} · ${monthLabel(month)}` : 'Monthly class-wise register'}
          actions={students.length > 0 && <PrintButton label="Print register" />}
        />
      </div>

      <Card className="no-print" style={{ marginBottom: 16 }}>
        <div className="ac-toolbar">
          <Field label="Class / section" htmlFor="rep-section">
            <RefSelect id="rep-section" resource="sections" value={sectionId} onChange={(v) => setSection(v ? String(v) : '')} />
          </Field>
          <Field label="Month" htmlFor="rep-month">
            <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
              <button type="button" className="btn btn-secondary btn-icon" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month"><Icon name="chevronleft" /></button>
              <input id="rep-month" type="month" value={month} max={thisMonth()} onChange={(e) => setMonth(e.target.value || thisMonth())} />
              <button type="button" className="btn btn-secondary btn-icon" onClick={() => setMonth(addMonths(month, 1))} disabled={month >= thisMonth()} aria-label="Next month"><Icon name="chevronright" /></button>
            </div>
          </Field>
          <Field label="Order by" htmlFor="rep-sort">
            <select id="rep-sort" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="roll">Roll number</option>
              <option value="pct">Lowest attendance first</option>
            </select>
          </Field>
        </div>
      </Card>

      {error && <ErrorBox error={error} onRetry={reload} />}
      {loading && !data ? <Loading /> : data && (
        <div className="stack">
          <div className="grid grid-4 keep-2 no-print">
            <Stat label="School days marked" value={days.length} icon="calendar" tone="primary" />
            <Stat label="Class average" value={avg == null ? '—' : `${avg}%`} icon="attendance" tone="success" />
            <Stat label="Below 75%" value={below} hint="Students needing follow-up" icon="alert" tone={below ? 'danger' : 'neutral'} />
            <Stat label="Absences this month" value={totalAbsent} icon="usercheck" tone="warning" />
          </div>

          <div className="print-only">
            <Letterhead subtitle={`Attendance register — ${data.section.label} — ${monthLabel(month)}`} />
          </div>
          <Card title={`${data.section.label} · ${monthLabel(month)}`} sub="P present · A absent · L leave · Lt late" flush>
            {!students.length ? <Empty icon="students" title="No active students in this section" /> : !days.length ? (
              <Empty icon="calendar" title="No attendance marked this month" />
            ) : (
              <div className="table-wrap">
                <table className="table compact ac-register">
                  <thead>
                    <tr>
                      <th scope="col">Roll</th>
                      <th scope="col">Student</th>
                      {days.map((d) => <th key={d} scope="col" title={d}>{Number(d.slice(8))}</th>)}
                      <th scope="col">P</th><th scope="col">A</th><th scope="col">L</th><th scope="col">Lt</th><th scope="col">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((s) => (
                      <tr key={s.id}>
                        <td className="muted">{s.roll_no || '—'}</td>
                        <td><span className="cell-title">{s.name}</span></td>
                        {days.map((d) => {
                          const m = s.marks[d];
                          return <td key={d}>{m ? <span className={`ac-mark ${m}`} title={`${d}: ${ATT_LABEL[m]}`}>{m}</span> : <span className="muted" aria-label="Not marked">·</span>}</td>;
                        })}
                        <td>{s.P}</td><td>{s.A}</td><td>{s.L}</td><td>{s.Lt}</td>
                        <td>{s.pct == null ? '—' : <Badge tone={pctTone(s.pct)}>{s.pct}%</Badge>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
          <div className="print-only doc"><Signatures items={['Class Teacher', 'Principal']} /></div>
        </div>
      )}
    </>
  );
}
