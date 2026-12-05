'use client';

import { useMemo } from 'react';
import { useApi } from '../../lib/hooks.js';
import { date, time, today } from '../../lib/format.js';
import { Card, ErrorBox, Loading, Empty, Badge } from '../../components/ui.jsx';
import { DocPage, PrintButton } from '../../components/Print.jsx';
import { PortalPage } from './usePortal.jsx';

const daysUntil = (ds) => Math.round((new Date(`${ds}T00:00:00`) - new Date(`${today()}T00:00:00`)) / 86400000);
const when = (n) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n < 0 ? 'Done' : `In ${n} days`);

function DateSheet({ child }) {
  const { data, loading, error, reload } = useApi(`/portal/${child.id}/exams`);
  const exams = useMemo(() => {
    const out = [];
    for (const r of data?.rows || []) {
      const last = out[out.length - 1];
      if (last && last.exam_id === r.exam_id) last.rows.push(r); else out.push({ exam_id: r.exam_id, name: r.exam, rows: [r] });
    }
    return out;
  }, [data]);

  if (error) return <ErrorBox error={error} onRetry={reload} />;
  if (loading && !data) return <Loading />;
  if (!exams.length) return <Card><Empty icon="calendar" title="No upcoming exams">The date sheet appears here once the school schedules the next examination.</Empty></Card>;

  const next = data.rows.find((r) => r.date >= today());
  return (
    <div className="stack">
      {next && (
        <section className="hero-card no-print" aria-label="Next paper">
          <div style={{ position: 'relative', zIndex: 1 }}>
            <span className="badge">Next paper · {when(daysUntil(next.date))}</span>
            <h2 style={{ fontSize: 22, fontWeight: 800, marginTop: 10 }}>{next.subject}</h2>
            <p style={{ marginTop: 4 }}>{date(next.date, { withDay: true })}{next.start_time ? ` · ${time(next.start_time)} – ${time(next.end_time)}` : ''}{next.room ? ` · ${next.room}` : ''}</p>
          </div>
        </section>
      )}

      {exams.map((ex) => (
        <div key={ex.exam_id}>
          <Card title={ex.name} sub={`${ex.rows.length} papers · ${date(ex.rows[0].date)} – ${date(ex.rows[ex.rows.length - 1].date)}`} flush className="no-print" actions={<PrintButton label="Print" className="btn btn-ghost btn-sm" />}>
            {ex.rows.map((r) => {
              const n = daysUntil(r.date);
              const d = new Date(`${r.date}T00:00:00`);
              return (
                <div key={r.id} className="exam-row">
                  <div className={`date-chip${next?.id === r.id ? ' next' : ''}`} aria-hidden="true">
                    <b>{String(d.getDate()).padStart(2, '0')}</b>
                    <span>{d.toLocaleString('en-US', { month: 'short' })}</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="cell-title">{r.subject}</div>
                    <div className="cell-sub">
                      {date(r.date, { withDay: true })}{r.start_time ? ` · ${time(r.start_time)} – ${time(r.end_time)}` : ''}{r.room ? ` · ${r.room}` : ''} · {r.total_marks} marks
                    </div>
                  </div>
                  <Badge tone={n <= 1 && n >= 0 ? 'warning' : n < 0 ? 'neutral' : 'info'}>{when(n)}</Badge>
                </div>
              );
            })}
          </Card>
          <div className="print-only">
            <DocPage title={`Date Sheet — ${ex.name}`}>
              <p style={{ marginBottom: 10 }}><b>{child.name}</b> · {child.class_section} · Roll # {child.roll_no || '—'}</p>
              <table>
                <thead><tr><th>Date</th><th>Day</th><th>Subject</th><th>Time</th><th>Room</th><th style={{ textAlign: 'right' }}>Marks</th></tr></thead>
                <tbody>
                  {ex.rows.map((r) => (
                    <tr key={r.id}>
                      <td>{date(r.date)}</td>
                      <td>{new Date(`${r.date}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long' })}</td>
                      <td>{r.subject}</td>
                      <td>{r.start_time ? `${time(r.start_time)} – ${time(r.end_time)}` : '—'}</td>
                      <td>{r.room || '—'}</td>
                      <td style={{ textAlign: 'right' }}>{r.total_marks}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p style={{ marginTop: 12, fontSize: 11 }}>Students must reach the examination hall 15 minutes before the paper and bring their roll-number slip.</p>
            </DocPage>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function PortalExams() {
  return (
    <PortalPage title="Date sheet" subtitle={(c) => `Upcoming papers for ${c.name} · ${c.class_name}`}>
      {(child) => <DateSheet key={child.id} child={child} />}
    </PortalPage>
  );
}
